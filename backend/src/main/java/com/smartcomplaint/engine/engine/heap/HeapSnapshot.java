package com.smartcomplaint.engine.engine.heap;

import com.smartcomplaint.engine.model.enums.PriorityLevel;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * Immutable read-only snapshot representation of internal Max-Heap array state.
 * Used for recruiter demonstrations and Admin Command Center visualization.
 */
public final class HeapSnapshot {

    public record HeapNodeView(
        int arrayIndex,
        UUID incidentId,
        double finalScore,
        PriorityLevel priorityLevel,
        boolean safetyHazard,
        int userReportedSeverity,
        Instant createdAt
    ) {}

    private final int size;
    private final List<HeapNodeView> nodes;

    public HeapSnapshot(int size, List<HeapNodeView> nodes) {
        this.size = size;
        this.nodes = Collections.unmodifiableList(nodes);
    }

    public int getSize() { return size; }
    public List<HeapNodeView> getNodes() { return nodes; }

    @Override
    public String toString() {
        return "HeapSnapshot{size=" + size + ", nodes=" + nodes + '}';
    }
}
