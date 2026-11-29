package com.smartcomplaint.engine.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public class CreateReportRequest {

    @NotBlank(message = "Title is required")
    @Size(min = 3, max = 150, message = "Title must be between 3 and 150 characters")
    private String title;

    @NotBlank(message = "Description is required")
    @Size(min = 5, max = 2000, message = "Description must be between 5 and 2000 characters")
    private String description;

    @NotNull(message = "Category ID is required")
    private UUID categoryId;

    @NotNull(message = "Location ID is required")
    private UUID locationId;

    @Min(value = 1, message = "Estimated affected people must be at least 1")
    @Max(value = 100000, message = "Estimated affected people cannot exceed 100,000")
    private int estimatedAffectedPeople = 1;

    private boolean isSafetyHazard = false;

    @Min(value = 1, message = "Severity must be between 1 and 10")
    @Max(value = 10, message = "Severity must be between 1 and 10")
    private int userReportedSeverity = 5;

    @Min(value = 1, message = "Urgency must be between 1 and 10")
    @Max(value = 10, message = "Urgency must be between 1 and 10")
    private int userReportedUrgency = 5;

    private UUID reporterId;

    public CreateReportRequest() {}

    public CreateReportRequest(String title, String description, UUID categoryId, UUID locationId,
                               int estimatedAffectedPeople, boolean isSafetyHazard,
                               int userReportedSeverity, int userReportedUrgency, UUID reporterId) {
        this.title = title;
        this.description = description;
        this.categoryId = categoryId;
        this.locationId = locationId;
        this.estimatedAffectedPeople = estimatedAffectedPeople;
        this.isSafetyHazard = isSafetyHazard;
        this.userReportedSeverity = userReportedSeverity;
        this.userReportedUrgency = userReportedUrgency;
        this.reporterId = reporterId;
    }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }

    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }

    public int getEstimatedAffectedPeople() { return estimatedAffectedPeople; }
    public void setEstimatedAffectedPeople(int estimatedAffectedPeople) { this.estimatedAffectedPeople = estimatedAffectedPeople; }

    public boolean isSafetyHazard() { return isSafetyHazard; }
    public void setSafetyHazard(boolean safetyHazard) { isSafetyHazard = safetyHazard; }

    public int getUserReportedSeverity() { return userReportedSeverity; }
    public void setUserReportedSeverity(int userReportedSeverity) { this.userReportedSeverity = userReportedSeverity; }

    public int getUserReportedUrgency() { return userReportedUrgency; }
    public void setUserReportedUrgency(int userReportedUrgency) { this.userReportedUrgency = userReportedUrgency; }

    public UUID getReporterId() { return reporterId; }
    public void setReporterId(UUID reporterId) { this.reporterId = reporterId; }
}
