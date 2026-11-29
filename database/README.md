# 🗄️ DATABASE MODULE FOUNDATION

## Database Overview & Target Relational Schema

This module houses the schema documentation, DDL scripts, and database migration files for the Smart Complaint Prioritization System.

### Targeted Entities for Phase 3:
1. `users` — Authentication, roles (`STUDENT`, `ADMIN`, `TECHNICIAN`), profiles.
2. `categories` — Complaint category definitions and base severity weights.
3. `locations` — Campus locations, buildings, blocks, and spatial coordinates.
4. `incidents` — Aggregated master operational issues, priority scores, status tracking.
5. `reports` — Individual user complaint submissions linked to master incidents.
6. `priority_assessments` — Audit history of calculated factor sub-scores ($S_{sev}, S_{urg}, S_{pop}, S_{safe}, S_{age}, S_{cat}$).
7. `assignments` — Technician work orders, progress updates, and completion evidence.
8. `audit_logs` — System audit logs for priority overrides, manual merges, and status changes.

Full DDL and Liquibase/Flyway migrations will be implemented in Phase 3.
