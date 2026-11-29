package com.smartcomplaint.engine.model.entity;

import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
import com.smartcomplaint.engine.model.enums.DuplicateClassification;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "clustering_decisions", indexes = {
    @Index(name = "idx_clustering_decisions_report", columnList = "candidate_report_id"),
    @Index(name = "idx_clustering_decisions_incident", columnList = "candidate_incident_id"),
    @Index(name = "idx_clustering_decisions_decision", columnList = "decision"),
    @Index(name = "idx_clustering_decisions_created", columnList = "created_at")
})
public class ClusteringDecision {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "candidate_report_id", nullable = false)
    private Report candidateReport;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_incident_id")
    private Incident candidateIncident;

    @Column(name = "overall_confidence", nullable = false)
    private double overallConfidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ClusterDecisionType decision;

    @Enumerated(EnumType.STRING)
    @Column(name = "duplicate_classification", nullable = false, length = 30)
    private DuplicateClassification duplicateClassification;

    @Column(name = "spatial_score", nullable = false)
    private double spatialScore;

    @Column(name = "temporal_score", nullable = false)
    private double temporalScore;

    @Column(name = "category_score", nullable = false)
    private double categoryScore;

    @Column(name = "text_score", nullable = false)
    private double textScore;

    @Column(name = "context_score", nullable = false)
    private double contextScore;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "algorithm_version", nullable = false, length = 20)
    private String algorithmVersion = "1.0-CLUSTER";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public ClusteringDecision() {}

    public ClusteringDecision(Report candidateReport, Incident candidateIncident, double overallConfidence,
                              ClusterDecisionType decision, DuplicateClassification duplicateClassification,
                              double spatialScore, double temporalScore, double categoryScore,
                              double textScore, double contextScore, String explanation) {
        this.candidateReport = candidateReport;
        this.candidateIncident = candidateIncident;
        this.overallConfidence = overallConfidence;
        this.decision = decision;
        this.duplicateClassification = duplicateClassification;
        this.spatialScore = spatialScore;
        this.temporalScore = temporalScore;
        this.categoryScore = categoryScore;
        this.textScore = textScore;
        this.contextScore = contextScore;
        this.explanation = explanation;
        this.createdAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Report getCandidateReport() { return candidateReport; }
    public void setCandidateReport(Report candidateReport) { this.candidateReport = candidateReport; }

    public Incident getCandidateIncident() { return candidateIncident; }
    public void setCandidateIncident(Incident candidateIncident) { this.candidateIncident = candidateIncident; }

    public double getOverallConfidence() { return overallConfidence; }
    public void setOverallConfidence(double overallConfidence) { this.overallConfidence = overallConfidence; }

    public ClusterDecisionType getDecision() { return decision; }
    public void setDecision(ClusterDecisionType decision) { this.decision = decision; }

    public DuplicateClassification getDuplicateClassification() { return duplicateClassification; }
    public void setDuplicateClassification(DuplicateClassification duplicateClassification) { this.duplicateClassification = duplicateClassification; }

    public double getSpatialScore() { return spatialScore; }
    public void setSpatialScore(double spatialScore) { this.spatialScore = spatialScore; }

    public double getTemporalScore() { return temporalScore; }
    public void setTemporalScore(double temporalScore) { this.temporalScore = temporalScore; }

    public double getCategoryScore() { return categoryScore; }
    public void setCategoryScore(double categoryScore) { this.categoryScore = categoryScore; }

    public double getTextScore() { return textScore; }
    public void setTextScore(double textScore) { this.textScore = textScore; }

    public double getContextScore() { return contextScore; }
    public void setContextScore(double contextScore) { this.contextScore = contextScore; }

    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }

    public String getAlgorithmVersion() { return algorithmVersion; }
    public void setAlgorithmVersion(String algorithmVersion) { this.algorithmVersion = algorithmVersion; }

    public Instant getCreatedAt() { return createdAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ClusteringDecision that = (ClusteringDecision) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
