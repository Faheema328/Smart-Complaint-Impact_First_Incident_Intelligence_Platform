package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.PriorityLevel;

import java.time.Instant;
import java.util.UUID;

public class HeapQueueNodeResponse {
    private int rank;
    private int arrayIndex;
    private UUID incidentId;
    private String displayId;
    private String title;
    private String categoryName;
    private String locationName;
    private double finalScore;
    private PriorityLevel priorityLevel;
    private boolean safetyHazard;
    private int userReportedSeverity;
    private int reportCount;
    private Instant createdAt;

    public HeapQueueNodeResponse() {}

    public HeapQueueNodeResponse(int rank, int arrayIndex, UUID incidentId, String title, String categoryName,
                                String locationName, double finalScore, PriorityLevel priorityLevel,
                                boolean safetyHazard, int userReportedSeverity, int reportCount, Instant createdAt) {
        this.rank = rank;
        this.arrayIndex = arrayIndex;
        this.incidentId = incidentId;
        this.title = title;
        this.categoryName = categoryName;
        this.locationName = locationName;
        this.finalScore = finalScore;
        this.priorityLevel = priorityLevel;
        this.safetyHazard = safetyHazard;
        this.userReportedSeverity = userReportedSeverity;
        this.reportCount = reportCount;
        this.createdAt = createdAt;
    }

    public int getRank() { return rank; }
    public void setRank(int rank) { this.rank = rank; }

    public int getArrayIndex() { return arrayIndex; }
    public void setArrayIndex(int arrayIndex) { this.arrayIndex = arrayIndex; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public String getDisplayId() { return displayId; }
    public void setDisplayId(String displayId) { this.displayId = displayId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public String getLocationName() { return locationName; }
    public void setLocationName(String locationName) { this.locationName = locationName; }

    public double getFinalScore() { return finalScore; }
    public void setFinalScore(double finalScore) { this.finalScore = finalScore; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public boolean isSafetyHazard() { return safetyHazard; }
    public void setSafetyHazard(boolean safetyHazard) { this.safetyHazard = safetyHazard; }

    public int getUserReportedSeverity() { return userReportedSeverity; }
    public void setUserReportedSeverity(int userReportedSeverity) { this.userReportedSeverity = userReportedSeverity; }

    public int getReportCount() { return reportCount; }
    public void setReportCount(int reportCount) { this.reportCount = reportCount; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
