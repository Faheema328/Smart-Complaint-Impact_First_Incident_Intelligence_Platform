package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.AssignIncidentRequest;
import com.smartcomplaint.engine.dto.request.UpdateStatusRequest;
import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import com.smartcomplaint.engine.security.JwtService;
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

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class OperationalWorkflowApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private AssignmentRepository assignmentRepository;
    @Autowired private StatusHistoryRepository statusHistoryRepository;
    @Autowired private ResolutionRecordRepository resolutionRecordRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private IncidentPriorityService priorityService;

    private User adminUser;
    private User operatorUser;
    private User operatorUser2;
    private User inactiveOperator;
    private User citizenUser;

    private String adminToken;
    private String operatorToken;
    private String citizenToken;

    private Incident testIncident;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.save(new User("admin_ops@test.com", "pass", "Admin Ops", Role.ROLE_ADMIN));
        operatorUser = userRepository.save(new User("ops1@test.com", "pass", "Operator One", Role.ROLE_OPERATOR));
        operatorUser2 = userRepository.save(new User("ops2@test.com", "pass", "Operator Two", Role.ROLE_OPERATOR));
        
        inactiveOperator = new User("inactive_ops@test.com", "pass", "Inactive Ops", Role.ROLE_OPERATOR);
        inactiveOperator.setActive(false);
        inactiveOperator = userRepository.save(inactiveOperator);

        citizenUser = userRepository.save(new User("citizen_ops@test.com", "pass", "Citizen User", Role.ROLE_USER));

        adminToken = jwtService.generateToken(adminUser);
        operatorToken = jwtService.generateToken(operatorUser);
        citizenToken = jwtService.generateToken(citizenUser);

        Category category = categoryRepository.save(new Category("OPS_CAT", "Ops Category", "Desc", 1.0));
        Location location = locationRepository.save(new Location("OPS_LOC", "Ops Location", "Building 1", "B1", "101"));

        testIncident = new Incident("Water leak on 1st floor", "Severe pipe leak", category, location);
        testIncident.setPriorityLevel(PriorityLevel.HIGH);
        testIncident.setCurrentPriorityScore(78.5);
        testIncident = incidentRepository.save(testIncident);
    }

    @Test
    @DisplayName("1 & 12 & 13. Admin can assign operator, creating Assignment, StatusHistory, and AuditLog")
    void adminCanAssignOperator() throws Exception {
        AssignIncidentRequest request = new AssignIncidentRequest(operatorUser.getId(), "Assigning to main operator");

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignee.id").value(operatorUser.getId().toString()))
                .andExpect(jsonPath("$.data.notes").value("Assigning to main operator"));

        Incident updated = incidentRepository.findById(testIncident.getId()).orElseThrow();
        assertThat(updated.getAssignedUser().getId()).isEqualTo(operatorUser.getId());
        assertThat(updated.getCurrentStatus()).isEqualTo(IncidentStatus.ASSIGNED);

        assertThat(assignmentRepository.findByIncidentIdOrderByAssignedAtDesc(testIncident.getId())).hasSize(1);
        assertThat(statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(testIncident.getId())).hasSize(1);
        assertThat(auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", testIncident.getId().toString())).hasSize(1);
    }

    @Test
    @DisplayName("2. Admin can reassign operator and historical assignments are preserved")
    void adminCanReassignOperator() throws Exception {
        // Initial assignment
        AssignIncidentRequest req1 = new AssignIncidentRequest(operatorUser.getId(), "First assignment");
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isOk());

        // Reassignment
        AssignIncidentRequest req2 = new AssignIncidentRequest(operatorUser2.getId(), "Reassigning to backup operator");
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/reassign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assignee.id").value(operatorUser2.getId().toString()));

        Incident updated = incidentRepository.findById(testIncident.getId()).orElseThrow();
        assertThat(updated.getAssignedUser().getId()).isEqualTo(operatorUser2.getId());

        // Verify assignment history preserved (2 assignments total)
        assertThat(assignmentRepository.findByIncidentIdOrderByAssignedAtDesc(testIncident.getId())).hasSize(2);
    }

    @Test
    @DisplayName("3. Cannot assign nonexistent user")
    void cannotAssignNonexistentUser() throws Exception {
        AssignIncidentRequest request = new AssignIncidentRequest(UUID.randomUUID(), "Ghost user");

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("4. Cannot assign inactive user")
    void cannotAssignInactiveUser() throws Exception {
        AssignIncidentRequest request = new AssignIncidentRequest(inactiveOperator.getId(), "Inactive user");

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("5. Cannot assign ROLE_USER as operator")
    void cannotAssignCitizenAsOperator() throws Exception {
        AssignIncidentRequest request = new AssignIncidentRequest(citizenUser.getId(), "Citizen user");

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("6. Operator can access own workload")
    void operatorCanAccessOwnWorkload() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        incidentRepository.save(testIncident);

        mockMvc.perform(get("/api/v1/operator/workload")
                .header("Authorization", "Bearer " + operatorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.myAssignedIncidentsCount").value(1))
                .andExpect(jsonPath("$.data.assignedIncidents[0].id").value(testIncident.getId().toString()));
    }

    @Test
    @DisplayName("7. Operator cannot access admin staff management")
    void operatorCannotAccessAdminStaffManagement() throws Exception {
        mockMvc.perform(get("/api/v1/admin/staff")
                .header("Authorization", "Bearer " + operatorToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("8 & 15. ROLE_USER cannot access operational mutation endpoints and receives 403")
    void citizenCannotAccessOperationalEndpoints() throws Exception {
        AssignIncidentRequest request = new AssignIncidentRequest(operatorUser.getId(), "Unauthorized assign");

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());

        UpdateStatusRequest statusRequest = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Unauthorized status change", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(statusRequest)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("9, 11 & 14. Valid status transition to RESOLVED creates StatusHistory, AuditLog and ResolutionRecord")
    void validStatusTransitionToResolvedCreatesResolutionRecord() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.IN_PROGRESS);
        incidentRepository.save(testIncident);

        UpdateStatusRequest request = new UpdateStatusRequest(
                IncidentStatus.RESOLVED,
                "Pipe repaired and pressure tested",
                "Replaced faulty valve",
                "Root cause: worn out washer",
                "https://images.campus/proof.jpg"
        );

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentStatus").value("RESOLVED"));

        assertThat(resolutionRecordRepository.findByIncidentId(testIncident.getId())).isPresent();
        ResolutionRecord record = resolutionRecordRepository.findByIncidentId(testIncident.getId()).orElseThrow();
        assertThat(record.getResolutionSummary()).isEqualTo("Replaced faulty valve");
        assertThat(record.getResolvedBy().getId()).isEqualTo(operatorUser.getId());

        assertThat(statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(testIncident.getId())).hasSize(1);
    }

    @Test
    @DisplayName("10. Operator cannot change status of an incident assigned to another operator")
    void operatorCannotUpdateOtherOperatorIncident() throws Exception {
        testIncident.setAssignedUser(operatorUser2);
        incidentRepository.save(testIncident);

        UpdateStatusRequest request = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Stealing ticket", null, null, null);

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        // Operator cannot update status of an unassigned incident
        testIncident.setAssignedUser(null);
        incidentRepository.save(testIncident);

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("16. Unauthenticated request receives 401")
    void unauthenticatedRequestReceives401() throws Exception {
        mockMvc.perform(get("/api/v1/operator/workload"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("17. State Machine: REPORTED cannot transition directly via status endpoint")
    void reportedCannotTransitionDirectlyViaStatusEndpoint() throws Exception {
        // Direct jump to IN_PROGRESS rejected
        UpdateStatusRequest reqInProgress = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Bypassing assignment", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqInProgress)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("must be assigned via the assignment workflow")));

        // Direct jump to RESOLVED rejected
        UpdateStatusRequest reqResolved = new UpdateStatusRequest(IncidentStatus.RESOLVED, "Direct resolve", "Fixed", null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqResolved)))
                .andExpect(status().isBadRequest());

        // Attempting to set ASSIGNED via status endpoint rejected
        UpdateStatusRequest reqAssigned = new UpdateStatusRequest(IncidentStatus.ASSIGNED, "Manual assign attempt", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqAssigned)))
                .andExpect(status().isBadRequest());

        // Attempting to set TRIAGED rejected
        UpdateStatusRequest reqTriaged = new UpdateStatusRequest(IncidentStatus.TRIAGED, "Manual triaged attempt", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqTriaged)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("18. State Machine: ASSIGNED transitions only to IN_PROGRESS, rejecting jumps and backward transitions")
    void assignedTransitionsOnlyToInProgress() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.ASSIGNED);
        incidentRepository.save(testIncident);

        // Direct jump ASSIGNED -> RESOLVED rejected
        UpdateStatusRequest reqResolved = new UpdateStatusRequest(IncidentStatus.RESOLVED, "Direct resolve", "Fixed", null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqResolved)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("Work must be initiated (IN_PROGRESS) first")));

        // Backward transition ASSIGNED -> REPORTED rejected
        UpdateStatusRequest reqReported = new UpdateStatusRequest(IncidentStatus.REPORTED, "Going backwards", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqReported)))
                .andExpect(status().isBadRequest());

        // Valid transition ASSIGNED -> IN_PROGRESS succeeds
        UpdateStatusRequest reqInProgress = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Technician on site", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqInProgress)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentStatus").value("IN_PROGRESS"));
    }

    @Test
    @DisplayName("19. State Machine: IN_PROGRESS rejects backward jumps, allows RESOLVED")
    void inProgressRejectsInvalidTransitions() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.IN_PROGRESS);
        incidentRepository.save(testIncident);

        // Backward transition IN_PROGRESS -> ASSIGNED rejected
        UpdateStatusRequest reqAssigned = new UpdateStatusRequest(IncidentStatus.ASSIGNED, "Going backwards", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqAssigned)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("Incident must be resolved through the resolution workflow")));

        // Direct jump IN_PROGRESS -> CLOSED rejected
        UpdateStatusRequest reqClosed = new UpdateStatusRequest(IncidentStatus.CLOSED, "Direct close", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqClosed)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("20. State Machine: Only Admin can close RESOLVED incident; operator is rejected with 403; backward transitions rejected")
    void onlyAdminCanCloseResolvedIncident() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.RESOLVED);
        incidentRepository.save(testIncident);

        // Operator attempting to close resolved incident receives 403 Forbidden
        UpdateStatusRequest reqCloseByOperator = new UpdateStatusRequest(IncidentStatus.CLOSED, "Operator closing", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqCloseByOperator)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.message").value("Only administrators are authorized to close resolved incidents"));

        // Backward transition from RESOLVED to IN_PROGRESS rejected
        UpdateStatusRequest reqReopen = new UpdateStatusRequest(IncidentStatus.IN_PROGRESS, "Reopening", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqReopen)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("Resolved incidents can only transition to CLOSED")));

        // Admin closing resolved incident succeeds
        UpdateStatusRequest reqCloseByAdmin = new UpdateStatusRequest(IncidentStatus.CLOSED, "Admin verified and closed", null, null, null);
        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reqCloseByAdmin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentStatus").value("CLOSED"));
    }

    @Test
    @DisplayName("21. Priority Heap Sync — Resolving an incident immediately evicts it from the active Max-Heap queue")
    void resolvingIncidentRemovesItFromPriorityHeap() throws Exception {
        IncidentPriorityContext ctx = new IncidentPriorityContext(
            testIncident.getId(), 8, 8, 25, true, testIncident.getCategory().getDefaultSeverityWeight(), java.time.Instant.now()
        );
        priorityService.insertOrUpdateIncident(ctx);
        assertThat(priorityService.containsIncident(testIncident.getId())).isTrue();

        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.IN_PROGRESS);
        incidentRepository.save(testIncident);

        UpdateStatusRequest resolveRequest = new UpdateStatusRequest(
            IncidentStatus.RESOLVED,
            "Resolved and verified",
            "Replaced pipe segment",
            "Joint crack",
            null
        );

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                .header("Authorization", "Bearer " + operatorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(resolveRequest)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.currentStatus").value("RESOLVED"));

        assertThat(priorityService.containsIncident(testIncident.getId())).isFalse();

        mockMvc.perform(get("/api/v1/incidents/queue")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.incidentId=='" + testIncident.getId() + "')]").isEmpty());
    }

    @Test
    @DisplayName("22. Terminal Lifecycle Protection: CLOSED incidents cannot be reopened or transitioned by admin or operator")
    void closedIncidentIsTerminalForAdminAndOperator() throws Exception {
        testIncident.setAssignedUser(operatorUser);
        testIncident.setCurrentStatus(IncidentStatus.CLOSED);
        incidentRepository.save(testIncident);

        for (IncidentStatus targetStatus : new IncidentStatus[]{
                IncidentStatus.REPORTED, IncidentStatus.TRIAGED, IncidentStatus.ASSIGNED,
                IncidentStatus.IN_PROGRESS, IncidentStatus.RESOLVED, IncidentStatus.CLOSED}) {
            UpdateStatusRequest req = new UpdateStatusRequest(targetStatus, "Attempt transition out of CLOSED", null, null, null);
            mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                    .header("Authorization", "Bearer " + adminToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("CLOSED")));

            mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/status")
                    .header("Authorization", "Bearer " + operatorToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());
        }
    }

    @Test
    @DisplayName("23. Lifecycle Assignment Guard: Reject assign/reassign on CLOSED and RESOLVED incidents while allowing active ones")
    void closedAndResolvedIncidentsCannotBeAssignedOrReassigned() throws Exception {
        AssignIncidentRequest assignReq = new AssignIncidentRequest(operatorUser.getId(), "Assign attempt");
        AssignIncidentRequest reassignReq = new AssignIncidentRequest(operatorUser2.getId(), "Reassign attempt");

        testIncident.setCurrentStatus(IncidentStatus.RESOLVED);
        testIncident.setAssignedUser(operatorUser);
        incidentRepository.save(testIncident);

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("RESOLVED")));

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/reassign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reassignReq)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("RESOLVED")));

        testIncident.setCurrentStatus(IncidentStatus.CLOSED);
        incidentRepository.save(testIncident);

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/assign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("CLOSED")));

        mockMvc.perform(post("/api/v1/incidents/" + testIncident.getId() + "/reassign")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reassignReq)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message").value(org.hamcrest.Matchers.containsString("CLOSED")));
    }
}
