package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.engine.clustering.IncidentClusteringService;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import com.smartcomplaint.engine.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ReportApplicationService {

    private final ReportRepository reportRepository;
    private final CategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final UserRepository userRepository;
    private final IncidentRepository incidentRepository;
    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final PriorityAssessmentRepository priorityAssessmentRepository;
    private final IncidentClusteringService clusteringService;
    private final IncidentPriorityService priorityService;
    private final EntityMapper mapper;
    private final com.smartcomplaint.engine.security.CurrentUserService currentUserService;
    private final NotificationApplicationService notificationService;

    public ReportApplicationService(ReportRepository reportRepository,
                                    CategoryRepository categoryRepository,
                                    LocationRepository locationRepository,
                                    UserRepository userRepository,
                                    IncidentRepository incidentRepository,
                                    ClusteringDecisionRepository clusteringDecisionRepository,
                                    PriorityAssessmentRepository priorityAssessmentRepository,
                                    IncidentClusteringService clusteringService,
                                    IncidentPriorityService priorityService,
                                    EntityMapper mapper,
                                    com.smartcomplaint.engine.security.CurrentUserService currentUserService,
                                    NotificationApplicationService notificationService) {
        this.reportRepository = reportRepository;
        this.categoryRepository = categoryRepository;
        this.locationRepository = locationRepository;
        this.userRepository = userRepository;
        this.incidentRepository = incidentRepository;
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.priorityAssessmentRepository = priorityAssessmentRepository;
        this.clusteringService = clusteringService;
        this.priorityService = priorityService;
        this.mapper = mapper;
        this.currentUserService = currentUserService;
        this.notificationService = notificationService;
    }

    /**
     * Complete Report Ingestion & Orchestration Pipeline:
     * 1. Validates references (Category, Location, Reporter).
     * 2. Ingests raw Report entity.
     * 3. Executes Phase 5 Clustering Engine (Multi-Signal Similarity & Anti-Inflation Aggregation).
     * 4. Recalculates Phase 4 PriorityScore & updates custom IncidentMaxHeap in O(log N) time.
     * 5. Constructs and returns structured Impact Ripple response.
     */
    @Transactional
    public ImpactRippleResponse submitReport(CreateReportRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
            .orElseThrow(() -> new ResourceNotFoundException("Category not found with ID: " + request.getCategoryId()));

        Location location = locationRepository.findById(request.getLocationId())
            .orElseThrow(() -> new ResourceNotFoundException("Location not found with ID: " + request.getLocationId()));

        User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER
                && request.getReporterId() != null && !request.getReporterId().equals(currentUser.getId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Access denied: Citizens cannot submit complaints using another user's reporterId"
            );
        }

        User reporter = null;
        if (currentUser != null && currentUser.getRole() == com.smartcomplaint.engine.model.enums.Role.ROLE_USER) {
            reporter = currentUser;
        } else if (request.getReporterId() != null) {
            reporter = userRepository.findById(request.getReporterId())
                .orElseThrow(() -> new ResourceNotFoundException("Reporter not found with ID: " + request.getReporterId()));
        } else if (currentUser != null) {
            reporter = currentUser;
        } else {
            reporter = userRepository.findByEmail("anonymous@campus.edu")
                .orElseGet(() -> {
                    User anon = new User(
                        "anonymous@campus.edu",
                        "{DISABLED}" + UUID.randomUUID(),
                        "Anonymous Reporter",
                        com.smartcomplaint.engine.model.enums.Role.ROLE_USER
                    );
                    anon.setActive(false);
                    return userRepository.save(anon);
                });
        }

        Report report = new Report(
            reporter,
            request.getTitle(),
            request.getDescription(),
            category,
            location,
            request.getUserReportedSeverity(),
            request.getUserReportedUrgency(),
            request.getEstimatedAffectedPeople(),
            request.isSafetyHazard()
        );

        // Execute Phase 5 Clustering Engine
        ClusteringDecision clusteringDecision = clusteringService.processReport(report);

        Report savedReport = reportRepository.findById(clusteringDecision.getCandidateReport().getId())
            .orElseThrow(() -> new ResourceNotFoundException("Report not found after clustering ingestion"));

        Incident masterIncident = savedReport.getIncident();
        if (masterIncident == null) {
            throw new IllegalStateException("Report was not associated with a Master Incident after clustering");
        }

        // Fetch refreshed Master Incident & Priority Assessment
        masterIncident = incidentRepository.findById(masterIncident.getId()).orElse(masterIncident);
        Optional<PriorityAssessment> latestAssessment = priorityAssessmentRepository.findTopByIncidentIdOrderByEvaluatedAtDesc(masterIncident.getId());

        // Get Heap Queue State
        HeapSnapshot heapSnapshot = priorityService.getHeapSnapshot();
        int queueSize = heapSnapshot.getSize();
        int heapPosition = 1;
        int arrayIndex = -1;

        List<HeapSnapshot.HeapNodeView> nodes = heapSnapshot.getNodes();
        for (int i = 0; i < nodes.size(); i++) {
            if (nodes.get(i).incidentId().equals(masterIncident.getId())) {
                heapPosition = i + 1;
                arrayIndex = nodes.get(i).arrayIndex();
                break;
            }
        }

        double highestPriorityScore = heapSnapshot.getNodes().isEmpty() ? masterIncident.getCurrentPriorityScore() : heapSnapshot.getNodes().get(0).finalScore();

        final UUID incId = masterIncident.getId();
        final double incScore = masterIncident.getCurrentPriorityScore();
        final com.smartcomplaint.engine.model.enums.PriorityLevel incLevel = masterIncident.getPriorityLevel();

        ReportResponse reportResponse = mapper.toReportResponse(savedReport);
        IncidentSummaryResponse incidentResponse = mapper.toIncidentSummaryResponse(masterIncident);
        ClusteringDecisionResponse clusteringResponse = mapper.toClusteringDecisionResponse(clusteringDecision);
        PriorityBreakdownResponse priorityResponse = latestAssessment.map(mapper::toPriorityBreakdownResponse)
            .orElseGet(() -> new PriorityBreakdownResponse(
                incId,
                incScore,
                incLevel,
                50.0, 50.0, 50.0, 50.0, 0.0, 50.0,
                java.util.Map.of("severity", 50.0),
                java.time.Instant.now(),
                "1.0-ENGINE"
            ));

        QueuePositionResponse queueResponse = new QueuePositionResponse(
            heapPosition,
            arrayIndex,
            queueSize,
            true,
            highestPriorityScore
        );

        List<String> processingStages = List.of(
            "REPORT_INGESTED",
            "FINGERPRINT_VERIFIED",
            "CLUSTERING_EVALUATED",
            "IMPACT_AGGREGATED",
            "PRIORITY_CALCULATED",
            "HEAP_UPDATED"
        );

        // Notify reporting citizen of successful registration
        if (reporter != null && notificationService != null) {
            String displayRef = masterIncident.getDisplayId() != null ? masterIncident.getDisplayId() : "INCIDENT";
            notificationService.createNotification(
                reporter,
                masterIncident,
                "Complaint Registered: " + displayRef,
                "Your complaint '" + savedReport.getTitle() + "' has been successfully registered and entered the operational triage queue.",
                com.smartcomplaint.engine.model.enums.NotificationType.REPORT_SUBMITTED
            );
        }

        return new ImpactRippleResponse(
            reportResponse,
            incidentResponse,
            clusteringResponse,
            priorityResponse,
            queueResponse,
            processingStages
        );
    }

    @Transactional(readOnly = true)
    public ReportResponse getReportById(UUID id) {
        Report report = reportRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Report not found with ID: " + id));

        if (!currentUserService.isOwnerOrAdminOrOperator(report.getReporter() != null ? report.getReporter().getId() : null)) {
            throw new org.springframework.security.access.AccessDeniedException("Access denied: You do not have permission to view another user's report");
        }

        return mapper.toReportResponse(report);
    }

    @Transactional(readOnly = true)
    public Page<ReportResponse> getReports(Pageable pageable, ReportStatus status, UUID categoryId, UUID locationId, UUID incidentId) {
        UUID currentUserId = currentUserService.getCurrentUserId();
        boolean isStaff = currentUserService.isCurrentUserAdminOrOperator();

        if (incidentId == null && status == null && categoryId == null && locationId == null) {
            if (currentUserId != null && !isStaff) {
                return reportRepository.findByReporterId(currentUserId, pageable).map(mapper::toReportResponse);
            }
            return reportRepository.findAll(pageable).map(mapper::toReportResponse);
        }

        List<Report> reports;
        if (incidentId != null) {
            reports = reportRepository.findByIncidentId(incidentId);
        } else if (status != null) {
            reports = reportRepository.findByStatus(status);
        } else if (categoryId != null && locationId != null) {
            reports = reportRepository.findByCategoryIdAndLocationId(categoryId, locationId);
        } else {
            reports = reportRepository.findAll();
        }

        if (currentUserId != null && !isStaff) {
            reports = reports.stream()
                .filter(r -> r.getReporter() != null && currentUserId.equals(r.getReporter().getId()))
                .collect(Collectors.toList());
        }

        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), reports.size());

        List<ReportResponse> pageContent = (start <= reports.size()) ?
            reports.subList(start, end).stream().map(mapper::toReportResponse).collect(Collectors.toList()) :
            List.of();

        return new PageImpl<>(pageContent, pageable, reports.size());
    }
}
