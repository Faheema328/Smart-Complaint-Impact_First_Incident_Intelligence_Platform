package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.service.IncidentDisplayIdService;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class IncidentDisplayIdConsistencyIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private IncidentPriorityService priorityService;
    @Autowired private IncidentDisplayIdService displayIdService;

    private Category category;
    private Location location;
    private User citizen;

    @BeforeEach
    void setUp() {
        category = categoryRepository.save(new Category("DISP_CAT", "Display Test Cat", "Category for display testing", 1.5));
        location = locationRepository.save(new Location("DISP_LOC", "Display Test Loc", "Main Building", "Block D", "2nd Floor"));
        citizen = userRepository.save(new User("citizen_disp@campus.edu", "password123", "Display Citizen", Role.ROLE_USER));
        priorityService.clearHeap();
    }

    @Test
    @DisplayName("Verify identical incident displayId across citizen report, admin incident detail, and operator queue")
    @WithMockUser(username = "admin@campus.edu", authorities = {"ROLE_ADMIN", "ROLE_OPERATOR", "ROLE_USER"})
    void testIncidentDisplayIdConsistencyAcrossAllEndpoints() throws Exception {
        // 1. Citizen submits complaint
        CreateReportRequest request = new CreateReportRequest(
            "Burst Pipe Flooding Corridor",
            "Continuous high pressure water leakage in corridor",
            category.getId(),
            location.getId(),
            25,
            false,
            8,
            8,
            citizen.getId()
        );

        MvcResult submitResult = mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andReturn();

        JsonNode submitNode = objectMapper.readTree(submitResult.getResponse().getContentAsString());
        JsonNode incidentNode = submitNode.path("data").path("incident");
        String incidentIdStr = incidentNode.path("id").asText();
        String displayId = incidentNode.path("displayId").asText();

        assertThat(incidentIdStr).isNotBlank();
        assertThat(displayId).isNotBlank();
        assertThat(displayId).startsWith("INC-");

        // 2. Admin retrieves incident detail via GET /api/v1/incidents/{id}
        MvcResult adminDetailResult = mockMvc.perform(get("/api/v1/incidents/" + incidentIdStr)
                .contentType(MediaType.APPLICATION_JSON))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode adminDetailNode = objectMapper.readTree(adminDetailResult.getResponse().getContentAsString());
        JsonNode adminInc = adminDetailNode.path("data").path("incident");
        String adminDisplayId = adminInc.path("displayId").asText();
        String adminId = adminInc.path("id").asText();

        assertThat(adminId).isEqualTo(incidentIdStr);
        assertThat(adminDisplayId).isEqualTo(displayId);

        // 3. Operator/Admin retrieves priority queue via GET /api/v1/incidents/queue
        MvcResult queueResult = mockMvc.perform(get("/api/v1/incidents/queue")
                .contentType(MediaType.APPLICATION_JSON))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode queueNodes = objectMapper.readTree(queueResult.getResponse().getContentAsString()).path("data");
        assertThat(queueNodes.isArray()).isTrue();
        boolean foundInQueue = false;
        for (JsonNode node : queueNodes) {
            if (node.path("incidentId").asText().equals(incidentIdStr)) {
                assertThat(node.path("displayId").asText()).isEqualTo(displayId);
                foundInQueue = true;
                break;
            }
        }
        assertThat(foundInQueue).isTrue();

        // 4. Citizen retrieves own reports via GET /api/v1/reports
        MvcResult citizenReportsResult = mockMvc.perform(get("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode reportsNode = objectMapper.readTree(citizenReportsResult.getResponse().getContentAsString()).path("data");
        assertThat(reportsNode.isArray()).isTrue();
        boolean foundInReports = false;
        for (JsonNode rep : reportsNode) {
            if (rep.path("incidentId").asText().equals(incidentIdStr)) {
                assertThat(rep.path("incidentDisplayId").asText()).isEqualTo(displayId);
                foundInReports = true;
                break;
            }
        }
        assertThat(foundInReports).isTrue();
    }

    @Test
    @DisplayName("Verify IncidentDisplayIdService query resolution and sequential generation in H2 dev profile")
    void testDisplayIdServiceQueryResolutionAndSequentialGeneration() {
        assertThat(displayIdService.getSequenceQuery()).isEqualTo("SELECT nextval('incident_display_id_seq')");

        String id1 = displayIdService.getNextDisplayId();
        String id2 = displayIdService.getNextDisplayId();

        assertThat(id1).matches("^INC-\\d{3,}$");
        assertThat(id2).matches("^INC-\\d{3,}$");
        assertThat(id1).isNotEqualTo(id2);

        int num1 = Integer.parseInt(id1.substring(4));
        int num2 = Integer.parseInt(id2.substring(4));
        assertThat(num2).isEqualTo(num1 + 1);
    }
}
