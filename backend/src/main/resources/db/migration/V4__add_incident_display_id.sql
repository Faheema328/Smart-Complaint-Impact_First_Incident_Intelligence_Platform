-- =============================================================================
-- SMART COMPLAINT PRIORITIZATION & MANAGEMENT SYSTEM
-- FLYWAY MIGRATION V4: ADD DISPLAY_ID TO INCIDENTS TABLE
-- =============================================================================

CREATE SEQUENCE IF NOT EXISTS incident_display_id_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE incidents ADD COLUMN display_id VARCHAR(30);

-- Backfill any existing incidents
UPDATE incidents 
SET display_id = 'INC-' || LPAD(CAST(nextval('incident_display_id_seq') AS VARCHAR), 3, '0') 
WHERE display_id IS NULL;

CREATE UNIQUE INDEX idx_incidents_display_id ON incidents(display_id);
