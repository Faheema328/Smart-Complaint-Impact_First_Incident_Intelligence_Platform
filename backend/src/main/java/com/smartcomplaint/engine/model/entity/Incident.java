package com.smartcomplaint.engine.model.entity;

import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.*;

@Entity
@Table(name = "incidents", indexes = {
    @Index(name = "idx_incidents_priority_score", columnList = "current_priority_score DESC"),
    @Index(name = "idx_incidents_priority_level", columnList = "priority_level"),
    @Index(name = "idx_incidents_status", columnList = "current_status"),
    @Index(name = "idx_incidents_category_id", columnList = "category_id"),
    @Index(name = "idx_incidents_location_id", columnList = "location_id"),
    @Index(name = "idx_incidents_created_at", columnList = "created_at")
})
public class Incident {

    @Id
    @GeneratedValue(generator = "assigned-uuid")
    @org.hibernate.annotations.GenericGenerator(name = "assigned-uuid", type = com.smartcomplaint.engine.config.AssignedOrGeneratedUUIDGenerator.class)
    private UUID id;

    @Column(name = "display_id", length = 30, unique = true)
    private String displayId;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "location_id", nullable = false)
    private Location location;

    @Column(name = "current_priority_score", nullable = false)
    private double currentPriorityScore = 0.0;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority_level", nullable = false, length = 20)
    private PriorityLevel priorityLevel = PriorityLevel.LOW;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_status", nullable = false, length = 20)
    private IncidentStatus currentStatus = IncidentStatus.REPORTED;

    @Column(name = "report_count", nullable = false)
    private int reportCount = 1;

    @Column(name = "total_affected_population", nullable = false)
    private int totalAffectedPopulation = 1;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_user_id")
    private User assignedUser;

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Report> reports = new ArrayList<>();

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<PriorityAssessment> priorityAssessments = new ArrayList<>();

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Assignment> assignments = new ArrayList<>();

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<StatusHistory> statusHistories = new ArrayList<>();

    @OneToMany(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Comment> comments = new ArrayList<>();

    @OneToOne(mappedBy = "incident", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private ResolutionRecord resolutionRecord;

    @Column(name = "first_reported_at", nullable = false)
    private Instant firstReportedAt;

    @Column(name = "last_updated_at", nullable = false)
    private Instant lastUpdatedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Incident() {}

    public Incident(String title, String description, Category category, Location location) {
        this.title = title;
        this.description = description;
        this.category = category;
        this.location = location;
        this.firstReportedAt = Instant.now();
        this.lastUpdatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.firstReportedAt == null) this.firstReportedAt = now;
        if (this.lastUpdatedAt == null) this.lastUpdatedAt = now;
        if (this.displayId == null || this.displayId.isBlank()) {
            if (this.id != null) {
                this.displayId = "INC-" + this.id.toString().substring(0, 8).toUpperCase();
            }
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
        this.lastUpdatedAt = Instant.now();
    }

    // Helper methods for bidirectional relationships
    public void addReport(Report report) {
        reports.add(report);
        report.setIncident(this);
        this.reportCount = reports.size();
    }

    public void addPriorityAssessment(PriorityAssessment assessment) {
        priorityAssessments.add(assessment);
        assessment.setIncident(this);
        this.currentPriorityScore = assessment.getOverallScore();
        this.priorityLevel = assessment.getPriorityLevel();
    }

    public void addStatusHistory(StatusHistory history) {
        statusHistories.add(history);
        history.setIncident(this);
        this.currentStatus = history.getNewStatus();
    }

    public void addAssignment(Assignment assignment) {
        assignments.add(assignment);
        assignment.setIncident(this);
        this.assignedUser = assignment.getAssignee();
    }

    public void addComment(Comment comment) {
        comments.add(comment);
        comment.setIncident(this);
    }

    public void setResolutionRecord(ResolutionRecord resolutionRecord) {
        this.resolutionRecord = resolutionRecord;
        if (resolutionRecord != null) {
            resolutionRecord.setIncident(this);
            this.resolvedAt = resolutionRecord.getResolvedAt();
            this.currentStatus = IncidentStatus.RESOLVED;
        }
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getDisplayId() { return displayId; }
    public void setDisplayId(String displayId) { this.displayId = displayId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }

    public Location getLocation() { return location; }
    public void setLocation(Location location) { this.location = location; }

    public double getCurrentPriorityScore() { return currentPriorityScore; }
    public void setCurrentPriorityScore(double currentPriorityScore) { this.currentPriorityScore = currentPriorityScore; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public IncidentStatus getCurrentStatus() { return currentStatus; }
    public void setCurrentStatus(IncidentStatus currentStatus) { this.currentStatus = currentStatus; }

    public int getReportCount() { return reportCount; }
    public void setReportCount(int reportCount) { this.reportCount = reportCount; }

    public int getTotalAffectedPopulation() { return totalAffectedPopulation; }
    public void setTotalAffectedPopulation(int totalAffectedPopulation) { this.totalAffectedPopulation = totalAffectedPopulation; }

    public User getAssignedUser() { return assignedUser; }
    public void setAssignedUser(User assignedUser) { this.assignedUser = assignedUser; }

    public List<Report> getReports() { return reports; }
    public List<PriorityAssessment> getPriorityAssessments() { return priorityAssessments; }
    public List<Assignment> getAssignments() { return assignments; }
    public List<StatusHistory> getStatusHistories() { return statusHistories; }
    public List<Comment> getComments() { return comments; }
    public ResolutionRecord getResolutionRecord() { return resolutionRecord; }

    public Instant getFirstReportedAt() { return firstReportedAt; }
    public void setFirstReportedAt(Instant firstReportedAt) { this.firstReportedAt = firstReportedAt; }

    public Instant getLastUpdatedAt() { return lastUpdatedAt; }
    public void setLastUpdatedAt(Instant lastUpdatedAt) { this.lastUpdatedAt = lastUpdatedAt; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Incident incident = (Incident) o;
        return Objects.equals(id, incident.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
