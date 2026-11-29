package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.AssignmentStatus;
import java.time.Instant;
import java.util.UUID;

public class AssignmentResponse {
    private UUID id;
    private UUID incidentId;
    private UserSummaryResponse assignee;
    private AssignmentStatus status;
    private String notes;
    private String proofImageUrl;
    private Instant assignedAt;
    private Instant resolvedAt;

    public AssignmentResponse() {}

    public AssignmentResponse(UUID id, UUID incidentId, UserSummaryResponse assignee, AssignmentStatus status,
                              String notes, String proofImageUrl, Instant assignedAt, Instant resolvedAt) {
        this.id = id;
        this.incidentId = incidentId;
        this.assignee = assignee;
        this.status = status;
        this.notes = notes;
        this.proofImageUrl = proofImageUrl;
        this.assignedAt = assignedAt;
        this.resolvedAt = resolvedAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public UserSummaryResponse getAssignee() { return assignee; }
    public void setAssignee(UserSummaryResponse assignee) { this.assignee = assignee; }

    public AssignmentStatus getStatus() { return status; }
    public void setStatus(AssignmentStatus status) { this.status = status; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getProofImageUrl() { return proofImageUrl; }
    public void setProofImageUrl(String proofImageUrl) { this.proofImageUrl = proofImageUrl; }

    public Instant getAssignedAt() { return assignedAt; }
    public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
}
