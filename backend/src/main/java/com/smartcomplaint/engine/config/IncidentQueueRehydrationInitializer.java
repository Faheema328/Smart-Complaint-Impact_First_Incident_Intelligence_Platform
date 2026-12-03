package com.smartcomplaint.engine.config;

import com.smartcomplaint.engine.engine.clustering.IncidentImpactAggregator;
import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Rehydrates the in-memory IncidentMaxHeap from PostgreSQL/H2 at application startup
 * after Flyway migrations and earlier data initializers have completed.
 */
@Component
@Order(20)
public class IncidentQueueRehydrationInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(IncidentQueueRehydrationInitializer.class);

    private static final Set<IncidentStatus> ACTIVE_STATUSES = EnumSet.of(
        IncidentStatus.REPORTED,
        IncidentStatus.TRIAGED,
        IncidentStatus.ASSIGNED,
        IncidentStatus.IN_PROGRESS
    );

    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final IncidentImpactAggregator impactAggregator;
    private final IncidentPriorityService priorityService;
    private final TransactionTemplate readOnlyTransactionTemplate;
    private final DataSource dataSource;

    public IncidentQueueRehydrationInitializer(
            IncidentRepository incidentRepository,
            ReportRepository reportRepository,
            IncidentImpactAggregator impactAggregator,
            IncidentPriorityService priorityService,
            PlatformTransactionManager transactionManager,
            @Autowired(required = false) DataSource dataSource) {
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.impactAggregator = impactAggregator;
        this.priorityService = priorityService;
        this.readOnlyTransactionTemplate = new TransactionTemplate(transactionManager);
        this.readOnlyTransactionTemplate.setReadOnly(true);
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!hasIncidentsTable()) {
            log.warn("Skipping priority queue rehydration because incidents table does not exist in current schema.");
            return;
        }
        rehydrateQueue();
    }

    /**
     * Loads all active incidents (REPORTED, TRIAGED, ASSIGNED, IN_PROGRESS) into IncidentPriorityService
     * using IncidentImpactAggregator to rebuild priority contexts idempotently.
     */
    public int rehydrateQueue() {
        Integer count = readOnlyTransactionTemplate.execute(status -> {
            List<Incident> activeIncidents = incidentRepository.findByCurrentStatusIn(ACTIVE_STATUSES);
            Instant evaluationTime = Instant.now();
            int rehydratedCount = 0;

            for (Incident incident : activeIncidents) {
                try {
                    List<Report> reports = reportRepository.findByIncidentId(incident.getId());
                    IncidentImpactAggregator.AggregatedImpact impact = impactAggregator.aggregateImpact(incident, reports);
                    IncidentPriorityContext context = impactAggregator.buildPriorityContext(incident, impact);
                    priorityService.insertOrUpdateIncident(context, evaluationTime);
                    rehydratedCount++;
                } catch (RuntimeException ex) {
                    log.error("Failed to rehydrate incident {} into priority queue", incident.getId(), ex);
                }
            }

            log.info("Priority queue rehydration complete: loaded {} active incident(s) into IncidentMaxHeap", rehydratedCount);
            return rehydratedCount;
        });
        return count != null ? count : 0;
    }

    private boolean hasIncidentsTable() {
        if (dataSource == null) {
            return true;
        }
        try (Connection conn = dataSource.getConnection();
             ResultSet rs = conn.getMetaData().getTables(conn.getCatalog(), null, "%", new String[]{"TABLE"})) {
            while (rs.next()) {
                String tableName = rs.getString("TABLE_NAME");
                if ("incidents".equalsIgnoreCase(tableName)) {
                    return true;
                }
            }
            return false;
        } catch (Exception ex) {
            log.warn("Unable to inspect database metadata before queue rehydration: {}", ex.getMessage());
            return false;
        }
    }
}
