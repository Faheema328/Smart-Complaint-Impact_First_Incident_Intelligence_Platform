package com.smartcomplaint.engine.dto.request;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public class AssignIncidentRequest {

    @NotNull(message = "Assignee user ID is required")
    @JsonAlias({"operatorId", "operator_id", "userId", "user_id"})
    private UUID assigneeId;

    private String notes;

    public AssignIncidentRequest() {}

    public AssignIncidentRequest(UUID assigneeId, String notes) {
        this.assigneeId = assigneeId;
        this.notes = notes;
    }

    public UUID getAssigneeId() {
        return assigneeId;
    }

    public void setAssigneeId(UUID assigneeId) {
        this.assigneeId = assigneeId;
    }

    public UUID getOperatorId() {
        return assigneeId;
    }

    public void setOperatorId(UUID operatorId) {
        if (this.assigneeId == null) {
            this.assigneeId = operatorId;
        }
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
