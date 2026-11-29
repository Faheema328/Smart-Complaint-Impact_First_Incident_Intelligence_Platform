package com.smartcomplaint.engine.model.entity;

import com.smartcomplaint.engine.model.enums.ReportStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "reports", indexes = {
    @Index(name = "idx_reports_incident_id", columnList = "incident_id"),
    @Index(name = "idx_reports_reporter_id", columnList = "reporter_id"),
    @Index(name = "idx_reports_category_id", columnList = "category_id"),
    @Index(name = "idx_reports_location_id", columnList = "location_id"),
    @Index(name = "idx_reports_created_at", columnList = "created_at")
})
public class Report {

    @Id
    @GeneratedValue(generator = "assigned-uuid")
    @org.hibernate.annotations.GenericGenerator(name = "assigned-uuid", type = com.smartcomplaint.engine.config.AssignedOrGeneratedUUIDGenerator.class)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reporter_id", nullable = false)
    private User reporter;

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

    @Column(name = "user_reported_severity", nullable = false)
    private int userReportedSeverity = 5; // Scale 1 - 10

    @Column(name = "user_reported_urgency", nullable = false)
    private int userReportedUrgency = 5; // Scale 1 - 10

    @Column(name = "estimated_affected_people", nullable = false)
    private int estimatedAffectedPeople = 1;

    @Column(name = "is_safety_hazard", nullable = false)
    private boolean isSafetyHazard = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReportStatus status = ReportStatus.SUBMITTED;

    @Column(length = 64)
    private String fingerprint;

    /**
     * Nullable reference: A report can initially exist without an incident
     * before being clustered/assigned to a master incident.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id", nullable = true)
    private Incident incident;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Report() {}

    public Report(User reporter, String title, String description, Category category, Location location,
                  int userReportedSeverity, int userReportedUrgency, int estimatedAffectedPeople, boolean isSafetyHazard) {
        this.reporter = reporter;
        this.title = title;
        this.description = description;
        this.category = category;
        this.location = location;
        this.userReportedSeverity = userReportedSeverity;
        this.userReportedUrgency = userReportedUrgency;
        this.estimatedAffectedPeople = estimatedAffectedPeople;
        this.isSafetyHazard = isSafetyHazard;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public User getReporter() { return reporter; }
    public void setReporter(User reporter) { this.reporter = reporter; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }

    public Location getLocation() { return location; }
    public void setLocation(Location location) { this.location = location; }

    public int getUserReportedSeverity() { return userReportedSeverity; }
    public void setUserReportedSeverity(int userReportedSeverity) { this.userReportedSeverity = userReportedSeverity; }

    public int getUserReportedUrgency() { return userReportedUrgency; }
    public void setUserReportedUrgency(int userReportedUrgency) { this.userReportedUrgency = userReportedUrgency; }

    public int getEstimatedAffectedPeople() { return estimatedAffectedPeople; }
    public void setEstimatedAffectedPeople(int estimatedAffectedPeople) { this.estimatedAffectedPeople = estimatedAffectedPeople; }

    public boolean isSafetyHazard() { return isSafetyHazard; }
    public void setSafetyHazard(boolean safetyHazard) { isSafetyHazard = safetyHazard; }

    public ReportStatus getStatus() { return status; }
    public void setStatus(ReportStatus status) { this.status = status; }

    public String getFingerprint() { return fingerprint; }
    public void setFingerprint(String fingerprint) { this.fingerprint = fingerprint; }

    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Report report = (Report) o;
        return Objects.equals(id, report.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
