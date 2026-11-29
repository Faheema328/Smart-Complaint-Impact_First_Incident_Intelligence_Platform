# 🏛️ SYSTEM ARCHITECTURE SPECIFICATION

## 1. IMPLEMENTATION STATUS BY PHASE

```
+-----------------------------------------------------------------------------------+
| PHASE 1: PRODUCT BLUEPRINT & SPECIFICATION                           [ COMPLETED ]|
| PHASE 2: PROJECT WORKSPACE SCAFFOLD & BUILD FOUNDATION               [ COMPLETED ]|
| PHASE 3: RELATIONAL DATABASE SCHEMAS & JPA ENTITY LAYER              [ COMPLETED ]|
| PHASE 4: CORE JAVA DSA PRIORITIZATION ENGINE (MAX-HEAP & SCORING)    [ PLANNED   ]|
| PHASE 5: MULTI-SIGNAL CLUSTERING & DEDUPLICATION ENGINE               [ PLANNED   ]|
| PHASE 6: SPRING BOOT REST CONTROLLERS & DTO MAPPINGS                  [ PLANNED   ]|
| PHASE 7: AUTHENTICATION, JWT & ROLE-BASED ACCESS CONTROL             [ PLANNED   ]|
| PHASE 8: FRONTEND INFRASTRUCTURE & COMMAND CENTER UI TOKENS           [ PLANNED   ]|
| PHASE 9: "THE IMPACT RIPPLE" USER SUBMISSION EXPERIENCE               [ PLANNED   ]|
| PHASE 10: ADMIN COMMAND CENTER & DYNAMIC PRIORITY QUEUE               [ PLANNED   ]|
| PHASE 11: INCIDENT DEEP-DIVE & AUDIT TRAIL VISUALIZER                 [ PLANNED   ]|
| PHASE 12: TECHNICIAN MOBILITY DASHBOARD & PROOF ATTACHMENTS           [ PLANNED   ]|
| PHASE 13: OPERATIONAL ANALYTICS & HOTSPOT HEATMAPS                    [ PLANNED   ]|
| PHASE 14: END-TO-END VERIFICATION & TEST SUITE                        [ PLANNED   ]|
| PHASE 15: RECRUITER DEMO POLISH & SEED SCENARIOS                      [ PLANNED   ]|
+-----------------------------------------------------------------------------------+
```

---

## 2. CURRENTLY IMPLEMENTED ARCHITECTURE (PHASE 3 STATE)

### 2.1 Domain & Data Access Layer (`com.smartcomplaint.engine`)
- **11 JPA Entities:** `User`, `Category`, `Location`, `Incident`, `Report`, `PriorityAssessment`, `Assignment`, `StatusHistory`, `Comment`, `ResolutionRecord`, `AuditLog`.
- **6 Domain Enums:** `Role`, `PriorityLevel`, `ReportStatus`, `IncidentStatus`, `AssignmentStatus`, `AuditAction`.
- **11 Spring Data JPA Repositories:** `UserRepository`, `CategoryRepository`, `LocationRepository`, `ReportRepository`, `IncidentRepository`, `PriorityAssessmentRepository`, `AssignmentRepository`, `StatusHistoryRepository`, `CommentRepository`, `ResolutionRecordRepository`, `AuditLogRepository`.
- **Database Migration:** Flyway V1 schema migration (`V1__initial_schema.sql`) configured with PostgreSQL-compatible DDL.
- **Report vs Incident Separation:** Unassigned reports (`incident_id = NULL`) can exist independently prior to master incident creation/clustering.

---

## 3. PLANNED COMPONENTS (FUTURE PHASES)

- **`IncidentMaxHeap.java` (Phase 4):** Array-based binary Max-Heap with `ConcurrentHashMap<UUID, Integer>` position map for $O(\log N)$ updates and $O(1)$ top priority access.
- **`PrioritizationEngine.java` (Phase 4):** Bounded mathematical formula ($S \in [0, 100]$) calculating Severity, Urgency, Logarithmic Population, Safety Hazard Bump, Time-Decay Ageing, and Category Weights.
- **`ClusteringService.java` (Phase 5):** Multi-signal confidence calculation (Spatial 35%, Category 25%, Time 20%, Text Jaccard 20%).
- **Security & REST APIs (Phase 6 & 7):** JWT authentication provider, BCrypt password encoder, and RBAC endpoint guards.
