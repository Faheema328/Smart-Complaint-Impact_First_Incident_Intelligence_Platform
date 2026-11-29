package com.smartcomplaint.engine.dto.response;

public class AnalyticsOverviewResponse {
    private long totalIncidents;
    private long activeIncidents;
    private long resolvedIncidents;
    private long closedIncidents;
    private long criticalIncidents;
    private long highPriorityIncidents;
    private long safetyIncidents;
    private long totalReports;
    private long duplicateReports;
    private double averageReportsPerIncident;
    private long totalAffectedPopulation;

    public AnalyticsOverviewResponse() {}

    public AnalyticsOverviewResponse(long totalIncidents, long activeIncidents, long resolvedIncidents,
                                    long closedIncidents, long criticalIncidents, long highPriorityIncidents,
                                    long safetyIncidents, long totalReports, long duplicateReports,
                                    double averageReportsPerIncident, long totalAffectedPopulation) {
        this.totalIncidents = totalIncidents;
        this.activeIncidents = activeIncidents;
        this.resolvedIncidents = resolvedIncidents;
        this.closedIncidents = closedIncidents;
        this.criticalIncidents = criticalIncidents;
        this.highPriorityIncidents = highPriorityIncidents;
        this.safetyIncidents = safetyIncidents;
        this.totalReports = totalReports;
        this.duplicateReports = duplicateReports;
        this.averageReportsPerIncident = averageReportsPerIncident;
        this.totalAffectedPopulation = totalAffectedPopulation;
    }

    public long getTotalIncidents() { return totalIncidents; }
    public void setTotalIncidents(long totalIncidents) { this.totalIncidents = totalIncidents; }

    public long getActiveIncidents() { return activeIncidents; }
    public void setActiveIncidents(long activeIncidents) { this.activeIncidents = activeIncidents; }

    public long getResolvedIncidents() { return resolvedIncidents; }
    public void setResolvedIncidents(long resolvedIncidents) { this.resolvedIncidents = resolvedIncidents; }

    public long getClosedIncidents() { return closedIncidents; }
    public void setClosedIncidents(long closedIncidents) { this.closedIncidents = closedIncidents; }

    public long getCriticalIncidents() { return criticalIncidents; }
    public void setCriticalIncidents(long criticalIncidents) { this.criticalIncidents = criticalIncidents; }

    public long getHighPriorityIncidents() { return highPriorityIncidents; }
    public void setHighPriorityIncidents(long highPriorityIncidents) { this.highPriorityIncidents = highPriorityIncidents; }

    public long getSafetyIncidents() { return safetyIncidents; }
    public void setSafetyIncidents(long safetyIncidents) { this.safetyIncidents = safetyIncidents; }

    public long getTotalReports() { return totalReports; }
    public void setTotalReports(long totalReports) { this.totalReports = totalReports; }

    public long getDuplicateReports() { return duplicateReports; }
    public void setDuplicateReports(long duplicateReports) { this.duplicateReports = duplicateReports; }

    public double getAverageReportsPerIncident() { return averageReportsPerIncident; }
    public void setAverageReportsPerIncident(double averageReportsPerIncident) { this.averageReportsPerIncident = averageReportsPerIncident; }

    public long getTotalAffectedPopulation() { return totalAffectedPopulation; }
    public void setTotalAffectedPopulation(long totalAffectedPopulation) { this.totalAffectedPopulation = totalAffectedPopulation; }
}
