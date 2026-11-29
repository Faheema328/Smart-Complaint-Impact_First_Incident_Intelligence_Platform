package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
import com.smartcomplaint.engine.model.enums.DuplicateClassification;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public class ClusteringDecisionResponse {
    private UUID id;
    private UUID candidateReportId;
    private UUID candidateIncidentId;
    private double overallConfidence;
    private ClusterDecisionType decision;
    private DuplicateClassification duplicateClassification;
    private double spatialScore;
    private double temporalScore;
    private double categoryScore;
    private double textScore;
    private double contextScore;
    private Map<String, Double> signals;
    private String explanation;
    private String algorithmVersion;
    private Instant createdAt;

    public ClusteringDecisionResponse() {}

    public ClusteringDecisionResponse(UUID id, UUID candidateReportId, UUID candidateIncidentId,
                                      double overallConfidence, ClusterDecisionType decision,
                                      DuplicateClassification duplicateClassification, double spatialScore,
                                      double temporalScore, double categoryScore, double textScore,
                                      double contextScore, Map<String, Double> signals, String explanation,
                                      String algorithmVersion, Instant createdAt) {
        this.id = id;
        this.candidateReportId = candidateReportId;
        this.candidateIncidentId = candidateIncidentId;
        this.overallConfidence = overallConfidence;
        this.decision = decision;
        this.duplicateClassification = duplicateClassification;
        this.spatialScore = spatialScore;
        this.temporalScore = temporalScore;
        this.categoryScore = categoryScore;
        this.textScore = textScore;
        this.contextScore = contextScore;
        this.signals = signals;
        this.explanation = explanation;
        this.algorithmVersion = algorithmVersion;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getCandidateReportId() { return candidateReportId; }
    public void setCandidateReportId(UUID candidateReportId) { this.candidateReportId = candidateReportId; }

    public UUID getCandidateIncidentId() { return candidateIncidentId; }
    public void setCandidateIncidentId(UUID candidateIncidentId) { this.candidateIncidentId = candidateIncidentId; }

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

    public Map<String, Double> getSignals() { return signals; }
    public void setSignals(Map<String, Double> signals) { this.signals = signals; }

    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }

    public String getAlgorithmVersion() { return algorithmVersion; }
    public void setAlgorithmVersion(String algorithmVersion) { this.algorithmVersion = algorithmVersion; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
