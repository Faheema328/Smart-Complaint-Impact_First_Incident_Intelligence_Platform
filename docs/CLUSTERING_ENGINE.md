# 🧩 SMART INCIDENT CLUSTERING, DEDUPLICATION & IMPACT AGGREGATION ENGINE

## 1. ARCHITECTURE & PIPELINE OVERVIEW

The **Smart Incident Clustering Engine** converts raw individual citizen/user reports into consolidated **Master Incidents** through multi-signal context reasoning while **permanently preserving every original report**.

```
+-----------------------------------------------------------------------------------+
| RAW USER REPORT INGESTION                                                          |
| Title: "Water supply stopped in Hostel A" | Location: HOSTEL_A | User: Alice           |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STEP 1: DUPLICATE FINGERPRINT HASHING & FAST INDEX LOOKUP                         |
| Canonical SHA-256: normalizedText | categoryCode | locationCode | timestampBucket |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STEP 2: CANDIDATE SEARCH STRATEGY (O(K) Complexity)                               |
| Query active unresolved incidents in matching category or location via DB indexes |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STEP 3: MULTI-SIGNAL SIMILARITY EVALUATION                                        |
| Spatial(30%) + Text Jaccard(25%) + Category(20%) + Temporal(15%) + Context(10%)   |
| + Spatial Mismatch Guard (Caps at <50% if locations physically differ)            |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STEP 4: DECISION ENGINE (MERGE >= 70% | POSSIBLE_MATCH 50-69% | CREATE_NEW < 50%)  |
| Action: Attach to Master Incident OR flag candidate incident for review           |
+-----------------------------------------------------------------------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| STEP 5: ANTI-INFLATION IMPACT AGGREGATION & PHASE 4 REPRIORITIZATION              |
| Per-Reporter Max Claim -> Logarithmic Reporter Scaling -> Max-Heap O(log N)       |
+-----------------------------------------------------------------------------------+
```

---

## 2. MULTI-SIGNAL SIMILARITY MODEL

$$C = \min\left(100.0, 0.30 \cdot S_{\text{spatial}} + 0.25 \cdot S_{\text{text}} + 0.20 \cdot S_{\text{category}} + 0.15 \cdot S_{\text{temporal}} + 0.10 \cdot S_{\text{context}}\right)$$

### 2.1 Component Specifications

1. **Spatial Similarity ($S_{\text{spatial}}$ - 30%):**
   - Exact Location ID Match: `100.0%`
   - Same Building & Block: `85.0%`
   - Same Building (different quad): `60.0%`
   - Different Campus Locations: `0.0%`
   - **Spatial Mismatch Guard:** If two reports specify locations in completely different physical campus locations ($S_{\text{spatial}} = 0.0\%$), overall match confidence is capped at $\le 45.0\%$, ensuring physical location mismatches strictly resolve to `CREATE_NEW`.

2. **Text Token Jaccard Similarity ($S_{\text{text}}$ - 25%):**
   $$S_{\text{text}} = \frac{|\text{Tokens}_A \cap \text{Tokens}_B|}{|\text{Tokens}_A \cup \text{Tokens}_B|} \times 100.0$$
   *(Normalizes text, strips punctuation & stop words, retains alphanumeric identifiers)*

3. **Category Similarity ($S_{\text{category}}$ - 20%):**
   - Exact Category Match: `100.0%`
   - Related Category Pair (e.g., `ELECTRICAL` $\leftrightarrow$ `LIGHTING`): `60.0%`
   - Unrelated Category: `0.0%`

4. **Temporal Proximity ($S_{\text{temporal}}$ - 15%):**
   $$S_{\text{temporal}} = 100.0 \times e^{-\frac{\Delta t}{7200}}$$
   - $t=0$: `100.0%`
   - $t=1\text{h}$: `60.7%`
   - $t=2\text{h}$: `36.8%`

5. **Operational Context Similarity ($S_{\text{context}}$ - 10%):**
   - Candidate incident is actively `LOGGED` or `IN_PROGRESS`: `+50.0%`
   - Emergency / Safety Hazard alignment: `+50.0%` (or `+25.0%` for routine)
   - Max score capped at `100.0%`.

---

## 3. ANTI-INFLATION POPULATION AGGREGATION MODEL

To prevent a single malicious user from submitting 50 duplicate reports to artificially inflate the affected population score, the **IncidentImpactAggregator** enforces per-reporter evidence grouping combined with logarithmic unique-reporter corroboration:

### Mathematical Model

Let $U$ be the set of unique reporters who submitted reports for the incident. For each unique reporter $u \in U$:
$$P_u = \max_{r \in R_u} (\text{estimatedAffectedPeople}_r)$$

The maximum single claim across unique reporters is:
$$P_{\max} = \max_{u \in U} (P_u)$$

The logarithmic unique reporter factor is:
$$F_{\text{reporter}} = 1.0 + 0.35 \times \log_{10}(|U|)$$

The aggregated affected population is:
$$P_{\text{aggregated}} = \lfloor P_{\max} \times F_{\text{reporter}} \rfloor$$

### Comparison & Demonstration

| Scenario | Raw Report Count | Unique Reporters ($|U|$) | Max Single Claim ($P_{\max}$) | Reporter Factor ($F_{\text{reporter}}$) | Aggregated Affected Population |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Case A: 1 Reporter, 1 Report** | 1 | 1 | 10 | $1.000$ | **10** |
| **Case B: 1 Reporter, 10 Duplicate Reports** | 10 | 1 | 10 | $1.000$ | **10** |
| **Case C: 1 Reporter, 50 Duplicate Reports** | 50 | 1 | 10 | $1.000$ | **10** |
| **Case D: 10 Unique Reporters** | 10 | 10 | 10 | $1.350$ | **13** |
| **Case E: 20 Unique Reporters** | 20 | 20 | 10 | $1.455$ | **14** |
| **Case F: Mixed (1 Spam + 1 Independent)** | 11 | 2 | 25 | $1.105$ | **27** |

**Key Takeaway:** 50 duplicate reports submitted by 1 reporter produce **zero** population inflation ($P_{\text{aggregated}} = 10$). In contrast, 20 independent reporters corroborating the incident receive a logarithmic boost ($P_{\text{aggregated}} = 14$).

---

## 4. CANDIDATE RETRIEVAL & TIME COMPLEXITY

- **Filtering Strategy:** Candidate search queries active incidents filtered by matching `category_id` OR `location_id` via DB indexes, excluding `CLOSED` or `RESOLVED` incidents.
- **Candidate Search Complexity:** $\mathcal{O}(K)$ where $K$ is the active candidate count ($K \ll N$).
- **Multi-Signal Evaluation Complexity:** $\mathcal{O}(K)$ per ingested report.
- **Max-Heap Reprioritization Complexity:** $\mathcal{O}(\log N)$ dynamic position update in `IncidentMaxHeap`.

---

## 5. POSSIBLE_MATCH SEMANTICS & TRACEABILITY

When an incoming report achieves a similarity confidence between $50.0\%$ and $69.9\%$:
1. The incoming `Report` is **never deleted**; it is persisted and linked to a new standalone `Incident`.
2. A `ClusteringDecision` audit entity is recorded with `decision = POSSIBLE_MATCH`.
3. `candidateIncident` in `ClusteringDecision` explicitly references the candidate incident evaluated during matching.
4. Administrators can query `ClusteringDecisionRepository` by decision type to inspect flagged candidate matches, confidence score breakdowns, and similarity explanations for administrative confirmation or merging.

---

## 6. WORKED END-TO-END EXAMPLE

- **Report A (08:00 AM):** *"No drinking water in Hostel Block A"* $\to$ Confidence: $0.0\%$ $\to$ **`CREATE_NEW`** $\to$ Master Incident `#INC-501` created (Priority: `52.0`, `MEDIUM`).
- **Report B (08:12 AM):** *"Water supply stopped in Hostel A"*
  - $S_{\text{spatial}} = 100.0$ (Exact location)
  - $S_{\text{text}} = 75.0$ (Matching tokens: `water`, `hostel`, `block`)
  - $S_{\text{category}} = 100.0$ (Exact WATER category)
  - $S_{\text{temporal}} = 90.5$ (12 mins elapsed)
  - $S_{\text{context}} = 75.0$ (Active status match)
  - **Match Confidence:** $0.30(100) + 0.25(75) + 0.20(100) + 0.15(90.5) + 0.10(75) = \mathbf{89.8\%}$
  - **Decision:** **`MERGE` into `#INC-501`**
  - **Aggregated Impact:** Report count: 2, Unique reporters: 2.
  - **Phase 4 Recalculation:** Score increases $52.0 \to 68.5$ (`HIGH`).
  - **Max-Heap Update:** `#INC-501` dynamically moves up in `IncidentMaxHeap` in $\mathcal{O}(\log N)$ time.
