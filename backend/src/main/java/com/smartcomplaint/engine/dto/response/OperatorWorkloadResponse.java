package com.smartcomplaint.engine.dto.response;

import java.util.List;

public class OperatorWorkloadResponse {
    private UserSummaryResponse operator;
    private int myAssignedIncidentsCount;
    private int criticalHighCount;
    private int inProgressCount;
    private int awaitingActionCount;
    private int recentlyResolvedCount;
    private List<IncidentSummaryResponse> assignedIncidents;

    public OperatorWorkloadResponse() {}

    public OperatorWorkloadResponse(UserSummaryResponse operator, int myAssignedIncidentsCount, int criticalHighCount,
                                    int inProgressCount, int awaitingActionCount, int recentlyResolvedCount,
                                    List<IncidentSummaryResponse> assignedIncidents) {
        this.operator = operator;
        this.myAssignedIncidentsCount = myAssignedIncidentsCount;
        this.criticalHighCount = criticalHighCount;
        this.inProgressCount = inProgressCount;
        this.awaitingActionCount = awaitingActionCount;
        this.recentlyResolvedCount = recentlyResolvedCount;
        this.assignedIncidents = assignedIncidents;
    }

    public UserSummaryResponse getOperator() { return operator; }
    public void setOperator(UserSummaryResponse operator) { this.operator = operator; }

    public int getMyAssignedIncidentsCount() { return myAssignedIncidentsCount; }
    public void setMyAssignedIncidentsCount(int myAssignedIncidentsCount) { this.myAssignedIncidentsCount = myAssignedIncidentsCount; }

    public int getCriticalHighCount() { return criticalHighCount; }
    public void setCriticalHighCount(int criticalHighCount) { this.criticalHighCount = criticalHighCount; }

    public int getInProgressCount() { return inProgressCount; }
    public void setInProgressCount(int inProgressCount) { this.inProgressCount = inProgressCount; }

    public int getAwaitingActionCount() { return awaitingActionCount; }
    public void setAwaitingActionCount(int awaitingActionCount) { this.awaitingActionCount = awaitingActionCount; }

    public int getRecentlyResolvedCount() { return recentlyResolvedCount; }
    public void setRecentlyResolvedCount(int recentlyResolvedCount) { this.recentlyResolvedCount = recentlyResolvedCount; }

    public List<IncidentSummaryResponse> getAssignedIncidents() { return assignedIncidents; }
    public void setAssignedIncidents(List<IncidentSummaryResponse> assignedIncidents) { this.assignedIncidents = assignedIncidents; }
}
