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

    @Test
    @DisplayName("GET /api/v1/reports — Supports combined filters, sorting, pagination boundaries, and strict citizen isolation")
    void testGetReportsCombinedFiltersSortingPaginationAndCitizenIsolation() throws Exception {
        Category networkCategory = categoryRepository.save(new Category("NET_API", "Network API", "Wi-Fi", 1.3));
        User otherCitizen = userRepository.save(new User("other_citizen_filter@campus.edu", "pass", "Other Citizen", Role.ROLE_USER));

        Report rLow = reportRepository.save(new Report(reporter, "Valve Alpha Low", "Corridor valve noise", category, location, 3, 4, 2, false));
        rLow.setStatus(ReportStatus.LINKED);

        Report rHigh = reportRepository.save(new Report(reporter, "Valve Bravo High", "Corridor valve leak", category, location, 9, 8, 12, true));
        rHigh.setStatus(ReportStatus.LINKED);

        Report rMid = reportRepository.save(new Report(reporter, "Valve Charlie Mid", "Corridor valve pressure", category, location, 6, 5, 5, false));
        rMid.setStatus(ReportStatus.LINKED);

        Report rWrongStatus = reportRepository.save(new Report(reporter, "Valve Submitted Only", "Corridor valve check", category, location, 10, 9, 20, true));
        rWrongStatus.setStatus(ReportStatus.SUBMITTED);

        Report rWrongCategory = reportRepository.save(new Report(reporter, "Valve Wi-Fi Box", "Corridor valve router", networkCategory, location, 10, 9, 20, false));
        rWrongCategory.setStatus(ReportStatus.LINKED);

        Report rOtherUser = reportRepository.save(new Report(otherCitizen, "Valve Other Citizen", "Corridor valve leak", category, location, 10, 10, 40, true));
        rOtherUser.setStatus(ReportStatus.LINKED);

        CustomUserDetails citizenPrincipal = new CustomUserDetails(reporter);

        // Combined filters + sorting by userReportedSeverity DESC + page 0 size 2 -> [rHigh (9), rMid (6)]
        mockMvc.perform(get("/api/v1/reports")
                .with(user(citizenPrincipal))
                .param("status", "LINKED")
                .param("categoryId", category.getId().toString())
                .param("locationId", location.getId().toString())
                .param("search", "valve")
                .param("sortBy", "userReportedSeverity")
                .param("direction", "DESC")
                .param("page", "0")
                .param("size", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.page.page").value(0))
            .andExpect(jsonPath("$.page.size").value(2))
            .andExpect(jsonPath("$.page.totalElements").value(3))
            .andExpect(jsonPath("$.page.totalPages").value(2))
            .andExpect(jsonPath("$.data", hasSize(2)))
            .andExpect(jsonPath("$.data[0].id").value(rHigh.getId().toString()))
            .andExpect(jsonPath("$.data[1].id").value(rMid.getId().toString()))
            .andExpect(jsonPath("$.data[?(@.title=='Valve Other Citizen')]").isEmpty());

        // Page 1 returns remaining item [rLow (3)]
        mockMvc.perform(get("/api/v1/reports")
                .with(user(citizenPrincipal))
                .param("status", "LINKED")
                .param("categoryId", category.getId().toString())
                .param("locationId", location.getId().toString())
                .param("search", "valve")
                .param("sortBy", "userReportedSeverity")
                .param("direction", "DESC")
                .param("page", "1")
                .param("size", "2"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.page.page").value(1))
            .andExpect(jsonPath("$.page.totalElements").value(3))
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].id").value(rLow.getId().toString()));

        // Invalid sort property rejected with 400
        mockMvc.perform(get("/api/v1/reports")
                .with(user(citizenPrincipal))
                .param("sortBy", "nonExistentSortField"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));

        // Unmatched query returns clean empty page metadata
        mockMvc.perform(get("/api/v1/reports")
                .with(user(citizenPrincipal))
                .param("search", "nonexistent_report_token_xyz"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(0)))
            .andExpect(jsonPath("$.page.totalElements").value(0))
            .andExpect(jsonPath("$.page.totalPages").value(0));
    }
}
