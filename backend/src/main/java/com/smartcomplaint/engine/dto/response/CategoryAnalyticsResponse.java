package com.smartcomplaint.engine.dto.response;

import java.util.UUID;

public class CategoryAnalyticsResponse {
    private UUID categoryId;
    private String categoryCode;
    private String categoryName;
    private long incidentCount;
    private long reportCount;
    private long affectedPopulation;
    private long criticalCount;
    private long highCount;

    public CategoryAnalyticsResponse() {}

    public CategoryAnalyticsResponse(UUID categoryId, String categoryCode, String categoryName,
                                     long incidentCount, long reportCount, long affectedPopulation,
                                     long criticalCount, long highCount) {
        this.categoryId = categoryId;
        this.categoryCode = categoryCode;
        this.categoryName = categoryName;
        this.incidentCount = incidentCount;
        this.reportCount = reportCount;
        this.affectedPopulation = affectedPopulation;
        this.criticalCount = criticalCount;
        this.highCount = highCount;
    }

    public UUID getCategoryId() { return categoryId; }
    public void setCategoryId(UUID categoryId) { this.categoryId = categoryId; }

    public String getCategoryCode() { return categoryCode; }
    public void setCategoryCode(String categoryCode) { this.categoryCode = categoryCode; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public long getIncidentCount() { return incidentCount; }
    public void setIncidentCount(long incidentCount) { this.incidentCount = incidentCount; }

    public long getReportCount() { return reportCount; }
    public void setReportCount(long reportCount) { this.reportCount = reportCount; }

    public long getAffectedPopulation() { return affectedPopulation; }
    public void setAffectedPopulation(long affectedPopulation) { this.affectedPopulation = affectedPopulation; }

    public long getCriticalCount() { return criticalCount; }
    public void setCriticalCount(long criticalCount) { this.criticalCount = criticalCount; }

    public long getHighCount() { return highCount; }
    public void setHighCount(long highCount) { this.highCount = highCount; }
}
