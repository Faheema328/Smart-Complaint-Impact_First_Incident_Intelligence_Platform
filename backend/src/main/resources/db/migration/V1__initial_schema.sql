-- =============================================================================
-- SMART COMPLAINT PRIORITIZATION & MANAGEMENT SYSTEM
-- FLYWAY MIGRATION V1: INITIAL RELATIONAL SCHEMA
-- Database Target: PostgreSQL / H2 (PostgreSQL Mode)
-- =============================================================================

-- 1. USERS TABLE
CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ROLE_USER', 'ROLE_ADMIN', 'ROLE_OPERATOR')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- 2. CATEGORIES TABLE
CREATE TABLE categories (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    default_severity_weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX idx_categories_code ON categories(code);

-- 3. LOCATIONS TABLE
CREATE TABLE locations (
    id UUID PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    building VARCHAR(100) NOT NULL,
    block VARCHAR(50),
    floor VARCHAR(20),
    area_description VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX idx_locations_code ON locations(code);
CREATE INDEX idx_locations_building_block ON locations(building, block);

-- 4. INCIDENTS TABLE
CREATE TABLE incidents (
    id UUID PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    category_id UUID NOT NULL REFERENCES categories(id),
    location_id UUID NOT NULL REFERENCES locations(id),
    current_priority_score DOUBLE PRECISION NOT NULL DEFAULT 0.0 CHECK (current_priority_score >= 0.0 AND current_priority_score <= 100.0),
    priority_level VARCHAR(20) NOT NULL CHECK (priority_level IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    current_status VARCHAR(20) NOT NULL CHECK (current_status IN ('REPORTED', 'TRIAGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    report_count INT NOT NULL DEFAULT 1 CHECK (report_count >= 1),
    total_affected_population INT NOT NULL DEFAULT 1 CHECK (total_affected_population >= 1),
    assigned_user_id UUID REFERENCES users(id),
    first_reported_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_incidents_priority_score ON incidents(current_priority_score DESC);
CREATE INDEX idx_incidents_priority_level ON incidents(priority_level);
CREATE INDEX idx_incidents_status ON incidents(current_status);
CREATE INDEX idx_incidents_category_id ON incidents(category_id);
CREATE INDEX idx_incidents_location_id ON incidents(location_id);
CREATE INDEX idx_incidents_created_at ON incidents(created_at);

-- 5. REPORTS TABLE (incident_id IS NULLABLE for newly submitted unassigned reports)
CREATE TABLE reports (
    id UUID PRIMARY KEY,
    reporter_id UUID NOT NULL REFERENCES users(id),
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    category_id UUID NOT NULL REFERENCES categories(id),
    location_id UUID NOT NULL REFERENCES locations(id),
    user_reported_severity INT NOT NULL CHECK (user_reported_severity BETWEEN 1 AND 10),
    user_reported_urgency INT NOT NULL CHECK (user_reported_urgency BETWEEN 1 AND 10),
    estimated_affected_people INT NOT NULL DEFAULT 1 CHECK (estimated_affected_people >= 1),
    is_safety_hazard BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUBMITTED', 'LINKED', 'DISMISSED')),
    incident_id UUID REFERENCES incidents(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_reports_incident_id ON reports(incident_id);
CREATE INDEX idx_reports_reporter_id ON reports(reporter_id);
CREATE INDEX idx_reports_category_id ON reports(category_id);
CREATE INDEX idx_reports_location_id ON reports(location_id);
CREATE INDEX idx_reports_created_at ON reports(created_at);

-- 6. PRIORITY ASSESSMENTS TABLE
CREATE TABLE priority_assessments (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    overall_score DOUBLE PRECISION NOT NULL CHECK (overall_score >= 0.0 AND overall_score <= 100.0),
    priority_level VARCHAR(20) NOT NULL CHECK (priority_level IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    severity_component DOUBLE PRECISION NOT NULL,
    urgency_component DOUBLE PRECISION NOT NULL,
    population_component DOUBLE PRECISION NOT NULL,
    safety_component DOUBLE PRECISION NOT NULL,
    ageing_component DOUBLE PRECISION NOT NULL,
    category_component DOUBLE PRECISION NOT NULL,
    safety_adjustment DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    calculation_version VARCHAR(20) NOT NULL DEFAULT '2.0',
    evaluated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_assessments_incident_id ON priority_assessments(incident_id);
CREATE INDEX idx_assessments_evaluated_at ON priority_assessments(evaluated_at);

-- 7. ASSIGNMENTS TABLE
CREATE TABLE assignments (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    assignee_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED')),
    notes TEXT,
    proof_image_url VARCHAR(255),
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL,
    resolved_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_assignments_incident_id ON assignments(incident_id);
CREATE INDEX idx_assignments_assignee_id ON assignments(assignee_id);
CREATE INDEX idx_assignments_status ON assignments(status);

-- 8. STATUS HISTORIES TABLE
CREATE TABLE status_histories (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    previous_status VARCHAR(20),
    new_status VARCHAR(20) NOT NULL CHECK (new_status IN ('REPORTED', 'TRIAGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    changed_by_user_id UUID NOT NULL REFERENCES users(id),
    reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_status_histories_incident_id ON status_histories(incident_id);
CREATE INDEX idx_status_histories_created_at ON status_histories(created_at);

-- 9. COMMENTS TABLE
CREATE TABLE comments (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_comments_incident_id ON comments(incident_id);
CREATE INDEX idx_comments_created_at ON comments(created_at);

-- 10. RESOLUTION RECORDS TABLE
CREATE TABLE resolution_records (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL UNIQUE REFERENCES incidents(id) ON DELETE CASCADE,
    resolved_by_user_id UUID NOT NULL REFERENCES users(id),
    resolution_summary TEXT NOT NULL,
    root_cause TEXT,
    proof_image_url VARCHAR(255),
    resolved_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE UNIQUE INDEX idx_resolution_incident_id ON resolution_records(incident_id);

-- 11. AUDIT LOGS TABLE
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(30) NOT NULL CHECK (action IN ('REPORT_CREATED', 'REPORT_LINKED', 'PRIORITY_CALCULATED', 'PRIORITY_OVERRIDDEN', 'INCIDENT_ASSIGNED', 'INCIDENT_REASSIGNED', 'STATUS_CHANGED', 'INCIDENT_RESOLVED')),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50) NOT NULL,
    reason VARCHAR(255),
    metadata TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_audit_logs_actor_id ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
