package com.smartcomplaint.engine.engine.heap;

import com.smartcomplaint.engine.engine.priority.PriorityScore;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Encapsulates an incident inside the IncidentMaxHeap.
 * Implements Comparable<HeapEntry> to establish a total, deterministic priority ordering.
 */
public final class HeapEntry implements Comparable<HeapEntry> {

    private final UUID incidentId;
    private PriorityScore priorityScore;
    private final boolean safetyHazard;
    private final int userReportedSeverity;
    private final Instant createdAt;

    public HeapEntry(UUID incidentId, PriorityScore priorityScore, boolean safetyHazard, int userReportedSeverity, Instant createdAt) {
        this.incidentId = Objects.requireNonNull(incidentId, "Incident ID cannot be null");
        this.priorityScore = Objects.requireNonNull(priorityScore, "Priority score cannot be null");
        this.safetyHazard = safetyHazard;
        this.userReportedSeverity = userReportedSeverity;
        this.createdAt = Objects.requireNonNull(createdAt, "Creation timestamp cannot be null");
    }

    public UUID getIncidentId() { return incidentId; }
    public PriorityScore getPriorityScore() { return priorityScore; }
    public void setPriorityScore(PriorityScore priorityScore) {
        this.priorityScore = Objects.requireNonNull(priorityScore, "Priority score cannot be null");
    }
    public boolean isSafetyHazard() { return safetyHazard; }
    public int getUserReportedSeverity() { return userReportedSeverity; }
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Determines heap ordering.
     * Returns negative if 'this' has HIGHER priority than 'other' (should sit higher in Max-Heap).
     */
    @Override
    public int compareTo(HeapEntry other) {
        if (this == other) return 0;

        // 1. Primary: Higher numerical score first
        int scoreCompare = Double.compare(other.priorityScore.getFinalScore(), this.priorityScore.getFinalScore());
        if (scoreCompare != 0) return scoreCompare;

        // 2. Secondary: Safety hazard takes precedence over non-hazard
        if (this.safetyHazard != other.safetyHazard) {
            return this.safetyHazard ? -1 : 1;
        }

        // 3. Tertiary: Higher user severity first
        int severityCompare = Integer.compare(other.userReportedSeverity, this.userReportedSeverity);
        if (severityCompare != 0) return severityCompare;

        // 4. Quaternary: Earlier creation time first (FIFO for equal scores)
        int timeCompare = this.createdAt.compareTo(other.createdAt);
        if (timeCompare != 0) return timeCompare;

        // 5. Final deterministic tie-breaker: UUID comparison for absolute stability
        return this.incidentId.compareTo(other.incidentId);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        HeapEntry heapEntry = (HeapEntry) o;
        return Objects.equals(incidentId, heapEntry.incidentId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(incidentId);
    }

    @Override
    public String toString() {
        return "HeapEntry{" +
                "id=" + incidentId +
                ", score=" + priorityScore.getFinalScore() +
                ", level=" + priorityScore.getPriorityLevel() +
                ", safety=" + safetyHazard +
                '}';
    }
}
