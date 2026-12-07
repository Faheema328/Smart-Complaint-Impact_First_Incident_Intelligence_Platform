package com.smartcomplaint.engine.dto.request;

import jakarta.validation.constraints.NotNull;

public class UpdateStaffStatusRequest {

    @NotNull(message = "Active flag is required")
    private Boolean active;

    public UpdateStaffStatusRequest() {
    }

    public UpdateStaffStatusRequest(Boolean active) {
        this.active = active;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }
}
