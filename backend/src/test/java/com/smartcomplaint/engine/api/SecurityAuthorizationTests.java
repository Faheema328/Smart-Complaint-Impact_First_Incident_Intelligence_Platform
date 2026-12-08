package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.AssignIncidentRequest;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.request.UpdateStatusRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.ResolutionRecord;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.IncidentAttachmentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.ResolutionRecordRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import com.smartcomplaint.engine.service.ReportApplicationService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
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
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private IncidentAttachmentRepository attachmentRepository;
    @Autowired private ResolutionRecordRepository resolutionRecordRepository;
    @Autowired private ReportApplicationService reportApplicationService;

    private final List<Path> uploadedFilesToCleanup = new ArrayList<>();

    @AfterEach
    void cleanupUploadedFiles() {
        for (Path p : uploadedFilesToCleanup) {
            try {
                Files.deleteIfExists(p);
            } catch (IOException ignored) {}
        }
        uploadedFilesToCleanup.clear();
    }

    private void trackAttachmentFileCleanup(UUID attachmentId) {
        attachmentRepository.findById(attachmentId).ifPresent(a -> {
            if (a.getStoragePath() != null) {
                uploadedFilesToCleanup.add(Paths.get(a.getStoragePath()));
            }
        });
    }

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

    @Test
    @DisplayName("Privacy Regression — Clustered incident detail redacts co-reporters, internal audit logs, and clustering data from citizens")
    void testClusteredIncidentDetailPrivacyForCitizensAndStaff() throws Exception {
        User strangerUser = userRepository.save(new User("stranger_priv@campus.edu", "pass", "Stranger Citizen", Role.ROLE_USER));
        User assignedOp = userRepository.save(new User("op_priv@campus.edu", "pass", "Operator Priv", Role.ROLE_OPERATOR));

        String citizen1Token = jwtService.generateToken(regularUser);
        String citizen2Token = jwtService.generateToken(otherUser);
        String strangerToken = jwtService.generateToken(strangerUser);
        String adminToken = jwtService.generateToken(adminUser);
        String operatorToken = jwtService.generateToken(assignedOp);

        // Two citizens submit matching complaints at the same category & location so they cluster into one incident
        CreateReportRequest report1Req = new CreateReportRequest(
            "Exposed Breaker Panel in Security Lab",
            "Sparking electrical panel in ground floor lab hallway",
            category.getId(),
            location.getId(),
            15,
            true,
            8,
            8,
            null
        );
        MvcResult res1 = mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizen1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(report1Req)))
            .andExpect(status().isCreated())
            .andReturn();
        UUID incidentId = UUID.fromString(objectMapper.readTree(res1.getResponse().getContentAsString())
            .path("data").path("incident").path("id").asText());

        CreateReportRequest report2Req = new CreateReportRequest(
            "Exposed Breaker Panel in Security Lab Hall",
            "Sparking electrical panel near ground floor lab",
            category.getId(),
            location.getId(),
            20,
            true,
            9,
            9,
            null
        );
        MvcResult res2 = mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizen2Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(report2Req)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.reporter.email").value("other_sec@campus.edu"))
            .andExpect(jsonPath("$.data.incident.citizen.id").value(otherUser.getId().toString()))
            .andExpect(jsonPath("$.data.incident.citizen.email").value("other_sec@campus.edu"))
            .andExpect(jsonPath("$.data.incident.citizen.fullName").value("Other Sec"))
            .andReturn();
        assertThat(res2.getResponse().getContentAsString())
            .doesNotContain("user_sec@campus.edu")
            .doesNotContain("User Sec")
            .doesNotContain(regularUser.getId().toString());
        UUID citizen2IncidentId = UUID.fromString(objectMapper.readTree(res2.getResponse().getContentAsString())
            .path("data").path("incident").path("id").asText());
        assertThat(citizen2IncidentId).isEqualTo(incidentId);

        // Admin assigns operator with internal dispatch note so assignment & audit logs are populated
        AssignIncidentRequest assignReq = new AssignIncidentRequest(assignedOp.getId(), "Internal dispatch note for technician");
        mockMvc.perform(post("/api/v1/incidents/{id}/assign", incidentId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isOk());

        // Citizen 1 sees only own report and zero auditLogs / clustering / assignments
        MvcResult c1Detail = mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + citizen1Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reports", hasSize(1)))
            .andExpect(jsonPath("$.data.reports[0].reporter.id").value(regularUser.getId().toString()))
            .andExpect(jsonPath("$.data.reports[0].reporter.email").value("user_sec@campus.edu"))
            .andExpect(jsonPath("$.data.incident.citizen.email").value("user_sec@campus.edu"))
            .andExpect(jsonPath("$.data.auditLogs", hasSize(0)))
            .andExpect(jsonPath("$.data.assignments", hasSize(0)))
            .andExpect(jsonPath("$.data.latestClusteringDecision").doesNotExist())
            .andReturn();
        assertThat(c1Detail.getResponse().getContentAsString())
            .doesNotContain("other_sec@campus.edu")
            .doesNotContain("Other Sec")
            .doesNotContain("Internal dispatch note for technician");

        // Citizen 2 (second reporter merged into Citizen 1's incident) sees only Citizen 2 PII and zero co-reporter PII
        MvcResult c2Detail = mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + citizen2Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reports", hasSize(1)))
            .andExpect(jsonPath("$.data.reports[0].reporter.id").value(otherUser.getId().toString()))
            .andExpect(jsonPath("$.data.reports[0].reporter.email").value("other_sec@campus.edu"))
            .andExpect(jsonPath("$.data.incident.citizen.email").value("other_sec@campus.edu"))
            .andExpect(jsonPath("$.data.auditLogs", hasSize(0)))
            .andExpect(jsonPath("$.data.assignments", hasSize(0)))
            .andExpect(jsonPath("$.data.latestClusteringDecision").doesNotExist())
            .andExpect(jsonPath("$.data.statusHistory[0].changedBy.email").doesNotExist())
            .andReturn();
        assertThat(c2Detail.getResponse().getContentAsString())
            .doesNotContain("user_sec@campus.edu")
            .doesNotContain("User Sec")
            .doesNotContain("Internal dispatch note for technician");

        // Status history endpoint also redacts Citizen 1 actor details from Citizen 2
        MvcResult c2History = mockMvc.perform(get("/api/v1/incidents/{id}/status-history", incidentId)
                .header("Authorization", "Bearer " + citizen2Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].changedBy.email").doesNotExist())
            .andReturn();
        assertThat(c2History.getResponse().getContentAsString())
            .doesNotContain("user_sec@campus.edu")
            .doesNotContain("User Sec");

        // Non-reporter Citizen 3 -> 403 Forbidden
        mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + strangerToken))
            .andExpect(status().isForbidden());

        // Admin and Operator retain full operational visibility across both clustered reports, audit logs, and clustering data
        mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reports", hasSize(2)))
            .andExpect(jsonPath("$.data.auditLogs", not(empty())))
            .andExpect(jsonPath("$.data.assignments", not(empty())))
            .andExpect(jsonPath("$.data.latestClusteringDecision").exists());

        mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + operatorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reports", hasSize(2)))
            .andExpect(jsonPath("$.data.auditLogs", not(empty())))
            .andExpect(jsonPath("$.data.latestClusteringDecision").exists());
    }

    @Test
    @DisplayName("Operator Scope Regression — Unassigned operator gets 403 on attachments, comments, and workflow; assigned operator and admin succeed")
    void testOperatorAssigneeAuthorizationForAttachmentsCommentsAndWorkflow() throws Exception {
        User assignedOp = userRepository.save(new User("op_assigned_sec@campus.edu", "pass", "Assigned Op", Role.ROLE_OPERATOR));
        User unassignedOp = userRepository.save(new User("op_other_sec@campus.edu", "pass", "Other Op", Role.ROLE_OPERATOR));

        String citizenToken = jwtService.generateToken(regularUser);
        String adminToken = jwtService.generateToken(adminUser);
        String assignedOpToken = jwtService.generateToken(assignedOp);
        String unassignedOpToken = jwtService.generateToken(unassignedOp);

        // Incident 1: assigned to assignedOp
        Incident assignedIncident = new Incident("Assigned Lab Outage", "Power failure in lab", category, location);
        assignedIncident.setAssignedUser(assignedOp);
        assignedIncident.setCurrentStatus(IncidentStatus.ASSIGNED);
        assignedIncident = incidentRepository.save(assignedIncident);

        // Incident 2: unassigned incident (distinct location to avoid clustering)
        Location otherLocation = locationRepository.save(new Location("SEC_LOC_2", "Secondary Wing", "Campus", "B2", "2F"));
        CreateReportRequest unassignedReq = new CreateReportRequest(
            "Unassigned Plumbing Issue",
            "Leaking valve in secondary wing restroom",
            category.getId(),
            otherLocation.getId(),
            6,
            false,
            5,
            5,
            regularUser.getId()
        );
        UUID unassignedIncidentId = reportApplicationService.submitReport(unassignedReq).getIncident().getId();

        // Admin uploads attachment & posts internal note on assignedIncident
        byte[] pngBytes = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3, 4};
        MockMultipartFile adminFile = new MockMultipartFile("file", "panel_photo.png", "image/png", pngBytes);
        MvcResult adminUploadRes = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", assignedIncident.getId())
                .file(adminFile)
                .param("description", "Admin evidence")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isCreated())
            .andReturn();
        UUID assignedAttId = UUID.fromString(objectMapper.readTree(adminUploadRes.getResponse().getContentAsString())
            .path("data").path("id").asText());
        trackAttachmentFileCleanup(assignedAttId);

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", assignedIncident.getId())
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"Admin internal guidance\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}"))
            .andExpect(status().isCreated());

        // Citizen uploads attachment on unassignedIncident
        MockMultipartFile citizenFile = new MockMultipartFile("file", "leak.png", "image/png", pngBytes);
        MvcResult citizenUploadRes = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", unassignedIncidentId)
                .file(citizenFile)
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isCreated())
            .andReturn();
        UUID unassignedAttId = UUID.fromString(objectMapper.readTree(citizenUploadRes.getResponse().getContentAsString())
            .path("data").path("id").asText());
        trackAttachmentFileCleanup(unassignedAttId);

        // 1. Unassigned operator retains read-only queue/overview/status-history visibility per triage policy,
        // while attachment, communication, and state-changing actions remain strictly 403 Forbidden
        mockMvc.perform(get("/api/v1/incidents")
                .header("Authorization", "Bearer " + unassignedOpToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray());

        MockMultipartFile illegalUpload = new MockMultipartFile("file", "illegal.png", "image/png", pngBytes);
        for (UUID forbiddenIncidentId : List.of(assignedIncident.getId(), unassignedIncidentId)) {
            mockMvc.perform(get("/api/v1/incidents/{id}", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.incident.id").value(forbiddenIncidentId.toString()));

            mockMvc.perform(get("/api/v1/incidents/{id}/status-history", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isOk());

            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

            mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", forbiddenIncidentId)
                    .file(illegalUpload)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

            mockMvc.perform(get("/api/v1/incidents/{id}/comments", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

            mockMvc.perform(post("/api/v1/incidents/{id}/comments", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"content\":\"Unauthorized comment\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

            UpdateStatusRequest badStatus = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Unauthorized take", null, null, null);
            mockMvc.perform(post("/api/v1/incidents/{id}/status", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(badStatus)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

            AssignIncidentRequest badAssign = new AssignIncidentRequest(unassignedOp.getId(), "Unauthorized self assign");
            mockMvc.perform(post("/api/v1/incidents/{id}/assign", forbiddenIncidentId)
                    .header("Authorization", "Bearer " + unassignedOpToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(badAssign)))
                .andExpect(status().isForbidden());
        }

        for (UUID forbiddenAttId : List.of(assignedAttId, unassignedAttId)) {
            mockMvc.perform(get("/api/v1/attachments/{id}/download", forbiddenAttId)
                    .header("Authorization", "Bearer " + unassignedOpToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
        }

        // 2. Assigned operator succeeds on assignedIncident
        mockMvc.perform(get("/api/v1/incidents/{id}/attachments", assignedIncident.getId())
                .header("Authorization", "Bearer " + assignedOpToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", assignedAttId)
                .header("Authorization", "Bearer " + assignedOpToken))
            .andExpect(status().isOk());

        MockMultipartFile opUpload = new MockMultipartFile("file", "op_fix.png", "image/png", pngBytes);
        MvcResult opUploadRes = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", assignedIncident.getId())
                .file(opUpload)
                .header("Authorization", "Bearer " + assignedOpToken))
            .andExpect(status().isCreated())
            .andReturn();
        trackAttachmentFileCleanup(UUID.fromString(objectMapper.readTree(opUploadRes.getResponse().getContentAsString())
            .path("data").path("id").asText()));

        mockMvc.perform(get("/api/v1/incidents/{id}/comments", assignedIncident.getId())
                .header("Authorization", "Bearer " + assignedOpToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].internal").value(true));

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", assignedIncident.getId())
                .header("Authorization", "Bearer " + assignedOpToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"Assigned operator internal update\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.internal").value(true));

        UpdateStatusRequest startWork = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Investigating issue", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/{id}/status", assignedIncident.getId())
                .header("Authorization", "Bearer " + assignedOpToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(startWork)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.currentStatus").value("IN_PROGRESS"));

        // 3. Admin retains full access even on unassigned incident
        mockMvc.perform(get("/api/v1/incidents/{id}/attachments", unassignedIncidentId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", unassignedAttId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", unassignedIncidentId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"Admin triage note on unassigned incident\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.internal").value(true));

        mockMvc.perform(get("/api/v1/incidents/{id}/comments", unassignedIncidentId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)));
    }

    @Test
    @DisplayName("Resolution Proof Privacy — Clears private storage URLs from citizen responses while preserving authenticated attachment links and staff access")
    void testCitizenResolutionProofSanitizesPrivateUrlsWhilePreservingAuthenticatedDownload() throws Exception {
        User assignedOp = userRepository.save(new User("op_proof_sec@campus.edu", "pass", "Operator Proof", Role.ROLE_OPERATOR));

        String citizenToken = jwtService.generateToken(regularUser);
        String otherCitizenToken = jwtService.generateToken(otherUser);
        String adminToken = jwtService.generateToken(adminUser);
        String operatorToken = jwtService.generateToken(assignedOp);

        CreateReportRequest reportReq = new CreateReportRequest(
            "Flooded Basement Transformer",
            "Water pooling beside transformer switchboard",
            category.getId(),
            location.getId(),
            15,
            true,
            8,
            8,
            null
        );
        MvcResult createRes = mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reportReq)))
            .andExpect(status().isCreated())
            .andReturn();
        UUID incidentId = UUID.fromString(objectMapper.readTree(createRes.getResponse().getContentAsString())
            .path("data").path("incident").path("id").asText());

        Incident incident = incidentRepository.findById(incidentId).orElseThrow();
        incident.setAssignedUser(assignedOp);
        incident.setCurrentStatus(IncidentStatus.RESOLVED);
        incident = incidentRepository.save(incident);

        ResolutionRecord record = resolutionRecordRepository.save(new ResolutionRecord(
            incident,
            assignedOp,
            "Drained water and sealed conduit",
            "Damaged wall gland seal",
            "https://internal.example.com/storage/v1/s3/proofs/secret.jpg"
        ));

        for (String privateProofUrl : List.of(
                "https://internal.example.com/storage/v1/s3/proofs/secret.jpg",
                "https://demo-project.storage.supabase.co/object/public/evidence/proof.jpg",
                "s3://private-evidence-bucket/incidents/proof.png",
                "file:///var/smartcomplaint/uploads/proof.png")) {
            record.setProofImageUrl(privateProofUrl);
            resolutionRecordRepository.save(record);

            MvcResult citizenRes = mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                    .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resolutionRecord.resolutionSummary").value("Drained water and sealed conduit"))
                .andExpect(jsonPath("$.data.resolutionRecord.proofImageUrl").doesNotExist())
                .andReturn();
            assertThat(citizenRes.getResponse().getContentAsString()).doesNotContain(privateProofUrl);

            // Admin and assigned operator retain visibility of the stored reference
            mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                    .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resolutionRecord.proofImageUrl").value(privateProofUrl));

            mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                    .header("Authorization", "Bearer " + operatorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resolutionRecord.proofImageUrl").value(privateProofUrl));
        }

        // Valid authenticated application download reference is preserved for citizen download
        byte[] pngBytes = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3, 4};
        MockMultipartFile proofFile = new MockMultipartFile("file", "sealed_conduit.png", "image/png", pngBytes);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentId)
                .file(proofFile)
                .param("description", "Resolution proof")
                .header("Authorization", "Bearer " + operatorToken))
            .andExpect(status().isCreated())
            .andReturn();
        UUID proofAttId = UUID.fromString(objectMapper.readTree(uploadRes.getResponse().getContentAsString())
            .path("data").path("id").asText());
        trackAttachmentFileCleanup(proofAttId);

        String authDownloadUrl = "/api/v1/attachments/" + proofAttId + "/download";
        record.setProofImageUrl(authDownloadUrl);
        resolutionRecordRepository.save(record);

        mockMvc.perform(get("/api/v1/incidents/{id}", incidentId)
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.resolutionRecord.proofImageUrl").value(authDownloadUrl));

        // Reporting citizen can download proof via authenticated endpoint; unrelated citizen gets 403
        mockMvc.perform(get(authDownloadUrl)
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isOk());

        mockMvc.perform(get(authDownloadUrl)
                .header("Authorization", "Bearer " + otherCitizenToken))
            .andExpect(status().isForbidden());
    }
}
