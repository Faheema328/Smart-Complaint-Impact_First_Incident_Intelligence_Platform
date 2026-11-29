package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.request.LoginRequest;
import com.smartcomplaint.engine.dto.request.RegisterRequest;
import com.smartcomplaint.engine.dto.response.AuthResponse;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class EndToEndSecurityIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private Category category;
    private Location location;

    @BeforeEach
    void setUp() {
        category = categoryRepository.save(new Category("E2E_SEC_CAT", "E2E Security Cat", "Security category", 1.5));
        location = locationRepository.save(new Location("E2E_SEC_LOC", "E2E Security Loc", "Main Campus", "Block S", "2nd Floor"));

        // Seed an admin user for RBAC verification
        userRepository.save(new User("admin_e2e_sec@campus.edu", passwordEncoder.encode("AdminPass123"), "Admin E2E Sec", Role.ROLE_ADMIN));
    }

    @Test
    @DisplayName("End-to-End Security Flow — REGISTER -> LOGIN -> JWT RECEIVED -> AUTHENTICATED API REQUEST -> RBAC CHECK -> APPLICATION SERVICE -> SUCCESS")
    void testFullSecurityLifecycle() throws Exception {
        // Step 1: REGISTER new citizen user
        RegisterRequest registerReq = new RegisterRequest("student_e2e@campus.edu", "StudentPass123", "Student E2E");

        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(registerReq)))
            .andExpect(status().isCreated())
            .andReturn();

        AuthResponse regAuth = objectMapper.readValue(regResult.getResponse().getContentAsString(), AuthResponse.class);
        assertThat(regAuth.getAccessToken()).isNotBlank();
        assertThat(regAuth.getUser().getRole()).isEqualTo(Role.ROLE_USER);

        // Step 2: LOGIN with registered credentials
        LoginRequest loginReq = new LoginRequest("student_e2e@campus.edu", "StudentPass123");

        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(loginReq)))
            .andExpect(status().isOk())
            .andReturn();

        AuthResponse loginAuth = objectMapper.readValue(loginResult.getResponse().getContentAsString(), AuthResponse.class);
        String userJwt = loginAuth.getAccessToken();

        // Step 3: AUTHENTICATED API REQUEST — Submit a report with JWT in Authorization header
        CreateReportRequest reportReq = new CreateReportRequest(
            "Secured Incident Ingestion Title",
            "Detailed report content describing the problem",
            category.getId(),
            location.getId(),
            12,
            true,
            7,
            8,
            null // Server resolves reporter from JWT
        );

        MvcResult reportResult = mockMvc.perform(post("/api/v1/reports")
                .header("Authorization", "Bearer " + userJwt)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reportReq)))
            .andExpect(status().isCreated())
            .andReturn();

        ApiResponse<ImpactRippleResponse> apiResponse = objectMapper.readValue(
            reportResult.getResponse().getContentAsString(),
            new TypeReference<ApiResponse<ImpactRippleResponse>>() {}
        );
        ImpactRippleResponse ripple = apiResponse.getData();
        assertThat(ripple.getReport().getId()).isNotNull();
        assertThat(ripple.getIncident().getId()).isNotNull();

        // Step 4: RBAC CHECK — ROLE_USER attempts to access admin-only endpoint -> 403 FORBIDDEN
        mockMvc.perform(get("/api/v1/incidents/queue")
                .header("Authorization", "Bearer " + userJwt))
            .andExpect(status().isForbidden());

        // Step 5: LOGIN AS ADMIN & ACCESS ADMIN ENDPOINT -> 200 OK
        LoginRequest adminLogin = new LoginRequest("admin_e2e_sec@campus.edu", "AdminPass123");
        MvcResult adminLoginResult = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(adminLogin)))
            .andExpect(status().isOk())
            .andReturn();

        AuthResponse adminAuth = objectMapper.readValue(adminLoginResult.getResponse().getContentAsString(), AuthResponse.class);
        String adminJwt = adminAuth.getAccessToken();

        mockMvc.perform(get("/api/v1/incidents/queue")
                .header("Authorization", "Bearer " + adminJwt))
            .andExpect(status().isOk());
    }
}
