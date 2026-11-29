package com.smartcomplaint.engine.dto.response;

public class ResolutionAnalyticsResponse {
    private long resolvedCount;
    private long closedCount;
    private Double averageResolutionTimeSeconds;
    private Double fastestResolutionTimeSeconds;
    private Double longestResolutionTimeSeconds;
    private Double averageClosureTimeSeconds;
    private boolean hasHistoricalData;

    public ResolutionAnalyticsResponse() {}

    public ResolutionAnalyticsResponse(long resolvedCount, long closedCount, Double averageResolutionTimeSeconds,
                                       Double fastestResolutionTimeSeconds, Double longestResolutionTimeSeconds,
                                       Double averageClosureTimeSeconds, boolean hasHistoricalData) {
        this.resolvedCount = resolvedCount;
        this.closedCount = closedCount;
        this.averageResolutionTimeSeconds = averageResolutionTimeSeconds;
        this.fastestResolutionTimeSeconds = fastestResolutionTimeSeconds;
        this.longestResolutionTimeSeconds = longestResolutionTimeSeconds;
        this.averageClosureTimeSeconds = averageClosureTimeSeconds;
        this.hasHistoricalData = hasHistoricalData;
    }

    public long getResolvedCount() { return resolvedCount; }
    public void setResolvedCount(long resolvedCount) { this.resolvedCount = resolvedCount; }

    public long getClosedCount() { return closedCount; }
    public void setClosedCount(long closedCount) { this.closedCount = closedCount; }

    public Double getAverageResolutionTimeSeconds() { return averageResolutionTimeSeconds; }
    public void setAverageResolutionTimeSeconds(Double averageResolutionTimeSeconds) { this.averageResolutionTimeSeconds = averageResolutionTimeSeconds; }

    public Double getFastestResolutionTimeSeconds() { return fastestResolutionTimeSeconds; }
    public void setFastestResolutionTimeSeconds(Double fastestResolutionTimeSeconds) { this.fastestResolutionTimeSeconds = fastestResolutionTimeSeconds; }

    public Double getLongestResolutionTimeSeconds() { return longestResolutionTimeSeconds; }
    public void setLongestResolutionTimeSeconds(Double longestResolutionTimeSeconds) { this.longestResolutionTimeSeconds = longestResolutionTimeSeconds; }

    public Double getAverageClosureTimeSeconds() { return averageClosureTimeSeconds; }
    public void setAverageClosureTimeSeconds(Double averageClosureTimeSeconds) { this.averageClosureTimeSeconds = averageClosureTimeSeconds; }

    public boolean isHasHistoricalData() { return hasHistoricalData; }
    public void setHasHistoricalData(boolean hasHistoricalData) { this.hasHistoricalData = hasHistoricalData; }
}
