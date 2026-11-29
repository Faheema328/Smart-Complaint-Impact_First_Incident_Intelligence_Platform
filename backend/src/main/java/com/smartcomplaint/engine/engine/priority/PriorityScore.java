package com.smartcomplaint.engine.engine.priority;

import com.smartcomplaint.engine.model.enums.PriorityLevel;
import java.time.Instant;
import java.util.Objects;

/**
 * Immutable breakdown result object containing the overall priority score,
 * classification level, and all sub-score factors.
 */
public final class PriorityScore {

    private final double finalScore;
    private final PriorityLevel priorityLevel;
    private final double severityScore;
    private final double urgencyScore;
    private final double populationScore;
    private final double safetyScore;
    private final double ageingScore;
    private final double categoryScore;
    private final Instant calculatedAt;
    private final String scoringVersion;

    public PriorityScore(double finalScore,
                         PriorityLevel priorityLevel,
                         double severityScore,
                         double urgencyScore,
                         double populationScore,
                         double safetyScore,
                         double ageingScore,
                         double categoryScore,
                         Instant calculatedAt,
                         String scoringVersion) {
        this.finalScore = Math.max(0.0, Math.min(100.0, finalScore));
        this.priorityLevel = Objects.requireNonNull(priorityLevel, "Priority level cannot be null");
        this.severityScore = severityScore;
        this.urgencyScore = urgencyScore;
        this.populationScore = populationScore;
        this.safetyScore = safetyScore;
        this.ageingScore = ageingScore;
        this.categoryScore = categoryScore;
        this.calculatedAt = Objects.requireNonNull(calculatedAt, "Calculated timestamp cannot be null");
        this.scoringVersion = Objects.requireNonNull(scoringVersion, "Scoring version cannot be null");
    }

    public double getFinalScore() { return finalScore; }
    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public double getSeverityScore() { return severityScore; }
    public double getUrgencyScore() { return urgencyScore; }
    public double getPopulationScore() { return populationScore; }
    public double getSafetyScore() { return safetyScore; }
    public double getAgeingScore() { return ageingScore; }
    public double getCategoryScore() { return categoryScore; }
    public Instant getCalculatedAt() { return calculatedAt; }
    public String getScoringVersion() { return scoringVersion; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        PriorityScore that = (PriorityScore) o;
        return Double.compare(that.finalScore, finalScore) == 0 &&
                priorityLevel == that.priorityLevel &&
                Objects.equals(calculatedAt, that.calculatedAt);
    }

    @Override
    public int hashCode() {
        return Objects.hash(finalScore, priorityLevel, calculatedAt);
    }

    @Override
    public String toString() {
        return "PriorityScore{" +
                "finalScore=" + finalScore +
                ", priorityLevel=" + priorityLevel +
                ", severity=" + severityScore +
                ", urgency=" + urgencyScore +
                ", population=" + populationScore +
                ", safety=" + safetyScore +
                ", ageing=" + ageingScore +
                ", category=" + categoryScore +
                ", calculatedAt=" + calculatedAt +
                '}';
    }
}
