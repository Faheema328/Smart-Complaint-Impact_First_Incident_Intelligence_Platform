package com.smartcomplaint.engine.engine.service;

import com.smartcomplaint.engine.engine.heap.HeapEntry;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.heap.IncidentMaxHeap;
import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.engine.priority.PriorityScoringEngine;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantReadWriteLock;

/**
 * Production Thread-Safe Priority Service.
 * Orchestrates scoring calculations and custom Max-Heap ordering operations.
 * Protects heap state using a Read/Write Lock concurrency boundary.
 */
@Service
public class IncidentPriorityService {

    private final PriorityScoringEngine scoringEngine;
    private final IncidentMaxHeap maxHeap;
    private final ReentrantReadWriteLock rwLock;

    public IncidentPriorityService(PriorityScoringEngine scoringEngine) {
        this.scoringEngine = Objects.requireNonNull(scoringEngine, "PriorityScoringEngine cannot be null");
        this.maxHeap = new IncidentMaxHeap();
        this.rwLock = new ReentrantReadWriteLock();
    }

    /**
     * Calculates the priority score for an incident context.
     */
    public PriorityScore calculateScore(IncidentPriorityContext context) {
        return scoringEngine.calculateScore(context);
    }

    /**
     * Calculates the priority score at a specific evaluation timestamp.
     */
    public PriorityScore calculateScore(IncidentPriorityContext context, Instant evaluationTime) {
        return scoringEngine.calculateScore(context, evaluationTime);
    }

    /**
     * Inserts a new incident into the Max-Heap, or updates its priority if it already exists.
     * Complexity: O(log N)
     */
    public HeapEntry insertOrUpdateIncident(IncidentPriorityContext context) {
        return insertOrUpdateIncident(context, Instant.now());
    }

    /**
     * Inserts or updates an incident in the Max-Heap with an explicit evaluation time.
     */
    public HeapEntry insertOrUpdateIncident(IncidentPriorityContext context, Instant evaluationTime) {
        rwLock.writeLock().lock();
        try {
            PriorityScore score = scoringEngine.calculateScore(context, evaluationTime);
            UUID incidentId = context.getIncidentId();

            if (maxHeap.contains(incidentId)) {
                maxHeap.updatePriority(incidentId, score);
                return maxHeap.peek(); // Returns current state
            } else {
                HeapEntry entry = new HeapEntry(
                    incidentId,
                    score,
                    context.isSafetyHazard(),
                    context.getUserReportedSeverity(),
                    context.getCreatedAt()
                );
                return maxHeap.insert(entry);
            }
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    /**
     * Peeks at the highest-priority incident without removing it. O(1)
     */
    public HeapEntry peekHighestPriority() {
        rwLock.readLock().lock();
        try {
            return maxHeap.peek();
        } finally {
            rwLock.readLock().unlock();
        }
    }

    /**
     * Extracts and removes the highest-priority incident. O(log N)
     */
    public HeapEntry extractHighestPriority() {
        rwLock.writeLock().lock();
        try {
            return maxHeap.extractMax();
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    /**
     * Removes an incident from the heap by its UUID. O(log N)
     */
    public boolean removeIncident(UUID incidentId) {
        rwLock.writeLock().lock();
        try {
            return maxHeap.remove(incidentId);
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    /**
     * Manually updates priority score of an incident in the heap. O(log N)
     */
    public boolean updatePriority(UUID incidentId, PriorityScore score) {
        rwLock.writeLock().lock();
        try {
            return maxHeap.updatePriority(incidentId, score);
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    /**
     * Checks if incident exists in heap. O(1)
     */
    public boolean containsIncident(UUID incidentId) {
        rwLock.readLock().lock();
        try {
            return maxHeap.contains(incidentId);
        } finally {
            rwLock.readLock().unlock();
        }
    }

    /**
     * Gets read-only heap snapshot for recruiter/Admin visualization.
     */
    public HeapSnapshot getHeapSnapshot() {
        rwLock.readLock().lock();
        try {
            return maxHeap.snapshot();
        } finally {
            rwLock.readLock().unlock();
        }
    }

    /**
     * Gets active heap size. O(1)
     */
    public int getHeapSize() {
        rwLock.readLock().lock();
        try {
            return maxHeap.size();
        } finally {
            rwLock.readLock().unlock();
        }
    }

    /**
     * Clears all entries from the heap.
     */
    public void clearHeap() {
        rwLock.writeLock().lock();
        try {
            maxHeap.clear();
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    /**
     * Verifies internal heap invariants.
     */
    public boolean verifyHeapInvariants() {
        rwLock.readLock().lock();
        try {
            return maxHeap.verifyHeapInvariants();
        } finally {
            rwLock.readLock().unlock();
        }
    }
}
