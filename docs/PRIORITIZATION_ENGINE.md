# ⚙️ CORE JAVA DSA PRIORITIZATION ENGINE SPECIFICATION

## 1. THE OPERATIONAL PROBLEM: WHY FIFO QUEUES FAIL

Traditional ticket portals treat user complaints as a **First-In, First-Out (FIFO)** queue. Under FIFO, a cosmetic complaint submitted at 08:00 AM blocks a severe gas leak reported at 08:15 AM affecting 500 students in the library.

The **Smart Complaint Prioritization System** replaces FIFO with an **Impact-First Java Max-Heap Engine**:
- **Highest Operational Impact First:** Complaints are dynamically sorted by real-world urgency, affected population, physical safety hazards, and age.
- **Explainable Reasoning:** Every numerical score $S \in [0, 100]$ is fully decomposed into human-auditable sub-scores.

---

## 2. MATHEMATICAL SCORING MODEL

The final priority score $S$ is calculated using a deterministic weighted sum bounded within $[0.0, 100.0]$:

$$S = \min\left(100.0, 0.25 \cdot S_{sev} + 0.20 \cdot S_{urg} + 0.20 \cdot S_{pop} + 0.20 \cdot S_{safe} + 0.10 \cdot S_{age} + 0.05 \cdot S_{cat}\right)$$

```
+-----------------------------------------------------------------------------------+
| SUB-SCORE COMPONENT    | WEIGHT | FORMULA & SCORING RULES                         |
+------------------------+--------+-------------------------------------------------+
| Severity (S_sev)       | 25%    | User reported severity [1, 10] * 10.0 -> [10,100]|
| Urgency (S_urg)        | 20%    | User reported urgency [1, 10] * 10.0 -> [10, 100]|
| Population (S_pop)     | 20%    | 20 * log10(affectedPeople + 1.0) [Capped at 100]|
| Safety Hazard (S_safe) | 20%    | 100.0 if direct physical hazard, else 0.0       |
| Anti-Starvation (S_age)| 10%    | (Elapsed Hours / 24.0) * 25.0 [Capped at 100.0] |
| Category (S_cat)       |  5%    | Category base weight * 20.0 [Capped at 100.0]   |
+-----------------------------------------------------------------------------------+
```

### Classification Thresholds
- **CRITICAL:** Score $\ge 85.0$ (Immediate emergency dispatch)
- **HIGH:** $70.0 \le \text{Score} < 85.0$ (Priority operational response)
- **MEDIUM:** $40.0 \le \text{Score} < 70.0$ (Standard maintenance SLA)
- **LOW:** Score $< 40.0$ (Scheduled routine maintenance)

---

## 3. CUSTOM MAX-HEAP ARCHITECTURE (`IncidentMaxHeap.java`)

Instead of relying on basic standard library wrappers without transparency, the core engine uses a custom **Dynamic Array-backed Binary Max-Heap** with an $O(1)$ Hash Map index lookup structure.

```
                    [Node 0: Score 96.5 | Gas Leak in Quad]
                       /                          \
      [Node 1: Score 88.0 | Power Outage]      [Node 2: Score 78.5 | Main Water Pipe]
          /                    \
  [Node 3: Score 65.0]    [Node 4: Score 42.0]
```

### Operational Complexity Table

| Heap Operation | Time Complexity | Mechanism |
| :--- | :---: | :--- |
| `peek()` | $\mathcal{O}(1)$ | Returns top root node at array index 0. |
| `insert(entry)` | $\mathcal{O}(\log N)$ | Adds to end of array and executes `siftUp()`. |
| `extractMax()` | $\mathcal{O}(\log N)$ | Swaps root with last node, removes root, executes `siftDown(0)`. |
| `updatePriority(id, score)` | $\mathcal{O}(\log N)$ | $O(1)$ index lookup via `indexMap`, updates score, executes targeted `siftUp(idx)` & `siftDown(idx)`. |
| `remove(id)` | $\mathcal{O}(\log N)$ | $O(1)$ index lookup, swaps with last element, executes targeted `siftUp(idx)` & `siftDown(idx)`. |
| `contains(id)` | $\mathcal{O}(1)$ | Hash Map key existence check. |
| `size()` / `isEmpty()` | $\mathcal{O}(1)$ | Constant time field inspection. |
| `snapshot()` | $\mathcal{O}(N)$ | Generates safe read-only array snapshot for UI visualizer. |

---

## 4. DETERMINISTIC TIE-BREAKING ORDERING

When two incidents produce identical numerical priority scores, the heap resolves ordering using a 5-tier deterministic tie-breaker:
1. **Primary:** Higher `finalScore`
2. **Secondary:** Safety hazard flag (`isSafetyHazard = true` takes precedence)
3. **Tertiary:** Higher user-reported severity
4. **Quaternary:** Earlier creation timestamp (`createdAt` FIFO ordering)
5. **Final:** UUID alphabetical comparison for 100% total ordering stability.

---

## 5. THREAD SAFETY & CONCURRENCY BOUNDARY

`IncidentPriorityService.java` wraps the custom `IncidentMaxHeap` with an explicit **`ReentrantReadWriteLock`**:
- **Multiple Concurrent Readers:** `peek()`, `getHeapSnapshot()`, `contains()`, `size()` acquire `readLock()`.
- **Exclusive Writers:** `insertOrUpdateIncident()`, `extractHighestPriority()`, `removeIncident()`, `updatePriority()` acquire `writeLock()`.
