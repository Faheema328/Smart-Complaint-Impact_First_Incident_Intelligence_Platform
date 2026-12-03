package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.repository.UserRepository;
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

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class IncidentQueueRehydrationTests {

    @Autowired private IncidentQueueRehydrationInitializer rehydrationInitializer;
    @Autowired private IncidentPriorityService priorityService;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private MockMvc mockMvc;

    private Category category;
    private Location location;
    private User citizen;
    private User admin;

    @BeforeEach
    void setUp() {
        category = categoryRepository.save(new Category("REHYD_CAT", "Rehydration Category", "Desc", 1.5));
        location = locationRepository.save(new Location("REHYD_LOC", "Rehydration Block", "Campus", "Block Z", "1st Floor"));
        citizen = userRepository.save(new User("rehyd_citizen@campus.edu", "pass123", "Rehyd Citizen", Role.ROLE_USER));
        admin = userRepository.save(new User("rehyd_admin@campus.edu", "pass123", "Rehyd Admin", Role.ROLE_ADMIN));
    }

    private Incident createIncidentWithReport(
            String title,
            IncidentStatus status,
            int severity,
            int urgency,
            int affectedPeople,
            boolean safetyHazard) {
        Incident inc = new Incident(title, title + " details", category, location);
        inc.setCurrentStatus(status);
        inc.setTotalAffectedPopulation(affectedPeople);
        inc = incidentRepository.save(inc);

        Report report = new Report(
            citizen,
            title,
            title + " report details",
            category,
            location,
            severity,
            urgency,
            affectedPeople,
            safetyHazard
        );
        report.setStatus(ReportStatus.LINKED);
        report.setFingerprint(UUID.randomUUID().toString().replace("-", "") + "00000000000000000000000000000000");
        report.setIncident(inc);
        reportRepository.save(report);
        return inc;
    }

    @Test
    @DisplayName("1. Restores all active statuses (REPORTED, TRIAGED, ASSIGNED, IN_PROGRESS) in priority order after restart")
    void testRehydrateRestoresOpenIncidentsAndPreservesPriorityOrder() throws Exception {
        Incident lowReported = createIncidentWithReport("Low Reported Issue", IncidentStatus.REPORTED, 2, 2, 2, false);
        Incident medTriaged = createIncidentWithReport("Medium Triaged Issue", IncidentStatus.TRIAGED, 5, 5, 20, false);
        Incident highAssigned = createIncidentWithReport("High Assigned Issue", IncidentStatus.ASSIGNED, 7, 7, 40, false);
        Incident criticalInProgress = createIncidentWithReport("Critical Electrical Hazard", IncidentStatus.IN_PROGRESS, 10, 10, 300, true);

        // Simulate empty in-memory heap after server restart
        priorityService.clearHeap();
        assertThat(priorityService.getHeapSize()).isZero();

        int count = rehydrationInitializer.rehydrateQueue();

        assertThat(count).isGreaterThanOrEqualTo(4);
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
        assertThat(priorityService.containsIncident(lowReported.getId())).isTrue();
        assertThat(priorityService.containsIncident(medTriaged.getId())).isTrue();
        assertThat(priorityService.containsIncident(highAssigned.getId())).isTrue();
        assertThat(priorityService.containsIncident(criticalInProgress.getId())).isTrue();
        assertThat(priorityService.peekHighestPriority().getIncidentId()).isEqualTo(criticalInProgress.getId());

        // Verify GET /api/v1/incidents/queue exposes top restored incident cleanly
        String adminToken = jwtService.generateToken(admin);
        mockMvc.perform(get("/api/v1/incidents/queue")
                .header("Authorization", "Bearer " + adminToken)
                .param("limit", "20"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[0].rank").value(1))
            .andExpect(jsonPath("$.data[0].incidentId").value(criticalInProgress.getId().toString()))
            .andExpect(jsonPath("$.data[0].safetyHazard").value(true));
    }

    @Test
    @DisplayName("2. Excludes terminal RESOLVED and CLOSED incidents from rehydrated priority queue")
    void testRehydrateExcludesResolvedAndClosedIncidents() {
        Incident openInc = createIncidentWithReport("Open Active Issue", IncidentStatus.ASSIGNED, 6, 6, 15, false);
        Incident resolvedInc = createIncidentWithReport("Resolved Issue", IncidentStatus.RESOLVED, 9, 9, 100, true);
        Incident closedInc = createIncidentWithReport("Closed Issue", IncidentStatus.CLOSED, 10, 10, 200, true);

        priorityService.clearHeap();
        rehydrationInitializer.rehydrateQueue();

        assertThat(priorityService.containsIncident(openInc.getId())).isTrue();
        assertThat(priorityService.containsIncident(resolvedInc.getId())).isFalse();
        assertThat(priorityService.containsIncident(closedInc.getId())).isFalse();
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("3. Repeated rehydration is idempotent and creates zero duplicate heap entries")
    void testRehydrateIsIdempotentWithoutDuplicates() {
        Incident openA = createIncidentWithReport("Idempotent Issue A", IncidentStatus.REPORTED, 5, 5, 10, false);
        Incident openB = createIncidentWithReport("Idempotent Issue B", IncidentStatus.IN_PROGRESS, 8, 8, 50, true);

        priorityService.clearHeap();
        rehydrationInitializer.rehydrateQueue();
        int sizeAfterFirstRun = priorityService.getHeapSize();

        rehydrationInitializer.rehydrateQueue();
        int sizeAfterSecondRun = priorityService.getHeapSize();

        assertThat(sizeAfterSecondRun).isEqualTo(sizeAfterFirstRun);
        assertThat(priorityService.containsIncident(openA.getId())).isTrue();
        assertThat(priorityService.containsIncident(openB.getId())).isTrue();
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("4. Safely rehydrates open incidents even when linked reports list is empty")
    void testRehydrateHandlesIncidentWithEmptyReports() {
        Incident orphanOpen = new Incident("Open Incident Without Reports", "Legacy incident row with no reports", category, location);
        orphanOpen.setCurrentStatus(IncidentStatus.TRIAGED);
        orphanOpen.setReportCount(1);
        orphanOpen.setTotalAffectedPopulation(5);
        orphanOpen = incidentRepository.save(orphanOpen);

        priorityService.clearHeap();
        rehydrationInitializer.rehydrateQueue();

        assertThat(priorityService.containsIncident(orphanOpen.getId())).isTrue();
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }
}
