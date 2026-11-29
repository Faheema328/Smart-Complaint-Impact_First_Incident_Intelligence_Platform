package com.smartcomplaint.engine.model.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "resolution_records", indexes = {
    @Index(name = "idx_resolution_incident_id", columnList = "incident_id", unique = true)
})
public class ResolutionRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id", nullable = false, unique = true)
    private Incident incident;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resolved_by_user_id", nullable = false)
    private User resolvedBy;

    @Column(name = "resolution_summary", nullable = false, columnDefinition = "TEXT")
    private String resolutionSummary;

    @Column(name = "root_cause", columnDefinition = "TEXT")
    private String rootCause;

    @Column(name = "proof_image_url", length = 255)
    private String proofImageUrl;

    @Column(name = "resolved_at", nullable = false)
    private Instant resolvedAt;

    public ResolutionRecord() {}

    public ResolutionRecord(Incident incident, User resolvedBy, String resolutionSummary, String rootCause, String proofImageUrl) {
        this.incident = incident;
        this.resolvedBy = resolvedBy;
        this.resolutionSummary = resolutionSummary;
        this.rootCause = rootCause;
        this.proofImageUrl = proofImageUrl;
        this.resolvedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.resolvedAt == null) this.resolvedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }

    public User getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(User resolvedBy) { this.resolvedBy = resolvedBy; }

    public String getResolutionSummary() { return resolutionSummary; }
    public void setResolutionSummary(String resolutionSummary) { this.resolutionSummary = resolutionSummary; }

    public String getRootCause() { return rootCause; }
    public void setRootCause(String rootCause) { this.rootCause = rootCause; }

    public String getProofImageUrl() { return proofImageUrl; }
    public void setProofImageUrl(String proofImageUrl) { this.proofImageUrl = proofImageUrl; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ResolutionRecord that = (ResolutionRecord) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
