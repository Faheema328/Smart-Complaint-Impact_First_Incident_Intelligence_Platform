package com.smartcomplaint.engine.engine.clustering;

import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Report;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Component
public class IncidentImpactAggregator {

    public record AggregatedImpact(
        int totalReportCount,
        int uniqueReporterCount,
        int maxReportedSeverity,
        int maxReportedUrgency,
        int aggregatedAffectedPopulation,
        boolean isSafetyHazard,
        Instant firstReportedAt,
        Instant lastReportedAt
    ) {}

    /**
     * Aggregates reports attached to an incident and calculates robust anti-inflation impact metrics.
     */
    public AggregatedImpact aggregateImpact(Incident incident, List<Report> reports) {
        if (reports == null || reports.isEmpty()) {
            return new AggregatedImpact(
                incident.getReportCount(),
                1,
                5,
                5,
                incident.getTotalAffectedPopulation(),
                false,
                incident.getFirstReportedAt(),
                incident.getLastUpdatedAt()
            );
        }

        Set<UUID> uniqueReporterIds = new HashSet<>();
        int maxSeverity = 1;
        int maxUrgency = 1;
        int maxUserPopulation = 1;
        boolean hazard = false;
        Instant earliestTime = incident.getFirstReportedAt() != null ? incident.getFirstReportedAt() : Instant.now();
        Instant latestTime = incident.getLastUpdatedAt() != null ? incident.getLastUpdatedAt() : Instant.now();

        Map<UUID, Integer> reporterMaxPopulationMap = new java.util.HashMap<>();

        for (Report r : reports) {
            UUID reporterId = r.getReporter() != null ? r.getReporter().getId() : UUID.randomUUID();
            uniqueReporterIds.add(reporterId);

            int prevMax = reporterMaxPopulationMap.getOrDefault(reporterId, 0);
            reporterMaxPopulationMap.put(reporterId, Math.max(prevMax, r.getEstimatedAffectedPeople()));

            maxSeverity = Math.max(maxSeverity, r.getUserReportedSeverity());
            maxUrgency = Math.max(maxUrgency, r.getUserReportedUrgency());
            if (r.isSafetyHazard()) {
                hazard = true;
            }

            if (r.getCreatedAt() != null) {
                if (r.getCreatedAt().isBefore(earliestTime)) earliestTime = r.getCreatedAt();
                if (r.getCreatedAt().isAfter(latestTime)) latestTime = r.getCreatedAt();
            }
        }

        int uniqueReporterCount = Math.max(1, uniqueReporterIds.size());
        int maxSingleClaim = reporterMaxPopulationMap.values().stream().mapToInt(Integer::intValue).max().orElse(1);

        // Robust Anti-Inflation Population Formula:
        // Aggregated Population = floor( maxSingleClaim * (1.0 + 0.35 * log10(uniqueReporterCount)) )
        // 50 duplicate reports from 1 reporter produce zero population inflation (Factor = 1.0).
        // Independent reporters corroborating the incident increase impact proportionally with logarithmic diminishing returns.
        double reporterFactor = 1.0 + 0.35 * Math.log10(uniqueReporterCount);
        int aggregatedAffectedPopulation = (int) Math.floor(maxSingleClaim * reporterFactor);

        return new AggregatedImpact(
            reports.size(),
            uniqueReporterCount,
            maxSeverity,
            maxUrgency,
            aggregatedAffectedPopulation,
            hazard,
            earliestTime,
            latestTime
        );
    }

    /**
     * Converts aggregated impact into an IncidentPriorityContext for Phase 4 Prioritization Engine scoring.
     */
    public IncidentPriorityContext buildPriorityContext(Incident incident, AggregatedImpact impact) {
        double categoryWeight = incident.getCategory() != null ? incident.getCategory().getDefaultSeverityWeight() : 1.0;

        return new IncidentPriorityContext(
            incident.getId(),
            impact.maxReportedSeverity(),
            impact.maxReportedUrgency(),
            impact.aggregatedAffectedPopulation(),
            impact.isSafetyHazard(),
            categoryWeight,
            incident.getCreatedAt() != null ? incident.getCreatedAt() : Instant.now(),
            impact.firstReportedAt()
        );
    }
}
