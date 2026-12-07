package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.request.UpdateStatusRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.dto.response.NotificationResponse;
import com.smartcomplaint.engine.dto.response.UnreadCountResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.Notification;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.NotificationType;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.NotificationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import com.smartcomplaint.engine.service.NotificationApplicationService;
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
class NotificationApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private NotificationApplicationService notificationService;
    @Autowired private ReportApplicationService reportApplicationService;

    private User citizenA;
    private User citizenB;
    private User operator;
    private User admin;
    private String tokenCitizenA;
    private String tokenCitizenB;
    private String tokenOperator;
    private String tokenAdmin;
    private Category category;
    private Location location;
    private Incident testIncident;

    @BeforeEach
    void setUp() {
        citizenA = userRepository.save(new User("notif_citizen_a@campus.edu", "pass123", "Citizen A", Role.ROLE_USER));
        citizenB = userRepository.save(new User("notif_citizen_b@campus.edu", "pass123", "Citizen B", Role.ROLE_USER));
        operator = userRepository.save(new User("notif_operator@campus.edu", "pass123", "Operator Lead", Role.ROLE_OPERATOR));
        admin = userRepository.save(new User("notif_admin@campus.edu", "pass123", "Admin User", Role.ROLE_ADMIN));

        tokenCitizenA = jwtService.generateToken(citizenA);
        tokenCitizenB = jwtService.generateToken(citizenB);
        tokenOperator = jwtService.generateToken(operator);
        tokenAdmin = jwtService.generateToken(admin);

        category = categoryRepository.save(new Category("NOTIF_CAT", "Electrical Notification", "Desc", 1.5));
        location = locationRepository.save(new Location("NOTIF_LOC", "Hostel Block N", "Campus", "Block N", "1st Floor"));

        CreateReportRequest reportReq = new CreateReportRequest(
            "Notification Test Complaint",
            "Testing notifications for incident lifecycle",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            5,
            citizenA.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(reportReq);
        testIncident = incidentRepository.findById(ripple.getIncident().getId()).orElseThrow();

        // Clear any auto-generated notifications created during report intake so tests have an isolated baseline
        notificationRepository.deleteAll();
    }

    @Test
    @DisplayName("1. Retrieval — Authenticated citizen retrieves notifications ordered newest first")
    void testNotificationRetrievalForAuthenticatedUser() throws Exception {
        Notification n1 = notificationService.createNotification(citizenA, testIncident, "Event 1", "First message", NotificationType.REPORT_SUBMITTED);
        Thread.sleep(20);
        Notification n2 = notificationService.createNotification(citizenA, testIncident, "Event 2", "Second message", NotificationType.INCIDENT_ASSIGNED);

        mockMvc.perform(get("/api/v1/notifications")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(2)))
            .andExpect(jsonPath("$.data[0].title").value("Event 2"))
            .andExpect(jsonPath("$.data[1].title").value("Event 1"));
    }

    @Test
    @DisplayName("2. Unread Count — Returns accurate count of unread notifications")
    void testUnreadNotificationCount() throws Exception {
        notificationService.createNotification(citizenA, testIncident, "Unread 1", "Message 1", NotificationType.REPORT_SUBMITTED);
        notificationService.createNotification(citizenA, testIncident, "Unread 2", "Message 2", NotificationType.WORK_STARTED);

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unreadCount").value(2));
    }

    @Test
    @DisplayName("3. Mark Individual as Read — Sets isRead to true and updates readAt timestamp")
    void testMarkIndividualNotificationAsRead() throws Exception {
        Notification n = notificationService.createNotification(citizenA, testIncident, "Single Read Test", "Message", NotificationType.CLARIFICATION_REQUESTED);
        assertThat(n.isRead()).isFalse();

        mockMvc.perform(post("/api/v1/notifications/{id}/read", n.getId())
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.id").value(n.getId().toString()))
            .andExpect(jsonPath("$.data.read").value(true));

        // Verify persisted state in database
        Notification refreshed = notificationRepository.findById(n.getId()).orElseThrow();
        assertThat(refreshed.isRead()).isTrue();
        assertThat(refreshed.getReadAt()).isNotNull();
    }

    @Test
    @DisplayName("4. Mark All as Read — Updates all unread notifications to read; unread count becomes zero")
    void testMarkAllNotificationsAsRead() throws Exception {
        notificationService.createNotification(citizenA, testIncident, "Note A", "Msg A", NotificationType.REPORT_SUBMITTED);
        notificationService.createNotification(citizenA, testIncident, "Note B", "Msg B", NotificationType.INCIDENT_RESOLVED);

        mockMvc.perform(post("/api/v1/notifications/read-all")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").value("All notifications marked as read"));

        // Verify unread count is now 0
        mockMvc.perform(get("/api/v1/notifications/unread-count")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unreadCount").value(0));
    }

    @Test
    @DisplayName("5. Duplicate Suppression — Prevents duplicate notification for same recipient, incident, and type")
    void testDuplicateNotificationSuppression() {
        Notification first = notificationService.createNotification(
            citizenA, testIncident, "Assigned Event", "Incident has been assigned", NotificationType.INCIDENT_ASSIGNED
        );
        assertThat(first).isNotNull();

        // Attempt second identical notification
        Notification duplicate = notificationService.createNotification(
            citizenA, testIncident, "Assigned Event Again", "Incident has been assigned again", NotificationType.INCIDENT_ASSIGNED
        );
        assertThat(duplicate).isNull();

        long count = notificationRepository.countByRecipientIdAndIsReadFalse(citizenA.getId());
        assertThat(count).isEqualTo(1);
    }

    @Test
    @DisplayName("6. Supported Lifecycle Types — Covers all 8 NotificationType enum values with persistence verification")
    void testSupportedLifecycleNotificationTypes() {
        Notification nSub = notificationService.createNotification(citizenA, testIncident, "Submitted", "Submitted", NotificationType.REPORT_SUBMITTED);
        Notification nAck = notificationService.createNotification(citizenA, testIncident, "Acknowledged", "Acknowledged", NotificationType.INCIDENT_ACKNOWLEDGED);
        Notification nAssigned = notificationService.createNotification(citizenA, testIncident, "Assigned", "Assigned", NotificationType.INCIDENT_ASSIGNED);
        Notification nStarted = notificationService.createNotification(citizenA, testIncident, "Started", "Work started", NotificationType.WORK_STARTED);
        Notification nClarifyReq = notificationService.createNotification(citizenA, testIncident, "Clarification Req", "Need info", NotificationType.CLARIFICATION_REQUESTED);
        Notification nClarifyResp = notificationService.createNotification(operator, testIncident, "Clarification Resp", "Citizen replied", NotificationType.CLARIFICATION_RESPONDED);
        Notification nResolved = notificationService.createNotification(citizenA, testIncident, "Resolved", "Fixed", NotificationType.INCIDENT_RESOLVED);
        Notification nClosed = notificationService.createNotification(citizenA, testIncident, "Closed", "Closed", NotificationType.INCIDENT_CLOSED);

        assertThat(nSub.getType()).isEqualTo(NotificationType.REPORT_SUBMITTED);
        assertThat(nAck.getType()).isEqualTo(NotificationType.INCIDENT_ACKNOWLEDGED);
        assertThat(nAssigned.getType()).isEqualTo(NotificationType.INCIDENT_ASSIGNED);
        assertThat(nStarted.getType()).isEqualTo(NotificationType.WORK_STARTED);
        assertThat(nClarifyReq.getType()).isEqualTo(NotificationType.CLARIFICATION_REQUESTED);
        assertThat(nClarifyResp.getType()).isEqualTo(NotificationType.CLARIFICATION_RESPONDED);
        assertThat(nResolved.getType()).isEqualTo(NotificationType.INCIDENT_RESOLVED);
        assertThat(nClosed.getType()).isEqualTo(NotificationType.INCIDENT_CLOSED);

        assertThat(nSub.getRecipient().getId()).isEqualTo(citizenA.getId());
        assertThat(nClarifyResp.getRecipient().getId()).isEqualTo(operator.getId());
        assertThat(nClosed.getIncident().getId()).isEqualTo(testIncident.getId());
    }

    @Test
    @DisplayName("7. Unauthorized Access — User B cannot mark User A's notification as read")
    void testUnauthorizedNotificationAccess() throws Exception {
        Notification n = notificationService.createNotification(citizenA, testIncident, "Private Note", "User A only", NotificationType.REPORT_SUBMITTED);

        // Citizen B attempts to mark Citizen A's notification as read
        mockMvc.perform(post("/api/v1/notifications/{id}/read", n.getId())
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.message").value("Notification not found or access denied"));

        // Persisted state must remain unread
        Notification untouched = notificationRepository.findById(n.getId()).orElseThrow();
        assertThat(untouched.isRead()).isFalse();
    }

    @Test
    @DisplayName("8. Empty List Handling — Returns empty list with HTTP 200 for user with no notifications")
    void testEmptyNotificationListHandling() throws Exception {
        mockMvc.perform(get("/api/v1/notifications")
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(0)));

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unreadCount").value(0));
    }

    @Test
    @DisplayName("9. Lifecycle Event: REPORT_SUBMITTED — Incident intake creates notification for citizen and enforces duplicate suppression")
    void testReportSubmittedLifecycleNotification() {
        CreateReportRequest reportReq = new CreateReportRequest(
            "Lifecycle Intake Test",
            "Testing REPORT_SUBMITTED lifecycle notification creation",
            category.getId(),
            location.getId(),
            12,
            false,
            4,
            4,
            citizenB.getId()
        );

        ImpactRippleResponse ripple = reportApplicationService.submitReport(reportReq);
        Incident newIncident = incidentRepository.findById(ripple.getIncident().getId()).orElseThrow();

        // Verify notification automatically generated for reporting citizen
        List<Notification> notifs = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(citizenB.getId());
        assertThat(notifs).isNotEmpty();
        Notification submittedNotif = notifs.stream()
            .filter(n -> n.getType() == NotificationType.REPORT_SUBMITTED)
            .findFirst()
            .orElseThrow();

        assertThat(submittedNotif.getRecipient().getId()).isEqualTo(citizenB.getId());
        assertThat(submittedNotif.getIncident().getId()).isEqualTo(newIncident.getId());
        assertThat(submittedNotif.getTitle()).startsWith("Complaint Registered:");
        assertThat(submittedNotif.isRead()).isFalse();

        // Verify duplicate suppression: attempting second REPORT_SUBMITTED for same recipient and incident returns null
        Notification dupe = notificationService.createNotification(
            citizenB, newIncident, "Duplicate Intake", "Duplicate msg", NotificationType.REPORT_SUBMITTED
        );
        assertThat(dupe).isNull();
    }

    @Test
    @DisplayName("10. Lifecycle Event: CLARIFICATION_RESPONDED — Citizen response notifies assigned operator with duplicate suppression")
    void testClarificationRespondedLifecycleNotification() throws Exception {
        // Assign operator to testIncident
        testIncident.setAssignedUser(operator);
        incidentRepository.save(testIncident);

        CreateCommentRequest commentReq = new CreateCommentRequest(
            "I have checked the water valve as requested",
            false,
            "CLARIFICATION_RESPONSE",
            null
        );

        mockMvc.perform(post("/api/v1/incidents/{id}/comments", testIncident.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(commentReq)))
            .andExpect(status().isCreated());

        // Verify notification automatically created for assigned operator
        List<Notification> operatorNotifs = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(operator.getId());
        assertThat(operatorNotifs).isNotEmpty();
        Notification clarifyRespNotif = operatorNotifs.stream()
            .filter(n -> n.getType() == NotificationType.CLARIFICATION_RESPONDED)
            .findFirst()
            .orElseThrow();

        assertThat(clarifyRespNotif.getRecipient().getId()).isEqualTo(operator.getId());
        assertThat(clarifyRespNotif.getIncident().getId()).isEqualTo(testIncident.getId());
        assertThat(clarifyRespNotif.getTitle()).startsWith("Citizen Update:");

        // Duplicate suppression verification
        Notification dupe = notificationService.createNotification(
            operator, testIncident, "Dupe Update", "Msg", NotificationType.CLARIFICATION_RESPONDED
        );
        assertThat(dupe).isNull();
    }

    @Test
    @DisplayName("11. Lifecycle Event: INCIDENT_CLOSED — Admin closure notifies reporting citizen with duplicate suppression")
    void testIncidentClosedLifecycleNotification() throws Exception {
        // Prepare incident in RESOLVED status
        testIncident.setAssignedUser(operator);
        testIncident.setCurrentStatus(IncidentStatus.RESOLVED);
        incidentRepository.save(testIncident);

        UpdateStatusRequest closeRequest = new UpdateStatusRequest(
            IncidentStatus.CLOSED,
            "Resolved and verified by campus administrator",
            null,
            null,
            null
        );

        mockMvc.perform(post("/api/v1/incidents/{id}/status", testIncident.getId())
                .header("Authorization", "Bearer " + tokenAdmin)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(closeRequest)))
            .andExpect(status().isOk());

        // Verify notification created for reporting citizen
        List<Notification> citizenNotifs = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(citizenA.getId());
        assertThat(citizenNotifs).isNotEmpty();
        Notification closedNotif = citizenNotifs.stream()
            .filter(n -> n.getType() == NotificationType.INCIDENT_CLOSED)
            .findFirst()
            .orElseThrow();

        assertThat(closedNotif.getRecipient().getId()).isEqualTo(citizenA.getId());
        assertThat(closedNotif.getIncident().getId()).isEqualTo(testIncident.getId());
        assertThat(closedNotif.getTitle()).startsWith("Complaint Closed:");

        // Duplicate suppression verification
        Notification dupe = notificationService.createNotification(
            citizenA, testIncident, "Dupe Closed", "Msg", NotificationType.INCIDENT_CLOSED
        );
        assertThat(dupe).isNull();
    }

    @Test
    @DisplayName("12. Lifecycle Event: INCIDENT_ACKNOWLEDGED — Model-supported triage notification persistence and duplicate suppression")
    void testIncidentAcknowledgedModelLifecycleNotification() {
        Notification ackNotif = notificationService.createNotification(
            citizenA,
            testIncident,
            "Complaint Acknowledged: " + (testIncident.getDisplayId() != null ? testIncident.getDisplayId() : "INCIDENT"),
            "Your complaint has been acknowledged by dispatch and prioritized for operational review.",
            NotificationType.INCIDENT_ACKNOWLEDGED
        );

        assertThat(ackNotif).isNotNull();
        assertThat(ackNotif.getType()).isEqualTo(NotificationType.INCIDENT_ACKNOWLEDGED);
        assertThat(ackNotif.getRecipient().getId()).isEqualTo(citizenA.getId());
        assertThat(ackNotif.getIncident().getId()).isEqualTo(testIncident.getId());
        assertThat(ackNotif.isRead()).isFalse();

        // Verify persisted state in repository
        Notification persisted = notificationRepository.findById(ackNotif.getId()).orElseThrow();
        assertThat(persisted.getType()).isEqualTo(NotificationType.INCIDENT_ACKNOWLEDGED);
        assertThat(persisted.getMessage()).contains("prioritized for operational review");

        // Duplicate suppression verification
        Notification dupe = notificationService.createNotification(
            citizenA, testIncident, "Dupe Ack", "Dupe message", NotificationType.INCIDENT_ACKNOWLEDGED
        );
        assertThat(dupe).isNull();
    }

    @Test
    @DisplayName("13. Recurring Lifecycle Events — Follow-up clarification/assignment succeeds after prior alert is read")
    void testFollowUpRecurringNotificationAllowedAfterRead() throws Exception {
        Notification first = notificationService.createNotification(
            citizenA,
            testIncident,
            "Clarification Needed #1",
            "Please share photo of panel breaker.",
            NotificationType.CLARIFICATION_REQUESTED
        );
        assertThat(first).isNotNull();

        // Blocked while still unread
        Notification suppressedWhileUnread = notificationService.createNotification(
            citizenA,
            testIncident,
            "Clarification Needed #2",
            "Duplicate while unread",
            NotificationType.CLARIFICATION_REQUESTED
        );
        assertThat(suppressedWhileUnread).isNull();

        // Mark first notification read
        mockMvc.perform(post("/api/v1/notifications/{id}/read", first.getId())
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.read").value(true));

        // Follow-up clarification notification must now succeed
        Notification second = notificationService.createNotification(
            citizenA,
            testIncident,
            "Clarification Needed #2",
            "Additional clarification requested after citizen response.",
            NotificationType.CLARIFICATION_REQUESTED
        );
        assertThat(second).isNotNull();
        assertThat(second.getId()).isNotEqualTo(first.getId());
        assertThat(second.isRead()).isFalse();
    }
}
