package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Comment;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.IncidentAttachment;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class CommunicationApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private CommentRepository commentRepository;
    @Autowired private IncidentAttachmentRepository attachmentRepository;
    @Autowired private ReportApplicationService reportApplicationService;

    private User citizenA;
    private User citizenB;
    private User operator;
    private User otherOperator;
    private User admin;
    private String tokenCitizenA;
    private String tokenCitizenB;
    private String tokenOperator;
    private String tokenOtherOperator;
    private String tokenAdmin;
    private Category category;
    private Location location;
    private Incident incidentA;

    @BeforeEach
    void setUp() {
        citizenA = userRepository.save(new User("comm_citizen_a@campus.edu", "pass123", "Citizen Comm A", Role.ROLE_USER));
        citizenB = userRepository.save(new User("comm_citizen_b@campus.edu", "pass123", "Citizen Comm B", Role.ROLE_USER));
        operator = userRepository.save(new User("comm_operator@campus.edu", "pass123", "Operator Comm", Role.ROLE_OPERATOR));
        otherOperator = userRepository.save(new User("comm_other_operator@campus.edu", "pass123", "Other Operator Comm", Role.ROLE_OPERATOR));
        admin = userRepository.save(new User("comm_admin@campus.edu", "pass123", "Admin Comm", Role.ROLE_ADMIN));

        tokenCitizenA = jwtService.generateToken(citizenA);
        tokenCitizenB = jwtService.generateToken(citizenB);
        tokenOperator = jwtService.generateToken(operator);
        tokenOtherOperator = jwtService.generateToken(otherOperator);
        tokenAdmin = jwtService.generateToken(admin);

        category = categoryRepository.save(new Category("COMM_CAT", "Communication Test Category", "Desc", 1.2));
        location = locationRepository.save(new Location("COMM_LOC", "Academic Block C", "Campus", "Block C", "2nd Floor"));

        CreateReportRequest reportReq = new CreateReportRequest(
            "Communication Test Incident",
            "Testing citizen operator communication thread",
            category.getId(),
            location.getId(),
            5,
            false,
            6,
            6,
            citizenA.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(reportReq);
        incidentA = incidentRepository.findById(ripple.getIncident().getId()).orElseThrow();
        incidentA.setAssignedUser(operator);
        incidentA = incidentRepository.save(incidentA);
    }

    @Test
    @DisplayName("1. Citizen Own Access — Citizen can retrieve comments for their own reported incident")
    void testCitizenRetrieveOwnIncidentComments() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray());
    }

    @Test
    @DisplayName("2. Citizen Stranger Isolation — Citizen cannot retrieve comments for another citizen's incident")
    void testCitizenCannotRetrieveOtherUserIncidentComments() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.message").value("You are not authorized to view communications for this incident"));
    }

    @Test
    @DisplayName("3. Citizen Public Comment — Citizen submits public comment successfully")
    void testCitizenSubmitPublicComment() throws Exception {
        String payload = "{\"content\":\"Water has begun dripping faster near Room 204\",\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.content").value("Water has begun dripping faster near Room 204"))
            .andExpect(jsonPath("$.data.internal").value(false));
    }

    @Test
    @DisplayName("4. Citizen Tamper Guard — Citizen attempting to submit an internal note is forced to public")
    void testCitizenAttemptInternalNoteForcedToPublic() throws Exception {
        String payload = "{\"content\":\"Student note attempting to mark internal\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.internal").value(false));

        // Verify in database that it was persisted as public
        List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
        Comment last = comments.get(comments.size() - 1);
        assertThat(last.isInternal()).isFalse();
    }

    @Test
    @DisplayName("5. Operator Internal Note — Operator submits internal note using isInternal: true")
    void testOperatorSubmitInternalNoteWithIsInternal() throws Exception {
        String payload = "{\"content\":\"STAFF ONLY: Contractor dispatch delayed due to rain.\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.internal").value(true));

        List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
        Comment last = comments.get(comments.size() - 1);
        assertThat(last.isInternal()).isTrue();
    }

    @Test
    @DisplayName("6. Legacy Alias — Operator submits internal note using legacy alias internal: true")
    void testOperatorSubmitInternalNoteWithLegacyAlias() throws Exception {
        String payload = "{\"content\":\"STAFF ONLY: Spare valve located in warehouse.\",\"internal\":true,\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.internal").value(true));

        List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
        Comment last = comments.get(comments.size() - 1);
        assertThat(last.isInternal()).isTrue();
    }

    @Test
    @DisplayName("7. Persisted DB Values — Both internal and public comments are persisted with correct database flags")
    void testPersistedDatabaseValuesForInternalAndPublic() throws Exception {
        String publicPayload = "{\"content\":\"Public notice: Team en route\",\"isInternal\":false,\"messageType\":\"MESSAGE\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(publicPayload))
            .andExpect(status().isCreated());

        String internalPayload = "{\"content\":\"Internal note: Check meter calibration\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(internalPayload))
            .andExpect(status().isCreated());

        List<Comment> all = commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentA.getId());
        assertThat(all.stream().anyMatch(c -> !c.isInternal() && c.getContent().contains("Public notice"))).isTrue();
        assertThat(all.stream().anyMatch(c -> c.isInternal() && c.getContent().contains("Internal note"))).isTrue();
    }

    @Test
    @DisplayName("8. Citizen Note Exclusion — Internal notes never appear in citizen comment responses")
    void testInternalNotesNeverAppearInCitizenCommentResponse() throws Exception {
        // Operator posts internal note
        String internalPayload = "{\"content\":\"CONFIDENTIAL: Supplier invoice dispute #991\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(internalPayload))
            .andExpect(status().isCreated());

        // Citizen retrieves comments
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.content =~ /.*CONFIDENTIAL.*/)]").doesNotExist())
            .andExpect(jsonPath("$.data[?(@.internal == true)]").doesNotExist());
    }

    @Test
    @DisplayName("9. Operator & Admin Visibility — Operators and Admins retain visibility over both public and internal comments")
    void testOperatorAdminVisibility() throws Exception {
        String publicPayload = "{\"content\":\"Public status update\",\"isInternal\":false,\"messageType\":\"MESSAGE\"}";
        String internalPayload = "{\"content\":\"Internal technician handover note\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(publicPayload))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(internalPayload))
            .andExpect(status().isCreated());

        // Operator sees internal note
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOperator))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.content =~ /.*Internal technician handover.*/)]").exists());

        // Admin sees internal note
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenAdmin))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.content =~ /.*Internal technician handover.*/)]").exists());
    }

    @Test
    @DisplayName("10. Validation Guard — Blank or whitespace-only messages are rejected with HTTP 400 Bad Request")
    void testInvalidOrBlankMessageRejected() throws Exception {
        String blankPayload = "{\"content\":\"   \",\"messageType\":\"MESSAGE\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(blankPayload))
            .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("11. Attachment IDOR Guard — Rejects referencing an attachment from another incident")
    void testCrossIncidentAttachmentReferenceRejected() throws Exception {
        Incident otherIncident = new Incident("Other Incident", "Separate issue", category, location);
        otherIncident = incidentRepository.save(otherIncident);

        IncidentAttachment otherAttachment = new IncidentAttachment(
            otherIncident,
            citizenB,
            "other_evidence.png",
            "image/png",
            128L,
            "evidence/" + otherIncident.getId() + "/other.png",
            "Other incident attachment"
        );
        otherAttachment = attachmentRepository.save(otherAttachment);

        String crossRefPayload = "{\"content\":\"Attempting cross-incident link\",\"messageType\":\"MESSAGE\",\"attachmentId\":\""
            + otherAttachment.getId() + "\"}";

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(crossRefPayload))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("12. Unassigned Operator Guard — Unassigned operator receives 403 reading or posting comments")
    void testUnassignedOperatorCannotReadOrPostComments() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOtherOperator))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        String publicPayload = "{\"content\":\"Unauthorized operator message\",\"isInternal\":false,\"messageType\":\"MESSAGE\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOtherOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(publicPayload))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        String internalPayload = "{\"content\":\"Unauthorized operator internal note\",\"isInternal\":true,\"messageType\":\"MESSAGE\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenOtherOperator)
                .contentType(MediaType.APPLICATION_JSON)
                .content(internalPayload))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    }
}
