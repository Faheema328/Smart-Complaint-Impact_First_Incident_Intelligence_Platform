package com.smartcomplaint.engine.dto.response;

public class StatusDistributionResponse {
    private long reportedCount;
    private long triagedCount;
    private long assignedCount;
    private long inProgressCount;
    private long resolvedCount;
    private long closedCount;

    public StatusDistributionResponse() {}

    public StatusDistributionResponse(long reportedCount, long triagedCount, long assignedCount,
                                      long inProgressCount, long resolvedCount, long closedCount) {
        this.reportedCount = reportedCount;
        this.triagedCount = triagedCount;
        this.assignedCount = assignedCount;
        this.inProgressCount = inProgressCount;
        this.resolvedCount = resolvedCount;
        this.closedCount = closedCount;
    }

    public long getReportedCount() { return reportedCount; }
    public void setReportedCount(long reportedCount) { this.reportedCount = reportedCount; }

    public long getTriagedCount() { return triagedCount; }
    public void setTriagedCount(long triagedCount) { this.triagedCount = triagedCount; }

    public long getAssignedCount() { return assignedCount; }
    public void setAssignedCount(long assignedCount) { this.assignedCount = assignedCount; }

    public long getInProgressCount() { return inProgressCount; }
    public void setInProgressCount(long inProgressCount) { this.inProgressCount = inProgressCount; }

    public long getResolvedCount() { return resolvedCount; }
    public void setResolvedCount(long resolvedCount) { this.resolvedCount = resolvedCount; }

    public long getClosedCount() { return closedCount; }
    public void setClosedCount(long closedCount) { this.closedCount = closedCount; }
}
