# Smart Complaint – Impact-First Incident Intelligence Platform

> **Deterministic multi-signal clustering, bounded multi-factor priority scoring, and an $O(\log N)$ custom Max-Heap dispatch queue for impact-first complaint triage.**

Smart Complaint transforms campus and institutional complaint management from a passive First-In, First-Out (FIFO) ticket log into an impact-driven incident intelligence system powered by **Java 21**, **Spring Boot 3.2.5**, **PostgreSQL / Flyway**, **S3-compatible private evidence storage**, and a **React 18 + TypeScript + Vite** single-page application.

---

## Live Prototype Links

| Surface | URL | Hosting / Profile |
| :--- | :--- | :--- |
| **Live Web Application** | [https://smart-complaint-eight.vercel.app](https://smart-complaint-eight.vercel.app) | Vercel (Static Vite SPA) |
| **Live Backend API** | [https://smart-complaint-backend-u7xv.onrender.com](https://smart-complaint-backend-u7xv.onrender.com) | Render (Docker Web Service, `prod` profile) |
| **Public Health Check** | [https://smart-complaint-backend-u7xv.onrender.com/api/v1/health](https://smart-complaint-backend-u7xv.onrender.com/api/v1/health) | JSON availability status |
| **GitHub Repository** | [https://github.com/Faheema328/Smart-Complaint-Impact_First_Incident_Intelligence_Platform](https://github.com/Faheema328/Smart-Complaint-Impact_First_Incident_Intelligence_Platform) | Source repository (`main`) |

> [!NOTE]
> Smart Complaint runs as a live deployed application. Production (`prod` profile) enforces PostgreSQL + Flyway schema validation, disables the H2 console, requires explicit `CORS_ALLOWED_ORIGINS` and `JWT_SECRET`, restricts authentication attempts via rate limiting, stores attachments in S3-compatible object storage when configured, and only provisions an initial administrator if `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` environment variables are provided—unlike local `dev` mode, which boots an in-memory H2 database with seeded sample data.

---

## Project Overview

Smart Complaint decouples individual citizen **Reports** from operational master **Incidents** across a role-segregated workflow:

- **Citizens / Reporters (`ROLE_USER`):** Register and sign in by email, submit structured complaints with severity, urgency, safety hazard flags, and estimated affected population, attach evidence files, track timeline milestones using human-readable incident IDs (`SC-*`), communicate with responders through non-internal comment threads, receive in-app notifications, and inspect verified resolution proofs without accessing other reporters' personal data.
- **Field Operators (`ROLE_OPERATOR`):** Monitor the prioritized operational queue and personal workload summary (`/api/v1/operator/workload`), execute lifecycle work (`ASSIGNED -> IN_PROGRESS -> RESOLVED` with mandatory root cause and resolution summary) strictly on incidents assigned to them, exchange internal/external updates, and attach resolution proof files.
- **Administrators (`ROLE_ADMIN`):** Govern the priority command center, assign or reassign active incidents to active staff, verify and terminally close resolved incidents (`RESOLVED -> CLOSED`), provision or deactivate staff accounts, inspect clustering decisions and audit logs, and review analytics across 10 operational metrics endpoints.

---

## Problem Statement

Conventional complaint portals process submissions in arrival order (FIFO) and store each submission as an isolated ticket:

1. **Triage Blindness:** A minor cosmetic request submitted earlier can sit ahead of a freshly reported live electrical fault or safety hazard affecting an entire building.
2. **Duplicate Alert Storms:** Twenty people reporting the same water main burst fragment operator attention into twenty disconnected tickets.
3. **Crowd/Spam Inflation:** Naively summing "affected people" fields across repeated reports allows one reporter to artificially inflate priority scores.
4. **Accountability Gaps:** Unstructured free-text statuses make it difficult to audit who assigned, escalated, resolved, or closed an incident—or to prove resolution with validated media.

Smart Complaint resolves these bottlenecks at ingestion time by clustering related reports into master incidents, calculating an explainable bounded score in $[0, 100]$, updating a custom in-memory binary Max-Heap in $O(\log N)$ time, and enforcing role-scoped workflow transitions backed by immutable status histories and audit logs.

---

## Key Features

### Implemented End-to-End Platform Capabilities

- **Multi-Signal Clustering & Anti-Inflation Aggregation:** Automatically computes a canonical SHA-256 duplicate fingerprint and scores spatial, textual (Token Jaccard), category, temporal, and operational context signals against active incidents before deciding `MERGE`, `POSSIBLE_MATCH`, or `CREATE_NEW`.
- **Explainable Priority Scoring (`2.0-DSA-ENGINE`) & Custom Max-Heap Queue:** Scores each incident across 6 weighted dimensions and maintains active open incidents inside `IncidentMaxHeap` with $O(1)$ peak inspection and $O(\log N)$ insert/update/remove operations.
- **Protected Operational Lifecycle State Machine:** Enforces valid transitions (`REPORTED`/`TRIAGED -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED`), makes `CLOSED` strictly terminal, blocks assignment/reassignment of `RESOLVED` and `CLOSED` incidents, requires non-empty `resolutionSummary` and `rootCause` on resolution, and evicts `RESOLVED`/`CLOSED` incidents from the active heap.
- **Server-Side Pagination, Combined Filtering & Sorting:** Both `/api/v1/incidents` and `/api/v1/reports` execute dynamic Spring Data JPA `Specification` queries with simultaneous multi-filter predicates (status, priority/category, location, incident ID, search text across indexed fields and `EXISTS` reporter subqueries), validated sort allowlists, and structured `PageMetadata`.
- **Role-Based Privacy & Authorization Controls:** Citizens see only their own reports and sanitized timelines/proofs; operators can only mutate status, comment, or access attachments on incidents assigned to them; only admins assign/reassign staff, close incidents, manage staff accounts, or query `/api/v1/analytics/operators`.
- **Secure Evidence Uploads & Authenticated Streaming:** Accepts up to 10 MB attachments across verified extensions (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.pdf`, `.txt`), blocks path traversal, validates file magic bytes against declared extensions, normalizes MIME types, streams authorized downloads through `/api/v1/attachments/{id}/download` with `X-Content-Type-Options: nosniff`, and cleans up orphaned storage files on DB rollback.
- **Operational Analytics & Staff Governance:** Exposes `/api/v1/analytics/*` endpoints covering overview KPIs, priority/status distributions, category and location hotspots, resolution turnaround, safety stats, clustering rates, daily trends, and admin-only operator metrics.

### Partially Backend-Integrated / Client-Side Decision Support Features

To keep technical boundaries completely accurate, the following capabilities run **client-side in the React UI** using live backend incident and staff responses rather than dedicated backend persistence tables:

- **SLA Countdown & Breach Badges (`frontend/src/utils/slaEngine.ts`):** Computes response/resolution SLA deadlines and 75% escalation warnings dynamically in the browser from incident `createdAt`, `resolvedAt`, `currentStatus`, and `priorityLevel` (`CRITICAL`: 0.5h response / 4h resolution; `HIGH`: 2h / 12h; `MEDIUM`: 6h / 24h; `LOW`: 12h / 72h).
- **Operator Suitability Recommendations (`frontend/src/utils/recommendationEngine.ts`):** Ranks candidate operators client-side by combining active incident workload counts and domain keyword affinity from fetched queue/workload data.
- **Response Checklists & Safety Gear Guides (`frontend/src/utils/assignmentEngine.ts`):** Generates deterministic, category- and keyword-driven field checklists and safety equipment guidance on the frontend for staff inspection.
- **Ageing Recalculation & Priority Overrides:** Time ageing is evaluated during report ingestion/clustering and at application startup when `IncidentQueueRehydrationInitializer` reloads active incidents (`REPORTED`, `TRIAGED`, `ASSIGNED`, `IN_PROGRESS`) into `IncidentMaxHeap`. There is currently no scheduled background cron job periodically re-ageing idle open incidents in memory, and `AuditAction.PRIORITY_OVERRIDDEN` is reserved in the domain enum without an exposed manual override endpoint.

---

## Priority Calculation and DSA Implementation

### 1. Bounded Multi-Factor Scoring (`PriorityScoringEngine`)

Every master incident score $S \in [0.0, 100.0]$ is computed deterministically (rounded to 1 decimal place) from aggregated incident context (`PriorityScoringConfig`, version `2.0-DSA-ENGINE`):

$$
S = \text{clamp}_{[0, 100]}\Big(0.25 S_{\text{severity}} + 0.20 S_{\text{urgency}} + 0.20 S_{\text{population}} + 0.20 S_{\text{safety}} + 0.10 S_{\text{ageing}} + 0.05 S_{\text{category}}\Big)
$$

| Component | Weight | Component Formula (each normalized to $[0, 100]$) |
| :--- | :---: | :--- |
| **Severity** | `0.25` | $\text{userReportedSeverity} \times 10.0$ (max reported severity across linked reports, scale `1–10`) |
| **Urgency** | `0.20` | $\text{userReportedUrgency} \times 10.0$ (max reported urgency across linked reports, scale `1–10`) |
| **Population Impact** | `0.20` | $\min(100.0,\; 20.0 \times \log_{10}(\text{aggregatedAffectedPopulation} + 1.0))$ |
| **Safety Hazard** | `0.20` | `100.0` if any linked report flags `safetyHazard = true`, else `0.0` (contributing `+20.0` weighted points) |
| **Anti-Starvation Ageing** | `0.10` | $\min(100.0,\; (\text{elapsedHours} / 24.0) \times 25.0)$ since `firstReportedAt` |
| **Category Weight** | `0.05` | $\min(100.0,\; \text{defaultSeverityWeight} \times 20.0)$ from `Category` metadata |

**Severity Band Resolution (`PriorityLevelResolver`):**
- `CRITICAL`: $\ge 85.0$
- `HIGH`: $\ge 70.0$ and $< 85.0$
- `MEDIUM`: $\ge 40.0$ and $< 70.0$
- `LOW`: $< 40.0$

*(Note: Inline comments in `PriorityLevel.java` list older nominal bands, while runtime classification is strictly enforced by `PriorityLevelResolver` + `PriorityScoringConfig` thresholds shown above.)*

### 2. Multi-Signal Clustering & Anti-Inflation (`IncidentClusteringService`, `IncidentImpactAggregator`)

1. **Canonical SHA-256 Fingerprint (`DuplicateFingerprintGenerator`):** Hashes normalized lowercase alphanumeric `title + description`, `categoryCode`, `locationCode`, and UTC 1-hour time bucket (`epochSeconds / 3600`).
2. **Active Candidate Window:** Evaluates open incidents (`currentStatus` not `RESOLVED` or `CLOSED`) sharing the incoming report's category or location.
3. **Weighted Similarity Confidence:**
   - **Spatial (`30%`):** `100` (same location ID/code), `85` (same building & block), `60` (same building), `0` (different buildings).
   - **Text (`25%`):** Stop-word-filtered Token Jaccard similarity on `title + description` scaled `0–100`.
   - **Category (`20%`):** `100` (exact match), `75` (configured related category groups such as `ELECTRICAL <-> LIGHTING/HAZARD/POWER`, `WATER <-> PLUMBING/SANITATION`), `0` (unrelated).
   - **Temporal (`15%`):** `100` ($\le 15$ min), `85` ($\le 60$ min), `65` ($\le 180$ min), `40` ($\le 360$ min), `10` ($> 360$ min).
   - **Operational Context (`10%`):** `+50` when candidate status is `REPORTED`/`TRIAGED`/`IN_PROGRESS`, plus `+50` if safety hazard else `+25` (capped at `100`).
   - **Spatial Mismatch Guard:** If both locations are present and `spatialScore == 0.0`, raw confidence is capped at `45.0`.
4. **Decision Thresholds:**
   - `MERGE (NEAR_DUPLICATE)`: `confidence >= 85.0`, `textScore >= 90.0`, and `spatialScore >= 85.0`.
   - `MERGE (SAME_INCIDENT)`: `confidence >= 70.0`.
   - `POSSIBLE_MATCH (RELATED_BUT_DISTINCT)`: `confidence >= 50.0` (creates an independent incident while recording the candidate `ClusteringDecision` for audit/review).
   - `CREATE_NEW (UNRELATED)`: `confidence < 50.0`.
5. **Anti-Inflation Population Aggregation:** Computes per-reporter max claimed affected count (`reporterMaxPopulationMap`) across linked reports, then scales by unique corroborating reporters:

$$
\text{aggregatedAffectedPopulation} = \left\lfloor \text{maxSingleClaim} \times \big(1.0 + 0.35 \times \log_{10}(\text{uniqueReporterCount})\big) \right\rfloor
$$

### 3. Custom Indexed Max-Heap (`IncidentMaxHeap` & `IncidentPriorityService`)

Unlike `java.util.PriorityQueue`—which requires $O(N)$ linear scans for arbitrary updates or removals—`IncidentMaxHeap` pairs a contiguous `ArrayList<HeapEntry>` binary heap with a `HashMap<UUID, Integer> indexMap` mapping each `incidentId` to its exact array slot in $O(1)$ time, coordinated by `ReentrantReadWriteLock` inside `IncidentPriorityService`:

| Operation | Method | Time Complexity | Mechanism |
| :--- | :--- | :---: | :--- |
| Inspect highest priority | `peek()` | $O(1)$ | Direct access at `heap.get(0)` under `readLock` |
| Membership check / size | `contains(id)`, `size()` | $O(1)$ | `HashMap.containsKey` / `ArrayList.size` |
| Insert incident | `insert(entry)` | $O(\log N)$ | Append + update `indexMap` + `siftUp` |
| Extract highest priority | `extractMax()` | $O(\log N)$ | Swap root with tail, pop, `siftDown(0)` |
| Dynamic reprioritization | `updatePriority(id, score)` | $O(\log N)$ | $O(1)$ lookup in `indexMap` + `siftUp`/`siftDown` |
| Terminal eviction | `remove(id)` | $O(\log N)$ | $O(1)$ swap with last element + `siftUp`/`siftDown` |
| Array snapshot copy | `snapshot()` | $O(N)$ | Copies current internal binary-heap array order into an immutable `HeapSnapshot` |
| Structural verification | `verifyHeapInvariants()` | $O(N)$ | Validates parent-child order & `indexMap` bijections |

**Deterministic 5-Level Tie-Breaker (`HeapEntry.compareTo`):**
1. Higher `finalScore`
2. `safetyHazard == true` takes precedence
3. Higher `userReportedSeverity`
4. Earlier `createdAt` (FIFO preservation on equal priority)
5. `UUID.compareTo` canonical stability

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier (Vercel React 18 + TypeScript + Vite SPA)"]
        UI["Views: Citizen, Operator, Admin, Analytics, Health"]
        LocalAI["Client-Side Helpers: slaEngine, recommendationEngine, assignmentEngine"]
        AxiosClient["Axios Client (/api + JWT Bearer Interceptor)"]
        UI --> LocalAI
        UI --> AxiosClient
    end

    subgraph Security["Spring Security Filter Chain"]
        CORS["CorsFilter (Strict Prod Origin Allowlist)"]
        RateLimit["AuthRateLimitFilter (30/min Prod, 300/min Dev)"]
        JwtFilter["JwtAuthenticationFilter + Method Security"]
        AxiosClient --> CORS --> RateLimit --> JwtFilter
    end

    subgraph Services["Application & Intelligence Services"]
        ReportSvc["ReportApplicationService"]
        ClusterSvc["IncidentClusteringService + IncidentImpactAggregator"]
        ScoreEngine["PriorityScoringEngine (6-Factor Bounded Formula)"]
        HeapSvc["IncidentPriorityService (IncidentMaxHeap + ReadWriteLock)"]
        WorkflowSvc["OperationalWorkflowApplicationService"]
        CommSvc["CommunicationApplicationService & NotificationApplicationService"]
        StorageSvc["StorageApplicationService (Magic-Byte + RBAC Guard)"]
        IncidentQuery["IncidentApplicationService (JPA Specification + PII Redaction)"]
        AnalyticsSvc["AnalyticsApplicationService"]

        JwtFilter --> ReportSvc
        ReportSvc --> ClusterSvc --> ScoreEngine --> HeapSvc
        JwtFilter --> WorkflowSvc --> HeapSvc
        JwtFilter --> IncidentQuery
        JwtFilter --> CommSvc
        JwtFilter --> StorageSvc
        JwtFilter --> AnalyticsSvc
    end

    subgraph Persistence["Persistence and Storage Tier"]
        DB[("PostgreSQL with Flyway V1-V5 in Prod or H2 in Dev")]
        ObjStore[("S3CompatibleStorageProvider in Prod or LocalEvidenceStorageProvider in Dev")]
        ClusterSvc --> DB
        WorkflowSvc --> DB
        IncidentQuery --> DB
        CommSvc --> DB
        AnalyticsSvc --> DB
        StorageSvc --> DB
        StorageSvc --> ObjStore
    end
```

---

## Actual Repository Structure

Verified directly against tracked files in Git:

```text
Smart Complaint – Impact-First Incident Intelligence Platform/
├── .env.example                                   # Production env template (backend + frontend)
├── .gitignore
├── README.md
├── START_SMART_COMPLAINT.bat                      # Windows one-click dev launcher (8081 + 5173)
├── STOP_SMART_COMPLAINT.bat                       # Windows listener shutdown utility
├── render.yaml                                    # Render PostgreSQL + Docker Web Service Blueprint
├── backend/
│   ├── Dockerfile                                 # Multi-stage Temurin 21 build + non-root runtime
│   ├── mvnw / mvnw.cmd                            # Maven Wrapper
│   ├── pom.xml                                    # Spring Boot 3.2.5, Java 21, JJWT, AWS SDK S3, Flyway
│   └── src/
│       ├── main/java/com/smartcomplaint/engine/
│       │   ├── SmartComplaintApplication.java
│       │   ├── config/                            # SecurityConfig, initializers, UUID generator, heap rehydration
│       │   ├── controller/                        # 13 REST controllers (/api/v1/*)
│       │   ├── dto/                               # common/, request/, response/ DTO records & classes
│       │   ├── engine/
│       │   │   ├── clustering/                    # Multi-signal similarity, fingerprint & impact aggregator
│       │   │   ├── heap/                          # IncidentMaxHeap, HeapEntry, HeapSnapshot
│       │   │   ├── model/                         # IncidentPriorityContext
│       │   │   ├── priority/                      # PriorityScoringEngine, Config, LevelResolver, Score
│       │   │   └── service/                       # IncidentPriorityService (ReentrantReadWriteLock boundary)
│       │   ├── exception/                         # GlobalExceptionHandler & typed domain exceptions
│       │   ├── mapper/                            # EntityMapper
│       │   ├── model/
│       │   │   ├── entity/                        # 14 JPA entities
│       │   │   └── enums/                         # IncidentStatus, PriorityLevel, Role, AuditAction, etc.
│       │   ├── repository/                        # 14 Spring Data JPA / JpaSpecificationExecutor repositories
│       │   ├── security/                          # JwtService, JwtAuthenticationFilter, AuthRateLimitFilter, CurrentUserService
│       │   ├── service/                           # Application services + service/storage/ (Local & S3 providers)
│       │   └── util/
│       ├── main/resources/
│       │   ├── application.yml / application-dev.yml / application-prod.yml
│       │   └── db/migration/                      # Flyway V1__initial_schema.sql .. V5__citizen_notifications_and_communication.sql
│       └── test/java/com/smartcomplaint/engine/   # 33 test classes (unit, integration, Flyway, security, storage)
├── database/
│   └── README.md
├── docs/                                          # API.md, ARCHITECTURE.md, CLUSTERING_ENGINE.md, DATABASE.md, PRIORITIZATION_ENGINE.md
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json                               # React 18.3.1, TypeScript 5.2.2, Vite 5.2.0, Axios 1.6.8
    ├── tsconfig.json / tsconfig.node.json
    ├── vercel.json                                # SPA fallback rewrites & Vite build config
    ├── vite.config.ts                             # Local dev server (5173) & /api -> localhost:8081 proxy
    ├── src/
    │   ├── App.tsx / main.tsx / index.css
    │   ├── api/client.ts                          # Typed API wrapper + JWT interceptor
    │   ├── components/                            # AuthModal, admin/, citizen/, common/, incidents/, layout/, pipeline/
    │   ├── context/AuthContext.tsx
    │   ├── pages/HealthCheckPage.tsx
    │   ├── styles/tokens.css
    │   ├── types/index.ts
    │   ├── utils/                                 # apiError, assignmentEngine, authValidation, citizenTracking, formatters, pagination, recommendationEngine, slaEngine
    │   └── views/                                 # LandingView, CitizenReportView, OperatorIncidentView, AdminPriorityQueueView, AdminStaffManagementView, OperationsAnalyticsView
    └── tests/                                     # 4 Node --test regression modules (.test.mjs)
```

---

## Technology Stack

### Backend
- **Language & Runtime:** Java 21 LTS (Eclipse Temurin `21-jdk-jammy` build / `21-jre-jammy` Docker runtime)
- **Framework:** Spring Boot `3.2.5` (Spring Web, Spring Data JPA, Bean Validation, Spring Security)
- **Database & Migrations:** PostgreSQL (Production) + H2 (Development & Automated Tests) with Flyway (`flyway-core`)
- **Authentication & Crypto:** JJWT (`io.jsonwebtoken:jjwt-*` `0.12.5`, HS256 JWT tokens) + BCrypt (`BCryptPasswordEncoder(10)`)
- **Object Storage:** AWS SDK for Java v2 S3 (`software.amazon.awssdk:s3` `2.25.60`) supporting S3-compatible providers (Supabase S3 / Cloudflare R2) + local filesystem fallback
- **Build & Test:** Apache Maven (`./mvnw` / Maven Surefire + Spring Boot Test + Spring Security Test)

### Frontend
- **UI Library:** React `^18.3.1` + TypeScript `^5.2.2`
- **Build Tooling:** Vite `^5.2.0` (`@vitejs/plugin-react` `^4.2.1`)
- **HTTP Client & Icons:** Axios `^1.6.8`, Lucide React `^0.378.0`
- **Styling:** Custom CSS design tokens (`frontend/src/styles/tokens.css`)
- **Frontend Testing:** Node.js built-in test runner (`node --test tests/*.test.mjs`)

### Cloud Deployment
- **Frontend Hosting:** Vercel (`frontend/vercel.json`)
- **Backend Hosting & DB:** Render (`render.yaml`, `backend/Dockerfile`) with managed PostgreSQL and external S3-compatible private evidence bucket

---

## Security and Authentication

- **JWT Validation & Key Hygiene (`JwtService`):** Tokens carry `subject` (UUID), `email`, `role`, and `fullName` claims signed using HMAC-SHA256. Startup fails fast if `jwt.secret` / `JWT_SECRET` is blank or under 256 bits (32 bytes). Token verification also checks `userDetails.isEnabled()` so deactivated users cannot continue using issued tokens.
- **Registration & Sign-In Consistency (`AuthApplicationService`, `authValidation.ts`):**
  - `POST /api/v1/auth/register` validates email, full name (`2–100` chars), and password (`6–100` chars), hashes with BCrypt cost `10`, and unconditionally assigns `Role.ROLE_USER` (preventing client privilege escalation).
  - Citizens authenticate strictly with their registered email address (client-side validation rejects non-email handles without fabricating `@campus.edu` domains). Staff login ingress supports full emails or short handles mapped client-side before submitting to `POST /api/v1/auth/login`.
- **Auth Brute-Force Rate Limiting (`AuthRateLimitFilter`):** Tracks fixed 60-second request windows per client IP (`CF-Connecting-IP`, `True-Client-IP`, leftmost `X-Forwarded-For`, or `remoteAddr`) on `/api/v1/auth/login` and `/api/v1/auth/register`, capping at `30` req/min in `prod` (`300` req/min in non-prod) and returning HTTP `429` with `Retry-After`.
- **Role-Based Access & Data Privacy Enforcement:**
  - **Citizens (`ROLE_USER`):** Filtered by authenticated user ID on `/api/v1/reports`; cannot spoof `reporterId` on submission; denied incident queue (`GET /api/v1/incidents`, `/queue`), assignment logs, audit logs, and analytics; co-reporter PII is excluded on merged submissions and `GET /api/v1/incidents/{id}` (other citizens' `StatusHistory` actors are masked as `"Verified Citizen"`); internal comments (`isInternal = true`) are hidden; private storage URLs matching `/storage/v1/s3`, `.storage.supabase.co`, `s3://`, or `file://` are redacted from citizen `ResolutionRecord.proofImageUrl` while authorized `/api/v1/attachments/{id}/download` references work via bearer-authenticated download.
  - **Operators (`ROLE_OPERATOR`):** Can inspect operational incident lists, priority queue snapshots, incident summaries/details, assignments, audit logs, and non-operator analytics (`/api/v1/analytics/*` except `/operators`); **restricted strictly to incidents assigned to them** for status transitions (`POST /incidents/{id}/status`), comment reads/posts (`/comments`), and attachment uploads/lists/downloads.
  - **Administrators (`ROLE_ADMIN`):** Exclusive access to incident assignment/reassignment (`/assign`, `/reassign`), incident closure (`RESOLVED -> CLOSED`), `/api/v1/admin/staff/**`, `/api/v1/analytics/operators`, and full diagnostics in `/api/v1/health`.
- **Production CORS & Security Headers (`SecurityConfig`, `AttachmentController`):** Production (`prod`) rejects wildcard `*` origins and restricts `Access-Control-Allow-Origin` strictly to entries in `CORS_ALLOWED_ORIGINS`. Responses set `X-Frame-Options: SAMEORIGIN`, and attachment downloads include `X-Content-Type-Options: nosniff`.

---

## Database and Storage

### Flyway Schema (`backend/src/main/resources/db/migration`)

All schema objects are versioned via 5 migrations (`V1`–`V5`):

| Migration | Schema Objects / Purpose |
| :--- | :--- |
| **`V1__initial_schema.sql`** | Core tables: `users`, `categories`, `locations`, `incidents`, `reports`, `priority_assessments`, `assignments`, `status_histories`, `comments`, `resolution_records`, `audit_logs` + relational indexes |
| **`V2__clustering_schema.sql`** | Adds `reports.fingerprint` + index and `clustering_decisions` table for multi-signal auditability |
| **`V3__seed_reference_data.sql`** | Seeds 8 operational `categories` (Water Supply, Electrical, Road / Infrastructure, Safety, Furniture, Sanitation / Cleanliness, Internet / Network, Other) and 6 campus `locations` |
| **`V4__add_incident_display_id.sql`** | Adds unique `incidents.display_id` (`SC-*`) generated via database sequence `incident_display_id_seq` |
| **`V5__citizen_notifications_and_communication.sql`** | Adds `notifications`, `incident_attachments`, and `comments.message_type` / `comments.attachment_id` |

- **Local Development (`dev` profile):** Runs H2 in-memory PostgreSQL-mode-compatible database with `ddl-auto: update`, SQL logging enabled, H2 console enabled locally (`web-allow-others: false` at `/h2-console`), seeded local users via `AdminDataInitializer`, and a local sample incident via `TestIncidentRestorationInitializer`.
- **Production (`prod` profile):** Disables H2 console, connects to PostgreSQL using HikariCP (`SmartComplaintProdHikariPool`), runs Flyway validation (`baseline-on-migrate: true`, `validate-on-migrate: true`), enforces `hibernate.ddl-auto: validate`, and runs `ProductionAdminInitializer` (provisions initial admin only when `INITIAL_ADMIN_EMAIL` & `INITIAL_ADMIN_PASSWORD` env vars are supplied).

### Evidence Storage Architecture

`StorageApplicationService` delegates file persistence to the active `EvidenceStorageProvider` bean:
- **`local` (Default in `application.yml` / local dev):** `LocalEvidenceStorageProvider` persists collision-proof UUID filenames under `./uploads/evidence` (`app.upload.dir`).
- **`s3` / `supabase` / `r2` (Default in `application-prod.yml`):** `S3CompatibleStorageProvider` uses AWS SDK v2 `S3Client` (`pathStyleAccessEnabled(true)`) with `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, and `STORAGE_SECRET_ACCESS_KEY` (falling back to `R2_*` aliases).

**Upload Validation Pipeline:** Max `10 MB` file (`11 MB` multipart request cap) -> rejects path separators/`..` -> extension allowlist (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.pdf`, `.txt`) -> assignment/reporter authorization check -> **header magic-byte verification** (PNG, JPEG, GIF87a/89a, RIFF/WEBP, `%PDF-`, and non-binary `.txt`) -> transactional rollback cleanup if DB write fails.

---

## Local Installation and Setup

### Prerequisites
- **Java JDK 21+** (`java -version`)
- **Apache Maven 3.8+** or bundled Maven Wrapper (`./mvnw` / `mvnw.cmd`)
- **Node.js 18+** & **npm 9+** (`node -v`, `npm -v`)

### 1. Backend (Spring Boot API on Port `8081`)

By default, Maven configuration (`backend/pom.xml`) activates the `dev` Spring profile for `spring-boot:run`, starting an H2 in-memory database with seeded reference categories, campus locations, and local development accounts (`AdminDataInitializer`).

```bash
cd backend

# Linux / macOS
./mvnw spring-boot:run

# Windows (Command Prompt / PowerShell)
.\mvnw.cmd spring-boot:run
```

Verify backend startup:
```text
API Base:     http://localhost:8081/api/v1
Health Check: http://localhost:8081/api/v1/health
H2 Console:   http://localhost:8081/h2-console (dev profile only)
```

### 2. Frontend (React + Vite SPA on Port `5173`)

`frontend/vite.config.ts` proxies `/api` requests automatically to `http://localhost:8081` when `VITE_API_BASE_URL` is left unset (as shown in `frontend/.env.example`).

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Windows One-Click Launchers

From the repository root on Windows:
- **Start Backend + Frontend + Browser:** `START_SMART_COMPLAINT.bat`
- **Stop Local Port Listeners (`8081` & `5173`):** `STOP_SMART_COMPLAINT.bat`

### 4. Environment Variables Reference

See [.env.example](.env.example) and [frontend/.env.example](frontend/.env.example) for deployment templates:

| Scope | Variables | Notes |
| :--- | :--- | :--- |
| **Backend Core** | `SPRING_PROFILES_ACTIVE`, `PORT`, `JWT_SECRET`, `JWT_EXPIRATION_MS`, `CORS_ALLOWED_ORIGINS` | `JWT_SECRET` is mandatory and must be $\ge 256$ bits (32+ bytes). |
| **PostgreSQL (`prod`)** | `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | `DATABASE_*` aliases and `HIKARI_*` pool tuning are also supported. |
| **Admin Bootstrap (`prod`)** | `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` | Optional one-time idempotent admin creation; preserves existing records. |
| **Object Storage** | `APP_STORAGE_PROVIDER`, `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | Defaults to `local` in base YAML and `s3` in `prod` (`R2_*` fallbacks supported). |
| **Frontend** | `VITE_API_BASE_URL` | Leave empty locally for `/api` Vite proxy; set to deployed backend `/api` URL in Vercel. |

---

## API Overview

All endpoints are served under `/api/v1` and protected via Spring Security except explicit public routes (`SecurityConfig`):

| Domain | Method & Endpoint | Access / Role | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/v1/auth/register` | Public (Rate-limited) | Register citizen account (`ROLE_USER` enforced) |
| **Auth** | `POST /api/v1/auth/login` | Public (Rate-limited) | Authenticate user/staff and return JWT |
| **Reference & Health** | `GET /api/v1/health` | Public (Role-tiered payload) | Health check; details scale by Public / Operator / Admin |
| **Reference & Health** | `GET /api/v1/categories`, `GET /api/v1/locations` | Public | Fetch active categories and campus locations |
| **Reports** | `POST /api/v1/reports` | Authenticated (`USER`/`ADMIN`/`OPERATOR`) | Submit complaint -> clustering -> priority -> Max-Heap update (`ImpactRippleResponse`) |
| **Reports** | `GET /api/v1/reports`, `GET /api/v1/reports/{id}`, `GET /api/v1/reports/{id}/clustering` | Authenticated (`USER` own reports; Staff all) | Paginated/filtered report queries, single report detail, clustering decision |
| **Incidents** | `GET /api/v1/incidents` | `ROLE_ADMIN`, `ROLE_OPERATOR` | Server-side paginated/filtered/sorted incident search |
| **Incidents** | `GET /api/v1/incidents/queue` | `ROLE_ADMIN`, `ROLE_OPERATOR` | Live `IncidentMaxHeap` array snapshot (`?limit=50`) |
| **Incidents** | `GET /api/v1/incidents/{id}` | `ROLE_USER` (Reporter only), `ROLE_ADMIN`, `ROLE_OPERATOR` | Deep incident detail (citizen response redacted & co-reporter PII stripped) |
| **Incidents** | `GET /api/v1/incidents/{id}/priority`, `/priority/history`, `/clustering-decisions` | `ROLE_ADMIN`, `ROLE_OPERATOR` | Priority breakdown, score history, clustering audit records |
| **Workflow** | `POST /api/v1/incidents/{id}/assign`, `/reassign` | `ROLE_ADMIN` | Assign or reassign active incident (blocks `RESOLVED` & `CLOSED`) |
| **Workflow** | `POST /api/v1/incidents/{id}/status` | `ROLE_ADMIN`, Assigned `ROLE_OPERATOR` | Advance state machine; blocks invalid/terminal `CLOSED` transitions |
| **Workflow** | `GET /api/v1/incidents/{id}/assignments`, `/status-history`, `/audit` | Staff (`/status-history` also allows Citizen reporter with sanitized actors) | Operational timeline, assignments, and audit log entries |
| **Communication & Evidence** | `GET`/`POST /api/v1/incidents/{id}/comments` | Citizen reporter (external only), Assigned `OPERATOR`, `ADMIN` | Bidirectional thread (`internal` notes staff-only) |
| **Communication & Evidence** | `GET`/`POST /api/v1/incidents/{id}/attachments`, `GET /api/v1/attachments/{id}/download` | Citizen reporter, Assigned `OPERATOR`, `ADMIN` | Upload/list/download validated evidence blobs |
| **Notifications** | `GET /api/v1/notifications`, `/unread-count`, `POST /api/v1/notifications/{id}/read`, `/read-all` | Authenticated | Recipient-scoped notification feed & read state |
| **Staff & Workload** | `GET`/`POST /api/v1/admin/staff`, `PATCH /api/v1/admin/staff/{id}/status` | `ROLE_ADMIN` | Create staff (`ADMIN`/`OPERATOR`), list staff, activate/deactivate accounts |
| **Staff & Workload** | `GET /api/v1/operator/workload` | `ROLE_ADMIN`, `ROLE_OPERATOR` | Personal assigned incident summary and counts |
| **Analytics** | `GET /api/v1/analytics/{overview,priority-distribution,status-distribution,categories,locations,resolution,safety,clustering,trends}` | `ROLE_ADMIN`, `ROLE_OPERATOR` | Operational analytics metrics |
| **Analytics** | `GET /api/v1/analytics/operators` | `ROLE_ADMIN` | Per-operator performance metrics |

For detailed request/response schemas and algorithm notes, see [docs/API.md](docs/API.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRIORITIZATION_ENGINE.md](docs/PRIORITIZATION_ENGINE.md), [docs/CLUSTERING_ENGINE.md](docs/CLUSTERING_ENGINE.md), and [docs/DATABASE.md](docs/DATABASE.md).

---

## Testing and Verification

Verified against the repository test suites and build tooling:

| Suite / Check | Command | Observed Result | Coverage Focus |
| :--- | :--- | :--- | :--- |
| **Backend Maven Suite** | `./mvnw test` / `.\mvnw.cmd test` (from `backend/`) | **243 tests run, 0 failures, 0 errors, 0 skipped** | Max-Heap invariants & tie-breaking, priority math, clustering & anti-inflation, DTO validation, JWT & rate limiting, RBAC/IDOR security regressions, workflow state machine, Flyway schema & storage providers |
| **Frontend Unit Tests** | `npm --prefix frontend test` (`node --test tests/*.test.mjs`) | **16 tests passed, 0 failures, 0 skipped** | Auth email/handle normalization, citizen tracking normalization & proof sanitization, error parsing, SLA computation, server-side pagination/filter query helpers |
| **TypeScript Check** | `npx --prefix frontend tsc -p frontend/tsconfig.json --noEmit` | **0 errors** | Strict frontend type integrity across views, API clients, and domain types |
| **Production Bundle** | `npm --prefix frontend run build` | **1,590 modules bundled** | Complete TypeScript check + Vite production bundle output (`dist/`) |

---

## Future Improvements

Only genuinely unimplemented / planned enhancements observed from codebase gaps:

- **Scheduled Background Ageing Worker:** Add a `@Scheduled` background job or distributed worker to periodically recalculate time-decay ageing scores for long-open incidents between report submissions rather than evaluating ageing only at ingestion/startup rehydration.
- **Server-Side SLA & Operator Recommendation Persistence:** Move SLA policy matrices, breach tracking alerts, and weighted operator suitability scoring out of frontend utility modules (`slaEngine.ts`, `recommendationEngine.ts`) into persisted backend policies and API endpoints.
- **Admin Priority Override Endpoint:** Implement a guarded administrative priority override workflow endpoint utilizing the reserved `AuditAction.PRIORITY_OVERRIDDEN` audit action with mandatory justification logging.
- **External Alert Delivery:** Extend in-app `Notification` persistence with asynchronous email/SMS/webhook dispatchers for critical safety escalations and operator assignments.
- **End-to-End Browser Test Automation:** Complement the current `node --test` logic suite and Spring MockMvc integration suite with headless Playwright UI tests covering full DOM workflows across Citizen, Operator, and Admin views.
