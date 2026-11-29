# 📡 REST API & APPLICATION LAYER DOCUMENTATION

**Project:** Smart Complaint Prioritization System  
**Product Identity:** Impact-First Complaint & Incident Intelligence Platform  
**Version:** `v1`  
**Base URL:** `/api/v1`

---

## 1. ARCHITECTURE & RESPONSE FLOW

```
HTTP Request -> Security Filter Chain -> JWT Authentication Filter -> SecurityContext -> RBAC Authorization -> REST Controller -> Request DTO -> Validation -> Application Service -> Phase 4/5 Engines & DB -> EntityMapper -> Response DTO -> HTTP Response
```

---

## 2. STANDARD RESPONSE CONTRACT

### 2.1 Single Resource Response

```json
{
  "data": {
    "id": "2dfaacd2-cdde-4ae5-bb7f-c9543d32bc4c",
    "title": "Water Main Leak",
    "currentStatus": "REPORTED"
  },
  "timestamp": "2026-09-28T19:15:00Z",
  "requestId": "4c94b7f8-9a10-47b2-8c11-d92e59128f11"
}
```

### 2.2 Paginated Collection Response

```json
{
  "data": [ ... ],
  "page": {
    "page": 0,
    "size": 20,
    "totalElements": 45,
    "totalPages": 3
  },
  "timestamp": "2026-09-28T19:15:00Z",
  "requestId": "8f12a34b-12cd-45ef-9a00-112233445566"
}
```

### 2.3 Global Error Response Contract

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Incident was not found with ID: 2dfaacd2-cdde-4ae5-bb7f-c9543d32bc4c",
    "details": []
  },
  "timestamp": "2026-09-28T19:15:00Z",
  "requestId": "9a00bb11-cc22-3344-5566-77889900aabb"
}
```

| HTTP Status | Error Code | Description |
| :--- | :--- | :--- |
| **400 Bad Request** | `VALIDATION_FAILED` | Input bean validation rules violated (`@NotBlank`, `@Min`, `@Max`, etc.). |
| **400 Bad Request** | `INVALID_REQUEST` / `INVALID_PARAMETER` | Malformed parameters, invalid UUIDs, or unsupported sort fields. |
| **401 Unauthorized** | `UNAUTHORIZED` | Missing, expired, or invalid JWT Bearer token or invalid login credentials. |
| **403 Forbidden** | `FORBIDDEN` | Authenticated user lacks required role/permissions or failed report ownership check. |
| **404 Not Found** | `RESOURCE_NOT_FOUND` | Requested Report, Incident, Category, or Location ID does not exist. |
| **500 Server Error**| `INTERNAL_SERVER_ERROR` | Unexpected server failure (sanitized message, no stack trace exposed). |

---

## 3. ENDPOINT CATALOG

### 3.1 Authentication API (`/api/v1/auth`)

#### `POST /api/v1/auth/register`
Registers a new citizen user. Password is hashed with BCrypt (factor 12). Default role is strictly server-assigned as `ROLE_USER` (self-assigning `ROLE_ADMIN` or `ROLE_OPERATOR` is blocked).

**Request Body:**
```json
{
  "email": "student@campus.edu",
  "password": "SecurePassword123",
  "fullName": "Student User"
}
```

**Response (201 Created):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 86400,
  "user": {
    "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    "email": "student@campus.edu",
    "fullName": "Student User",
    "role": "ROLE_USER"
  }
}
```

#### `POST /api/v1/auth/login`
Authenticates existing credentials against BCrypt hashes and returns a signed JWT access token.

**Request Body:**
```json
{
  "email": "student@campus.edu",
  "password": "SecurePassword123"
}
```

**Response (200 OK):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 86400,
  "user": {
    "id": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    "email": "student@campus.edu",
    "fullName": "Student User",
    "role": "ROLE_USER"
  }
}
```

---

### 3.2 Reports API

#### `POST /api/v1/reports`
Submits a raw complaint report and orchestrates SHA-256 fingerprinting, multi-signal clustering, anti-inflation impact aggregation, Phase 4 priority calculation, and $\mathcal{O}(\log N)$ Max-Heap updates.

**Request Body:**
```json
{
  "title": "Burst Water Pipe in Hostel Corridor",
  "description": "Water bursting out of main line flooding hallway near stairs",
  "categoryId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "locationId": "7b8c9d0e-1f2a-3b4c-5d6e-7f8a9b0c1d2e",
  "estimatedAffectedPeople": 25,
  "isSafetyHazard": true,
  "userReportedSeverity": 9,
  "userReportedUrgency": 8,
  "reporterId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d"
}
```

**Response (201 Created — Impact Ripple Response):**
```json
{
  "data": {
    "report": {
      "id": "b1c2d3e4-5f6a-7b8c-9d0e-1f2a3b4c5d6e",
      "title": "Burst Water Pipe in Hostel Corridor",
      "status": "LINKED",
      "fingerprint": "a9f8b7c6...",
      "createdAt": "2026-09-28T19:15:00Z"
    },
    "incident": {
      "id": "e5f6a7b8-9c0d-1e2f-3a4b-5c6d7e8f9a0b",
      "title": "Burst Water Pipe in Hostel Corridor",
      "currentStatus": "REPORTED",
      "priorityLevel": "HIGH",
      "currentPriorityScore": 78.5,
      "reportCount": 1,
      "totalAffectedPopulation": 25
    },
    "clustering": {
      "decision": "CREATE_NEW",
      "overallConfidence": 0.0,
      "duplicateClassification": "UNRELATED",
      "explanation": "No candidate incidents found -> Created new Master Incident",
      "signals": {
        "spatial": 0.0,
        "text": 0.0,
        "category": 0.0,
        "temporal": 0.0,
        "context": 0.0
      }
    },
    "priority": {
      "finalScore": 78.5,
      "priorityLevel": "HIGH",
      "components": {
        "severity": 72.0,
        "urgency": 64.0,
        "population": 85.0,
        "safety": 100.0,
        "ageing": 0.0,
        "category": 75.0
      },
      "algorithmVersion": "2.0"
    },
    "queue": {
      "heapPosition": 1,
      "arrayIndex": 0,
      "queueSize": 1,
      "positionChanged": true,
      "highestPriorityScore": 78.5
    },
    "processingStages": [
      "REPORT_INGESTED",
      "FINGERPRINT_VERIFIED",
      "CLUSTERING_EVALUATED",
      "IMPACT_AGGREGATED",
      "PRIORITY_CALCULATED",
      "HEAP_UPDATED"
    ]
  }
}
```

#### `GET /api/v1/reports/{id}`
Returns full details of a specific report.

#### `GET /api/v1/reports`
Returns a paginated list of reports with optional filters (`status`, `categoryId`, `locationId`, `incidentId`).

#### `GET /api/v1/reports/{id}/clustering`
Returns the Phase 5 clustering decision audit record for a given report.

---

### 3.2 Incidents API

#### `GET /api/v1/incidents`
Returns a paginated list of Master Incidents sorted by priority score (`currentPriorityScore` DESC by default).  
**Whitelist Sort Fields:** `currentPriorityScore`, `createdAt`, `reportCount`, `totalAffectedPopulation`, `title`.

#### `GET /api/v1/incidents/queue`
Exposes the real-time priority queue ordered directly from the array state of the custom Phase 4 `IncidentMaxHeap`.

**Response (200 OK):**
```json
{
  "data": [
    {
      "rank": 1,
      "arrayIndex": 0,
      "incidentId": "e5f6a7b8-9c0d-1e2f-3a4b-5c6d7e8f9a0b",
      "title": "Burst Water Pipe in Hostel Corridor",
      "categoryName": "Water Supply",
      "locationName": "Hostel Block A",
      "finalScore": 78.5,
      "priorityLevel": "HIGH",
      "safetyHazard": true,
      "userReportedSeverity": 9,
      "reportCount": 2,
      "createdAt": "2026-09-28T19:15:00Z"
    }
  ]
}
```

#### `GET /api/v1/incidents/{id}`
Returns complete "Incident Deep Dive" details (metadata, attached reports, priority breakdown, clustering history).

#### `GET /api/v1/incidents/{id}/priority`
Returns explainable priority subscores (Severity, Urgency, Population, Safety, Ageing, Category).

#### `GET /api/v1/incidents/{id}/priority/history`
Returns chronological priority assessment history for audit tracking.

#### `GET /api/v1/incidents/{id}/clustering-decisions`
Returns all clustering decision records evaluated against this candidate incident.

---

### 3.3 Reference Data APIs

#### `GET /api/v1/categories`
Returns active complaint categories with default severity weights.

#### `GET /api/v1/locations`
Returns active campus locations (building, block, floor).

---

## 4. UX IMPACT RIPPLE CONTRACT

The `ImpactRippleResponse` returned by `POST /api/v1/reports` empowers the visual frontend to render an animated real-time pipeline:

1. **REPORT INGESTED**: Ingests citizen input.
2. **FINGERPRINT VERIFIED**: Hashes text and checks rapid duplicates.
3. **CLUSTERING EVALUATED**: Compares multi-signal similarity against active candidate incidents.
4. **IMPACT AGGREGATED**: Applies logarithmic anti-inflation unique-reporter scaling ($1.0 + 0.35 \cdot \log_{10}(|U|)$).
5. **PRIORITY CALCULATED**: Re-evaluates priority score using the 6-component deterministic formula.
6. **HEAP UPDATED**: Dynamically re-orders position in `IncidentMaxHeap` in $\mathcal{O}(\log N)$ time.

---

## 5. ROLE-BASED ACCESS CONTROL (RBAC) SECURITY MATRIX

| Endpoint Pattern | Method | Minimum Required Role | Auth Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `/api/v1/auth/**` | `POST` | Public | ❌ No | Public registration & login endpoints. |
| `/api/v1/health` | `GET` | Public | ❌ No | System health check status. |
| `/api/v1/categories/**` | `GET` | Public | ❌ No | Reference complaint categories. |
| `/api/v1/locations/**` | `GET` | Public | ❌ No | Reference campus locations. |
| `/api/v1/reports` | `POST` | `ROLE_USER` | ✅ Yes | Submit complaint report (authenticated user). |
| `/api/v1/reports/{id}` | `GET` | `ROLE_USER` (Owner) / `ROLE_ADMIN` | ✅ Yes | Server-side report ownership check enforced. |
| `/api/v1/reports` | `GET` | `ROLE_USER` (Filtered) / `ROLE_ADMIN` | ✅ Yes | Citizens see only own reports; Admins see all. |
| `/api/v1/incidents` | `GET` | `ROLE_OPERATOR` / `ROLE_ADMIN` | ✅ Yes | Priority-sorted incident list for operations. |
| `/api/v1/incidents/{id}/**` | `GET` | `ROLE_OPERATOR` / `ROLE_ADMIN` | ✅ Yes | Incident deep-dive, priority subscores, & history. |
| `/api/v1/incidents/queue` | `GET` | `ROLE_ADMIN` | ✅ Yes | Direct Max-Heap queue array snapshot access. |

