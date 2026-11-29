# 🗄️ RELATIONAL DATABASE SPECIFICATION & JPA DOMAIN MODEL

## 1. DOMAIN ARCHITECTURE: REPORT vs. INCIDENT DUALITY

The central domain principle of the **Smart Complaint Prioritization System** is the distinction between an individual **Report** and a consolidated **Incident**:

```
+-----------------------------------------------------------------------------------+
| USER SUBMISSIONS (REPORTS)                                                         |
| [Report A: Student 1]      [Report B: Student 2]       [Report C: Student 3]      |
| "No water Block A"         "Block A tap dry"           "Water pump non-functional"|
+-----------------------------------------------------------------------------------+
           \                           |                           /
            \                          |                          /
             \                         v                         /
+-----------------------------------------------------------------------------------+
| CONSOLIDATED MASTER INCIDENT                                                      |
| Incident ID: 550e8400-e29b-41d4-a716-446655440000                                 |
| Title: "Hostel Block A Main Water Pump Failure"                                   |
| Category: WATER | Location: HOSTEL_A                                              |
| Report Count: 3 | Affected Population: 120                                        |
| Current Priority Score: 88.5/100 (CRITICAL)                                       |
+-----------------------------------------------------------------------------------+
```

- **Report (`reports`):** An individual observation submitted by a user. Newly created reports initially exist with `incident_id = NULL` before being evaluated and linked to a master incident.
- **Incident (`incidents`):** The underlying real-world physical event. Contains aggregated report count, total affected population, dynamic priority score, status lifecycle, technician assignment, and audit trail.

---

## 2. ASCII DOMAIN ENTITY RELATIONSHIP DIAGRAM (ERD)

```
        +---------------+
        |     USERS     |
        +---------------+
          | 1       1 |
          |           |
        m |         m |
+---------------+   +---------------+
|    REPORTS    |   |  AUDIT_LOGS   |
+---------------+   +---------------+
          | m
          | (nullable)
          | 1
+---------------+ 1     m +----------------------+
|   INCIDENTS   |---------| PRIORITY_ASSESSMENTS |
+---------------+         +----------------------+
  | 1    | 1   \ 1
  |      |      \ m       +----------------------+
  | m    | m     +--------|     ASSIGNMENTS      |
  |      |                +----------------------+
  |      +----------------+----------------------+
  |                       |   STATUS_HISTORIES   |
  |                       +----------------------+
  | m                     +----------------------+
  +-----------------------|       COMMENTS       |
  |                       +----------------------+
  | 1 (unique)            +----------------------+
  +-----------------------|  RESOLUTION_RECORDS  |
                          +----------------------+
```

---

## 3. RELATIONAL SCHEMAS & ENTITY MATRIX

### 3.1 Core Entity Specifications

| Table | Primary Key | Key Foreign Keys | Purpose & Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `id` (UUID) | None | User accounts & RBAC roles (`ROLE_USER`, `ROLE_ADMIN`, `ROLE_OPERATOR`). Unique index on `email`. |
| `categories` | `id` (UUID) | None | System issue categories (e.g. `ELECTRICAL`, `WATER`, `SAFETY`). Unique index on `code`. |
| `locations` | `id` (UUID) | None | Campus physical locations (building, block, floor). Unique index on `code`. Index on `(building, block)`. |
| `incidents` | `id` (UUID) | `category_id`, `location_id`, `assigned_user_id` | Consolidated master operational issues. Index on `current_priority_score DESC`, `priority_level`, `current_status`. |
| `reports` | `id` (UUID) | `reporter_id`, `category_id`, `location_id`, `incident_id` (NULLABLE) | Individual user submissions. Index on `incident_id`, `reporter_id`, `created_at`. |
| `priority_assessments` | `id` (UUID) | `incident_id` | Historical sub-score breakdown calculations ($S_{sev}, S_{urg}, S_{pop}, S_{safe}, S_{age}, S_{cat}$). |
| `assignments` | `id` (UUID) | `incident_id`, `assignee_id` | Technician work order assignment history. Index on `assignee_id`, `status`. |
| `status_histories` | `id` (UUID) | `incident_id`, `changed_by_user_id` | Incident state transition audit trail (`REPORTED` $\to$ `ASSIGNED` $\to$ `RESOLVED` $\to$ `CLOSED`). |
| `comments` | `id` (UUID) | `incident_id`, `author_id` | Operational collaboration notes (internal technician vs public comments). |
| `resolution_records` | `id` (UUID) | `incident_id` (UNIQUE) | Resolution proof, root cause summary, and completion timestamps. |
| `audit_logs` | `id` (UUID) | `actor_id` (NULLABLE) | System transparency log for priority overrides, manual merges, and administrative actions. |

---

## 4. MIGRATION & PERSISTENCE STRATEGY

1. **Flyway Migration (`V1__initial_schema.sql`):** Pure PostgreSQL-compatible SQL DDL script defining explicit `UUID` primary keys, foreign key constraints with cascade rules, check constraints, and performance indexes.
2. **Enum Persistence:** All Java Enums (`Role`, `PriorityLevel`, `ReportStatus`, `IncidentStatus`, `AssignmentStatus`, `AuditAction`) are persisted using `@Enumerated(EnumType.STRING)` to guarantee schema readability and DB portability.
3. **Auditing Timestamps:** All entities encapsulate `@PrePersist` and `@PreUpdate` lifecycle callbacks for `createdAt` and `updatedAt` tracking.
