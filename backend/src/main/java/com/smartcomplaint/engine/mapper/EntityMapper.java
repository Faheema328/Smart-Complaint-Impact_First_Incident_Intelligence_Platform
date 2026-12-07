package com.smartcomplaint.engine.mapper;

import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.model.entity.*;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Component
public class EntityMapper {

    public CategoryResponse toCategoryResponse(Category category) {
        if (category == null) return null;
        return new CategoryResponse(
            category.getId(),
            category.getCode(),
            category.getName(),
            category.getDescription(),
            category.getDefaultSeverityWeight()
        );
    }

    public LocationResponse toLocationResponse(Location location) {
        if (location == null) return null;
        return new LocationResponse(
            location.getId(),
            location.getCode(),
            location.getName(),
            location.getBuilding(),
            location.getBlock(),
            location.getFloor()
        );
    }

    public UserSummaryResponse toUserSummaryResponse(User user) {
        if (user == null) return null;
        return new UserSummaryResponse(
            user.getId(),
            user.getEmail(),
            user.getFullName(),
            user.getRole()
        );
    }

    public ReportResponse toReportResponse(Report report) {
        if (report == null) return null;
        ReportResponse reportResponse = new ReportResponse(
            report.getId(),
            report.getTitle(),
            report.getDescription(),
            toCategoryResponse(report.getCategory()),
            toLocationResponse(report.getLocation()),
            report.getEstimatedAffectedPeople(),
            report.isSafetyHazard(),
            report.getUserReportedSeverity(),
            report.getUserReportedUrgency(),
            report.getStatus(),
            report.getFingerprint(),
            toUserSummaryResponse(report.getReporter()),
            report.getIncident() != null ? report.getIncident().getId() : null,
            report.getCreatedAt(),
            report.getUpdatedAt()
        );
        if (report.getIncident() != null) {
            Incident linkedIncident = report.getIncident();
            reportResponse.setIncidentDisplayId(linkedIncident.getDisplayId());
            reportResponse.setIncidentStatus(linkedIncident.getCurrentStatus());
            reportResponse.setPriorityScore(linkedIncident.getCurrentPriorityScore());
            reportResponse.setPriorityLevel(linkedIncident.getPriorityLevel());
        }
        return reportResponse;
    }

    public IncidentSummaryResponse toIncidentSummaryResponse(Incident incident) {
        if (incident == null) return null;

        UserSummaryResponse citizenSummary = null;
        try {
            if (incident.getReports() != null && !incident.getReports().isEmpty()) {
                Report firstReport = incident.getReports().get(0);
                if (firstReport != null && firstReport.getReporter() != null) {
                    citizenSummary = toUserSummaryResponse(firstReport.getReporter());
                }
            }
        } catch (Exception ignored) {
            // Safe fallback if collection is outside active persistence context
        }

        IncidentSummaryResponse response = new IncidentSummaryResponse(
            incident.getId(),
            incident.getTitle(),
            incident.getDescription(),
            incident.getCurrentStatus(),
            incident.getPriorityLevel(),
            incident.getCurrentPriorityScore(),
            incident.getReportCount(),
            incident.getTotalAffectedPopulation(),
            toLocationResponse(incident.getLocation()),
            toCategoryResponse(incident.getCategory()),
            toUserSummaryResponse(incident.getAssignedUser()),
            incident.getFirstReportedAt(),
            incident.getLastUpdatedAt(),
            incident.getCreatedAt()
        );
        response.setDisplayId(incident.getDisplayId());
        response.setCitizen(citizenSummary);
        return response;
    }

    public ClusteringDecisionResponse toClusteringDecisionResponse(ClusteringDecision decision) {
        if (decision == null) return null;

        Map<String, Double> signals = new HashMap<>();
        signals.put("spatial", decision.getSpatialScore());
        signals.put("temporal", decision.getTemporalScore());
        signals.put("category", decision.getCategoryScore());
        signals.put("text", decision.getTextScore());
        signals.put("context", decision.getContextScore());

        return new ClusteringDecisionResponse(
            decision.getId(),
            decision.getCandidateReport() != null ? decision.getCandidateReport().getId() : null,
            decision.getCandidateIncident() != null ? decision.getCandidateIncident().getId() : null,
            decision.getOverallConfidence(),
            decision.getDecision(),
            decision.getDuplicateClassification(),
            decision.getSpatialScore(),
            decision.getTemporalScore(),
            decision.getCategoryScore(),
            decision.getTextScore(),
            decision.getContextScore(),
            signals,
            decision.getExplanation(),
            decision.getAlgorithmVersion(),
            decision.getCreatedAt()
        );
    }

    public PriorityBreakdownResponse toPriorityBreakdownResponse(PriorityAssessment assessment) {
        if (assessment == null) return null;

        Map<String, Double> components = new HashMap<>();
        components.put("severity", assessment.getSeverityComponent());
        components.put("urgency", assessment.getUrgencyComponent());
        components.put("population", assessment.getPopulationComponent());
        components.put("safety", assessment.getSafetyComponent());
        components.put("ageing", assessment.getAgeingComponent());
        components.put("category", assessment.getCategoryComponent());

        return new PriorityBreakdownResponse(
            assessment.getIncident() != null ? assessment.getIncident().getId() : null,
            assessment.getOverallScore(),
            assessment.getPriorityLevel(),
            assessment.getSeverityComponent(),
            assessment.getUrgencyComponent(),
            assessment.getPopulationComponent(),
            assessment.getSafetyComponent(),
            assessment.getAgeingComponent(),
            assessment.getCategoryComponent(),
            components,
            assessment.getEvaluatedAt(),
            assessment.getCalculationVersion()
        );
    }

    public PriorityBreakdownResponse toPriorityBreakdownResponse(Incident incident, PriorityScore score) {
        if (score == null) return null;

        Map<String, Double> components = new HashMap<>();
        components.put("severity", score.getSeverityScore());
        components.put("urgency", score.getUrgencyScore());
        components.put("population", score.getPopulationScore());
        components.put("safety", score.getSafetyScore());
        components.put("ageing", score.getAgeingScore());
        components.put("category", score.getCategoryScore());

        return new PriorityBreakdownResponse(
            incident != null ? incident.getId() : null,
            score.getFinalScore(),
            score.getPriorityLevel(),
            score.getSeverityScore(),
            score.getUrgencyScore(),
            score.getPopulationScore(),
            score.getSafetyScore(),
            score.getAgeingScore(),
            score.getCategoryScore(),
            components,
            score.getCalculatedAt(),
            score.getScoringVersion()
        );
    }

    public HeapQueueNodeResponse toHeapQueueNodeResponse(int rank, HeapSnapshot.HeapNodeView node, Incident incident) {
        if (node == null) return null;

        String title = incident != null ? incident.getTitle() : "Incident #" + node.incidentId().toString().substring(0, 8);
        String categoryName = (incident != null && incident.getCategory() != null) ? incident.getCategory().getName() : "General";
        String locationName = (incident != null && incident.getLocation() != null) ? incident.getLocation().getName() : "Campus";
        int reportCount = incident != null ? incident.getReportCount() : 1;

        HeapQueueNodeResponse response = new HeapQueueNodeResponse(
            rank,
            node.arrayIndex(),
            node.incidentId(),
            title,
            categoryName,
            locationName,
            node.finalScore(),
            node.priorityLevel(),
            node.safetyHazard(),
            node.userReportedSeverity(),
            reportCount,
            node.createdAt()
        );
        if (incident != null) {
            response.setDisplayId(incident.getDisplayId());
        }
        return response;
    }

    public AssignmentResponse toAssignmentResponse(Assignment assignment) {
        if (assignment == null) return null;
        return new AssignmentResponse(
            assignment.getId(),
            assignment.getIncident() != null ? assignment.getIncident().getId() : null,
            toUserSummaryResponse(assignment.getAssignee()),
            assignment.getStatus(),
            assignment.getNotes(),
            assignment.getProofImageUrl(),
            assignment.getAssignedAt(),
            assignment.getResolvedAt()
        );
    }

    public StatusHistoryResponse toStatusHistoryResponse(StatusHistory history) {
        if (history == null) return null;
        return new StatusHistoryResponse(
            history.getId(),
            history.getIncident() != null ? history.getIncident().getId() : null,
            history.getPreviousStatus(),
            history.getNewStatus(),
            toUserSummaryResponse(history.getChangedBy()),
            history.getReason(),
            history.getCreatedAt()
        );
    }

    public ResolutionRecordResponse toResolutionRecordResponse(ResolutionRecord record) {
        if (record == null) return null;
        return new ResolutionRecordResponse(
            record.getId(),
            record.getIncident() != null ? record.getIncident().getId() : null,
            toUserSummaryResponse(record.getResolvedBy()),
            record.getResolutionSummary(),
            record.getRootCause(),
            record.getProofImageUrl(),
            record.getResolvedAt()
        );
    }

    public AuditLogResponse toAuditLogResponse(AuditLog log) {
        if (log == null) return null;
        return new AuditLogResponse(
            log.getId(),
            toUserSummaryResponse(log.getActor()),
            log.getAction(),
            log.getEntityType(),
            log.getEntityId(),
            log.getReason(),
            log.getMetadata(),
            log.getCreatedAt()
        );
    }
}
