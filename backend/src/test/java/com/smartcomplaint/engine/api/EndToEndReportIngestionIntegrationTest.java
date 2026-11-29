package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
@org.springframework.security.test.context.support.WithMockUser(username = "admin@campus.edu", authorities = {"ROLE_ADMIN", "ROLE_OPERATOR", "ROLE_USER"})
class EndToEndReportIngestionIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private IncidentPriorityService priorityService;

    private Category waterCategory;
    private Location hostelA;
    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        waterCategory = categoryRepository.save(new Category("WATER_E2E", "Water E2E", "Water supply", 1.5));
        hostelA = locationRepository.save(new Location("HOSTEL_E2E", "Hostel E2E", "Main Block", "Block A", "1st Floor"));
        alice = userRepository.save(new User("alice_e2e@campus.edu", "pass", "Alice E2E", Role.ROLE_USER));
        bob = userRepository.save(new User("bob_e2e@campus.edu", "pass", "Bob E2E", Role.ROLE_USER));

        priorityService.clearHeap();
    }

    @Test
    @DisplayName("End-to-End Orchestration Test — POST Report -> Clustering -> Aggregation -> Heap Reprioritization -> Impact Ripple")
    void testEndToEndReportIngestionAndImpactRipple() throws Exception {
        // Step 1: Submit first report for a new incident
        CreateReportRequest req1 = new CreateReportRequest(
            "Major Water Leak in Hostel Corridor",
            "Water bursting out of main line flooding hallway",
            waterCategory.getId(),
            hostelA.getId(),
            15,
            true,
            8,
            8,
            alice.getId()
        );

        MvcResult result1 = mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req1)))
            .andExpect(status().isCreated())
            .andReturn();

        com.smartcomplaint.engine.dto.common.ApiResponse<ImpactRippleResponse> apiResp1 = objectMapper.readValue(
            result1.getResponse().getContentAsString(),
            new com.fasterxml.jackson.core.type.TypeReference<com.smartcomplaint.engine.dto.common.ApiResponse<ImpactRippleResponse>>() {}
        );
        ImpactRippleResponse response1 = apiResp1.getData();

        UUID incidentId = response1.getIncident().getId();
        double initialPriorityScore = response1.getPriority().getFinalScore();

        assertThat(response1.getClustering().getDecision()).isEqualTo(ClusterDecisionType.CREATE_NEW);
        assertThat(response1.getQueue().getHeapPosition()).isEqualTo(1);
        assertThat(priorityService.getHeapSize()).isEqualTo(1);

        // Step 2: Submit second report from a different user for the same incident
        CreateReportRequest req2 = new CreateReportRequest(
            "Water Burst Flooding Corridor",
            "Severe water main burst in hostel corridor near stairs",
            waterCategory.getId(),
            hostelA.getId(),
            30,
            true,
            10,
            10,
            bob.getId()
        );

        MvcResult result2 = mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req2)))
            .andExpect(status().isCreated())
            .andReturn();

        com.smartcomplaint.engine.dto.common.ApiResponse<ImpactRippleResponse> apiResp2 = objectMapper.readValue(
            result2.getResponse().getContentAsString(),
            new com.fasterxml.jackson.core.type.TypeReference<com.smartcomplaint.engine.dto.common.ApiResponse<ImpactRippleResponse>>() {}
        );
        ImpactRippleResponse response2 = apiResp2.getData();

        // Verify End-to-End Orchestration Invariants
        assertThat(response2.getIncident().getId()).isEqualTo(incidentId); // Linked to same master incident
        assertThat(response2.getClustering().getDecision()).isEqualTo(ClusterDecisionType.MERGE); // Merged automatically
        assertThat(response2.getIncident().getReportCount()).isEqualTo(2); // Report count updated
        assertThat(response2.getPriority().getFinalScore()).isGreaterThan(initialPriorityScore); // Priority score escalated
        assertThat(priorityService.peekHighestPriority().getIncidentId()).isEqualTo(incidentId); // Top of Heap
        assertThat(priorityService.verifyHeapInvariants()).isTrue(); // Custom Max-Heap O(log N) invariants verified
    }
}
