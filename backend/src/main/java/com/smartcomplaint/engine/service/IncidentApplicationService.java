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
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class IncidentApplicationService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "currentPriorityScore", "createdAt", "lastUpdatedAt", "firstReportedAt",
            "reportCount", "totalAffectedPopulation", "title", "currentStatus", "priorityLevel");
    private static final Pattern PRIVATE_STORAGE_URL_PATTERN = Pattern.compile(
            "(/storage/v1/s3|\\.storage\\.supabase\\.co|s3://|file://)",
            Pattern.CASE_INSENSITIVE);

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

        User currentUser = currentUserService.getCurrentUser().orElse(null);
        boolean isCitizen = isCitizenUser(currentUser);
        if (isCitizen && !isReporterOnIncident(currentUser, reports)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Access denied: Citizens may only view incidents they reported");
        }

        IncidentSummaryResponse summary = mapper.toIncidentSummaryResponse(incident);
        if (isCitizen) {
            summary.setCitizen(mapper.toUserSummaryResponse(currentUser));
        } else if (summary.getCitizen() == null) {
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

        User currentUser = currentUserService.getCurrentUser().orElse(null);
        boolean isCitizen = isCitizenUser(currentUser);
        if (isCitizen && !isReporterOnIncident(currentUser, reports)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Access denied: Citizens may only view incidents they reported");
        }

        List<ReportResponse> reportResponses = reports.stream()
                .filter(r -> !isCitizen
                        || (r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId())))
                .map(mapper::toReportResponse)
                .collect(Collectors.toList());

        List<PriorityAssessment> assessments = priorityAssessmentRepository.findByIncidentIdOrderByEvaluatedAtDesc(id);
        List<PriorityBreakdownResponse> priorityHistory = assessments.stream()
                .map(mapper::toPriorityBreakdownResponse)
                .collect(Collectors.toList());

        PriorityBreakdownResponse currentPriority = priorityHistory.isEmpty() ? new PriorityBreakdownResponse(
                incident.getId(), incident.getCurrentPriorityScore(), incident.getPriorityLevel(),
                50.0, 50.0, 50.0, 50.0, 0.0, 50.0, Map.of(), java.time.Instant.now(), "1.0-ENGINE")
                : priorityHistory.get(0);

        ClusteringDecisionResponse latestClustering = null;
        List<AssignmentResponse> assignments = Collections.emptyList();
        List<AuditLogResponse> auditLogs = Collections.emptyList();

        if (!isCitizen) {
            List<ClusteringDecision> clusteringDecisions = clusteringDecisionRepository.findByCandidateIncidentId(id);
            latestClustering = clusteringDecisions.isEmpty() ? null
                    : mapper.toClusteringDecisionResponse(clusteringDecisions.get(clusteringDecisions.size() - 1));

            assignments = assignmentRepository.findByIncidentIdOrderByAssignedAtDesc(id).stream()
                    .map(mapper::toAssignmentResponse).collect(Collectors.toList());

            auditLogs = auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", id.toString())
                    .stream()
                    .map(mapper::toAuditLogResponse).collect(Collectors.toList());
        }

        List<StatusHistoryResponse> statusHistory = statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(id)
                .stream()
                .map(mapper::toStatusHistoryResponse)
                .map(entry -> isCitizen ? sanitizeStatusHistoryForCitizen(entry, currentUser) : entry)
                .collect(Collectors.toList());

        ResolutionRecordResponse resolutionRecord = resolutionRecordRepository.findByIncidentId(id)
                .map(mapper::toResolutionRecordResponse)
                .map(record -> isCitizen ? sanitizeResolutionRecordForCitizen(record) : record)
                .orElse(null);

        IncidentSummaryResponse incidentSummary = mapper.toIncidentSummaryResponse(incident);
        if (isCitizen) {
            incidentSummary.setCitizen(mapper.toUserSummaryResponse(currentUser));
        } else if (incidentSummary.getCitizen() == null && !reportResponses.isEmpty()
                && reportResponses.get(0).getReporter() != null) {
            incidentSummary.setCitizen(reportResponses.get(0).getReporter());
        }

        IncidentDetailResponse response = new IncidentDetailResponse(
                incidentSummary,
                reportResponses,
                currentPriority,
                latestClustering,
                priorityHistory);
        response.setAssignments(assignments);
        response.setStatusHistory(statusHistory);
        response.setResolutionRecord(resolutionRecord);
        response.setAuditLogs(auditLogs);

        return response;
    }

    private boolean isCitizenUser(User user) {
        return user != null && user.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER;
    }

    private boolean isReporterOnIncident(User user, List<Report> reports) {
        if (user == null || user.getId() == null || reports == null) {
            return false;
        }
        return reports.stream()
                .anyMatch(r -> r.getReporter() != null && user.getId().equals(r.getReporter().getId()));
    }

    private StatusHistoryResponse sanitizeStatusHistoryForCitizen(StatusHistoryResponse entry, User currentUser) {
        if (entry == null || entry.getChangedBy() == null || currentUser == null) {
            return entry;
        }
        UserSummaryResponse actor = entry.getChangedBy();
        if (actor.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER
                && actor.getId() != null
                && !currentUser.getId().equals(actor.getId())) {
            entry.setChangedBy(new UserSummaryResponse(null, null, "Verified Citizen",
                    com.smartcomplaint.engine.model.enums.Role.ROLE_USER));
        }
        return entry;
    }

    private ResolutionRecordResponse sanitizeResolutionRecordForCitizen(ResolutionRecordResponse resolutionRecord) {
        if (resolutionRecord == null || resolutionRecord.getProofImageUrl() == null) {
            return resolutionRecord;
        }
        if (PRIVATE_STORAGE_URL_PATTERN.matcher(resolutionRecord.getProofImageUrl().trim()).find()) {
            resolutionRecord.setProofImageUrl(null);
        }
        return resolutionRecord;
    }

    @Transactional(readOnly = true)
    public Page<IncidentSummaryResponse> getIncidents(Pageable pageable, IncidentStatus status,
            PriorityLevel priorityLevel, UUID categoryId, UUID locationId) {
        return getIncidents(pageable, status, priorityLevel, categoryId, locationId, null);
    }

    @Transactional(readOnly = true)
    public Page<IncidentSummaryResponse> getIncidents(Pageable pageable, IncidentStatus status,
            PriorityLevel priorityLevel, UUID categoryId, UUID locationId, String search) {
        Sort sort = pageable.getSort();
        if (sort.isUnsorted()) {
            sort = Sort.by(Sort.Direction.DESC, "currentPriorityScore");
        } else {
            for (Sort.Order order : sort) {
                if (!ALLOWED_SORT_FIELDS.contains(order.getProperty())) {
                    throw new InvalidRequestException("Invalid sort property: " + order.getProperty()
                            + ". Allowed sort fields: " + ALLOWED_SORT_FIELDS);
                }
            }
        }

        Sort effectiveSort = sort;
        if (effectiveSort.getOrderFor("id") == null) {
            effectiveSort = effectiveSort.and(Sort.by(Sort.Direction.ASC, "id"));
        }

        Pageable effectivePageable = PageRequest.of(
                Math.max(0, pageable.getPageNumber()),
                Math.max(1, Math.min(pageable.getPageSize(), 100)),
                effectiveSort
        );

        Specification<Incident> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("currentStatus"), status));
            }
            if (priorityLevel != null) {
                predicates.add(cb.equal(root.get("priorityLevel"), priorityLevel));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (locationId != null) {
                predicates.add(cb.equal(root.get("location").get("id"), locationId));
            }
            if (search != null && !search.trim().isEmpty()) {
                String pattern = buildLikePattern(search.trim());
                var categoryJoin = root.join("category", JoinType.LEFT);
                var locationJoin = root.join("location", JoinType.LEFT);

                // Use EXISTS subquery instead of joining reports on root so clustered incidents are not duplicated across page slices.
                var reporterSubquery = query.subquery(UUID.class);
                var reportRoot = reporterSubquery.from(Report.class);
                var reporterJoin = reportRoot.join("reporter", JoinType.LEFT);
                reporterSubquery.select(reportRoot.get("id"));
                reporterSubquery.where(cb.and(
                        cb.equal(reportRoot.get("incident"), root),
                        cb.like(cb.lower(cb.coalesce(reporterJoin.get("fullName"), "")), pattern, '\\')
                ));

                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("displayId"), "")), pattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.get("title"), "")), pattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(categoryJoin.get("name"), "")), pattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(locationJoin.get("name"), "")), pattern, '\\'),
                        cb.like(cb.lower(cb.coalesce(locationJoin.get("building"), "")), pattern, '\\'),
                        cb.exists(reporterSubquery)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return incidentRepository.findAll(spec, effectivePageable).map(inc -> {
            IncidentSummaryResponse summary = mapper.toIncidentSummaryResponse(inc);
            if (summary.getCitizen() == null) {
                List<Report> reps = reportRepository.findByIncidentId(inc.getId());
                if (!reps.isEmpty() && reps.get(0).getReporter() != null) {
                    summary.setCitizen(mapper.toUserSummaryResponse(reps.get(0).getReporter()));
                }
            }
            return summary;
        });
    }

    private String buildLikePattern(String rawSearch) {
        String escaped = rawSearch.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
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
