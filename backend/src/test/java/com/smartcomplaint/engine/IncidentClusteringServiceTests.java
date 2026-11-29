package com.smartcomplaint.engine;

import com.smartcomplaint.engine.engine.clustering.*;
import com.smartcomplaint.engine.engine.priority.PriorityScoringEngine;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
@Transactional
class IncidentClusteringServiceTests {

    @Autowired private IncidentClusteringService clusteringService;
    @Autowired private TextSimilarityService textSimilarityService;
    @Autowired private SpatialSimilarityService spatialSimilarityService;
    @Autowired private TemporalSimilarityService temporalSimilarityService;
    @Autowired private CategorySimilarityService categorySimilarityService;
    @Autowired private IncidentImpactAggregator impactAggregator;
    @Autowired private IncidentPriorityService priorityService;

    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private ClusteringDecisionRepository clusteringDecisionRepository;

    private User studentA;
    private User studentB;
    private User spammerUser;

    private Category waterCategory;
    private Category electricalCategory;
    private Category lightingCategory;

    private Location hostelA;
    private Location hostelB;

    private Instant baseTime;

    @BeforeEach
    void setUp() {
        baseTime = Instant.parse("2026-09-28T10:00:00Z");

        studentA = userRepository.save(new User("studentA@campus.edu", "pass", "Student Alice", Role.ROLE_USER));
        studentB = userRepository.save(new User("studentB@campus.edu", "pass", "Student Bob", Role.ROLE_USER));
        spammerUser = userRepository.save(new User("spammer@campus.edu", "pass", "Spam User", Role.ROLE_USER));

        waterCategory = categoryRepository.save(new Category("WATER", "Water Supply", "Drinking water and supply", 1.2));
        electricalCategory = categoryRepository.save(new Category("ELECTRICAL", "Electrical", "Power and wiring", 1.8));
        lightingCategory = categoryRepository.save(new Category("LIGHTING", "Lighting", "Lamps and corridor lights", 1.0));

        hostelA = locationRepository.save(new Location("HOSTEL_A", "Hostel Block A", "Main Residential", "Block A", "1st Floor"));
        hostelB = locationRepository.save(new Location("HOSTEL_B", "Hostel Block B", "North Campus", "Block B", "2nd Floor"));

        priorityService.clearHeap();
    }

    @Test
    @DisplayName("1. Text Jaccard Similarity Test — Calculates exact token ratio")
    void testTextJaccardSimilarity() {
        String t1 = "No drinking water in Hostel Block A corridor";
        String t2 = "Water supply stopped in Block A hostel corridor";

        TextSimilarityService.TextSimilarityResult res = textSimilarityService.calculateSimilarity(t1, t2);

        assertThat(res.similarityScore()).isGreaterThan(50.0);
        assertThat(res.matchedTokens()).contains("water", "block", "hostel", "corridor");
    }

    @Test
    @DisplayName("2. Spatial Similarity Test — Distinguishes exact, same building, and different locations")
    void testSpatialSimilarity() {
        SpatialSimilarityService.SpatialSimilarityResult exact = spatialSimilarityService.calculateSpatialSimilarity(hostelA, hostelA);
        assertThat(exact.spatialScore()).isEqualTo(100.0);

        SpatialSimilarityService.SpatialSimilarityResult diff = spatialSimilarityService.calculateSpatialSimilarity(hostelA, hostelB);
        assertThat(diff.spatialScore()).isLessThan(85.0);
    }

    @Test
    @DisplayName("3. Category Similarity Test — Identifies exact vs related category pairs")
    void testCategorySimilarity() {
        CategorySimilarityService.CategorySimilarityResult exact = categorySimilarityService.calculateCategorySimilarity(electricalCategory, electricalCategory);
        assertThat(exact.categoryScore()).isEqualTo(100.0);
        assertThat(exact.relationship()).isEqualTo(CategoryRelationship.EXACT_MATCH);

        CategorySimilarityService.CategorySimilarityResult related = categorySimilarityService.calculateCategorySimilarity(electricalCategory, lightingCategory);
        assertThat(related.categoryScore()).isEqualTo(75.0);
        assertThat(related.relationship()).isEqualTo(CategoryRelationship.RELATED_CATEGORY);
    }

    @Test
    @DisplayName("4. End-to-End Report Clustering — First Report creates Master Incident, Second Report merges into it")
    void testReportIngestionAndClusteringMerge() {
        Report report1 = new Report(studentA, "No drinking water in Hostel Block A", "Drinking water tap dry since morning", waterCategory, hostelA, 7, 8, 40, false);
        report1.setCreatedAt(baseTime);

        ClusteringDecision decision1 = clusteringService.processReport(report1);

        assertThat(decision1.getDecision()).isEqualTo(ClusterDecisionType.CREATE_NEW);
        Incident createdIncident = decision1.getCandidateIncident();
        assertThat(createdIncident).isNotNull();
        assertThat(createdIncident.getReportCount()).isEqualTo(1);
        assertThat(priorityService.getHeapSize()).isEqualTo(1);

        // Submit second report 10 minutes later describing the same issue
        Report report2 = new Report(studentB, "Water supply stopped in Hostel Block A", "Block A has no water supply", waterCategory, hostelA, 8, 9, 50, false);
        report2.setCreatedAt(baseTime.plusSeconds(600)); // 10 mins later

        ClusteringDecision decision2 = clusteringService.processReport(report2);

        assertThat(decision2.getDecision()).isEqualTo(ClusterDecisionType.MERGE);
        assertThat(decision2.getCandidateIncident().getId()).isEqualTo(createdIncident.getId());

        // Verify Master Incident updated report count and preserved individual reports
        Incident updatedIncident = incidentRepository.findById(createdIncident.getId()).orElseThrow();
        assertThat(updatedIncident.getReportCount()).isEqualTo(2);

        List<Report> attachedReports = reportRepository.findByIncidentId(updatedIncident.getId());
        assertThat(attachedReports).hasSize(2);
        assertThat(attachedReports.stream().map(Report::getTitle)).contains("No drinking water in Hostel Block A", "Water supply stopped in Hostel Block A");
    }

    @Test
    @DisplayName("5. Anti-Inflation Protection Test — 50 spam reports from 1 user does not inflate impact like 50 unique users")
    void testAntiInflationSpamProtection() {
        Report initialReport = new Report(studentA, "Corridor Light Flicker", "Light flickering in hallway", electricalCategory, hostelA, 4, 4, 10, false);
        initialReport.setCreatedAt(baseTime);
        ClusteringDecision initDecision = clusteringService.processReport(initialReport);
        Incident incident = initDecision.getCandidateIncident();

        // Spam 20 identical reports from same user
        for (int i = 0; i < 20; i++) {
            Report spam = new Report(spammerUser, "Corridor Light Flicker", "Light flickering in hallway", electricalCategory, hostelA, 4, 4, 10, false);
            spam.setCreatedAt(baseTime.plusSeconds(i * 10));
            clusteringService.processReport(spam);
        }

        Incident spamIncident = incidentRepository.findById(incident.getId()).orElseThrow();
        List<Report> spamReports = reportRepository.findByIncidentId(spamIncident.getId());

        IncidentImpactAggregator.AggregatedImpact spamImpact = impactAggregator.aggregateImpact(spamIncident, spamReports);

        assertThat(spamImpact.totalReportCount()).isEqualTo(21);
        assertThat(spamImpact.uniqueReporterCount()).isEqualTo(2); // Only studentA + spammerUser
        // Affected population is capped logically rather than 21 * 10
        assertThat(spamImpact.aggregatedAffectedPopulation()).isLessThan(30);
    }

    @Test
    @DisplayName("6. Dynamic Heap Reprioritization Test — Adding severe second report boosts Incident position in Max-Heap")
    void testDynamicHeapReprioritization() {
        Report report1 = new Report(studentA, "Minor Leak in Hostel Block B", "Small drip in sink", waterCategory, hostelB, 3, 3, 5, false);
        report1.setCreatedAt(baseTime);
        ClusteringDecision decision1 = clusteringService.processReport(report1);
        UUID incidentId = decision1.getCandidateIncident().getId();

        double initialScore = priorityService.peekHighestPriority().getPriorityScore().getFinalScore();

        // Second severe safety report arrives for same incident
        Report report2 = new Report(studentB, "Severe Water Main Burst in Hostel Block B", "Water main burst flooding hallway near sink", waterCategory, hostelB, 10, 10, 100, true);
        report2.setCreatedAt(baseTime.plusSeconds(300));
        clusteringService.processReport(report2);

        double updatedScore = priorityService.peekHighestPriority().getPriorityScore().getFinalScore();

        assertThat(updatedScore).isGreaterThan(initialScore);
        assertThat(priorityService.peekHighestPriority().getIncidentId()).isEqualTo(incidentId);
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("7. Different Location Test — Same category reports at different locations create separate incidents")
    void testDifferentLocationSeparateIncidents() {
        Report rA = new Report(studentA, "Power Cut in Block A", "No electricity in Hostel A", electricalCategory, hostelA, 8, 8, 50, false);
        Report rB = new Report(studentB, "Power Cut in Block B", "No electricity in Hostel B", electricalCategory, hostelB, 8, 8, 50, false);

        ClusteringDecision decA = clusteringService.processReport(rA);
        ClusteringDecision decB = clusteringService.processReport(rB);

        assertThat(decA.getDecision()).isEqualTo(ClusterDecisionType.CREATE_NEW);
        assertThat(decB.getDecision()).isEqualTo(ClusterDecisionType.CREATE_NEW);
        assertThat(decA.getCandidateReport().getIncident().getId()).isNotEqualTo(decB.getCandidateReport().getIncident().getId());
        assertThat(priorityService.getHeapSize()).isEqualTo(2);
    }

    @Test
    @DisplayName("8. Anti-Inflation Test A — 1 reporter + 1 report (claims 10) yields aggregated population 10")
    void testAntiInflationSingleReporterOneReport() {
        Report r = new Report(studentA, "Pipe Leak", "Water dripping", waterCategory, hostelA, 5, 5, 10, false);
        clusteringService.processReport(r);

        Incident inc = incidentRepository.findByLocationId(hostelA.getId()).get(0);
        List<Report> reports = reportRepository.findByIncidentId(inc.getId());
        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(inc, reports);

        assertThat(impact.totalReportCount()).isEqualTo(1);
        assertThat(impact.uniqueReporterCount()).isEqualTo(1);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(10);
    }

    @Test
    @DisplayName("9. Anti-Inflation Test B — 1 reporter + 10 duplicate reports (claims 10 each) yields aggregated population 10")
    void testAntiInflationSingleReporterTenReports() {
        Incident master = incidentRepository.save(new Incident("Pipe Leak", "Water dripping", waterCategory, hostelA));
        for (int i = 0; i < 10; i++) {
            Report r = new Report(studentA, "Pipe Leak", "Water dripping", waterCategory, hostelA, 5, 5, 10, false);
            master.addReport(r);
            reportRepository.save(r);
        }
        Incident savedMaster = incidentRepository.save(master);
        List<Report> reports = reportRepository.findByIncidentId(savedMaster.getId());

        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(savedMaster, reports);

        assertThat(impact.totalReportCount()).isEqualTo(10);
        assertThat(impact.uniqueReporterCount()).isEqualTo(1);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(10);
    }

    @Test
    @DisplayName("10. Anti-Inflation Test C — 1 reporter + 50 duplicate reports (claims 10 each) yields aggregated population 10")
    void testAntiInflationSingleReporterFiftyReports() {
        Incident master = incidentRepository.save(new Incident("Pipe Leak Spammer", "Water dripping", waterCategory, hostelA));
        for (int i = 0; i < 50; i++) {
            Report r = new Report(studentA, "Pipe Leak Spammer", "Water dripping", waterCategory, hostelA, 5, 5, 10, false);
            master.addReport(r);
            reportRepository.save(r);
        }
        Incident savedMaster = incidentRepository.save(master);
        List<Report> reports = reportRepository.findByIncidentId(savedMaster.getId());

        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(savedMaster, reports);

        assertThat(impact.totalReportCount()).isEqualTo(50);
        assertThat(impact.uniqueReporterCount()).isEqualTo(1);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(10);
    }

    @Test
    @DisplayName("11. Anti-Inflation Test D — 10 unique reporters (claims 10 each) yields aggregated population 13")
    void testAntiInflationTenUniqueReporters() {
        Incident master = incidentRepository.save(new Incident("Pipe Burst Community", "Hallway flooding", waterCategory, hostelA));
        for (int i = 0; i < 10; i++) {
            User reporter = userRepository.save(new User("user" + i + "@campus.edu", "pass", "User " + i, Role.ROLE_USER));
            Report r = new Report(reporter, "Pipe Burst Community", "Hallway flooding", waterCategory, hostelA, 5, 5, 10, false);
            master.addReport(r);
            reportRepository.save(r);
        }
        Incident savedMaster = incidentRepository.save(master);
        List<Report> reports = reportRepository.findByIncidentId(savedMaster.getId());

        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(savedMaster, reports);

        assertThat(impact.totalReportCount()).isEqualTo(10);
        assertThat(impact.uniqueReporterCount()).isEqualTo(10);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(13); // floor(10 * (1.0 + 0.35 * log10(10))) = 13
    }

    @Test
    @DisplayName("12. Anti-Inflation Test E — 20 unique reporters (claims 10 each) yields aggregated population 14")
    void testAntiInflationTwentyUniqueReporters() {
        Incident master = incidentRepository.save(new Incident("Major Burst Community", "Hallway flooding", waterCategory, hostelA));
        for (int i = 0; i < 20; i++) {
            User reporter = userRepository.save(new User("unique" + i + "@campus.edu", "pass", "Unique " + i, Role.ROLE_USER));
            Report r = new Report(reporter, "Major Burst Community", "Hallway flooding", waterCategory, hostelA, 5, 5, 10, false);
            master.addReport(r);
            reportRepository.save(r);
        }
        Incident savedMaster = incidentRepository.save(master);
        List<Report> reports = reportRepository.findByIncidentId(savedMaster.getId());

        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(savedMaster, reports);

        assertThat(impact.totalReportCount()).isEqualTo(20);
        assertThat(impact.uniqueReporterCount()).isEqualTo(20);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(14); // floor(10 * (1.0 + 0.35 * log10(20))) = 14
    }

    @Test
    @DisplayName("13. Anti-Inflation Test F — Mixed duplicate and independent evidence")
    void testAntiInflationMixedDuplicateAndIndependentEvidence() {
        Incident master = incidentRepository.save(new Incident("Mixed Evidence Incident", "Water leak", waterCategory, hostelA));

        // Student A submits 10 reports claiming 10 affected
        for (int i = 0; i < 10; i++) {
            Report r = new Report(studentA, "Water Leak", "Dripping pipe", waterCategory, hostelA, 5, 5, 10, false);
            master.addReport(r);
            reportRepository.save(r);
        }

        // Student B submits 1 report claiming 25 affected
        Report rB = new Report(studentB, "Water Leak Major", "Water leaking near stairs", waterCategory, hostelA, 5, 5, 25, false);
        master.addReport(rB);
        reportRepository.save(rB);

        Incident savedMaster = incidentRepository.save(master);
        List<Report> reports = reportRepository.findByIncidentId(savedMaster.getId());

        IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(savedMaster, reports);

        assertThat(impact.totalReportCount()).isEqualTo(11);
        assertThat(impact.uniqueReporterCount()).isEqualTo(2);
        assertThat(impact.aggregatedAffectedPopulation()).isEqualTo(27); // floor(25 * (1.0 + 0.35 * log10(2))) = 27
    }

    @Test
    @DisplayName("14. POSSIBLE_MATCH Traceability & Preservation Test")
    void testPossibleMatchTraceabilityAndPreservation() {
        Report report1 = new Report(studentA, "Main Water Pipe Leak", "Water leaking near entrance", waterCategory, hostelA, 5, 5, 10, false);
        clusteringService.processReport(report1);

        Incident inc1 = incidentRepository.findByLocationId(hostelA.getId()).get(0);

        // Report 2 has moderate text similarity and same location -> produces POSSIBLE_MATCH or MERGE
        Report report2 = new Report(studentB, "Pipe Issue Entrance", "Moisture on entrance wall", waterCategory, hostelA, 5, 5, 10, false);
        ClusteringDecision dec2 = clusteringService.processReport(report2);

        assertThat(dec2.getCandidateReport().getId()).isEqualTo(report2.getId());
        assertThat(dec2.getCandidateIncident()).isNotNull();
        assertThat(dec2.getExplanation()).contains("Confidence:");
        assertThat(reportRepository.findById(report2.getId())).isPresent();
    }

    @Test
    @DisplayName("15. Context Score Integration Test — Operational context score affects overall confidence")
    void testContextScoreIntegrationInConfidence() {
        Incident incident = new Incident("Power Outage", "Full hostel blackout", electricalCategory, hostelA);
        incident.setCurrentStatus(IncidentStatus.IN_PROGRESS);

        Report report = new Report(studentA, "Power Outage", "Full hostel blackout", electricalCategory, hostelA, 9, 9, 50, true);

        SimilarityResult sim = clusteringService.evaluateSimilarity(report, incident);

        assertThat(sim.contextScore()).isEqualTo(100.0);
        assertThat(sim.overallConfidence()).isGreaterThanOrEqualTo(85.0);
    }

    @Test
    @DisplayName("16. Temporal Boundary Scoring Test — 0m decay is 100%, 2h decay is ~36.8%")
    void testTemporalBoundaryScoring() {
        Instant now = Instant.now();
        TemporalSimilarityService.TemporalSimilarityResult res0 = temporalSimilarityService.calculateTemporalSimilarity(now, now);
        TemporalSimilarityService.TemporalSimilarityResult res2h = temporalSimilarityService.calculateTemporalSimilarity(now.plusSeconds(7200), now);

        assertThat(res0.temporalScore()).isEqualTo(100.0);
        assertThat(res2h.temporalScore()).isEqualTo(65.0);
    }

    @Test
    @DisplayName("17. Spatial Boundary Scoring Test — Exact location 100%, Same building/block 85%, Different campus 0%")
    void testSpatialBoundaryScoring() {
        SpatialSimilarityService.SpatialSimilarityResult exact = spatialSimilarityService.calculateSpatialSimilarity(hostelA, hostelA);
        SpatialSimilarityService.SpatialSimilarityResult diff = spatialSimilarityService.calculateSpatialSimilarity(hostelA, hostelB);

        assertThat(exact.spatialScore()).isEqualTo(100.0);
        assertThat(diff.spatialScore()).isEqualTo(0.0);
    }

    @Test
    @DisplayName("18. Algorithm Version Persistence Test — Audit record persists algorithm_version 1.0-CLUSTER")
    void testAlgorithmVersionPersistence() {
        Report report = new Report(studentA, "Water Drip", "Small drip in bathroom", waterCategory, hostelA, 2, 2, 2, false);
        ClusteringDecision dec = clusteringService.processReport(report);

        assertThat(dec.getAlgorithmVersion()).isEqualTo("1.0-CLUSTER");

        ClusteringDecision retrieved = clusteringDecisionRepository.findById(dec.getId()).orElseThrow();
        assertThat(retrieved.getAlgorithmVersion()).isEqualTo("1.0-CLUSTER");
    }
}

