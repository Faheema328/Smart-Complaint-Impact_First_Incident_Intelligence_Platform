package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.DependsOn;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Development-only idempotent restoration runner for local test complaint 20bbc0a8-c428-4187-9117-013406dc1867.
 * Restores the test incident, its report, and the reconstructed initial StatusHistory and AuditLog records.
 */
@Component
@Profile("dev & !prod & !production")
@Order(10)
@DependsOn("adminDataInitializer")
public class TestIncidentRestorationInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(TestIncidentRestorationInitializer.class);

    public static final UUID TEST_INCIDENT_ID = UUID.fromString("20bbc0a8-c428-4187-9117-013406dc1867");
    public static final UUID TEST_REPORT_ID = UUID.fromString("f11b1883-6667-477d-801d-1cc940980465");
    public static final UUID SEED_CAT_ELEC_ID = UUID.fromString("c1000000-0000-0000-0000-000000000002");
    public static final UUID SEED_LOC_BLOCK_A_ID = UUID.fromString("b1000000-0000-0000-0000-000000000001");

    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final CategoryRepository categoryRepository;
    private final LocationRepository locationRepository;
    private final UserRepository userRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final AuditLogRepository auditLogRepository;
    private final PriorityAssessmentRepository priorityAssessmentRepository;
    private final ClusteringDecisionRepository clusteringDecisionRepository;
    private final IncidentPriorityService priorityService;
    private final EntityManager entityManager;

    public TestIncidentRestorationInitializer(
            IncidentRepository incidentRepository,
            ReportRepository reportRepository,
            CategoryRepository categoryRepository,
            LocationRepository locationRepository,
            UserRepository userRepository,
            StatusHistoryRepository statusHistoryRepository,
            AuditLogRepository auditLogRepository,
            PriorityAssessmentRepository priorityAssessmentRepository,
            ClusteringDecisionRepository clusteringDecisionRepository,
            IncidentPriorityService priorityService,
            EntityManager entityManager) {
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.categoryRepository = categoryRepository;
        this.locationRepository = locationRepository;
        this.userRepository = userRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.auditLogRepository = auditLogRepository;
        this.priorityAssessmentRepository = priorityAssessmentRepository;
        this.clusteringDecisionRepository = clusteringDecisionRepository;
        this.priorityService = priorityService;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public void run(String... args) {
        restoreTestIncident();
    }

    @Transactional
    public void restoreTestIncident() {
        Category category = categoryRepository.findById(SEED_CAT_ELEC_ID)
            .or(() -> categoryRepository.findByCode("SEED_CAT_ELEC"))
            .orElseGet(() -> categoryRepository.save(new Category("SEED_CAT_ELEC", "Electrical", "Power failure", 1.6)));

        Location location = locationRepository.findById(SEED_LOC_BLOCK_A_ID)
            .or(() -> locationRepository.findByCode("SEED_LOC_BLOCK_A"))
            .orElseGet(() -> locationRepository.save(new Location("SEED_LOC_BLOCK_A", "Block A", "Block A", "Block A", "Ground Floor")));

        User reporter = userRepository.findByEmail("admin@smartcomplaint.com")
            .or(() -> userRepository.findByEmail("admin@smartcomplaint.campus"))
            .or(() -> userRepository.findByEmail("admin@campus.edu"))
            .orElseGet(() -> {
                User u = new User("admin@smartcomplaint.com", "password123", "System Administrator", Role.ROLE_ADMIN);
                u.setActive(true);
                return userRepository.save(u);
            });

        // 1. Idempotently restore Incident entity
        Incident incident = incidentRepository.findById(TEST_INCIDENT_ID).orElseGet(() -> {
            Incident newInc = new Incident();
            newInc.setId(TEST_INCIDENT_ID);
            newInc.setDisplayId("INC-001");
            newInc.setTitle("TEST - Library Fan Not Working");
            newInc.setDescription("Demo test complaint to verify initial incident history and audit logging");
            newInc.setCategory(category);
            newInc.setLocation(location);
            newInc.setCurrentStatus(IncidentStatus.REPORTED);
            newInc.setPriorityLevel(PriorityLevel.LOW);
            newInc.setCurrentPriorityScore(11.8);
            newInc.setReportCount(1);
            newInc.setTotalAffectedPopulation(1);
            newInc.setFirstReportedAt(Instant.parse("2026-10-14T06:23:21.357293Z"));
            newInc.setLastUpdatedAt(Instant.parse("2026-10-14T06:23:21.632623Z"));
            return entityManager.merge(newInc);
        });

        Incident targetIncident = incident;
        if (incident.getDisplayId() == null || incident.getDisplayId().isBlank()) {
            incident.setDisplayId("INC-001");
            targetIncident = entityManager.merge(incident);
        }
        final Incident finalIncident = targetIncident;

        // 2. Idempotently restore Report entity
        Report report = reportRepository.findById(TEST_REPORT_ID).orElseGet(() -> {
            Report newRep = new Report();
            newRep.setId(TEST_REPORT_ID);
            newRep.setTitle("TEST - Library Fan Not Working");
            newRep.setDescription("Demo test complaint to verify initial incident history and audit logging");
            newRep.setCategory(category);
            newRep.setLocation(location);
            newRep.setEstimatedAffectedPeople(1);
            newRep.setUserReportedSeverity(2);
            newRep.setUserReportedUrgency(2);
            newRep.setSafetyHazard(false);
            newRep.setStatus(ReportStatus.LINKED);
            newRep.setFingerprint("6dbc8297f7b1b54492e5c1c145e541cbb69c5cb33fcd2a645e480fc475cf65ff");
            newRep.setReporter(reporter);
            newRep.setIncident(finalIncident);
            newRep.setCreatedAt(Instant.parse("2026-10-14T06:23:21.357293Z"));
            return entityManager.merge(newRep);
        });

        // 3. Idempotently restore Priority Assessment
        if (priorityAssessmentRepository.findByIncidentIdOrderByEvaluatedAtDesc(TEST_INCIDENT_ID).isEmpty()) {
            PriorityAssessment assessment = new PriorityAssessment(
                incident,
                11.8,
                PriorityLevel.LOW,
                20.0,
                20.0,
                6.020599913279624,
                0.0,
                0.0,
                32.0,
                0.0
            );
            assessment.setCalculationVersion("2.0");
            priorityAssessmentRepository.save(assessment);
        }

        // 4. Idempotently restore Clustering Decision
        if (clusteringDecisionRepository.findByCandidateIncidentId(TEST_INCIDENT_ID).isEmpty()) {
            ClusteringDecision decision = new ClusteringDecision(
                report,
                incident,
                0.0,
                ClusterDecisionType.CREATE_NEW,
                DuplicateClassification.UNRELATED,
                0.0, 0.0, 0.0, 0.0, 0.0,
                "No candidate incidents found -> Created new Master Incident"
            );
            decision.setAlgorithmVersion("1.0-CLUSTER");
            clusteringDecisionRepository.save(decision);
        }

        // 5. Idempotently restore initial REPORTED StatusHistory entry
        if (statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(TEST_INCIDENT_ID).isEmpty()) {
            StatusHistory initialHistory = new StatusHistory(
                incident,
                null,
                IncidentStatus.REPORTED,
                reporter,
                "Initial complaint lodged: TEST - Library Fan Not Working (reconstructed initial record)"
            );
            statusHistoryRepository.save(initialHistory);
            log.info("Restored reconstructed StatusHistory entry for test incident {}", TEST_INCIDENT_ID);
        }

        // 6. Idempotently restore initial REPORT_CREATED AuditLog entry
        if (auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", TEST_INCIDENT_ID.toString()).isEmpty()) {
            AuditLog initialAudit = new AuditLog(
                reporter,
                AuditAction.REPORT_CREATED,
                "INCIDENT",
                TEST_INCIDENT_ID.toString(),
                "Initial complaint lodged by citizen (reconstructed record post-engine-restart)",
                "Report ID: " + TEST_REPORT_ID + ", Title: TEST - Library Fan Not Working, OriginalCreatedAt: 2026-10-14T06:23:21.357Z"
            );
            auditLogRepository.save(initialAudit);
            log.info("Restored reconstructed AuditLog entry for test incident {}", TEST_INCIDENT_ID);
        }

        // 7. Update heap state
        IncidentPriorityContext priorityContext = new IncidentPriorityContext(
            TEST_INCIDENT_ID,
            2,
            2,
            1,
            false,
            category.getDefaultSeverityWeight(),
            Instant.parse("2026-10-14T06:23:21.393519Z"),
            Instant.parse("2026-10-14T06:23:21.357293Z")
        );
        priorityService.insertOrUpdateIncident(priorityContext, Instant.now());
        log.info("Successfully restored test incident {} in development profile", TEST_INCIDENT_ID);
    }
}
