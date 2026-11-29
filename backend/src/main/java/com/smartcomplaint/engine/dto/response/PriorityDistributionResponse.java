package com.smartcomplaint.engine.dto.response;

public class PriorityDistributionResponse {
    private long criticalCount;
    private long highCount;
    private long mediumCount;
    private long lowCount;
    private double averagePriorityScore;
    private double maximumPriorityScore;
    private double minimumPriorityScore;

    public PriorityDistributionResponse() {}

    public PriorityDistributionResponse(long criticalCount, long highCount, long mediumCount, long lowCount,
                                        double averagePriorityScore, double maximumPriorityScore, double minimumPriorityScore) {
        this.criticalCount = criticalCount;
        this.highCount = highCount;
        this.mediumCount = mediumCount;
        this.lowCount = lowCount;
        this.averagePriorityScore = averagePriorityScore;
        this.maximumPriorityScore = maximumPriorityScore;
        this.minimumPriorityScore = minimumPriorityScore;
    }

    public long getCriticalCount() { return criticalCount; }
    public void setCriticalCount(long criticalCount) { this.criticalCount = criticalCount; }

    public long getHighCount() { return highCount; }
    public void setHighCount(long highCount) { this.highCount = highCount; }

    public long getMediumCount() { return mediumCount; }
    public void setMediumCount(long mediumCount) { this.mediumCount = mediumCount; }

    public long getLowCount() { return lowCount; }
    public void setLowCount(long lowCount) { this.lowCount = lowCount; }

    public double getAveragePriorityScore() { return averagePriorityScore; }
    public void setAveragePriorityScore(double averagePriorityScore) { this.averagePriorityScore = averagePriorityScore; }

    public double getMaximumPriorityScore() { return maximumPriorityScore; }
    public void setMaximumPriorityScore(double maximumPriorityScore) { this.maximumPriorityScore = maximumPriorityScore; }

    public double getMinimumPriorityScore() { return minimumPriorityScore; }
    public void setMinimumPriorityScore(double minimumPriorityScore) { this.minimumPriorityScore = minimumPriorityScore; }
}
