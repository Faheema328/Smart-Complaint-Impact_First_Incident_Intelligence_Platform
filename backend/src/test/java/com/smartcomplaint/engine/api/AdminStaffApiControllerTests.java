package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateStaffRequest;
import com.smartcomplaint.engine.dto.request.UpdateStaffStatusRequest;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class AdminStaffApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private User adminUser;
    private User operatorUser;
    private User regularUser;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.save(new User("admin_staff_test@campus.edu", passwordEncoder.encode("AdminPass123!"), "Admin Staff Test", Role.ROLE_ADMIN));
        operatorUser = userRepository.save(new User("operator_staff_test@campus.edu", passwordEncoder.encode("OpPass123!"), "Operator Staff Test", Role.ROLE_OPERATOR));
        regularUser = userRepository.save(new User("user_staff_test@campus.edu", passwordEncoder.encode("UserPass123!"), "User Staff Test", Role.ROLE_USER));
    }

    @Test
    @DisplayName("1. Admin can create operator account successfully")
    @WithMockUser(username = "admin_staff_test@campus.edu", authorities = {"ROLE_ADMIN"})
    void testAdminCanCreateOperator() throws Exception {
        CreateStaffRequest request = new CreateStaffRequest("New Operator", "new_op@smartcomplaint.campus", "OperatorPass123!");

        mockMvc.perform(post("/api/v1/admin/staff")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.name").value("New Operator"))
            .andExpect(jsonPath("$.data.email").value("new_op@smartcomplaint.campus"))
            .andExpect(jsonPath("$.data.role").value("ROLE_OPERATOR"))
            .andExpect(jsonPath("$.data.active").value(true))
            .andExpect(jsonPath("$.data.password").doesNotExist())
            .andExpect(jsonPath("$.data.passwordHash").doesNotExist());

        // Verify DB persistence & password hashing
        User created = userRepository.findByEmail("new_op@smartcomplaint.campus").orElse(null);
        assertNotNull(created);
        assertEquals(Role.ROLE_OPERATOR, created.getRole());
        assertTrue(passwordEncoder.matches("OperatorPass123!", created.getPasswordHash()));
        assertNotEquals("OperatorPass123!", created.getPasswordHash());
    }

    @Test
    @DisplayName("2. User (ROLE_USER) cannot create operator — Returns 403 Forbidden")
    @WithMockUser(username = "user_staff_test@campus.edu", authorities = {"ROLE_USER"})
    void testUserCannotCreateOperator() throws Exception {
        CreateStaffRequest request = new CreateStaffRequest("Unauthorized Op", "unauth_user@campus.edu", "Pass123!");

        mockMvc.perform(post("/api/v1/admin/staff")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("3. Operator (ROLE_OPERATOR) cannot create operator — Returns 403 Forbidden")
    @WithMockUser(username = "operator_staff_test@campus.edu", authorities = {"ROLE_OPERATOR"})
    void testOperatorCannotCreateOperator() throws Exception {
        CreateStaffRequest request = new CreateStaffRequest("Unauthorized Op", "unauth_op@campus.edu", "Pass123!");

        mockMvc.perform(post("/api/v1/admin/staff")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("4. Duplicate email rejected for staff creation")
    @WithMockUser(username = "admin_staff_test@campus.edu", authorities = {"ROLE_ADMIN"})
    void testDuplicateEmailRejected() throws Exception {
        CreateStaffRequest request = new CreateStaffRequest("Duplicate Staff", "user_staff_test@campus.edu", "Pass123!");

        mockMvc.perform(post("/api/v1/admin/staff")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.message").value("A user with this email address already exists"));
    }

    @Test
    @DisplayName("5. Unauthenticated call to /api/v1/admin/staff returns 401 Unauthorized")
    void testUnauthenticatedStaffAccess() throws Exception {
        mockMvc.perform(get("/api/v1/admin/staff"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("6. Admin can retrieve staff list via GET /api/v1/admin/staff")
    @WithMockUser(username = "admin_staff_test@campus.edu", authorities = {"ROLE_ADMIN"})
    void testGetStaffList() throws Exception {
        mockMvc.perform(get("/api/v1/admin/staff"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.data[0].email").exists());
    }

    @Test
    @DisplayName("7. Admin can deactivate and reactivate an operator via PATCH /api/v1/admin/staff/{id}/status")
    @WithMockUser(username = "admin_staff_test@campus.edu", authorities = {"ROLE_ADMIN"})
    void testAdminCanDeactivateAndReactivateOperator() throws Exception {
        mockMvc.perform(patch("/api/v1/admin/staff/{id}/status", operatorUser.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(false))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.active").value(false));

        assertFalse(userRepository.findById(operatorUser.getId()).orElseThrow().isActive());

        mockMvc.perform(patch("/api/v1/admin/staff/{id}/status", operatorUser.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(true))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.active").value(true));

        assertTrue(userRepository.findById(operatorUser.getId()).orElseThrow().isActive());
    }

    @Test
    @DisplayName("8. Admin cannot deactivate their own active session account — Returns 400 Bad Request")
    @WithMockUser(username = "admin_staff_test@campus.edu", authorities = {"ROLE_ADMIN"})
    void testAdminCannotDeactivateSelf() throws Exception {
        mockMvc.perform(patch("/api/v1/admin/staff/{id}/status", adminUser.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(false))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
    }

    @Test
    @DisplayName("9. Operator cannot update staff status — Returns 403 Forbidden")
    @WithMockUser(username = "operator_staff_test@campus.edu", authorities = {"ROLE_OPERATOR"})
    void testOperatorCannotUpdateStaffStatus() throws Exception {
        mockMvc.perform(patch("/api/v1/admin/staff/{id}/status", operatorUser.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateStaffStatusRequest(false))))
            .andExpect(status().isForbidden());
    }
}
