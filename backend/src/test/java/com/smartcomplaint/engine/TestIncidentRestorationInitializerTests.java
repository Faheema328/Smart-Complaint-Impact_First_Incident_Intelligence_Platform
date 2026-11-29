package com.smartcomplaint.engine;

import com.smartcomplaint.engine.config.TestIncidentRestorationInitializer;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.repository.AuditLogRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.repository.StatusHistoryRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
public class TestIncidentRestorationInitializerTests {

    @Autowired
    private TestIncidentRestorationInitializer restorationInitializer;

    @Autowired
    private IncidentRepository incidentRepository;

    @Autowired
    private ReportRepository reportRepository;

    @Autowired
    private StatusHistoryRepository statusHistoryRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Test
    @DisplayName("Verify test incident restoration is idempotent and preserves exact metadata")
    @Transactional
    void testRestorationIsIdempotentAndAccurate() {
        // Run restoration second time to assert idempotency
        restorationInitializer.restoreTestIncident();

        Optional<Incident> incidentOpt = incidentRepository.findById(TestIncidentRestorationInitializer.TEST_INCIDENT_ID);
        assertThat(incidentOpt).isPresent();
        Incident incident = incidentOpt.get();

        assertThat(incident.getTitle()).isEqualTo("TEST - Library Fan Not Working");
        assertThat(incident.getDisplayId()).isEqualTo("INC-001");
        assertThat(incident.getCurrentStatus()).isEqualTo(IncidentStatus.REPORTED);
        assertThat(incident.getPriorityLevel()).isEqualTo(PriorityLevel.LOW);
        assertThat(incident.getCurrentPriorityScore()).isEqualTo(11.8);
        assertThat(incident.getReportCount()).isEqualTo(1);
        assertThat(incident.getTotalAffectedPopulation()).isEqualTo(1);
        assertThat(incident.getCategory().getCode()).isEqualTo("SEED_CAT_ELEC");
        assertThat(incident.getLocation().getCode()).isEqualTo("SEED_LOC_BLOCK_A");

        Optional<Report> reportOpt = reportRepository.findById(TestIncidentRestorationInitializer.TEST_REPORT_ID);
        assertThat(reportOpt).isPresent();
        Report report = reportOpt.get();
        assertThat(report.getIncident().getId()).isEqualTo(TestIncidentRestorationInitializer.TEST_INCIDENT_ID);

        // Check exactly one StatusHistory entry
        var histories = statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(TestIncidentRestorationInitializer.TEST_INCIDENT_ID);
        assertThat(histories).hasSize(1);
        assertThat(histories.get(0).getPreviousStatus()).isNull();
        assertThat(histories.get(0).getNewStatus()).isEqualTo(IncidentStatus.REPORTED);
        assertThat(histories.get(0).getReason()).contains("reconstructed initial record");

        // Check exactly one AuditLog entry
        var audits = auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", TestIncidentRestorationInitializer.TEST_INCIDENT_ID.toString());
        assertThat(audits).hasSize(1);
        assertThat(audits.get(0).getAction().name()).isEqualTo("REPORT_CREATED");
        assertThat(audits.get(0).getReason()).contains("reconstructed record");
    }
}
