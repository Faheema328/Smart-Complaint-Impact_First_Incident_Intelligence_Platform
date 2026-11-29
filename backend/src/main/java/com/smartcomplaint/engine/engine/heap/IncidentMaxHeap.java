package com.smartcomplaint.engine.engine.heap;

import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.exception.HeapException;
import java.util.*;

/**
 * Custom Dynamic Array-backed Binary Max-Heap implementation.
 * Integrates an O(1) UUID -> array-index hash map for efficient dynamic reprioritization.
 *
 * Operational Complexities:
 * - insert(entry)         : O(log N) via siftUp
 * - peek()                : O(1) constant time top priority access
 * - extractMax()          : O(log N) via siftDown
 * - remove(incidentId)    : O(log N) via index lookup + siftUp/siftDown
 * - update(incidentId)    : O(log N) via index lookup + siftUp/siftDown
 * - contains(incidentId)  : O(1) constant time existence check
 * - size() / isEmpty()    : O(1)
 */
public class IncidentMaxHeap {

    private final List<HeapEntry> heap;
    private final Map<UUID, Integer> indexMap;

    public IncidentMaxHeap() {
        this.heap = new ArrayList<>();
        this.indexMap = new HashMap<>();
    }

    public IncidentMaxHeap(int initialCapacity) {
        this.heap = new ArrayList<>(initialCapacity);
        this.indexMap = new HashMap<>(initialCapacity);
    }

    /**
     * Inserts a new incident entry into the Max-Heap.
     * Complexity: O(log N)
     */
    public synchronized HeapEntry insert(HeapEntry entry) {
        if (entry == null) {
            throw new HeapException("Cannot insert null HeapEntry");
        }
        UUID id = entry.getIncidentId();
        if (indexMap.containsKey(id)) {
            throw new HeapException("Incident with ID " + id + " already exists in heap. Use updatePriority() instead.");
        }

        int index = heap.size();
        heap.add(entry);
        indexMap.put(id, index);

        siftUp(index);
        return entry;
    }

    /**
     * Retrieves the top priority incident without removing it.
     * Complexity: O(1)
     */
    public synchronized HeapEntry peek() {
        if (isEmpty()) {
            throw new HeapException("Cannot peek empty heap");
        }
        return heap.get(0);
    }

    /**
     * Removes and returns the highest priority incident.
     * Complexity: O(log N)
     */
    public synchronized HeapEntry extractMax() {
        if (isEmpty()) {
            throw new HeapException("Cannot extractMax from empty heap");
        }

        HeapEntry maxEntry = heap.get(0);
        int lastIndex = heap.size() - 1;

        if (lastIndex == 0) {
            heap.remove(0);
            indexMap.remove(maxEntry.getIncidentId());
        } else {
            swap(0, lastIndex);
            heap.remove(lastIndex);
            indexMap.remove(maxEntry.getIncidentId());
            siftDown(0);
        }

        return maxEntry;
    }

    /**
     * Removes an incident by its UUID.
     * Complexity: O(log N)
     */
    public synchronized boolean remove(UUID incidentId) {
        if (incidentId == null || !indexMap.containsKey(incidentId)) {
            return false;
        }

        int index = indexMap.get(incidentId);
        int lastIndex = heap.size() - 1;

        if (index == lastIndex) {
            heap.remove(lastIndex);
            indexMap.remove(incidentId);
        } else {
            swap(index, lastIndex);
            heap.remove(lastIndex);
            indexMap.remove(incidentId);

            // Re-heapify target position
            siftUp(index);
            siftDown(index);
        }

        return true;
    }

    /**
     * Dynamic Reprioritization: Updates priority score for an existing incident.
     * Complexity: O(log N)
     */
    public synchronized boolean updatePriority(UUID incidentId, PriorityScore newScore) {
        if (incidentId == null || newScore == null || !indexMap.containsKey(incidentId)) {
            return false;
        }

        int index = indexMap.get(incidentId);
        HeapEntry entry = heap.get(index);
        entry.setPriorityScore(newScore);

        // Adjust node position dynamically in O(log N) time
        siftUp(index);
        siftDown(index);

        return true;
    }

    /**
     * Checks if an incident exists in the heap in O(1) time.
     */
    public synchronized boolean contains(UUID incidentId) {
        return incidentId != null && indexMap.containsKey(incidentId);
    }

    /**
     * Returns the current element at array index (for internal/test inspection).
     */
    public synchronized HeapEntry getAtIndex(int index) {
        if (index < 0 || index >= heap.size()) {
            throw new IndexOutOfBoundsException("Invalid heap index: " + index);
        }
        return heap.get(index);
    }

    /**
     * Returns number of active incidents in heap. O(1)
     */
    public synchronized int size() {
        return heap.size();
    }

    /**
     * Checks if heap is empty. O(1)
     */
    public synchronized boolean isEmpty() {
        return heap.isEmpty();
    }

    /**
     * Clears all entries from the heap.
     */
    public synchronized void clear() {
        heap.clear();
        indexMap.clear();
    }

    /**
     * Generates a read-only snapshot of current heap array state for recruiter/UI demo.
     */
    public synchronized HeapSnapshot snapshot() {
        List<HeapSnapshot.HeapNodeView> views = new ArrayList<>(heap.size());
        for (int i = 0; i < heap.size(); i++) {
            HeapEntry entry = heap.get(i);
            views.add(new HeapSnapshot.HeapNodeView(
                i,
                entry.getIncidentId(),
                entry.getPriorityScore().getFinalScore(),
                entry.getPriorityScore().getPriorityLevel(),
                entry.isSafetyHazard(),
                entry.getUserReportedSeverity(),
                entry.getCreatedAt()
            ));
        }
        return new HeapSnapshot(heap.size(), views);
    }

    /**
     * Invariant Verification Helper: Validates heap property and indexMap sync.
     * Returns true if valid, throws HeapException if invalid.
     */
    public synchronized boolean verifyHeapInvariants() {
        int n = heap.size();
        if (indexMap.size() != n) {
            throw new HeapException("Invariant failure: indexMap size (" + indexMap.size() + ") != heap size (" + n + ")");
        }

        for (int i = 0; i < n; i++) {
            HeapEntry entry = heap.get(i);
            Integer mappedIndex = indexMap.get(entry.getIncidentId());
            if (mappedIndex == null || mappedIndex != i) {
                throw new HeapException("Invariant failure: Incident " + entry.getIncidentId() + " indexMap says " + mappedIndex + " but found at index " + i);
            }

            int left = 2 * i + 1;
            int right = 2 * i + 2;

            if (left < n && heap.get(i).compareTo(heap.get(left)) > 0) {
                throw new HeapException("Invariant failure: Parent at " + i + " has lower priority than left child at " + left);
            }

            if (right < n && heap.get(i).compareTo(heap.get(right)) > 0) {
                throw new HeapException("Invariant failure: Parent at " + i + " has lower priority than right child at " + right);
            }
        }
        return true;
    }

    // Private Heap Sifting Operations

    private void siftUp(int k) {
        while (k > 0) {
            int parentIndex = (k - 1) / 2;
            // heap.get(k) has HIGHER priority than parent -> swap up
            if (heap.get(k).compareTo(heap.get(parentIndex)) < 0) {
                swap(k, parentIndex);
                k = parentIndex;
            } else {
                break;
            }
        }
    }

    private void siftDown(int k) {
        int n = heap.size();
        while (2 * k + 1 < n) {
            int leftChild = 2 * k + 1;
            int rightChild = leftChild + 1;
            int highestPriorityIndex = k;

            if (heap.get(leftChild).compareTo(heap.get(highestPriorityIndex)) < 0) {
                highestPriorityIndex = leftChild;
            }

            if (rightChild < n && heap.get(rightChild).compareTo(heap.get(highestPriorityIndex)) < 0) {
                highestPriorityIndex = rightChild;
            }

            if (highestPriorityIndex != k) {
                swap(k, highestPriorityIndex);
                k = highestPriorityIndex;
            } else {
                break;
            }
        }
    }

    private void swap(int i, int j) {
        HeapEntry entryI = heap.get(i);
        HeapEntry entryJ = heap.get(j);

        heap.set(i, entryJ);
        heap.set(j, entryI);

        indexMap.put(entryJ.getIncidentId(), i);
        indexMap.put(entryI.getIncidentId(), j);
    }
}
