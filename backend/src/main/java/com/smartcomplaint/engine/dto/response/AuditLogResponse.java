package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.AuditAction;
import java.time.Instant;
import java.util.UUID;

public class AuditLogResponse {
    private UUID id;
    private UserSummaryResponse actor;
    private AuditAction action;
    private String entityType;
    private String entityId;
    private String reason;
    private String metadata;
    private Instant createdAt;

    public AuditLogResponse() {}

    public AuditLogResponse(UUID id, UserSummaryResponse actor, AuditAction action, String entityType,
                            String entityId, String reason, String metadata, Instant createdAt) {
        this.id = id;
        this.actor = actor;
        this.action = action;
        this.entityType = entityType;
        this.entityId = entityId;
        this.reason = reason;
        this.metadata = metadata;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UserSummaryResponse getActor() { return actor; }
    public void setActor(UserSummaryResponse actor) { this.actor = actor; }

    public AuditAction getAction() { return action; }
    public void setAction(AuditAction action) { this.action = action; }

    public String getEntityType() { return entityType; }
    public void setEntityType(String entityType) { this.entityType = entityType; }

    public String getEntityId() { return entityId; }
    public void setEntityId(String entityId) { this.entityId = entityId; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getMetadata() { return metadata; }
    public void setMetadata(String metadata) { this.metadata = metadata; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
