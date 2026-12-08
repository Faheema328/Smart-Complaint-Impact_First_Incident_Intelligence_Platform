package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Comment;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.CommentRepository;
import com.smartcomplaint.engine.repository.IncidentAttachmentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import com.smartcomplaint.engine.service.ReportApplicationService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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
class Phase6Step3aSecurityRegressionTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private IncidentAttachmentRepository attachmentRepository;
    @Autowired private CommentRepository commentRepository;
    @Autowired private ReportApplicationService reportApplicationService;

    private User citizenA;
    private User strangerCitizen;
    private User operator;
    private User unassignedOperator;
    private User admin;

    private String tokenCitizenA;
    private String tokenStranger;
    private String tokenOperator;
    private String tokenUnassignedOperator;
    private String tokenAdmin;

    private Category category;
    private Location location;
    private Incident incidentA;

    private final List<Path> filesToCleanup = new ArrayList<>();

    @BeforeEach
    void setUp() throws Exception {
        citizenA = userRepository.save(new User("reg_citizen_a@campus.edu", "pass123", "Reg Citizen A", Role.ROLE_USER));
        strangerCitizen = userRepository.save(new User("reg_stranger@campus.edu", "pass123", "Reg Stranger", Role.ROLE_USER));
        operator = userRepository.save(new User("reg_operator@campus.edu", "pass123", "Reg Operator", Role.ROLE_OPERATOR));
        unassignedOperator = userRepository.save(new User("reg_unassigned_op@campus.edu", "pass123", "Reg Unassigned Op", Role.ROLE_OPERATOR));
        admin = userRepository.save(new User("reg_admin@campus.edu", "pass123", "Reg Admin", Role.ROLE_ADMIN));

        tokenCitizenA = jwtService.generateToken(citizenA);
        tokenStranger = jwtService.generateToken(strangerCitizen);
        tokenOperator = jwtService.generateToken(operator);
        tokenUnassignedOperator = jwtService.generateToken(unassignedOperator);
        tokenAdmin = jwtService.generateToken(admin);

        category = categoryRepository.save(new Category("REG_CAT", "Regression Category", "Desc", 1.5));
        location = locationRepository.save(new Location("REG_LOC", "Regression Location", "Campus", "Block R", "3rd Floor"));

        CreateReportRequest reportReq = new CreateReportRequest(
            "Regression Test Incident",
            "Verifying Step 3A security remediations",
            category.getId(),
            location.getId(),
            15,
            true,
            8,
            8,
            citizenA.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(reportReq);
        incidentA = incidentRepository.findById(ripple.getIncident().getId()).orElseThrow();
        incidentA.setAssignedUser(operator);
        incidentA = incidentRepository.save(incidentA);

        // Seed 1 attachment for incidentA
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3};
        MockMultipartFile file = new MockMultipartFile("file", "evidence_reg.png", "image/png", pngContent);
        MvcResult res = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .param("description", "Seeded attachment for regression testing")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();
        UUID attId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("id").asText());
        attachmentRepository.findById(attId).ifPresent(a -> filesToCleanup.add(Paths.get(a.getStoragePath())));
    }

    @AfterEach
    void tearDown() {
        for (Path p : filesToCleanup) {
            try {
                Files.deleteIfExists(p);
            } catch (IOException ignored) {}
        }
        filesToCleanup.clear();
    }

    // =========================================================================
    // PART A: ATTACHMENT-LIST AUTHORIZATION (P1 REMEDIATION)
    // =========================================================================
    @Nested
    @DisplayName("Part A: Attachment-List Authorization Regression Tests")
    class AttachmentListAuthorizationTests {

        @Test
        @DisplayName("A1. Own Citizen Access — Reporting citizen accessing own incident attachments returns HTTP 200 OK")
        void testOwnCitizenAccessAllowed() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenCitizenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.data[0].fileName").value("evidence_reg.png"));
        }

        @Test
        @DisplayName("A2. Stranger Citizen Guard — Non-reporting citizen accessing attachments returns HTTP 403 Forbidden")
        void testStrangerCitizenAccessForbidden() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenStranger))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.message").value("Citizens are only permitted to view evidence for incidents they reported"));
        }

        @Test
        @DisplayName("A3. Unauthenticated Request — Anonymous access without token returns HTTP 401 Unauthorized")
        void testUnauthenticatedAccessUnauthorized() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId()))
                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("A4. Assigned Operator Access — Assigned Operator accessing attachments returns HTTP 200 OK")
        void testOperatorAccessAllowed() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenOperator))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))));
        }

        @Test
        @DisplayName("A5. Administrator Access — Authorized Administrator accessing attachments returns HTTP 200 OK")
        void testAdministratorAccessAllowed() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))));
        }

        @Test
        @DisplayName("A6. Unassigned Operator Guard — Unassigned Operator accessing attachments returns HTTP 403 Forbidden")
        void testUnassignedOperatorAccessForbidden() throws Exception {
            mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenUnassignedOperator))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
        }
    }

    // =========================================================================
    // PART B: JACKSON BOOLEAN PROPERTY MAPPING (P2 REMEDIATION)
    // =========================================================================
    @Nested
    @DisplayName("Part B: Jackson Boolean Property Mapping Regression Tests")
    class JacksonBooleanMappingTests {

        @Test
        @DisplayName("B1. Deserialization — Deserializes 'isInternal: true' correctly to Java boolean true")
        void testDeserializationIsInternalTrue() throws Exception {
            String json = "{\"content\":\"Test message\",\"isInternal\":true}";
            CreateCommentRequest request = objectMapper.readValue(json, CreateCommentRequest.class);
            assertThat(request.isInternal()).isTrue();
            assertThat(request.getContent()).isEqualTo("Test message");
        }

        @Test
        @DisplayName("B2. Deserialization — Deserializes legacy alias 'internal: true' correctly to Java boolean true")
        void testDeserializationInternalTrueAlias() throws Exception {
            String json = "{\"content\":\"Test legacy message\",\"internal\":true}";
            CreateCommentRequest request = objectMapper.readValue(json, CreateCommentRequest.class);
            assertThat(request.isInternal()).isTrue();
        }

        @Test
        @DisplayName("B3. Deserialization — Deserializes snake_case alias 'is_internal: true' correctly to Java boolean true")
        void testDeserializationSnakeCaseAlias() throws Exception {
            String json = "{\"content\":\"Test snake case message\",\"is_internal\":true}";
            CreateCommentRequest request = objectMapper.readValue(json, CreateCommentRequest.class);
            assertThat(request.isInternal()).isTrue();
        }

        @Test
        @DisplayName("B4. Deserialization — Deserializes 'isInternal: false' correctly to Java boolean false")
        void testDeserializationIsInternalFalse() throws Exception {
            String json = "{\"content\":\"Test public message\",\"isInternal\":false}";
            CreateCommentRequest request = objectMapper.readValue(json, CreateCommentRequest.class);
            assertThat(request.isInternal()).isFalse();
        }

        @Test
        @DisplayName("B5. Assigned Operator Endpoint — Assigned Operator submitting isInternal: true persists internal note")
        void testOperatorEndpointPersistsInternalNote() throws Exception {
            String payload = "{\"content\":\"CRITICAL: Ground fault suspected\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

            mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenOperator)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.internal").value(true));

            List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
            Comment last = comments.get(comments.size() - 1);
            assertThat(last.isInternal()).isTrue();
            assertThat(last.getContent()).isEqualTo("CRITICAL: Ground fault suspected");
        }

        @Test
        @DisplayName("B6. Citizen Endpoint — Citizen submitting isInternal: true is forced to public in database")
        void testCitizenEndpointForcesPublicNote() throws Exception {
            String payload = "{\"content\":\"Student report attempting internal note\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

            mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenCitizenA)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.internal").value(false));

            List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
            Comment last = comments.get(comments.size() - 1);
            assertThat(last.isInternal()).isFalse();
        }

        @Test
        @DisplayName("B7. Unassigned Operator Endpoint — Unassigned Operator submitting internal note returns HTTP 403 Forbidden")
        void testUnassignedOperatorCannotPostInternalNote() throws Exception {
            String payload = "{\"content\":\"Unauthorized internal note\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

            mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                    .header("Authorization", "Bearer " + tokenUnassignedOperator)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
        }
    }
}
