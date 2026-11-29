package com.smartcomplaint.engine.dto.response;

public class OperatorAnalyticsResponse {
    private UserSummaryResponse operator;
    private long assignedIncidentCount;
    private long inProgressCount;
    private long resolvedCount;
    private long criticalHighCount;

    public OperatorAnalyticsResponse() {}

    public OperatorAnalyticsResponse(UserSummaryResponse operator, long assignedIncidentCount, long inProgressCount,
                                     long resolvedCount, long criticalHighCount) {
        this.operator = operator;
        this.assignedIncidentCount = assignedIncidentCount;
        this.inProgressCount = inProgressCount;
        this.resolvedCount = resolvedCount;
        this.criticalHighCount = criticalHighCount;
    }

    public UserSummaryResponse getOperator() { return operator; }
    public void setOperator(UserSummaryResponse operator) { this.operator = operator; }

    public long getAssignedIncidentCount() { return assignedIncidentCount; }
    public void setAssignedIncidentCount(long assignedIncidentCount) { this.assignedIncidentCount = assignedIncidentCount; }

    public long getInProgressCount() { return inProgressCount; }
    public void setInProgressCount(long inProgressCount) { this.inProgressCount = inProgressCount; }

    public long getResolvedCount() { return resolvedCount; }
    public void setResolvedCount(long resolvedCount) { this.resolvedCount = resolvedCount; }

    public long getCriticalHighCount() { return criticalHighCount; }
    public void setCriticalHighCount(long criticalHighCount) { this.criticalHighCount = criticalHighCount; }
}
