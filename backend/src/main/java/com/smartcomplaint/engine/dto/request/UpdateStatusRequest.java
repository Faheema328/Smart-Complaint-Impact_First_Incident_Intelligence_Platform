package com.smartcomplaint.engine.dto.request;

import com.smartcomplaint.engine.model.enums.IncidentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class UpdateStatusRequest {

    @NotNull(message = "New incident status is required")
    private IncidentStatus status;

    @Size(max = 255, message = "Reason cannot exceed 255 characters")
    private String reason;

    private String resolutionSummary;
    private String rootCause;

    @Size(max = 255, message = "Proof URL cannot exceed 255 characters")
    @Pattern(
        regexp = "^$|^(https?://|/api/v1/attachments/).+",
        message = "Proof URL must be an HTTP(S) URL or internal attachment path"
    )
    private String proofImageUrl;

    public UpdateStatusRequest() {}

    public UpdateStatusRequest(IncidentStatus status, String reason, String resolutionSummary, String rootCause, String proofImageUrl) {
        this.status = status;
        this.reason = reason;
        this.resolutionSummary = resolutionSummary;
        this.rootCause = rootCause;
        this.proofImageUrl = proofImageUrl;
    }

    public IncidentStatus getStatus() {
        return status;
    }

    public void setStatus(IncidentStatus status) {
        this.status = status;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public String getResolutionSummary() {
        return resolutionSummary;
    }

    public void setResolutionSummary(String resolutionSummary) {
        this.resolutionSummary = resolutionSummary;
    }

    public String getRootCause() {
        return rootCause;
    }

    public void setRootCause(String rootCause) {
        this.rootCause = rootCause;
    }

    public String getProofImageUrl() {
        return proofImageUrl;
    }

    public void setProofImageUrl(String proofImageUrl) {
        this.proofImageUrl = proofImageUrl;
    }
}
