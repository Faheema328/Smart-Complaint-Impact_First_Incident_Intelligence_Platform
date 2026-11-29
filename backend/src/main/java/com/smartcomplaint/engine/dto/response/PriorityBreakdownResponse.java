package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.PriorityLevel;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public class PriorityBreakdownResponse {
    private UUID incidentId;
    private double finalScore;
    private PriorityLevel priorityLevel;
    private double severityScore;
    private double urgencyScore;
    private double populationScore;
    private double safetyScore;
    private double ageingScore;
    private double categoryScore;
    private Map<String, Double> components;
    private Instant evaluatedAt;
    private String algorithmVersion;

    public PriorityBreakdownResponse() {}

    public PriorityBreakdownResponse(UUID incidentId, double finalScore, PriorityLevel priorityLevel,
                                     double severityScore, double urgencyScore, double populationScore,
                                     double safetyScore, double ageingScore, double categoryScore,
                                     Map<String, Double> components, Instant evaluatedAt, String algorithmVersion) {
        this.incidentId = incidentId;
        this.finalScore = finalScore;
        this.priorityLevel = priorityLevel;
        this.severityScore = severityScore;
        this.urgencyScore = urgencyScore;
        this.populationScore = populationScore;
        this.safetyScore = safetyScore;
        this.ageingScore = ageingScore;
        this.categoryScore = categoryScore;
        this.components = components;
        this.evaluatedAt = evaluatedAt;
        this.algorithmVersion = algorithmVersion;
    }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public double getFinalScore() { return finalScore; }
    public void setFinalScore(double finalScore) { this.finalScore = finalScore; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public double getSeverityScore() { return severityScore; }
    public void setSeverityScore(double severityScore) { this.severityScore = severityScore; }

    public double getUrgencyScore() { return urgencyScore; }
    public void setUrgencyScore(double urgencyScore) { this.urgencyScore = urgencyScore; }

    public double getPopulationScore() { return populationScore; }
    public void setPopulationScore(double populationScore) { this.populationScore = populationScore; }

    public double getSafetyScore() { return safetyScore; }
    public void setSafetyScore(double safetyScore) { this.safetyScore = safetyScore; }

    public double getAgeingScore() { return ageingScore; }
    public void setAgeingScore(double ageingScore) { this.ageingScore = ageingScore; }

    public double getCategoryScore() { return categoryScore; }
    public void setCategoryScore(double categoryScore) { this.categoryScore = categoryScore; }

    public Map<String, Double> getComponents() { return components; }
    public void setComponents(Map<String, Double> components) { this.components = components; }

    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }

    public String getAlgorithmVersion() { return algorithmVersion; }
    public void setAlgorithmVersion(String algorithmVersion) { this.algorithmVersion = algorithmVersion; }
}
