package com.smartcomplaint.engine.engine.priority;

import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/**
 * Deterministic Java Prioritization Engine.
 * Evaluates raw incident context parameters to generate an explainable score S ∈ [0, 100].
 */
@Component
public class PriorityScoringEngine {

    private final Clock clock;

    public PriorityScoringEngine() {
        this(Clock.systemUTC());
    }

    public PriorityScoringEngine(Clock clock) {
        this.clock = clock;
    }

    /**
     * Calculates the priority score using the current clock time.
     */
    public PriorityScore calculateScore(IncidentPriorityContext context) {
        return calculateScore(context, clock.instant());
    }

    /**
     * Calculates the priority score at a specific evaluation timestamp (enables deterministic testing).
     */
    public PriorityScore calculateScore(IncidentPriorityContext context, Instant evaluationTime) {
        if (context == null) {
            throw new IllegalArgumentException("IncidentPriorityContext cannot be null");
        }
        if (evaluationTime == null) {
            evaluationTime = clock.instant();
        }

        // 1. Severity Component: Scale [1, 10] -> [10, 100]
        double severityScore = context.getUserReportedSeverity() * 10.0;

        // 2. Urgency Component: Scale [1, 10] -> [10, 100]
        double urgencyScore = context.getUserReportedUrgency() * 10.0;

        // 3. Population Component: Logarithmic formula 20 * log10(affectedPeople + 1)
        double populationScore = Math.min(100.0, 20.0 * Math.log10(context.getAffectedPeople() + 1.0));

        // 4. Safety Hazard Component: Binary hazard evaluation (100 if hazard, else 0)
        double safetyScore = context.isSafetyHazard() ? 100.0 : 0.0;

        // 5. Anti-Starvation Ageing Component: Linear growth (25 pts / 24 hrs), capped at 100
        long elapsedSeconds = Math.max(0L, Duration.between(context.getFirstReportedAt(), evaluationTime).getSeconds());
        double elapsedHours = elapsedSeconds / 3600.0;
        double ageingScore = Math.min(100.0, (elapsedHours / 24.0) * 25.0);

        // 6. Category Component: Scaled base weight (weight * 20.0, capped at 100)
        double categoryScore = Math.min(100.0, context.getCategorySeverityWeight() * 20.0);

        // Weighted Sum Calculation
        double rawScore = 
            (PriorityScoringConfig.WEIGHT_SEVERITY * severityScore) +
            (PriorityScoringConfig.WEIGHT_URGENCY * urgencyScore) +
            (PriorityScoringConfig.WEIGHT_POPULATION * populationScore) +
            (PriorityScoringConfig.WEIGHT_SAFETY * safetyScore) +
            (PriorityScoringConfig.WEIGHT_AGEING * ageingScore) +
            (PriorityScoringConfig.WEIGHT_CATEGORY * categoryScore);

        // Clamped & Rounded Final Score [0.0, 100.0] rounded to 1 decimal place
        double roundedScore = Math.max(0.0, Math.min(100.0, Math.round(rawScore * 10.0) / 10.0));

        PriorityLevel priorityLevel = PriorityLevelResolver.resolve(roundedScore);

        return new PriorityScore(
            roundedScore,
            priorityLevel,
            severityScore,
            urgencyScore,
            populationScore,
            safetyScore,
            ageingScore,
            categoryScore,
            evaluationTime,
            PriorityScoringConfig.SCORING_VERSION
        );
    }
}
