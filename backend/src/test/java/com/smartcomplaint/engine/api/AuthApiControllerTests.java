package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.LoginRequest;
import com.smartcomplaint.engine.dto.request.RegisterRequest;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class AuthApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        User existingUser = new User("existing_auth@campus.edu", passwordEncoder.encode("SecretPass123"), "Existing Auth User", Role.ROLE_USER);
        userRepository.save(existingUser);
    }

    @Test
    @DisplayName("POST /api/v1/auth/register — Registers new user with BCrypt hash, default ROLE_USER, and returns JWT token")
    void testRegisterSuccess() throws Exception {
        RegisterRequest request = new RegisterRequest("New.Auth@Example.COM", "Password123", "  New Student  ");

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.accessToken").exists())
            .andExpect(jsonPath("$.tokenType").value("Bearer"))
            .andExpect(jsonPath("$.user.email").value("new.auth@example.com"))
            .andExpect(jsonPath("$.user.fullName").value("New Student"))
            .andExpect(jsonPath("$.user.role").value("ROLE_USER"))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andExpect(jsonPath("$.user.password").doesNotExist())
            .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
            .andReturn();

        User savedUser = userRepository.findByEmail("new.auth@example.com").orElseThrow();
        assertThat(passwordEncoder.matches("Password123", savedUser.getPasswordHash())).isTrue();

        // Registered user can immediately authenticate with that email and password
        LoginRequest loginRequest = new LoginRequest("new.auth@example.com", "Password123");
        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(loginRequest)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").exists())
            .andExpect(jsonPath("$.user.email").value("new.auth@example.com"));
    }

    @Test
    @DisplayName("POST /api/v1/auth/register — Rejects invalid email, short password, and short full name")
    void testRegisterValidationFailures() throws Exception {
        RegisterRequest invalidEmailAndShortPassword = new RegisterRequest("not-an-email", "12345", "Valid Name");

        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(invalidEmailAndShortPassword)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("VALIDATION_FAILED"))
            .andExpect(jsonPath("$.error.details", hasItem(containsString("email:"))))
            .andExpect(jsonPath("$.error.details", hasItem(containsString("password:"))));

        RegisterRequest paddedShortName = new RegisterRequest("valid@example.com", "Password123", " A ");

        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(paddedShortName)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("Full name")));
    }

    @Test
    @DisplayName("POST /api/v1/auth/register — Server-side forces ROLE_USER; caller cannot self-assign ROLE_ADMIN")
    void testRegisterPrivilegeEscalationPrevented() throws Exception {
        String jsonPayload = """
            {
              "email": "hacker@campus.edu",
              "password": "Password123",
              "fullName": "Hacker User",
              "role": "ROLE_ADMIN"
            }
            """;

        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.role").value("ROLE_USER"));

        User savedUser = userRepository.findByEmail("hacker@campus.edu").orElseThrow();
        assertThat(savedUser.getRole()).isEqualTo(Role.ROLE_USER);
    }

    @Test
    @DisplayName("POST /api/v1/auth/register — Duplicate email registration returns HTTP 400 Bad Request")
    void testRegisterDuplicateEmail() throws Exception {
        RegisterRequest request = new RegisterRequest("existing_auth@campus.edu", "Password123", "Duplicate User");

        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("already exists")));
    }

    @Test
    @DisplayName("POST /api/v1/auth/login — Valid credentials return JWT access token")
    void testLoginSuccess() throws Exception {
        LoginRequest request = new LoginRequest("existing_auth@campus.edu", "SecretPass123");

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").exists())
            .andExpect(jsonPath("$.tokenType").value("Bearer"))
            .andExpect(jsonPath("$.user.email").value("existing_auth@campus.edu"))
            .andExpect(jsonPath("$.password").doesNotExist())
            .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    @DisplayName("POST /api/v1/auth/login — Invalid password returns safe error")
    void testLoginInvalidPassword() throws Exception {
        LoginRequest request = new LoginRequest("existing_auth@campus.edu", "WrongPassword");

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("Invalid email or password")));
    }

    @Test
    @DisplayName("POST /api/v1/auth/login — Unknown email returns safe error")
    void testLoginUnknownUser() throws Exception {
        LoginRequest request = new LoginRequest("unknown@campus.edu", "Password123");

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("Invalid email or password")));
    }

    @Test
    @DisplayName("Disabled user login — Rejects authentication for inactive user account")
    void testDisabledUserLoginRejected() throws Exception {
        User disabledUser = new User("disabled@campus.edu", passwordEncoder.encode("Password123"), "Disabled User", Role.ROLE_USER);
        disabledUser.setActive(false);
        userRepository.save(disabledUser);

        LoginRequest request = new LoginRequest("disabled@campus.edu", "Password123");

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("inactive")));
    }
}
