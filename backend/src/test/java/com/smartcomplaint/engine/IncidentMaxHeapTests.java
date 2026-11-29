package com.smartcomplaint.engine;

import com.smartcomplaint.engine.engine.heap.HeapEntry;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.heap.IncidentMaxHeap;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.exception.HeapException;
import com.smartcomplaint.engine.engine.priority.PriorityLevelResolver;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IncidentMaxHeapTests {

    private IncidentMaxHeap heap;
    private Instant now;

    @BeforeEach
    void setUp() {
        heap = new IncidentMaxHeap();
        now = Instant.parse("2026-09-28T12:00:00Z");
    }

    private PriorityScore createMockScore(double finalScore, PriorityLevel level) {
        return new PriorityScore(finalScore, level, finalScore, finalScore, finalScore, 0.0, 0.0, 0.0, now, "2.0-TEST");
    }

    @Test
    @DisplayName("1. Basic Insertion & O(1) Peek Test")
    void testInsertionAndPeek() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        HeapEntry entry1 = new HeapEntry(id1, createMockScore(60.0, PriorityLevel.HIGH), false, 6, now);
        HeapEntry entry2 = new HeapEntry(id2, createMockScore(92.0, PriorityLevel.CRITICAL), true, 9, now);

        heap.insert(entry1);
        heap.insert(entry2);

        assertThat(heap.size()).isEqualTo(2);
        assertThat(heap.peek().getIncidentId()).isEqualTo(id2); // 92.0 score sits at top
        assertThat(heap.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("2. O(log N) ExtractMax Test — Returns items in strictly descending priority order")
    void testExtractMax() {
        UUID idLow = UUID.randomUUID();
        UUID idMed = UUID.randomUUID();
        UUID idHigh = UUID.randomUUID();

        heap.insert(new HeapEntry(idLow, createMockScore(30.0, PriorityLevel.LOW), false, 3, now));
        heap.insert(new HeapEntry(idHigh, createMockScore(95.0, PriorityLevel.CRITICAL), true, 10, now));
        heap.insert(new HeapEntry(idMed, createMockScore(65.0, PriorityLevel.HIGH), false, 7, now));

        assertThat(heap.extractMax().getIncidentId()).isEqualTo(idHigh);
        assertThat(heap.extractMax().getIncidentId()).isEqualTo(idMed);
        assertThat(heap.extractMax().getIncidentId()).isEqualTo(idLow);
        assertThat(heap.isEmpty()).isTrue();
    }

    @Test
    @DisplayName("3. Dynamic Priority Update Test — O(log N) reprioritization moves item to top")
    void testUpdatePriority() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        heap.insert(new HeapEntry(id1, createMockScore(80.0, PriorityLevel.CRITICAL), false, 8, now));
        heap.insert(new HeapEntry(id2, createMockScore(40.0, PriorityLevel.MEDIUM), false, 4, now));

        assertThat(heap.peek().getIncidentId()).isEqualTo(id1);

        // Dynamically boost id2 priority from 40.0 -> 98.0
        boolean updated = heap.updatePriority(id2, createMockScore(98.0, PriorityLevel.CRITICAL));

        assertThat(updated).isTrue();
        assertThat(heap.peek().getIncidentId()).isEqualTo(id2); // id2 rises to top
        assertThat(heap.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("4. O(log N) Removal Test")
    void testRemove() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        heap.insert(new HeapEntry(id1, createMockScore(50.0, PriorityLevel.MEDIUM), false, 5, now));
        heap.insert(new HeapEntry(id2, createMockScore(85.0, PriorityLevel.CRITICAL), true, 9, now));

        assertThat(heap.remove(id2)).isTrue();
        assertThat(heap.size()).isEqualTo(1);
        assertThat(heap.peek().getIncidentId()).isEqualTo(id1);
        assertThat(heap.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("5. Duplicate Incident ID Exception Test")
    void testDuplicateInsertRejection() {
        UUID id = UUID.randomUUID();
        HeapEntry entry1 = new HeapEntry(id, createMockScore(50.0, PriorityLevel.MEDIUM), false, 5, now);
        HeapEntry entry2 = new HeapEntry(id, createMockScore(70.0, PriorityLevel.HIGH), false, 7, now);

        heap.insert(entry1);

        assertThatThrownBy(() -> heap.insert(entry2))
            .isInstanceOf(HeapException.class)
            .hasMessageContaining("already exists");
    }

    @Test
    @DisplayName("6. Empty Heap Boundary Handling")
    void testEmptyHeapExceptions() {
        assertThat(heap.isEmpty()).isTrue();
        assertThatThrownBy(() -> heap.peek()).isInstanceOf(HeapException.class);
        assertThatThrownBy(() -> heap.extractMax()).isInstanceOf(HeapException.class);
        assertThat(heap.remove(UUID.randomUUID())).isFalse();
    }

    @Test
    @DisplayName("7. Deterministic Tie-Breaking Test — Safety > Severity > Creation Time > UUID")
    void testTieBreakingRules() {
        UUID id1 = UUID.fromString("00000000-0000-0000-0000-000000000001");
        UUID id2 = UUID.fromString("00000000-0000-0000-0000-000000000002");

        // Same score (80.0), but id1 is Safety Hazard
        HeapEntry entryNonHazard = new HeapEntry(id2, createMockScore(80.0, PriorityLevel.HIGH), false, 8, now);
        HeapEntry entryHazard = new HeapEntry(id1, createMockScore(80.0, PriorityLevel.HIGH), true, 8, now);

        heap.insert(entryNonHazard);
        heap.insert(entryHazard);

        assertThat(heap.peek().getIncidentId()).isEqualTo(id1); // Hazard wins tie
    }

    @Test
    @DisplayName("8. Heap Snapshot Test — Generates safe read-only view")
    void testHeapSnapshot() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        heap.insert(new HeapEntry(id1, createMockScore(90.0, PriorityLevel.CRITICAL), true, 9, now));
        heap.insert(new HeapEntry(id2, createMockScore(45.0, PriorityLevel.MEDIUM), false, 4, now));

        HeapSnapshot snapshot = heap.snapshot();

        assertThat(snapshot.getSize()).isEqualTo(2);
        assertThat(snapshot.getNodes()).hasSize(2);
        assertThat(snapshot.getNodes().get(0).incidentId()).isEqualTo(id1);
    }

    @Test
    @DisplayName("9. Randomized 1,000 Operations Benchmark & Invariant Verification Test")
    void testRandomizedOperationsBenchmark() {
        Random random = new Random(42);
        Map<UUID, HeapEntry> tracker = new HashMap<>();
        PriorityQueue<HeapEntry> referenceQueue = new PriorityQueue<>();

        for (int i = 0; i < 1000; i++) {
            int op = random.nextInt(4);
            if (op == 0 || tracker.isEmpty()) { // Insert
                UUID id = UUID.randomUUID();
                double score = 10.0 + (90.0 * random.nextDouble());
                boolean hazard = random.nextBoolean();
                int severity = 1 + random.nextInt(10);
                HeapEntry entry = new HeapEntry(id, createMockScore(score, PriorityLevelResolver.resolve(score)), hazard, severity, now.plusSeconds(i));

                heap.insert(entry);
                tracker.put(id, entry);
                referenceQueue.add(entry);
            } else if (op == 1 && !heap.isEmpty()) { // Peek / Extract
                HeapEntry extractedHeap = heap.extractMax();
                HeapEntry extractedRef = referenceQueue.poll();

                assertThat(extractedHeap.getIncidentId()).isEqualTo(extractedRef.getIncidentId());
                tracker.remove(extractedHeap.getIncidentId());
            } else if (op == 2 && !tracker.isEmpty()) { // Update
                List<UUID> keys = new ArrayList<>(tracker.keySet());
                UUID targetId = keys.get(random.nextInt(keys.size()));
                double newScoreVal = 10.0 + (90.0 * random.nextDouble());
                PriorityScore newScore = createMockScore(newScoreVal, PriorityLevelResolver.resolve(newScoreVal));

                heap.updatePriority(targetId, newScore);

                HeapEntry entry = tracker.get(targetId);
                referenceQueue.remove(entry);
                entry.setPriorityScore(newScore);
                referenceQueue.add(entry);
            } else if (op == 3 && !tracker.isEmpty()) { // Remove
                List<UUID> keys = new ArrayList<>(tracker.keySet());
                UUID targetId = keys.get(random.nextInt(keys.size()));

                heap.remove(targetId);
                HeapEntry entry = tracker.remove(targetId);
                referenceQueue.remove(entry);
            }

            assertThat(heap.verifyHeapInvariants()).isTrue();
        }
    }

    @Test
    @DisplayName("10. Focused Three-Incident Lifecycle: Different scores, updates, and removal")
    void testThreeIncidentsLifecycleWithUpdatesAndRemoval() {
        UUID idA = UUID.randomUUID(); // Incident A (Initial: 42.8 MEDIUM)
        UUID idB = UUID.randomUUID(); // Incident B (Initial: 88.5 CRITICAL)
        UUID idC = UUID.randomUUID(); // Incident C (Initial: 65.0 HIGH)

        HeapEntry entryA = new HeapEntry(idA, createMockScore(42.8, PriorityLevel.MEDIUM), false, 5, now);
        HeapEntry entryB = new HeapEntry(idB, createMockScore(88.5, PriorityLevel.CRITICAL), true, 9, now);
        HeapEntry entryC = new HeapEntry(idC, createMockScore(65.0, PriorityLevel.HIGH), false, 7, now);

        // 1. Insertion
        heap.insert(entryA);
        heap.insert(entryB);
        heap.insert(entryC);

        assertThat(heap.size()).isEqualTo(3);
        assertThat(heap.verifyHeapInvariants()).isTrue();
        // Highest scoring incident must be at the root (peek)
        assertThat(heap.peek().getIncidentId()).isEqualTo(idB);
        assertThat(heap.peek().getPriorityScore().getFinalScore()).isEqualTo(88.5);

        // 2. Score Update: Boost Incident A from 42.8 to 95.0 (CRITICAL)
        boolean updatedA = heap.updatePriority(idA, createMockScore(95.0, PriorityLevel.CRITICAL));
        assertThat(updatedA).isTrue();
        assertThat(heap.verifyHeapInvariants()).isTrue();
        // Incident A must sift up to root
        assertThat(heap.peek().getIncidentId()).isEqualTo(idA);
        assertThat(heap.peek().getPriorityScore().getFinalScore()).isEqualTo(95.0);

        // Downgrade Incident B from 88.5 to 20.0 (LOW)
        boolean updatedB = heap.updatePriority(idB, createMockScore(20.0, PriorityLevel.LOW));
        assertThat(updatedB).isTrue();
        assertThat(heap.verifyHeapInvariants()).isTrue();
        // Incident A remains at root (95.0)
        assertThat(heap.peek().getIncidentId()).isEqualTo(idA);

        // 3. Removal: Remove Incident A (95.0)
        boolean removedA = heap.remove(idA);
        assertThat(removedA).isTrue();
        assertThat(heap.contains(idA)).isFalse();
        assertThat(heap.size()).isEqualTo(2);
        assertThat(heap.verifyHeapInvariants()).isTrue();

        // After removing A (95.0), Incident C (65.0) must now be root (above B which is 20.0)
        assertThat(heap.peek().getIncidentId()).isEqualTo(idC);
        assertThat(heap.peek().getPriorityScore().getFinalScore()).isEqualTo(65.0);

        // 4. Sequential Extractions: strictly descending priority order
        HeapEntry first = heap.extractMax();
        assertThat(first.getIncidentId()).isEqualTo(idC);
        assertThat(first.getPriorityScore().getFinalScore()).isEqualTo(65.0);
        assertThat(heap.verifyHeapInvariants()).isTrue();

        HeapEntry second = heap.extractMax();
        assertThat(second.getIncidentId()).isEqualTo(idB);
        assertThat(second.getPriorityScore().getFinalScore()).isEqualTo(20.0);
        assertThat(heap.verifyHeapInvariants()).isTrue();

        assertThat(heap.isEmpty()).isTrue();
        assertThat(heap.size()).isEqualTo(0);
    }
}
