-- =============================================================================
-- SMART COMPLAINT PRIORITIZATION & MANAGEMENT SYSTEM
-- FLYWAY MIGRATION V2: CLUSTERING, DEDUPLICATION & EVIDENCE SCHEMA
-- =============================================================================

-- 1. Add fingerprint column to reports table for fast duplicate indexing
ALTER TABLE reports ADD COLUMN fingerprint VARCHAR(64);
CREATE INDEX idx_reports_fingerprint ON reports(fingerprint);

-- 2. Create clustering_decisions table
CREATE TABLE clustering_decisions (
    id UUID PRIMARY KEY,
    candidate_report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    candidate_incident_id UUID REFERENCES incidents(id) ON DELETE SET NULL,
    overall_confidence DOUBLE PRECISION NOT NULL CHECK (overall_confidence >= 0.0 AND overall_confidence <= 100.0),
    decision VARCHAR(30) NOT NULL CHECK (decision IN ('MERGE', 'POSSIBLE_MATCH', 'CREATE_NEW')),
    duplicate_classification VARCHAR(30) NOT NULL CHECK (duplicate_classification IN ('EXACT_DUPLICATE', 'NEAR_DUPLICATE', 'SAME_INCIDENT', 'RELATED_BUT_DISTINCT', 'UNRELATED')),
    spatial_score DOUBLE PRECISION NOT NULL,
    temporal_score DOUBLE PRECISION NOT NULL,
    category_score DOUBLE PRECISION NOT NULL,
    text_score DOUBLE PRECISION NOT NULL,
    context_score DOUBLE PRECISION NOT NULL,
    explanation TEXT NOT NULL,
    algorithm_version VARCHAR(20) NOT NULL DEFAULT '1.0-CLUSTER',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_clustering_decisions_report ON clustering_decisions(candidate_report_id);
CREATE INDEX idx_clustering_decisions_incident ON clustering_decisions(candidate_incident_id);
CREATE INDEX idx_clustering_decisions_decision ON clustering_decisions(decision);
CREATE INDEX idx_clustering_decisions_created ON clustering_decisions(created_at);
