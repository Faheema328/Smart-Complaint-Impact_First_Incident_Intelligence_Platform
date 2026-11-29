# 🏛️ SMART COMPLAINT PRIORITIZATION SYSTEM
## *Impact-First Complaint & Incident Intelligence Platform*

> **Recruiter-Facing Portfolio & Operational Platform**  
> **Core Identity:** Java 21 + Spring Boot 3.x + Custom Max-Heap DSA Engine + Modern React/Vite SPA

---

## 📌 OVERVIEW

Traditional complaint portals operate on a **First-In, First-Out (FIFO)** queue basis. In campus, corporate, hospital, or residential environments, FIFO allocation leads to critical operational failures—e.g., addressing a minor cosmetic issue before a major gas leak affecting hundreds of people.

The **Smart Complaint Prioritization System** evolves complaint handling into an **Impact-First Incident Intelligence Platform**:
1. **Multi-Signal Deduplication & Clustering:** Aggregates related user reports into unified master *Incidents* with confidence scoring.
2. **Transparent Mathematical Scoring:** Evaluates Severity, Urgency, Affected Population, Safety Hazards, Category Weight, and Time-Decay Ageing within a bounded $[0, 100]$ score.
3. **Custom Max-Heap DSA Engine:** Orders incidents dynamically via a Java `IncidentMaxHeap` with $O(\log N)$ updates and $O(1)$ top priority retrieval.
4. **Command Center Experience:** Provides real-time visibility, SLA tracking, priority override audits, and field technician assignment.

---

## 🏗️ MONOREPO STRUCTURE

```
smart-complaint-intelligence-platform/
├── backend/                  # Java 21 + Spring Boot 3.x Backend Application
│   ├── pom.xml               # Maven Build Configuration
│   └── src/
│       ├── main/java/com/smartcomplaint/engine/
│       │   ├── config/       # Spring Security & App Configurations
│       │   ├── controller/   # REST API Controllers (Health, Reports, Incidents)
│       │   ├── dto/          # Data Transfer Objects (Requests & Responses)
│       │   ├── engine/       # Prioritization & Clustering Engines
│       │   ├── entity/       # JPA Relational Entities
│       │   ├── exception/    # Global Exception Handling
│       │   ├── heap/         # Custom Max-Heap DSA Implementation
│       │   ├── mapper/       # Entity <-> DTO Conversion Mappers
│       │   ├── repository/   # Spring Data JPA Repositories
│       │   ├── security/     # JWT Authentication & RBAC Filters
│       │   ├── service/      # Business Logic Services
│       │   └── util/         # Constants & Utility Helpers
│       └── main/resources/
│           └── application.yml
├── frontend/                 # React 18 + TypeScript + Vite SPA
│   ├── package.json          # Node Dependencies
│   ├── vite.config.ts        # Vite Build & Proxy Configuration
│   └── src/
│       ├── api/              # Axios REST API Client & Interceptors
│       ├── components/       # UI Components (Layout, Common)
│       ├── pages/            # Application Pages (Health, Dashboards)
│       ├── styles/           # CSS Tokens & Operational Theme
│       └── types/            # TypeScript Interfaces & API Types
├── database/                 # Schema Documentation & Database Migrations
├── docs/                     # Comprehensive Architecture & Setup Specs
└── README.md                 # System Overview & Execution Guide
```

---

## 🛠️ TECH STACK

### Backend
- **Language:** Java 21 (LTS)
- **Framework:** Spring Boot 3.x (Spring Web, Spring Data JPA, Spring Validation, Spring Security)
- **Build Tool:** Apache Maven
- **Database:** PostgreSQL (Production) / H2 (Development & Testing)
- **Security:** JWT (JSON Web Tokens) + BCrypt Hashing
- **DSA Core:** Custom Array-based Max-Heap (`IncidentMaxHeap`) + Index Map

### Frontend
- **Framework:** React 18 + TypeScript
- **Build Tool:** Vite
- **Styling:** Custom CSS Design System (Command Center dark theme, HSL priority accents)
- **Icons:** Lucide React
- **HTTP Client:** Axios

---

## 🚦 QUICK START GUIDE

### Prerequisites
- **Java JDK 21+** (`java -version`)
- **Apache Maven 3.8+** (`mvn -version`)
- **Node.js 18+ & npm 9+** (`node -v` & `npm -v`)

### 1. Running the Backend (Spring Boot)
```bash
cd backend
# Using Maven Wrapper (recommended):
./mvnw spring-boot:run       # Linux / macOS
.\mvnw.cmd spring-boot:run   # Windows

# Or using installed Maven:
mvn clean compile
mvn spring-boot:run
```
> The API server will start at: `http://localhost:8081/api/v1`  
> Health Check endpoint: `http://localhost:8081/api/v1/health`

### 2. Running the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
> The web application will launch at: `http://localhost:5173`

### 3. One-Click Launch (Windows)
Alternatively, run the convenience batch script from the root directory:
- **Start:** `START_SMART_COMPLAINT.bat` (launches both backend & frontend and opens browser)
- **Stop:** `STOP_SMART_COMPLAINT.bat` (cleanly terminates both services)

---

## 🏛️ APPROVED ARCHITECTURAL PRINCIPLES

1. **Multi-Signal Clustering:** Reports are matched based on Spatial Location, Category, Time Window, and Content Similarity to generate a match confidence score ($0-100\%$). Merges require admin/system workflow validation.
2. **Bounded Safety Escalation:** Safety hazard input triggers a deterministic, bounded $+20$ point priority bump, strictly capped at $100$.
3. **Explicit Heap Reprioritization:** Time ageing updates trigger an explicit recalculation and `HeapNode` position adjustment in $O(\log N)$ time, avoiding continuous full-heap rebuilds.
4. **Isolated Business Logic:** All scoring logic lives strictly inside the Java `engine` package, making it 100% unit-testable independently of Spring MVC or UI components.

---
*Created for Smart Complaint Prioritization System — Phase 2 Scaffold*
