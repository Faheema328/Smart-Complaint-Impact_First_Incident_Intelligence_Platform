package com.smartcomplaint.engine.dto.response;

public class ClusteringAnalyticsResponse {
    private long totalReports;
    private long mergedReports;
    private long possibleMatches;
    private long newIncidents;
    private double mergeRate;
    private double possibleMatchRate;

    public ClusteringAnalyticsResponse() {}

    public ClusteringAnalyticsResponse(long totalReports, long mergedReports, long possibleMatches,
                                       long newIncidents, double mergeRate, double possibleMatchRate) {
        this.totalReports = totalReports;
        this.mergedReports = mergedReports;
        this.possibleMatches = possibleMatches;
        this.newIncidents = newIncidents;
        this.mergeRate = mergeRate;
        this.possibleMatchRate = possibleMatchRate;
    }

    public long getTotalReports() { return totalReports; }
    public void setTotalReports(long totalReports) { this.totalReports = totalReports; }

    public long getMergedReports() { return mergedReports; }
    public void setMergedReports(long mergedReports) { this.mergedReports = mergedReports; }

    public long getPossibleMatches() { return possibleMatches; }
    public void setPossibleMatches(long possibleMatches) { this.possibleMatches = possibleMatches; }

    public long getNewIncidents() { return newIncidents; }
    public void setNewIncidents(long newIncidents) { this.newIncidents = newIncidents; }

    public double getMergeRate() { return mergeRate; }
    public void setMergeRate(double mergeRate) { this.mergeRate = mergeRate; }

    public double getPossibleMatchRate() { return possibleMatchRate; }
    public void setPossibleMatchRate(double possibleMatchRate) { this.possibleMatchRate = possibleMatchRate; }
}
