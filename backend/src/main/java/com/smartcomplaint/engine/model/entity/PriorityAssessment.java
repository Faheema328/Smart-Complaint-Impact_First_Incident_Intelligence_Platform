package com.smartcomplaint.engine.model.entity;

import com.smartcomplaint.engine.model.enums.PriorityLevel;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "priority_assessments", indexes = {
    @Index(name = "idx_assessments_incident_id", columnList = "incident_id"),
    @Index(name = "idx_assessments_evaluated_at", columnList = "evaluated_at")
})
public class PriorityAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "incident_id", nullable = false)
    private Incident incident;

    @Column(name = "overall_score", nullable = false)
    private double overallScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority_level", nullable = false, length = 20)
    private PriorityLevel priorityLevel;

    @Column(name = "severity_component", nullable = false)
    private double severityComponent;

    @Column(name = "urgency_component", nullable = false)
    private double urgencyComponent;

    @Column(name = "population_component", nullable = false)
    private double populationComponent;

    @Column(name = "safety_component", nullable = false)
    private double safetyComponent;

    @Column(name = "ageing_component", nullable = false)
    private double ageingComponent;

    @Column(name = "category_component", nullable = false)
    private double categoryComponent;

    @Column(name = "safety_adjustment", nullable = false)
    private double safetyAdjustment = 0.0;

    @Column(name = "calculation_version", nullable = false, length = 20)
    private String calculationVersion = "2.0";

    @Column(name = "evaluated_at", nullable = false)
    private Instant evaluatedAt;

    public PriorityAssessment() {}

    public PriorityAssessment(Incident incident, double overallScore, PriorityLevel priorityLevel,
                              double severityComponent, double urgencyComponent, double populationComponent,
                              double safetyComponent, double ageingComponent, double categoryComponent, double safetyAdjustment) {
        this.incident = incident;
        this.overallScore = overallScore;
        this.priorityLevel = priorityLevel;
        this.severityComponent = severityComponent;
        this.urgencyComponent = urgencyComponent;
        this.populationComponent = populationComponent;
        this.safetyComponent = safetyComponent;
        this.ageingComponent = ageingComponent;
        this.categoryComponent = categoryComponent;
        this.safetyAdjustment = safetyAdjustment;
        this.evaluatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.evaluatedAt == null) this.evaluatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Incident getIncident() { return incident; }
    public void setIncident(Incident incident) { this.incident = incident; }

    public double getOverallScore() { return overallScore; }
    public void setOverallScore(double overallScore) { this.overallScore = overallScore; }

    public PriorityLevel getPriorityLevel() { return priorityLevel; }
    public void setPriorityLevel(PriorityLevel priorityLevel) { this.priorityLevel = priorityLevel; }

    public double getSeverityComponent() { return severityComponent; }
    public void setSeverityComponent(double severityComponent) { this.severityComponent = severityComponent; }

    public double getUrgencyComponent() { return urgencyComponent; }
    public void setUrgencyComponent(double urgencyComponent) { this.urgencyComponent = urgencyComponent; }

    public double getPopulationComponent() { return populationComponent; }
    public void setPopulationComponent(double populationComponent) { this.populationComponent = populationComponent; }

    public double getSafetyComponent() { return safetyComponent; }
    public void setSafetyComponent(double safetyComponent) { this.safetyComponent = safetyComponent; }

    public double getAgeingComponent() { return ageingComponent; }
    public void setAgeingComponent(double ageingComponent) { this.ageingComponent = ageingComponent; }

    public double getCategoryComponent() { return categoryComponent; }
    public void setCategoryComponent(double categoryComponent) { this.categoryComponent = categoryComponent; }

    public double getSafetyAdjustment() { return safetyAdjustment; }
    public void setSafetyAdjustment(double safetyAdjustment) { this.safetyAdjustment = safetyAdjustment; }

    public String getCalculationVersion() { return calculationVersion; }
    public void setCalculationVersion(String calculationVersion) { this.calculationVersion = calculationVersion; }

    public Instant getEvaluatedAt() { return evaluatedAt; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        PriorityAssessment that = (PriorityAssessment) o;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id);
    }
}
