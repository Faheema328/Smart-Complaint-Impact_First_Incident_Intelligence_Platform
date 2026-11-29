package com.smartcomplaint.engine.engine.model;

import com.smartcomplaint.engine.exception.InvalidPriorityContextException;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Immutable domain-neutral input model for the Priority Scoring Engine.
 * Encapsulates all raw parameters required to compute incident priority.
 */
public final class IncidentPriorityContext {

    private final UUID incidentId;
    private final int userReportedSeverity;
    private final int userReportedUrgency;
    private final int affectedPeople;
    private final boolean safetyHazard;
    private final double categorySeverityWeight;
    private final Instant createdAt;
    private final Instant firstReportedAt;

    public IncidentPriorityContext(UUID incidentId,
                                   int userReportedSeverity,
                                   int userReportedUrgency,
                                   int affectedPeople,
                                   boolean safetyHazard,
                                   double categorySeverityWeight,
                                   Instant createdAt,
                                   Instant firstReportedAt) {
        if (incidentId == null) {
            throw new InvalidPriorityContextException("Incident ID cannot be null.");
        }
        if (userReportedSeverity < 1 || userReportedSeverity > 10) {
            throw new InvalidPriorityContextException("Severity must be between 1 and 10. Given: " + userReportedSeverity);
        }
        if (userReportedUrgency < 1 || userReportedUrgency > 10) {
            throw new InvalidPriorityContextException("Urgency must be between 1 and 10. Given: " + userReportedUrgency);
        }
        if (affectedPeople < 0) {
            throw new InvalidPriorityContextException("Affected population cannot be negative. Given: " + affectedPeople);
        }
        if (categorySeverityWeight <= 0.0) {
            throw new InvalidPriorityContextException("Category severity weight must be positive. Given: " + categorySeverityWeight);
        }
        if (createdAt == null) {
            throw new InvalidPriorityContextException("Creation timestamp cannot be null.");
        }

        this.incidentId = incidentId;
        this.userReportedSeverity = userReportedSeverity;
        this.userReportedUrgency = userReportedUrgency;
        this.affectedPeople = affectedPeople;
        this.safetyHazard = safetyHazard;
        this.categorySeverityWeight = categorySeverityWeight;
        this.createdAt = createdAt;
        this.firstReportedAt = firstReportedAt != null ? firstReportedAt : createdAt;
    }

    // Convenience Constructor
    public IncidentPriorityContext(UUID incidentId, int severity, int urgency, int affectedPeople, boolean safetyHazard, double categoryWeight, Instant createdAt) {
        this(incidentId, severity, urgency, affectedPeople, safetyHazard, categoryWeight, createdAt, createdAt);
    }

    public UUID getIncidentId() { return incidentId; }
    public int getUserReportedSeverity() { return userReportedSeverity; }
    public int getUserReportedUrgency() { return userReportedUrgency; }
    public int getAffectedPeople() { return affectedPeople; }
    public boolean isSafetyHazard() { return safetyHazard; }
    public double getCategorySeverityWeight() { return categorySeverityWeight; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getFirstReportedAt() { return firstReportedAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        IncidentPriorityContext that = (IncidentPriorityContext) o;
        return userReportedSeverity == that.userReportedSeverity &&
                userReportedUrgency == that.userReportedUrgency &&
                affectedPeople == that.affectedPeople &&
                safetyHazard == that.safetyHazard &&
                Double.compare(that.categorySeverityWeight, categorySeverityWeight) == 0 &&
                Objects.equals(incidentId, that.incidentId) &&
                Objects.equals(createdAt, that.createdAt);
    }

    @Override
    public int hashCode() {
        return Objects.hash(incidentId, userReportedSeverity, userReportedUrgency, affectedPeople, safetyHazard, categorySeverityWeight, createdAt);
    }

    @Override
    public String toString() {
        return "IncidentPriorityContext{" +
                "incidentId=" + incidentId +
                ", severity=" + userReportedSeverity +
                ", urgency=" + userReportedUrgency +
                ", affectedPeople=" + affectedPeople +
                ", safetyHazard=" + safetyHazard +
                ", categoryWeight=" + categorySeverityWeight +
                ", createdAt=" + createdAt +
                '}';
    }
}
