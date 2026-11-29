package com.smartcomplaint.engine.engine.clustering;

import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.engine.priority.PriorityScoringEngine;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import com.smartcomplaint.engine.service.IncidentDisplayIdService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class IncidentClusteringService {

    private final SpatialSimilarityService spatialService;
    private final TemporalSimilarityService temporalService;
    private final CategorySimilarityService categoryService;
    private final TextSimilarityService textService;
    private final IncidentImpactAggregator impactAggregator;
    private final PriorityScoringEngine priorityEngine;
    private final IncidentPriorityService priorityService;
    
    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final UserRepository userRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final AuditLogRepository auditLogRepository;
    private final IncidentDisplayIdService displayIdService;

    public IncidentClusteringService(SpatialSimilarityService spatialService,
                                      TemporalSimilarityService temporalService,
                                      CategorySimilarityService categoryService,
                                      TextSimilarityService textService,
                                      IncidentImpactAggregator impactAggregator,
                                      PriorityScoringEngine priorityEngine,
                                      IncidentPriorityService priorityService,
                                      IncidentRepository incidentRepository,
                                      ReportRepository reportRepository,
                                      ClusteringDecisionRepository clusteringDecisionRepository,
                                      UserRepository userRepository,
                                      StatusHistoryRepository statusHistoryRepository,
                                      AuditLogRepository auditLogRepository,
                                      IncidentDisplayIdService displayIdService) {
        this.spatialService = spatialService;
        this.temporalService = temporalService;
        this.categoryService = categoryService;
        this.textService = textService;
        this.impactAggregator = impactAggregator;
        this.priorityEngine = priorityEngine;
        this.priorityService = priorityService;
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.userRepository = userRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.auditLogRepository = auditLogRepository;
        this.displayIdService = displayIdService;
    }

    /**
     * Evaluates multi-signal similarity between a raw report and a candidate master incident.
     */
    public SimilarityResult evaluateSimilarity(Report report, Incident incident) {
        SpatialSimilarityService.SpatialSimilarityResult spatial = spatialService.calculateSpatialSimilarity(report.getLocation(), incident.getLocation());
        TemporalSimilarityService.TemporalSimilarityResult temporal = temporalService.calculateTemporalSimilarity(report.getCreatedAt(), incident.getFirstReportedAt());
        CategorySimilarityService.CategorySimilarityResult category = categoryService.calculateCategorySimilarity(report.getCategory(), incident.getCategory());
        TextSimilarityService.TextSimilarityResult text = textService.calculateSimilarity(
            report.getTitle() + " " + report.getDescription(),
            incident.getTitle() + " " + incident.getDescription()
        );

        double contextScore = 0.0;
        if (incident.getCurrentStatus() == IncidentStatus.REPORTED || incident.getCurrentStatus() == IncidentStatus.TRIAGED || incident.getCurrentStatus() == IncidentStatus.IN_PROGRESS) {
            contextScore += 50.0;
        }
        if (report.isSafetyHazard()) {
            contextScore += 50.0;
        } else {
            contextScore += 25.0;
        }
        contextScore = Math.min(100.0, contextScore);

        // Combined Multi-Signal Confidence Formula: Spatial(30%) + Text(25%) + Category(20%) + Temporal(15%) + Context(10%)
        double rawConfidence = (0.30 * spatial.spatialScore()) + (0.25 * text.similarityScore()) + (0.20 * category.categoryScore()) + (0.15 * temporal.temporalScore()) + (0.10 * contextScore);

        // Spatial Mismatch Guard: Reports at completely different physical locations cannot be matched or merged
        if (report.getLocation() != null && incident.getLocation() != null && spatial.spatialScore() == 0.0) {
            rawConfidence = Math.min(rawConfidence, 45.0);
        }

        double overallConfidence = Math.max(0.0, Math.min(100.0, Math.round(rawConfidence * 10.0) / 10.0));

        // Determine Decision & Duplicate Classification
        ClusterDecisionType decision;
        DuplicateClassification classification;

        if (overallConfidence >= 85.0 && text.similarityScore() >= 90.0 && spatial.spatialScore() >= 85.0) {
            decision = ClusterDecisionType.MERGE;
            classification = DuplicateClassification.NEAR_DUPLICATE;
        } else if (overallConfidence >= 70.0) {
            decision = ClusterDecisionType.MERGE;
            classification = DuplicateClassification.SAME_INCIDENT;
        } else if (overallConfidence >= 50.0) {
            decision = ClusterDecisionType.POSSIBLE_MATCH;
            classification = DuplicateClassification.RELATED_BUT_DISTINCT;
        } else {
            decision = ClusterDecisionType.CREATE_NEW;
            classification = DuplicateClassification.UNRELATED;
        }

        List<String> reasons = new ArrayList<>();
        reasons.add(spatial.explanation());
        reasons.add(temporal.explanation());
        reasons.add(category.explanation());
        reasons.add(text.explanation());
        reasons.add(String.format("Operational context score: %.1f%%", contextScore));

        String summary = String.format("Confidence: %.1f%% (%s) — %s",
            overallConfidence, decision, String.join("; ", reasons));

        return new SimilarityResult(
            overallConfidence,
            decision,
            classification,
            spatial.spatialScore(),
            temporal.temporalScore(),
            category.categoryScore(),
            text.similarityScore(),
            contextScore,
            reasons,
            summary
        );
    }

    /**
     * Main Clustering Pipeline: Ingests a new Report, searches candidates, evaluates similarity,
     * attaches to Master Incident or creates new Incident, aggregates impact, recalculates priority,
     * and dynamically updates IncidentMaxHeap position in O(log N) time.
     */
    @Transactional
    public ClusteringDecision processReport(Report report) {
        // 1. Generate & set fingerprint hash
        String catCode = report.getCategory() != null ? report.getCategory().getCode() : "GEN";
        String locCode = report.getLocation() != null ? report.getLocation().getCode() : "LOC";
        Instant createdAt = report.getCreatedAt() != null ? report.getCreatedAt() : Instant.now();

        String fingerprint = DuplicateFingerprintGenerator.generateFingerprint(
            report.getTitle(), report.getDescription(), catCode, locCode, createdAt
        );
        report.setFingerprint(fingerprint);

        // Save initial unassigned report
        Report savedReport = reportRepository.save(report);

        // 2. Candidate Retrieval Strategy (Candidate Incidents in same Category or Location)
        List<Incident> candidateIncidents = getCandidateIncidents(savedReport);

        SimilarityResult bestMatch = null;
        Incident bestCandidateIncident = null;

        for (Incident candidate : candidateIncidents) {
            SimilarityResult sim = evaluateSimilarity(savedReport, candidate);
            if (bestMatch == null || sim.overallConfidence() > bestMatch.overallConfidence()) {
                bestMatch = sim;
                bestCandidateIncident = candidate;
            }
        }

        // If no candidate found, default to CREATE_NEW
        if (bestMatch == null) {
            bestMatch = new SimilarityResult(
                0.0,
                ClusterDecisionType.CREATE_NEW,
                DuplicateClassification.UNRELATED,
                0.0, 0.0, 0.0, 0.0, 0.0,
                List.of("No active candidate incidents found in spatial or category window"),
                "No candidate incidents found -> Created new Master Incident"
            );
        }

        Incident masterIncident;

        if (bestMatch.decision() == ClusterDecisionType.MERGE && bestCandidateIncident != null) {
            // MERGE CASE: Attach report to existing Master Incident
            masterIncident = bestCandidateIncident;
            masterIncident.addReport(savedReport);
            savedReport.setStatus(ReportStatus.LINKED);

            User reporter = resolveReporter(savedReport.getReporter());
            AuditLog mergeAudit = new AuditLog(
                reporter,
                AuditAction.REPORT_LINKED,
                "INCIDENT",
                masterIncident.getId().toString(),
                "Additional citizen report linked to incident",
                "Report ID: " + savedReport.getId() + ", Title: " + savedReport.getTitle()
            );
            auditLogRepository.save(mergeAudit);
        } else {
            // CREATE NEW INCIDENT CASE (or POSSIBLE_MATCH flagged for review)
            masterIncident = new Incident(savedReport.getTitle(), savedReport.getDescription(), savedReport.getCategory(), savedReport.getLocation());
            if (displayIdService != null) {
                masterIncident.setDisplayId(displayIdService.getNextDisplayId());
            }
            masterIncident = incidentRepository.save(masterIncident);
            masterIncident.addReport(savedReport);
            savedReport.setStatus(ReportStatus.LINKED);

            User reporter = resolveReporter(savedReport.getReporter());

            // 1. Persist initial StatusHistory record: previousStatus = null, newStatus = REPORTED
            StatusHistory initialHistory = new StatusHistory(
                masterIncident,
                null,
                IncidentStatus.REPORTED,
                reporter,
                "Initial complaint lodged: " + savedReport.getTitle()
            );
            statusHistoryRepository.save(initialHistory);

            // 2. Persist initial AuditLog entry: action = REPORT_CREATED
            AuditLog initialAudit = new AuditLog(
                reporter,
                AuditAction.REPORT_CREATED,
                "INCIDENT",
                masterIncident.getId().toString(),
                "Initial complaint lodged by citizen",
                "Report ID: " + savedReport.getId() + ", Title: " + savedReport.getTitle()
            );
            auditLogRepository.save(initialAudit);
        }

        // 3. Impact Aggregation & Anti-Inflation Calculation
        List<Report> attachedReports = reportRepository.findByIncidentId(masterIncident.getId());
        IncidentImpactAggregator.AggregatedImpact aggregatedImpact = impactAggregator.aggregateImpact(masterIncident, attachedReports);

        masterIncident.setReportCount(aggregatedImpact.totalReportCount());
        masterIncident.setTotalAffectedPopulation(aggregatedImpact.aggregatedAffectedPopulation());
        masterIncident.setFirstReportedAt(aggregatedImpact.firstReportedAt());
        masterIncident.setLastUpdatedAt(aggregatedImpact.lastReportedAt());

        // 4. Recalculate Priority via Phase 4 Engine
        IncidentPriorityContext priorityContext = impactAggregator.buildPriorityContext(masterIncident, aggregatedImpact);
        PriorityScore newPriorityScore = priorityEngine.calculateScore(priorityContext, Instant.now());

        masterIncident.setCurrentPriorityScore(newPriorityScore.getFinalScore());
        masterIncident.setPriorityLevel(newPriorityScore.getPriorityLevel());

        PriorityAssessment assessment = new PriorityAssessment(
            masterIncident,
            newPriorityScore.getFinalScore(),
            newPriorityScore.getPriorityLevel(),
            newPriorityScore.getSeverityScore(),
            newPriorityScore.getUrgencyScore(),
            newPriorityScore.getPopulationScore(),
            newPriorityScore.getSafetyScore(),
            newPriorityScore.getAgeingScore(),
            newPriorityScore.getCategoryScore(),
            0.0
        );
        masterIncident.addPriorityAssessment(assessment);

        Incident updatedMaster = incidentRepository.save(masterIncident);
        reportRepository.save(savedReport);

        // 5. Dynamic Max-Heap Reprioritization (Phase 4 integration in O(log N) time)
        priorityService.insertOrUpdateIncident(priorityContext, Instant.now());

        // 6. Record & Persist ClusteringDecision Audit Record
        ClusteringDecision decisionEntity = new ClusteringDecision(
            savedReport,
            bestCandidateIncident != null ? bestCandidateIncident : updatedMaster,
            bestMatch.overallConfidence(),
            bestMatch.decision(),
            bestMatch.duplicateClassification(),
            bestMatch.spatialScore(),
            bestMatch.temporalScore(),
            bestMatch.categoryScore(),
            bestMatch.textScore(),
            bestMatch.contextScore(),
            bestMatch.explanationSummary()
        );

        return clusteringDecisionRepository.save(decisionEntity);
    }

    private List<Incident> getCandidateIncidents(Report report) {
        Set<Incident> candidates = new HashSet<>();

        if (report.getCategory() != null) {
            candidates.addAll(incidentRepository.findByCategoryId(report.getCategory().getId()));
        }
        if (report.getLocation() != null) {
            candidates.addAll(incidentRepository.findByLocationId(report.getLocation().getId()));
        }

        // Limit candidates to unresolved/active incidents
        return candidates.stream()
            .filter(inc -> inc.getCurrentStatus() != IncidentStatus.CLOSED && inc.getCurrentStatus() != IncidentStatus.RESOLVED)
            .collect(Collectors.toList());
    }

    private User resolveReporter(User candidateReporter) {
        if (candidateReporter != null) {
            if (candidateReporter.getId() == null) {
                return userRepository.save(candidateReporter);
            }
            return candidateReporter;
        }
        return userRepository.findByEmail("anonymous@campus.edu")
            .orElseGet(() -> {
                User anon = new User("anonymous@campus.edu", "{DISABLED}" + UUID.randomUUID(), "Anonymous Reporter", Role.ROLE_USER);
                anon.setActive(false);
                return userRepository.save(anon);
            });
    }
}
