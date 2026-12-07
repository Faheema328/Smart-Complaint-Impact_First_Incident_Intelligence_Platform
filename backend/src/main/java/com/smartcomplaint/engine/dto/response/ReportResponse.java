package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.model.enums.ReportStatus;

import java.time.Instant;
import java.util.UUID;

public class ReportResponse {
    private UUID id;
    private String title;
    private String description;
    private CategoryResponse category;
    private LocationResponse location;
    private int estimatedAffectedPeople;
    private boolean isSafetyHazard;
    private int userReportedSeverity;
    private int userReportedUrgency;
    private ReportStatus status;
    private String fingerprint;
    private UserSummaryResponse reporter;
    private UUID incidentId;
    private String incidentDisplayId;
    private IncidentStatus incidentStatus;
    private Double priorityScore;
    private PriorityLevel priorityLevel;
    private Instant createdAt;
    private Instant updatedAt;

    public ReportResponse() {}

    public ReportResponse(UUID id, String title, String description, CategoryResponse category,
                          LocationResponse location, int estimatedAffectedPeople, boolean isSafetyHazard,
                          int userReportedSeverity, int userReportedUrgency, ReportStatus status,
                          String fingerprint, UserSummaryResponse reporter, UUID incidentId,
                          Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.category = category;
        this.location = location;
        this.estimatedAffectedPeople = estimatedAffectedPeople;
        this.isSafetyHazard = isSafetyHazard;
        this.userReportedSeverity = userReportedSeverity;
        this.userReportedUrgency = userReportedUrgency;
        this.status = status;
        this.fingerprint = fingerprint;
        this.reporter = reporter;
        this.incidentId = incidentId;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public CategoryResponse getCategory() { return category; }
    public void setCategory(CategoryResponse category) { this.category = category; }

    public LocationResponse getLocation() { return location; }
    public void setLocation(LocationResponse location) { this.location = location; }

    public int getEstimatedAffectedPeople() { return estimatedAffectedPeople; }
    public void setEstimatedAffectedPeople(int estimatedAffectedPeople) { this.estimatedAffectedPeople = estimatedAffectedPeople; }

    public boolean isSafetyHazard() { return isSafetyHazard; }
    public void setSafetyHazard(boolean safetyHazard) { isSafetyHazard = safetyHazard; }

    public int getUserReportedSeverity() { return userReportedSeverity; }
    public void setUserReportedSeverity(int userReportedSeverity) { this.userReportedSeverity = userReportedSeverity; }

    public int getUserReportedUrgency() { return userReportedUrgency; }
    public void setUserReportedUrgency(int userReportedUrgency) { this.userReportedUrgency = userReportedUrgency; }

    public ReportStatus getStatus() { return status; }
    public void setStatus(ReportStatus status) { this.status = status; }

    public String getFingerprint() { return fingerprint; }
    public void setFingerprint(String fingerprint) { this.fingerprint = fingerprint; }

    public UserSummaryResponse getReporter() { return reporter; }
    public void setReporter(UserSummaryResponse reporter) { this.reporter = reporter; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public String getIncidentDisplayId() { return incidentDisplayId; }
    public void setIncidentDisplayId(String incidentDisplayId) { this.incidentDisplayId = incidentDisplayId; }

    public IncidentStatus getIncidentStatus() { return incidentStatus; }
    public void setIncidentStatus(IncidentStatus incidentStatus) { this.incidentStatus = incidentStatus; }

    public Double getPriorityScore() { return priorityScore; }
    public void setPriorityScore(Double priorityScore) { this.priorityScore = priorityScore; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
