package com.smartcomplaint.engine.dto.response;

public class SafetyAnalyticsResponse {
    private long safetyIncidentCount;
    private long activeSafetyIncidentCount;
    private long criticalSafetyCount;
    private long safetyAffectedPopulation;

    public SafetyAnalyticsResponse() {}

    public SafetyAnalyticsResponse(long safetyIncidentCount, long activeSafetyIncidentCount,
                                   long criticalSafetyCount, long safetyAffectedPopulation) {
        this.safetyIncidentCount = safetyIncidentCount;
        this.activeSafetyIncidentCount = activeSafetyIncidentCount;
        this.criticalSafetyCount = criticalSafetyCount;
        this.safetyAffectedPopulation = safetyAffectedPopulation;
    }

    public long getSafetyIncidentCount() { return safetyIncidentCount; }
    public void setSafetyIncidentCount(long safetyIncidentCount) { this.safetyIncidentCount = safetyIncidentCount; }

    public long getActiveSafetyIncidentCount() { return activeSafetyIncidentCount; }
    public void setActiveSafetyIncidentCount(long activeSafetyIncidentCount) { this.activeSafetyIncidentCount = activeSafetyIncidentCount; }

    public long getCriticalSafetyCount() { return criticalSafetyCount; }
    public void setCriticalSafetyCount(long criticalSafetyCount) { this.criticalSafetyCount = criticalSafetyCount; }

    public long getSafetyAffectedPopulation() { return safetyAffectedPopulation; }
    public void setSafetyAffectedPopulation(long safetyAffectedPopulation) { this.safetyAffectedPopulation = safetyAffectedPopulation; }
}
