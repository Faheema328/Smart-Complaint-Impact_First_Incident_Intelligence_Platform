package com.smartcomplaint.engine.api;

import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.service.ReportApplicationService;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.ResolutionRecord;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ResolutionRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
@org.springframework.security.test.context.support.WithMockUser(username = "admin@campus.edu", authorities = {"ROLE_ADMIN", "ROLE_OPERATOR", "ROLE_USER"})
class IncidentApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ReportApplicationService reportApplicationService;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private ResolutionRecordRepository resolutionRecordRepository;
    @Autowired private com.smartcomplaint.engine.repository.StatusHistoryRepository statusHistoryRepository;
    @Autowired private com.smartcomplaint.engine.repository.AuditLogRepository auditLogRepository;

    private Category category;
    private Location location;
    private User reporter;
    private UUID createdIncidentId;

    @BeforeEach
    void setUp() {
        category = categoryRepository.save(new Category("ELEC_API", "Electrical API", "Power", 1.8));
        location = locationRepository.save(new Location("BLOCK_D", "Block D", "North Campus", "Block D", "4th Floor"));
        reporter = userRepository.save(new User("reporter_incident_api@campus.edu", "pass", "Reporter Incident API", com.smartcomplaint.engine.model.enums.Role.ROLE_USER));

        CreateReportRequest request = new CreateReportRequest(
            "Transformer Sparks",
            "Sparks flying from main breaker transformer",
            category.getId(),
            location.getId(),
            50,
            true,
            10,
            10,
            reporter.getId()
        );

        ImpactRippleResponse ripple = reportApplicationService.submitReport(request);
        createdIncidentId = ripple.getIncident().getId();
    }

    @Test
    @DisplayName("GET /api/v1/incidents — Returns list of incidents ordered by priority score")
    void testGetIncidentsList() throws Exception {
        mockMvc.perform(get("/api/v1/incidents")
                .param("page", "0")
                .param("size", "10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data[0].id").exists())
            .andExpect(jsonPath("$.page.totalElements", greaterThanOrEqualTo(1)));
    }

    @Test
    @DisplayName("GET /api/v1/incidents/queue — Exposes dynamic priority queue from Phase 4 Max-Heap array snapshot")
    void testGetIncidentPriorityQueue() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/queue")
                .param("limit", "10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data[0].rank").value(1))
            .andExpect(jsonPath("$.data[0].incidentId").exists())
            .andExpect(jsonPath("$.data[0].finalScore").exists());
    }

    @Test
    @DisplayName("GET /api/v1/incidents/{id} — Deep dive returns incident detail with reports and priority breakdown")
    void testGetIncidentDetail() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}", createdIncidentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.incident.id").value(createdIncidentId.toString()))
            .andExpect(jsonPath("$.data.reports").isArray())
            .andExpect(jsonPath("$.data.currentPriority.finalScore").exists());
    }

    @Test
    @DisplayName("GET /api/v1/incidents/{id} — Returns resolution record when incident is resolved")
    void testGetIncidentDetailWithResolutionRecord() throws Exception {
        Incident incident = incidentRepository.findById(createdIncidentId).orElseThrow();
        User resolver = userRepository.save(new User("resolver_test@campus.edu", "pass", "Test Resolver", com.smartcomplaint.engine.model.enums.Role.ROLE_OPERATOR));
        ResolutionRecord record = new ResolutionRecord(
            incident,
            resolver,
            "Replaced faulty circuit breaker",
            "Aging insulation led to arc fault",
            "https://storage.campus.edu/proof.jpg"
        );
        resolutionRecordRepository.save(record);

        mockMvc.perform(get("/api/v1/incidents/{id}", createdIncidentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.resolutionRecord").exists())
            .andExpect(jsonPath("$.data.resolutionRecord.resolutionSummary").value("Replaced faulty circuit breaker"))
            .andExpect(jsonPath("$.data.resolutionRecord.rootCause").value("Aging insulation led to arc fault"))
            .andExpect(jsonPath("$.data.resolutionRecord.resolvedBy.fullName").value("Test Resolver"));
    }

    @Test
    @DisplayName("GET /api/v1/incidents/{id}/priority — Returns explainable priority subscores")
    void testGetIncidentPriorityBreakdown() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}/priority", createdIncidentId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.incidentId").value(createdIncidentId.toString()))
            .andExpect(jsonPath("$.data.components.severity").exists())
            .andExpect(jsonPath("$.data.components.safety").exists());
    }

    @Test
    @DisplayName("GET /api/v1/incidents — Invalid sort property returns HTTP 400 Bad Request")
    void testGetIncidentsInvalidSort() throws Exception {
        mockMvc.perform(get("/api/v1/incidents")
                .param("sortBy", "sqlInjectionField"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
    }

    @Test
    @DisplayName("Incident Creation: Exactly one initial REPORTED history and one REPORT_CREATED audit log are persisted")
    void testInitialReportCreationPersistsHistoryAndAudit() {
        java.util.List<com.smartcomplaint.engine.model.entity.StatusHistory> historyList =
            statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(createdIncidentId);
        org.assertj.core.api.Assertions.assertThat(historyList).hasSize(1);

        com.smartcomplaint.engine.model.entity.StatusHistory initialHistory = historyList.get(0);
        org.assertj.core.api.Assertions.assertThat(initialHistory.getPreviousStatus()).isNull();
        org.assertj.core.api.Assertions.assertThat(initialHistory.getNewStatus()).isEqualTo(com.smartcomplaint.engine.model.enums.IncidentStatus.REPORTED);
        org.assertj.core.api.Assertions.assertThat(initialHistory.getChangedBy().getId()).isEqualTo(reporter.getId());
        org.assertj.core.api.Assertions.assertThat(initialHistory.getReason()).contains("Transformer Sparks");

        java.util.List<com.smartcomplaint.engine.model.entity.AuditLog> auditList =
            auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", createdIncidentId.toString());
        org.assertj.core.api.Assertions.assertThat(auditList).hasSize(1);

        com.smartcomplaint.engine.model.entity.AuditLog initialAudit = auditList.get(0);
        org.assertj.core.api.Assertions.assertThat(initialAudit.getAction()).isEqualTo(com.smartcomplaint.engine.model.enums.AuditAction.REPORT_CREATED);
        org.assertj.core.api.Assertions.assertThat(initialAudit.getActor().getId()).isEqualTo(reporter.getId());
        org.assertj.core.api.Assertions.assertThat(initialAudit.getMetadata()).contains("Transformer Sparks");
    }

    @Test
    @DisplayName("Report Merge: Second report merges into existing incident writing REPORT_LINKED without duplicate history")
    void testMergedReportWritesAuditWithoutDuplicateHistory() {
        User bob = userRepository.save(new User("bob_merge@campus.edu", "pass", "Bob Merge", com.smartcomplaint.engine.model.enums.Role.ROLE_USER));

        CreateReportRequest duplicateRequest = new CreateReportRequest(
            "Transformer Sparks flying",
            "Severe sparks and smoke coming from transformer breaker",
            category.getId(),
            location.getId(),
            60,
            true,
            10,
            10,
            bob.getId()
        );

        ImpactRippleResponse ripple = reportApplicationService.submitReport(duplicateRequest);
        org.assertj.core.api.Assertions.assertThat(ripple.getIncident().getId()).isEqualTo(createdIncidentId);

        // Status history count must still be 1 (no duplicate initial event)
        java.util.List<com.smartcomplaint.engine.model.entity.StatusHistory> historyList =
            statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(createdIncidentId);
        org.assertj.core.api.Assertions.assertThat(historyList).hasSize(1);

        // Audit logs must contain REPORT_LINKED
        java.util.List<com.smartcomplaint.engine.model.entity.AuditLog> auditList =
            auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", createdIncidentId.toString());
        boolean hasReportLinked = auditList.stream()
            .anyMatch(a -> a.getAction() == com.smartcomplaint.engine.model.enums.AuditAction.REPORT_LINKED && a.getActor().getId().equals(bob.getId()));
        org.assertj.core.api.Assertions.assertThat(hasReportLinked).isTrue();
    }

    @Test
    @DisplayName("Anonymous Reporting: Persists valid fallback actor user for StatusHistory and AuditLog")
    void testAnonymousReportPersistsValidActor() {
        Category otherCategory = categoryRepository.save(new Category("PLUMB_ANON", "Plumbing Anon", "Pipes", 1.2));
        Location otherLocation = locationRepository.save(new Location("BLOCK_Z", "Block Z", "South Campus", "Block Z", "1st Floor"));

        CreateReportRequest anonRequest = new CreateReportRequest(
            "Broken pipe leaking heavily",
            "Water flooding the hallway from ceiling",
            otherCategory.getId(),
            otherLocation.getId(),
            20,
            false,
            5,
            5,
            null
        );

        ImpactRippleResponse ripple = reportApplicationService.submitReport(anonRequest);
        UUID anonIncidentId = ripple.getIncident().getId();

        java.util.List<com.smartcomplaint.engine.model.entity.StatusHistory> historyList =
            statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(anonIncidentId);
        org.assertj.core.api.Assertions.assertThat(historyList).hasSize(1);
        org.assertj.core.api.Assertions.assertThat(historyList.get(0).getChangedBy()).isNotNull();
        org.assertj.core.api.Assertions.assertThat(historyList.get(0).getChangedBy().getEmail()).isEqualTo("anonymous@campus.edu");
        org.assertj.core.api.Assertions.assertThat(historyList.get(0).getChangedBy().getId()).isNotNull();

        java.util.List<com.smartcomplaint.engine.model.entity.AuditLog> auditList =
            auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", anonIncidentId.toString());
        org.assertj.core.api.Assertions.assertThat(auditList).hasSize(1);
        org.assertj.core.api.Assertions.assertThat(auditList.get(0).getActor()).isNotNull();
        org.assertj.core.api.Assertions.assertThat(auditList.get(0).getActor().getEmail()).isEqualTo("anonymous@campus.edu");
        org.assertj.core.api.Assertions.assertThat(auditList.get(0).getActor().getId()).isNotNull();
    }

    @Test
    @DisplayName("GET /api/v1/incidents — Supports combined filters, sorting, search, pagination boundaries, and empty results")
    void testGetIncidentsCombinedFiltersSortingAndPagination() throws Exception {
        Category plumbing = categoryRepository.save(new Category("PLUMB_PAGE", "Plumbing Filter", "Pipe leaks", 1.5));
        Location blockE = locationRepository.save(new Location("BLOCK_E", "Block E", "West Campus", "Block E", "2nd Floor"));

        Incident match1 = new Incident("Main Line Valve Burst", "Flooding in Block E corridor", plumbing, blockE);
        match1.setDisplayId("INC-FLT-1");
        match1.setCurrentStatus(com.smartcomplaint.engine.model.enums.IncidentStatus.IN_PROGRESS);
        match1.setPriorityLevel(com.smartcomplaint.engine.model.enums.PriorityLevel.HIGH);
        match1.setCurrentPriorityScore(75.0);
        match1.setReportCount(2);
        match1 = incidentRepository.save(match1);

        Incident match2 = new Incident("Secondary Valve Drip", "Steady dripping in Block E restroom", plumbing, blockE);
        match2.setDisplayId("INC-FLT-2");
        match2.setCurrentStatus(com.smartcomplaint.engine.model.enums.IncidentStatus.IN_PROGRESS);
        match2.setPriorityLevel(com.smartcomplaint.engine.model.enums.PriorityLevel.HIGH);
        match2.setCurrentPriorityScore(82.0);
        match2.setReportCount(6);
        match2 = incidentRepository.save(match2);

        Incident match3 = new Incident("Upper Floor Valve Lock", "Jammed intake valve in Block E", plumbing, blockE);
        match3.setDisplayId("INC-FLT-3");
        match3.setCurrentStatus(com.smartcomplaint.engine.model.enums.IncidentStatus.IN_PROGRESS);
        match3.setPriorityLevel(com.smartcomplaint.engine.model.enums.PriorityLevel.HIGH);
        match3.setCurrentPriorityScore(68.0);
        match3.setReportCount(4);
        match3 = incidentRepository.save(match3);

        Incident wrongStatus = new Incident("Resolved Valve Repair", "Already completed Block E job", plumbing, blockE);
        wrongStatus.setDisplayId("INC-FLT-4");
        wrongStatus.setCurrentStatus(com.smartcomplaint.engine.model.enums.IncidentStatus.RESOLVED);
        wrongStatus.setPriorityLevel(com.smartcomplaint.engine.model.enums.PriorityLevel.HIGH);
        wrongStatus.setCurrentPriorityScore(95.0);
        incidentRepository.save(wrongStatus);

        // Combined filter + sort DESC (reportCount: 6, 4, 2) + page 0 size 2
        mockMvc.perform(get("/api/v1/incidents")
                .param("status", "IN_PROGRESS")
                .param("priorityLevel", "HIGH")
                .param("categoryId", plumbing.getId().toString())
                .param("locationId", blockE.getId().toString())
                .param("search", "valve")
                .param("sortBy", "reportCount")
                .param("direction", "DESC")
                .param("page", "0")
                .param("size", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.page.page").value(0))
            .andExpect(jsonPath("$.page.size").value(2))
            .andExpect(jsonPath("$.page.totalElements").value(3))
            .andExpect(jsonPath("$.page.totalPages").value(2))
            .andExpect(jsonPath("$.data", hasSize(2)))
            .andExpect(jsonPath("$.data[0].id").value(match2.getId().toString()))
            .andExpect(jsonPath("$.data[1].id").value(match3.getId().toString()));

        // Page 1 returns remaining element cleanly
        mockMvc.perform(get("/api/v1/incidents")
                .param("status", "IN_PROGRESS")
                .param("priorityLevel", "HIGH")
                .param("categoryId", plumbing.getId().toString())
                .param("locationId", blockE.getId().toString())
                .param("search", "valve")
                .param("sortBy", "reportCount")
                .param("direction", "DESC")
                .param("page", "1")
                .param("size", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.page.page").value(1))
            .andExpect(jsonPath("$.page.totalElements").value(3))
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].id").value(match1.getId().toString()));

        // Past last page returns empty content while preserving totals
        mockMvc.perform(get("/api/v1/incidents")
                .param("status", "IN_PROGRESS")
                .param("categoryId", plumbing.getId().toString())
                .param("locationId", blockE.getId().toString())
                .param("search", "valve")
                .param("page", "5")
                .param("size", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(0)))
            .andExpect(jsonPath("$.page.totalElements").value(3))
            .andExpect(jsonPath("$.page.totalPages").value(2));

        // Unmatched filter query returns empty page metadata cleanly
        mockMvc.perform(get("/api/v1/incidents")
                .param("search", "unmatched_filter_token_xyz")
                .param("page", "-2")
                .param("size", "150"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(0)))
            .andExpect(jsonPath("$.page.page").value(0))
            .andExpect(jsonPath("$.page.size").value(100))
            .andExpect(jsonPath("$.page.totalElements").value(0))
            .andExpect(jsonPath("$.page.totalPages").value(0));
    }
}
