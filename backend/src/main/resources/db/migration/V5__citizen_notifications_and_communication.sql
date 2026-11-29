-- =============================================================================
-- SMART COMPLAINT PRIORITIZATION & MANAGEMENT SYSTEM
-- FLYWAY MIGRATION V5: CITIZEN NOTIFICATIONS, COMMUNICATION & ATTACHMENTS
-- =============================================================================

-- 1. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    incident_id UUID REFERENCES incidents(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read ON notifications(recipient_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_incident ON notifications(incident_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- 2. INCIDENT ATTACHMENTS (EVIDENCE) TABLE
CREATE TABLE IF NOT EXISTS incident_attachments (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    uploader_id UUID NOT NULL REFERENCES users(id),
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attachments_incident ON incident_attachments(incident_id);
CREATE INDEX IF NOT EXISTS idx_attachments_uploader ON incident_attachments(uploader_id);

-- 3. ENHANCE COMMENTS TABLE FOR CLARIFICATION & CITIZEN COMMUNICATION
ALTER TABLE comments ADD COLUMN IF NOT EXISTS message_type VARCHAR(30) DEFAULT 'MESSAGE';
ALTER TABLE comments ADD COLUMN IF NOT EXISTS attachment_id UUID REFERENCES incident_attachments(id) ON DELETE SET NULL;
