package com.smartcomplaint.engine.dto.response;

import java.util.List;

public class IncidentDetailResponse {
    private IncidentSummaryResponse incident;
    private List<ReportResponse> reports;
    private PriorityBreakdownResponse currentPriority;
    private ClusteringDecisionResponse latestClusteringDecision;
    private List<PriorityBreakdownResponse> priorityHistory;
    private List<AssignmentResponse> assignments;
    private List<StatusHistoryResponse> statusHistory;
    private ResolutionRecordResponse resolutionRecord;
    private List<AuditLogResponse> auditLogs;

    public IncidentDetailResponse() {}

    public IncidentDetailResponse(IncidentSummaryResponse incident, List<ReportResponse> reports,
                                  PriorityBreakdownResponse currentPriority,
                                  ClusteringDecisionResponse latestClusteringDecision,
                                  List<PriorityBreakdownResponse> priorityHistory) {
        this.incident = incident;
        this.reports = reports;
        this.currentPriority = currentPriority;
        this.latestClusteringDecision = latestClusteringDecision;
        this.priorityHistory = priorityHistory;
    }

    public IncidentSummaryResponse getIncident() { return incident; }
    public void setIncident(IncidentSummaryResponse incident) { this.incident = incident; }

    public List<ReportResponse> getReports() { return reports; }
    public void setReports(List<ReportResponse> reports) { this.reports = reports; }

    public PriorityBreakdownResponse getCurrentPriority() { return currentPriority; }
    public void setCurrentPriority(PriorityBreakdownResponse currentPriority) { this.currentPriority = currentPriority; }

    public ClusteringDecisionResponse getLatestClusteringDecision() { return latestClusteringDecision; }
    public void setLatestClusteringDecision(ClusteringDecisionResponse latestClusteringDecision) { this.latestClusteringDecision = latestClusteringDecision; }

    public List<PriorityBreakdownResponse> getPriorityHistory() { return priorityHistory; }
    public void setPriorityHistory(List<PriorityBreakdownResponse> priorityHistory) { this.priorityHistory = priorityHistory; }

    public List<AssignmentResponse> getAssignments() { return assignments; }
    public void setAssignments(List<AssignmentResponse> assignments) { this.assignments = assignments; }

    public List<StatusHistoryResponse> getStatusHistory() { return statusHistory; }
    public void setStatusHistory(List<StatusHistoryResponse> statusHistory) { this.statusHistory = statusHistory; }

    public ResolutionRecordResponse getResolutionRecord() { return resolutionRecord; }
    public void setResolutionRecord(ResolutionRecordResponse resolutionRecord) { this.resolutionRecord = resolutionRecord; }

    public List<AuditLogResponse> getAuditLogs() { return auditLogs; }
    public void setAuditLogs(List<AuditLogResponse> auditLogs) { this.auditLogs = auditLogs; }
}

