package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.IncidentStatus;
import java.time.Instant;
import java.util.UUID;

public class StatusHistoryResponse {
    private UUID id;
    private UUID incidentId;
    private IncidentStatus previousStatus;
    private IncidentStatus newStatus;
    private UserSummaryResponse changedBy;
    private String reason;
    private Instant createdAt;

    public StatusHistoryResponse() {}

    public StatusHistoryResponse(UUID id, UUID incidentId, IncidentStatus previousStatus, IncidentStatus newStatus,
                                 UserSummaryResponse changedBy, String reason, Instant createdAt) {
        this.id = id;
        this.incidentId = incidentId;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.changedBy = changedBy;
        this.reason = reason;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public IncidentStatus getPreviousStatus() { return previousStatus; }
    public void setPreviousStatus(IncidentStatus previousStatus) { this.previousStatus = previousStatus; }

    public IncidentStatus getNewStatus() { return newStatus; }
    public void setNewStatus(IncidentStatus newStatus) { this.newStatus = newStatus; }

    public UserSummaryResponse getChangedBy() { return changedBy; }
    public void setChangedBy(UserSummaryResponse changedBy) { this.changedBy = changedBy; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
