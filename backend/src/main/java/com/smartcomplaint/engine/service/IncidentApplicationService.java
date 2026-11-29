package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.repository.*;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class IncidentApplicationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
        "currentPriorityScore", "createdAt", "reportCount", "totalAffectedPopulation", "title"
    );

    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final PriorityAssessmentRepository priorityAssessmentRepository;
    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final AssignmentRepository assignmentRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final ResolutionRecordRepository resolutionRecordRepository;
    private final AuditLogRepository auditLogRepository;
    private final IncidentPriorityService priorityService;
    private final EntityMapper mapper;
    private final com.smartcomplaint.engine.security.CurrentUserService currentUserService;

    public IncidentApplicationService(IncidentRepository incidentRepository,
                                      ReportRepository reportRepository,
                                      PriorityAssessmentRepository priorityAssessmentRepository,
                                      ClusteringDecisionRepository clusteringDecisionRepository,
                                      AssignmentRepository assignmentRepository,
                                      StatusHistoryRepository statusHistoryRepository,
                                      ResolutionRecordRepository resolutionRecordRepository,
                                      AuditLogRepository auditLogRepository,
                                      IncidentPriorityService priorityService,
                                      EntityMapper mapper,
                                      com.smartcomplaint.engine.security.CurrentUserService currentUserService) {
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.priorityAssessmentRepository = priorityAssessmentRepository;
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.assignmentRepository = assignmentRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.resolutionRecordRepository = resolutionRecordRepository;
        this.auditLogRepository = auditLogRepository;
        this.priorityService = priorityService;
        this.mapper = mapper;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public IncidentSummaryResponse getIncidentById(UUID id) {
        Incident incident = incidentRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Incident not found with ID: " + id));

        List<Report> reports = reportRepository.findByIncidentId(id);

        // Security: Citizens can only inspect incidents they personally reported
        com.smartcomplaint.engine.model.entity.User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER) {
            boolean isReporter = reports.stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new org.springframework.security.access.AccessDeniedException("Access denied: Citizens may only view incidents they reported");
            }
        }

        IncidentSummaryResponse summary = mapper.toIncidentSummaryResponse(incident);
        if (summary.getCitizen() == null) {
            if (!reports.isEmpty() && reports.get(0).getReporter() != null) {
                summary.setCitizen(mapper.toUserSummaryResponse(reports.get(0).getReporter()));
            }
        }
        return summary;
    }

    @Transactional(readOnly = true)
    public IncidentDetailResponse getIncidentDetail(UUID id) {
        Incident incident = incidentRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Incident not found with ID: " + id));

        List<Report> reports = reportRepository.findByIncidentId(id);

        // Security: Citizens can only inspect detail of incidents they personally reported
        com.smartcomplaint.engine.model.entity.User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER) {
            boolean isReporter = reports.stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new org.springframework.security.access.AccessDeniedException("Access denied: Citizens may only view incidents they reported");
            }
        }

        List<ReportResponse> reportResponses = reports.stream()
            .map(mapper::toReportResponse)
            .collect(Collectors.toList());

        List<PriorityAssessment> assessments = priorityAssessmentRepository.findByIncidentIdOrderByEvaluatedAtDesc(id);
        List<PriorityBreakdownResponse> priorityHistory = assessments.stream()
            .map(mapper::toPriorityBreakdownResponse)
            .collect(Collectors.toList());

        PriorityBreakdownResponse currentPriority = priorityHistory.isEmpty() ?
            new PriorityBreakdownResponse(
                incident.getId(), incident.getCurrentPriorityScore(), incident.getPriorityLevel(),
                50.0, 50.0, 50.0, 50.0, 0.0, 50.0, Map.of(), java.time.Instant.now(), "1.0-ENGINE"
            ) : priorityHistory.get(0);

        List<ClusteringDecision> clusteringDecisions = clusteringDecisionRepository.findByCandidateIncidentId(id);
        ClusteringDecisionResponse latestClustering = clusteringDecisions.isEmpty() ? null :
            mapper.toClusteringDecisionResponse(clusteringDecisions.get(clusteringDecisions.size() - 1));

        List<AssignmentResponse> assignments = assignmentRepository.findByIncidentIdOrderByAssignedAtDesc(id).stream()
            .map(mapper::toAssignmentResponse).collect(Collectors.toList());

        List<StatusHistoryResponse> statusHistory = statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(id).stream()
            .map(mapper::toStatusHistoryResponse).collect(Collectors.toList());

        ResolutionRecordResponse resolutionRecord = resolutionRecordRepository.findByIncidentId(id)
            .map(mapper::toResolutionRecordResponse).orElse(null);

        List<AuditLogResponse> auditLogs = auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", id.toString()).stream()
            .map(mapper::toAuditLogResponse).collect(Collectors.toList());

        IncidentSummaryResponse incidentSummary = mapper.toIncidentSummaryResponse(incident);
        if (incidentSummary.getCitizen() == null && !reportResponses.isEmpty() && reportResponses.get(0).getReporter() != null) {
            incidentSummary.setCitizen(reportResponses.get(0).getReporter());
        }

        IncidentDetailResponse response = new IncidentDetailResponse(
            incidentSummary,
            reportResponses,
            currentPriority,
            latestClustering,
            priorityHistory
        );
        response.setAssignments(assignments);
        response.setStatusHistory(statusHistory);
        response.setResolutionRecord(resolutionRecord);
        response.setAuditLogs(auditLogs);

        return response;
    }

    @Transactional(readOnly = true)
    public Page<IncidentSummaryResponse> getIncidents(Pageable pageable, IncidentStatus status, PriorityLevel priorityLevel, UUID categoryId, UUID locationId) {
        // Validate Sort Properties
        for (Sort.Order order : pageable.getSort()) {
            if (!ALLOWED_SORT_FIELDS.contains(order.getProperty())) {
                throw new InvalidRequestException("Invalid sort property: " + order.getProperty() + ". Allowed sort fields: " + ALLOWED_SORT_FIELDS);
            }
        }

        List<Incident> incidents;
        if (status != null) {
            incidents = incidentRepository.findByCurrentStatus(status);
        } else if (priorityLevel != null) {
            incidents = incidentRepository.findByPriorityLevel(priorityLevel);
        } else if (categoryId != null) {
            incidents = incidentRepository.findByCategoryId(categoryId);
        } else if (locationId != null) {
            incidents = incidentRepository.findByLocationId(locationId);
        } else {
            incidents = incidentRepository.findAllByOrderByCurrentPriorityScoreDesc();
        }

        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), incidents.size());

        List<IncidentSummaryResponse> pageContent = new ArrayList<>();
        if (start <= incidents.size()) {
            for (Incident inc : incidents.subList(start, end)) {
                IncidentSummaryResponse summary = mapper.toIncidentSummaryResponse(inc);
                if (summary.getCitizen() == null) {
                    List<Report> reps = reportRepository.findByIncidentId(inc.getId());
                    if (!reps.isEmpty() && reps.get(0).getReporter() != null) {
                        summary.setCitizen(mapper.toUserSummaryResponse(reps.get(0).getReporter()));
                    }
                }
                pageContent.add(summary);
            }
        }

        return new PageImpl<>(pageContent, pageable, incidents.size());
    }

    /**
     * Reads real-time array state from Phase 4 IncidentMaxHeap snapshot.
     */
    @Transactional(readOnly = true)
    public List<HeapQueueNodeResponse> getIncidentPriorityQueue(int limit) {
        HeapSnapshot snapshot = priorityService.getHeapSnapshot();
        List<HeapSnapshot.HeapNodeView> nodes = snapshot.getNodes();

        int fetchLimit = limit > 0 ? Math.min(limit, nodes.size()) : nodes.size();
        List<HeapQueueNodeResponse> queue = new ArrayList<>();

        for (int i = 0; i < fetchLimit; i++) {
            HeapSnapshot.HeapNodeView node = nodes.get(i);
            Incident incident = incidentRepository.findById(node.incidentId()).orElse(null);
            queue.add(mapper.toHeapQueueNodeResponse(i + 1, node, incident));
        }

        return queue;
    }
}
