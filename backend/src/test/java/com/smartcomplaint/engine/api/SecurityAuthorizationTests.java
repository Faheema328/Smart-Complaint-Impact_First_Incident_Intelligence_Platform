package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import com.smartcomplaint.engine.service.ReportApplicationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class SecurityAuthorizationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private ReportApplicationService reportApplicationService;

    private User adminUser;
    private User regularUser;
    private User otherUser;
    private Category category;
    private Location location;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.save(new User("admin_sec@campus.edu", "pass", "Admin Sec", Role.ROLE_ADMIN));
        regularUser = userRepository.save(new User("user_sec@campus.edu", "pass", "User Sec", Role.ROLE_USER));
        otherUser = userRepository.save(new User("other_sec@campus.edu", "pass", "Other Sec", Role.ROLE_USER));

        category = categoryRepository.save(new Category("SEC_CAT", "Security Cat", "Desc", 1.0));
        location = locationRepository.save(new Location("SEC_LOC", "Security Loc", "Campus", "B1", "1F"));
    }

    @Test
    @DisplayName("Public Endpoint — /api/v1/health allows unauthenticated access with service availability only")
    void testPublicEndpointHealth() throws Exception {
        mockMvc.perform(get("/api/v1/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.details.complaintSubmission").value("AVAILABLE"))
            .andExpect(jsonPath("$.details.incidentTracking").value("AVAILABLE"))
            .andExpect(jsonPath("$.details.database").doesNotExist())
            .andExpect(jsonPath("$.details.javaVersion").doesNotExist())
            .andExpect(jsonPath("$.details.maxHeapDSA").doesNotExist());
    }

    @Test
    @DisplayName("Admin Endpoint — /api/v1/health with Admin token returns detailed system diagnostics")
    void testAdminEndpointHealth() throws Exception {
        String token = jwtService.generateToken(adminUser);
        mockMvc.perform(get("/api/v1/health").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.details.database").value("CONNECTED"))
            .andExpect(jsonPath("$.details.prioritizationEngine").value("INITIALIZED"))
            .andExpect(jsonPath("$.details.maxHeapDSA").value("READY"))
            .andExpect(jsonPath("$.details.javaVersion").exists());
    }

    @Test
    @DisplayName("Operator Endpoint — /api/v1/health with Operator token returns operational queue diagnostics without DB internals")
    void testOperatorEndpointHealth() throws Exception {
        User operatorUser = userRepository.save(new User("operator_sec@campus.edu", "pass", "Operator Sec", Role.ROLE_OPERATOR));
        String token = jwtService.generateToken(operatorUser);
        mockMvc.perform(get("/api/v1/health").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"))
            .andExpect(jsonPath("$.details.incidentProcessing").value("OPERATIONAL"))
            .andExpect(jsonPath("$.details.queueDispatch").value("ACTIVE"))
            .andExpect(jsonPath("$.details.operationalWorkspace").value("READY"))
            .andExpect(jsonPath("$.details.database").doesNotExist())
            .andExpect(jsonPath("$.details.javaVersion").doesNotExist());
    }

    @Test
    @DisplayName("Public Endpoint — /api/v1/categories allows unauthenticated access")
    void testPublicEndpointCategories() throws Exception {
        mockMvc.perform(get("/api/v1/categories"))
            .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Protected Endpoint Without Token — Returns HTTP 401 Unauthorized")
    void testProtectedEndpointWithoutToken() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/queue"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"))
            .andExpect(jsonPath("$.error.message").exists());
    }

    @Test
    @DisplayName("Role Restriction — ROLE_USER calling admin endpoint GET /api/v1/incidents/queue returns HTTP 403 Forbidden")
    @WithMockUser(username = "user_sec@campus.edu", authorities = {"ROLE_USER"})
    void testUserAccessAdminEndpointForbidden() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/queue"))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"))
            .andExpect(jsonPath("$.error.message").exists());
    }

    @Test
    @DisplayName("Role Restriction — ROLE_ADMIN calling admin endpoint GET /api/v1/incidents/queue succeeds")
    @WithMockUser(username = "admin_sec@campus.edu", authorities = {"ROLE_ADMIN"})
    void testAdminAccessAdminEndpointSuccess() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/queue"))
            .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Ownership Guard — ROLE_USER attempting to view another user's private report returns HTTP 403 Forbidden")
    void testUserAccessOtherUserReportForbidden() throws Exception {
        // Create report owned by 'regularUser'
        CreateReportRequest request = new CreateReportRequest(
            "Private Report Title",
            "Private report description",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            regularUser.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(request);
        UUID reportId = ripple.getReport().getId();

        // Generate JWT for 'otherUser'
        String otherUserToken = jwtService.generateToken(otherUser);

        // 'otherUser' attempts to fetch 'regularUser's report
        mockMvc.perform(get("/api/v1/reports/{id}", reportId)
                .header("Authorization", "Bearer " + otherUserToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Ownership Guard — Report owner accessing their own report succeeds")
    void testOwnerAccessOwnReportSuccess() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "My Own Report",
            "My own report description",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            regularUser.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(request);
        UUID reportId = ripple.getReport().getId();

        String ownerToken = jwtService.generateToken(regularUser);

        mockMvc.perform(get("/api/v1/reports/{id}", reportId)
                .header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.id").value(reportId.toString()));
    }

    @Test
    @DisplayName("IDOR Fix 1 — Stranger citizen accessing another user's incident status history returns HTTP 403 Forbidden")
    void testUserAccessOtherUserIncidentStatusHistoryForbidden() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "Status History Privacy Test",
            "Description for incident status history ownership check",
            category.getId(),
            location.getId(),
            12,
            false,
            6,
            6,
            regularUser.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(request);
        UUID incidentId = ripple.getIncident().getId();

        User operatorUser = userRepository.save(new User("op_hist_sec@campus.edu", "pass", "Op Hist", Role.ROLE_OPERATOR));

        // Stranger citizen -> 403 Forbidden
        mockMvc.perform(get("/api/v1/incidents/{id}/status-history", incidentId)
                .header("Authorization", "Bearer " + jwtService.generateToken(otherUser)))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        // Reporting citizen -> 200 OK
        mockMvc.perform(get("/api/v1/incidents/{id}/status-history", incidentId)
                .header("Authorization", "Bearer " + jwtService.generateToken(regularUser)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray());

        // Operator and Admin -> 200 OK
        mockMvc.perform(get("/api/v1/incidents/{id}/status-history", incidentId)
                .header("Authorization", "Bearer " + jwtService.generateToken(operatorUser)))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/incidents/{id}/status-history", incidentId)
                .header("Authorization", "Bearer " + jwtService.generateToken(adminUser)))
            .andExpect(status().isOk());
    }

    @Test
    @DisplayName("IDOR Fix 2 — Stranger citizen accessing another user's report clustering details returns HTTP 403 Forbidden")
    void testUserAccessOtherUserReportClusteringForbidden() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "Clustering Privacy Test",
            "Description for report clustering ownership guard",
            category.getId(),
            location.getId(),
            8,
            false,
            5,
            5,
            regularUser.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(request);
        UUID reportId = ripple.getReport().getId();

        User operatorUser = userRepository.save(new User("op_clust_sec@campus.edu", "pass", "Op Clust", Role.ROLE_OPERATOR));

        // Stranger citizen -> 403 Forbidden
        mockMvc.perform(get("/api/v1/reports/{id}/clustering", reportId)
                .header("Authorization", "Bearer " + jwtService.generateToken(otherUser)))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        // Reporting citizen -> 200 OK
        mockMvc.perform(get("/api/v1/reports/{id}/clustering", reportId)
                .header("Authorization", "Bearer " + jwtService.generateToken(regularUser)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.decision").exists());

        // Operator and Admin -> 200 OK
        mockMvc.perform(get("/api/v1/reports/{id}/clustering", reportId)
                .header("Authorization", "Bearer " + jwtService.generateToken(operatorUser)))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/reports/{id}/clustering", reportId)
                .header("Authorization", "Bearer " + jwtService.generateToken(adminUser)))
            .andExpect(status().isOk());
    }

    @Test
    @DisplayName("IDOR Fix 3 — Citizen submitting report with another user's reporterId returns HTTP 403 Forbidden")
    void testCitizenSubmitReportWithSpoofedReporterIdForbidden() throws Exception {
        String citizenToken = jwtService.generateToken(regularUser);
        String adminToken = jwtService.generateToken(adminUser);

        // Spoofed reporterId by ROLE_USER -> 403 Forbidden
        CreateReportRequest spoofedReq = new CreateReportRequest(
            "Spoofed Reporter Report",
            "Attempting to file complaint under another user ID",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            otherUser.getId()
        );
        mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(spoofedReq)))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        // Valid ROLE_USER submission with null reporterId -> 201 Created attributed to regularUser
        CreateReportRequest selfNullReq = new CreateReportRequest(
            "Self Reported Complaint",
            "Valid complaint submitted with null reporterId by citizen",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            null
        );
        mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(selfNullReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.reporter.id").value(regularUser.getId().toString()));

        // Valid ROLE_USER submission with own reporterId -> 201 Created
        CreateReportRequest selfExplicitReq = new CreateReportRequest(
            "Self Explicit Reporter Complaint",
            "Valid complaint submitted with matching reporterId by citizen",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            regularUser.getId()
        );
        mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(selfExplicitReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.reporter.id").value(regularUser.getId().toString()));

        // Staff (ROLE_ADMIN) filing on behalf of citizen -> 201 Created
        CreateReportRequest adminReq = new CreateReportRequest(
            "Admin Assisted Complaint",
            "Admin filing complaint on behalf of a citizen user",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            otherUser.getId()
        );
        mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(adminReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.reporter.id").value(otherUser.getId().toString()));
    }

    @Test
    @DisplayName("Deactivated User Guard — Existing JWT fails authentication once user is deactivated")
    void testDeactivatedUserExistingJwtRejected() throws Exception {
        String activeToken = jwtService.generateToken(regularUser);

        // Sanity check: works while active
        mockMvc.perform(get("/api/v1/reports")
                .header("Authorization", "Bearer " + activeToken))
            .andExpect(status().isOk());

        // Deactivate account and verify previously minted token is rejected with 401
        regularUser.setActive(false);
        userRepository.saveAndFlush(regularUser);

        mockMvc.perform(get("/api/v1/reports")
                .header("Authorization", "Bearer " + activeToken))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }
}
