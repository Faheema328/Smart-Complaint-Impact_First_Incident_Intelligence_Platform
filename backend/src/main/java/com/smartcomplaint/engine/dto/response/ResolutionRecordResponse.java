package com.smartcomplaint.engine.dto.response;

import java.time.Instant;
import java.util.UUID;

public class ResolutionRecordResponse {
    private UUID id;
    private UUID incidentId;
    private UserSummaryResponse resolvedBy;
    private String resolutionSummary;
    private String rootCause;
    private String proofImageUrl;
    private Instant resolvedAt;

    public ResolutionRecordResponse() {}

    public ResolutionRecordResponse(UUID id, UUID incidentId, UserSummaryResponse resolvedBy,
                                    String resolutionSummary, String rootCause, String proofImageUrl, Instant resolvedAt) {
        this.id = id;
        this.incidentId = incidentId;
        this.resolvedBy = resolvedBy;
        this.resolutionSummary = resolutionSummary;
        this.rootCause = rootCause;
        this.proofImageUrl = proofImageUrl;
        this.resolvedAt = resolvedAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public UserSummaryResponse getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(UserSummaryResponse resolvedBy) { this.resolvedBy = resolvedBy; }

    public String getResolutionSummary() { return resolutionSummary; }
    public void setResolutionSummary(String resolutionSummary) { this.resolutionSummary = resolutionSummary; }

    public String getRootCause() { return rootCause; }
    public void setRootCause(String rootCause) { this.rootCause = rootCause; }

    public String getProofImageUrl() { return proofImageUrl; }
    public void setProofImageUrl(String proofImageUrl) { this.proofImageUrl = proofImageUrl; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
}
