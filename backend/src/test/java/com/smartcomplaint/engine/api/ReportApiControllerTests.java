package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.CustomUserDetails;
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
import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
@org.springframework.security.test.context.support.WithMockUser(username = "admin@campus.edu", authorities = {"ROLE_ADMIN", "ROLE_OPERATOR", "ROLE_USER"})
class ReportApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private ReportRepository reportRepository;

    private Category category;
    private Location location;
    private User reporter;

    @BeforeEach
    void setUp() {
        category = categoryRepository.save(new Category("WATER_API", "Water Supply API", "Water supply issues", 1.4));
        location = locationRepository.save(new Location("HOSTEL_C", "Hostel Block C", "South Campus", "Block C", "3rd Floor"));
        reporter = userRepository.save(new User("reporter_api@campus.edu", "pass", "Reporter API", Role.ROLE_USER));
    }

    @Test
    @DisplayName("POST /api/v1/reports — Successful report submission returns Impact Ripple response with 201 Created")
    void testSubmitReportSuccess() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "Burst Pipe in Corridor",
            "Flooding near room 305",
            category.getId(),
            location.getId(),
            20,
            true,
            9,
            8,
            reporter.getId()
        );

        mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.id").exists())
            .andExpect(jsonPath("$.data.report.title").value("Burst Pipe in Corridor"))
            .andExpect(jsonPath("$.data.incident.id").exists())
            .andExpect(jsonPath("$.data.clustering.decision").exists())
            .andExpect(jsonPath("$.data.priority.finalScore").exists())
            .andExpect(jsonPath("$.data.queue.heapPosition").exists())
            .andExpect(jsonPath("$.data.processingStages", hasSize(6)));
    }

    @Test
    @DisplayName("POST /api/v1/reports — Validation failure returns HTTP 400 Bad Request with details")
    void testSubmitReportValidationFailure() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "", // Invalid blank title
            "Short", // Invalid short description
            null, // Missing category
            null, // Missing location
            0,
            false,
            15, // Invalid severity > 10
            0,
            null
        );

        mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("VALIDATION_FAILED"))
            .andExpect(jsonPath("$.error.details", hasSize(greaterThanOrEqualTo(4))));
    }

    @Test
    @DisplayName("GET /api/v1/reports/{id} — Non-existent report returns HTTP 404 Not Found")
    void testGetReportNotFound() throws Exception {
        UUID nonExistentId = UUID.randomUUID();

        mockMvc.perform(get("/api/v1/reports/{id}", nonExistentId))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"));
    }

    @Test
    @DisplayName("GET /api/v1/reports — Returns paginated list of reports")
    void testGetReportsPaginated() throws Exception {
        mockMvc.perform(get("/api/v1/reports")
                .param("page", "0")
                .param("size", "10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isArray())
            .andExpect(jsonPath("$.page.page").value(0))
            .andExpect(jsonPath("$.page.size").value(10));
    }

    @Test
    @DisplayName("POST /api/v1/reports — Anonymous submission succeeds and ensures anonymous user is deactivated with non-plain password")
    void testSubmitReportAnonymousSecure() throws Exception {
        CreateReportRequest request = new CreateReportRequest(
            "Anonymous Water Leak",
            "Water leaking from water cooler near library",
            category.getId(),
            location.getId(),
            10,
            false,
            5,
            3,
            null // anonymous
        );

        mockMvc.perform(post("/api/v1/reports")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.report.id").exists())
            .andExpect(jsonPath("$.data.report.reporter.fullName").value("Anonymous Reporter"))
            .andExpect(jsonPath("$.data.report.reporter.email").value("anonymous@campus.edu"));

        User anon = userRepository.findByEmail("anonymous@campus.edu").orElse(null);
        assertThat(anon).isNotNull();
        assertThat(anon.isActive()).isFalse();
        assertThat(anon.getPasswordHash()).doesNotContain("pass");
    }

    @Test
    @DisplayName("GET /api/v1/reports — Returns actual incidentStatus and priority for linked reports and nulls for unlinked reports")
    void testGetReportsExposesLinkedIncidentStatusAndHandlesUnlinked() throws Exception {
        Incident linkedIncident = new Incident("Ceiling Leak", "Water dripping in corridor", category, location);
        linkedIncident.setDisplayId("INC-777");
        linkedIncident.setCurrentStatus(IncidentStatus.IN_PROGRESS);
        linkedIncident.setCurrentPriorityScore(72.5);
        linkedIncident.setPriorityLevel(PriorityLevel.HIGH);
        linkedIncident = incidentRepository.save(linkedIncident);

        Report linkedReport = new Report(reporter, "Ceiling Leak Report", "Corridor leak", category, location, 8, 7, 15, true);
        linkedReport.setStatus(ReportStatus.LINKED);
        linkedReport.setIncident(linkedIncident);
        linkedReport = reportRepository.save(linkedReport);

        Report unlinkedReport = new Report(reporter, "Unlinked Gate Issue", "Gate sensor glitch", category, location, 4, 3, 2, false);
        unlinkedReport.setStatus(ReportStatus.SUBMITTED);
        unlinkedReport = reportRepository.save(unlinkedReport);

        CustomUserDetails citizenPrincipal = new CustomUserDetails(reporter);

        mockMvc.perform(get("/api/v1/reports")
                .with(user(citizenPrincipal))
                .param("page", "0")
                .param("size", "20"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.title=='Ceiling Leak Report')].status").value(hasItem("LINKED")))
            .andExpect(jsonPath("$.data[?(@.title=='Ceiling Leak Report')].incidentStatus").value(hasItem("IN_PROGRESS")))
            .andExpect(jsonPath("$.data[?(@.title=='Ceiling Leak Report')].priorityScore").value(hasItem(72.5)))
            .andExpect(jsonPath("$.data[?(@.title=='Ceiling Leak Report')].priorityLevel").value(hasItem("HIGH")))
            .andExpect(jsonPath("$.data[?(@.title=='Ceiling Leak Report')].incidentDisplayId").value(hasItem("INC-777")))
            .andExpect(jsonPath("$.data[?(@.title=='Unlinked Gate Issue')].status").value(hasItem("SUBMITTED")))
            .andExpect(jsonPath("$.data[?(@.title=='Unlinked Gate Issue')].incidentId").value(hasItem(nullValue())))
            .andExpect(jsonPath("$.data[?(@.title=='Unlinked Gate Issue')].incidentStatus").value(hasItem(nullValue())))
            .andExpect(jsonPath("$.data[?(@.title=='Unlinked Gate Issue')].priorityScore").value(hasItem(nullValue())))
            .andExpect(jsonPath("$.data[?(@.title=='Unlinked Gate Issue')].priorityLevel").value(hasItem(nullValue())));

        mockMvc.perform(get("/api/v1/reports/{id}", linkedReport.getId())
                .with(user(citizenPrincipal)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("LINKED"))
            .andExpect(jsonPath("$.data.incidentStatus").value("IN_PROGRESS"))
            .andExpect(jsonPath("$.data.priorityScore").value(72.5))
            .andExpect(jsonPath("$.data.priorityLevel").value("HIGH"));

        mockMvc.perform(get("/api/v1/reports/{id}", unlinkedReport.getId())
                .with(user(citizenPrincipal)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("SUBMITTED"))
            .andExpect(jsonPath("$.data.incidentId").value(nullValue()))
            .andExpect(jsonPath("$.data.incidentStatus").value(nullValue()))
            .andExpect(jsonPath("$.data.priorityScore").value(nullValue()))
            .andExpect(jsonPath("$.data.priorityLevel").value(nullValue()));
    }
}
