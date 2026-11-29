package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;

import java.time.Instant;
import java.util.UUID;

public class IncidentSummaryResponse {
    private UUID id;
    private String displayId;
    private String title;
    private String description;
    private IncidentStatus currentStatus;
    private PriorityLevel priorityLevel;
    private double currentPriorityScore;
    private int reportCount;
    private int totalAffectedPopulation;
    private LocationResponse location;
    private CategoryResponse category;
    private UserSummaryResponse assignedUser;
    private UserSummaryResponse citizen;
    private Instant firstReportedAt;
    private Instant lastUpdatedAt;
    private Instant createdAt;

    public IncidentSummaryResponse() {}

    public IncidentSummaryResponse(UUID id, String title, String description, IncidentStatus currentStatus,
                                   PriorityLevel priorityLevel, double currentPriorityScore, int reportCount,
                                   int totalAffectedPopulation, LocationResponse location, CategoryResponse category,
                                   UserSummaryResponse assignedUser, Instant firstReportedAt, Instant lastUpdatedAt,
                                   Instant createdAt) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.currentStatus = currentStatus;
        this.priorityLevel = priorityLevel;
        this.currentPriorityScore = currentPriorityScore;
        this.reportCount = reportCount;
        this.totalAffectedPopulation = totalAffectedPopulation;
        this.location = location;
        this.category = category;
        this.assignedUser = assignedUser;
        this.firstReportedAt = firstReportedAt;
        this.lastUpdatedAt = lastUpdatedAt;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getDisplayId() { return displayId; }
    public void setDisplayId(String displayId) { this.displayId = displayId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public IncidentStatus getCurrentStatus() { return currentStatus; }
    public void setCurrentStatus(IncidentStatus currentStatus) { this.currentStatus = currentStatus; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public double getCurrentPriorityScore() { return currentPriorityScore; }
    public void setCurrentPriorityScore(double currentPriorityScore) { this.currentPriorityScore = currentPriorityScore; }

    public int getReportCount() { return reportCount; }
    public void setReportCount(int reportCount) { this.reportCount = reportCount; }

    public int getTotalAffectedPopulation() { return totalAffectedPopulation; }
    public void setTotalAffectedPopulation(int totalAffectedPopulation) { this.totalAffectedPopulation = totalAffectedPopulation; }

    public LocationResponse getLocation() { return location; }
    public void setLocation(LocationResponse location) { this.location = location; }

    public CategoryResponse getCategory() { return category; }
    public void setCategory(CategoryResponse category) { this.category = category; }

    public UserSummaryResponse getAssignedUser() { return assignedUser; }
    public void setAssignedUser(UserSummaryResponse assignedUser) { this.assignedUser = assignedUser; }

    public UserSummaryResponse getCitizen() { return citizen; }
    public void setCitizen(UserSummaryResponse citizen) { this.citizen = citizen; }

    public Instant getFirstReportedAt() { return firstReportedAt; }
    public void setFirstReportedAt(Instant firstReportedAt) { this.firstReportedAt = firstReportedAt; }

    public Instant getLastUpdatedAt() { return lastUpdatedAt; }
    public void setLastUpdatedAt(Instant lastUpdatedAt) { this.lastUpdatedAt = lastUpdatedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public double getPriorityScore() {
        return currentPriorityScore;
    }

    public String getCategoryName() {
        return category != null ? category.getName() : null;
    }

    public String getLocationName() {
        return location != null ? location.getName() : null;
    }
}
