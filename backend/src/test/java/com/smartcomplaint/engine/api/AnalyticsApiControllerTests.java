package com.smartcomplaint.engine.api;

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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class AnalyticsApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private ClusteringDecisionRepository clusteringDecisionRepository;
    @Autowired private StatusHistoryRepository statusHistoryRepository;
    @Autowired private AuditLogRepository auditLogRepository;
    @Autowired private PriorityAssessmentRepository priorityAssessmentRepository;
    @Autowired private AssignmentRepository assignmentRepository;
    @Autowired private ResolutionRecordRepository resolutionRecordRepository;
    @Autowired private CommentRepository commentRepository;

    private User adminUser;
    private User operatorUser;
    private User citizenUser;

    private String adminToken;
    private String operatorToken;
    private String citizenToken;

    private Category category;
    private Location location;
    private Incident criticalIncident;

    @BeforeEach
    void setUp() {
        // Isolate analytics test fixtures from startup records in dependency-safe order
        clusteringDecisionRepository.deleteAll();
        reportRepository.deleteAll();
        statusHistoryRepository.deleteAll();
        auditLogRepository.deleteAll();
        priorityAssessmentRepository.deleteAll();
        assignmentRepository.deleteAll();
        resolutionRecordRepository.deleteAll();
        commentRepository.deleteAll();
        incidentRepository.deleteAll();

        adminUser = userRepository.save(new User("admin_analytics@test.com", "pass", "Admin Analytics", Role.ROLE_ADMIN));
        operatorUser = userRepository.save(new User("ops_analytics@test.com", "pass", "Ops Analytics", Role.ROLE_OPERATOR));
        citizenUser = userRepository.save(new User("citizen_analytics@test.com", "pass", "Citizen Analytics", Role.ROLE_USER));

        adminToken = jwtService.generateToken(adminUser);
        operatorToken = jwtService.generateToken(operatorUser);
        citizenToken = jwtService.generateToken(citizenUser);

        category = categoryRepository.save(new Category("ANALYTICS_CAT", "Analytics Category", "Desc", 1.5));
        location = locationRepository.save(new Location("ANALYTICS_LOC", "Analytics Location", "Main Building", "A", "101"));

        criticalIncident = new Incident("Critical Power Outage", "Severe power breakdown", category, location);
        criticalIncident.setPriorityLevel(PriorityLevel.CRITICAL);
        criticalIncident.setCurrentPriorityScore(88.5);
        criticalIncident.setAssignedUser(operatorUser);
        criticalIncident = incidentRepository.save(criticalIncident);

        Report r1 = new Report(citizenUser, "Power outage in Lab 1", "No power", category, location, 8, 9, 25, true);
        r1.setIncident(criticalIncident);
        r1.setStatus(ReportStatus.LINKED);
        r1 = reportRepository.save(r1);

        clusteringDecisionRepository.save(new ClusteringDecision(
            r1, criticalIncident, 0.95, ClusterDecisionType.CREATE_NEW, DuplicateClassification.EXACT_DUPLICATE,
            1.0, 1.0, 0.9, 0.8, 1.0, "New incident created for severe report"
        ));
    }

    @Test
    @DisplayName("1. Citizen receiving 403 Forbidden for analytics endpoints")
    void citizenForbiddenFromAnalytics() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/overview")
                .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("2 & 4. Admin and Operator can access Analytics Overview")
    void adminAndOperatorCanAccessOverview() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/overview")
                .header("Authorization", "Bearer " + operatorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncidents").value(1))
                .andExpect(jsonPath("$.data.criticalIncidents").value(1))
                .andExpect(jsonPath("$.data.safetyIncidents").value(1));

        mockMvc.perform(get("/api/v1/analytics/overview")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalIncidents").value(1));
    }

    @Test
    @DisplayName("3. Operator forbidden from organization-wide staff analytics")
    void operatorForbiddenFromStaffAnalytics() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/operators")
                .header("Authorization", "Bearer " + operatorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/analytics/operators")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray());
    }

    @Test
    @DisplayName("5. Unauthenticated request receives 401")
    void unauthenticatedRequestReceives401() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/overview"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("7. Priority distribution endpoint returns correct statistics")
    void priorityDistributionCalculatesStats() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/priority-distribution")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.criticalCount").value(1))
                .andExpect(jsonPath("$.data.averagePriorityScore").value(88.5));
    }

    @Test
    @DisplayName("8. Status distribution endpoint returns correct counts")
    void statusDistributionCounts() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/status-distribution")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reportedCount").value(1));
    }

    @Test
    @DisplayName("9. Category analytics endpoint aggregates category data")
    void categoryAnalyticsAggregates() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/categories")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].categoryName").value("Analytics Category"));
    }

    @Test
    @DisplayName("10. Location analytics endpoint aggregates location data")
    void locationAnalyticsAggregates() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/locations")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].locationName").value("Analytics Location"));
    }

    @Test
    @DisplayName("11. Resolution analytics returns empty/null fields when no resolutions exist")
    void resolutionAnalyticsHandlesEmpty() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/resolution")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasHistoricalData").value(false));
    }

    @Test
    @DisplayName("12. Safety analytics returns safety hazard metrics")
    void safetyAnalyticsReturnsMetrics() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/safety")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.safetyIncidentCount").value(1))
                .andExpect(jsonPath("$.data.criticalSafetyCount").value(1));
    }

    @Test
    @DisplayName("13. Clustering analytics returns deduplication statistics")
    void clusteringAnalyticsReturnsStats() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/clustering")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.newIncidents").value(1));
    }

    @Test
    @DisplayName("14. Trend analytics handles timeframe and daily trend points")
    void trendAnalyticsReturnsTimeframe() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/trends")
                .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.timeframe").exists());
    }
}
