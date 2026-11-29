package com.smartcomplaint.engine.dto.response;

import java.util.List;

public class ImpactRippleResponse {
    private ReportResponse report;
    private IncidentSummaryResponse incident;
    private ClusteringDecisionResponse clustering;
    private PriorityBreakdownResponse priority;
    private QueuePositionResponse queue;
    private List<String> processingStages;

    public ImpactRippleResponse() {}

    public ImpactRippleResponse(ReportResponse report, IncidentSummaryResponse incident,
                                ClusteringDecisionResponse clustering, PriorityBreakdownResponse priority,
                                QueuePositionResponse queue, List<String> processingStages) {
        this.report = report;
        this.incident = incident;
        this.clustering = clustering;
        this.priority = priority;
        this.queue = queue;
        this.processingStages = processingStages;
    }

    public ReportResponse getReport() { return report; }
    public void setReport(ReportResponse report) { this.report = report; }

    public IncidentSummaryResponse getIncident() { return incident; }
    public void setIncident(IncidentSummaryResponse incident) { this.incident = incident; }

    public ClusteringDecisionResponse getClustering() { return clustering; }
    public void setClustering(ClusteringDecisionResponse clustering) { this.clustering = clustering; }

    public PriorityBreakdownResponse getPriority() { return priority; }
    public void setPriority(PriorityBreakdownResponse priority) { this.priority = priority; }

    public QueuePositionResponse getQueue() { return queue; }
    public void setQueue(QueuePositionResponse queue) { this.queue = queue; }

    public List<String> getProcessingStages() { return processingStages; }
    public void setProcessingStages(List<String> processingStages) { this.processingStages = processingStages; }
}
