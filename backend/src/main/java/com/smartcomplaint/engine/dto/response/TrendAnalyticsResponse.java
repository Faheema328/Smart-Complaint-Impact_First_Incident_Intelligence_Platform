package com.smartcomplaint.engine.dto.response;

import java.util.List;

public class TrendAnalyticsResponse {
    private String timeframe;
    private boolean hasSufficientHistoricalData;
    private List<DailyTrendPoint> dailyPoints;

    public static class DailyTrendPoint {
        private String date;
        private long reportCount;
        private long incidentCount;
        private long resolvedCount;
        private long criticalCount;

        public DailyTrendPoint() {}

        public DailyTrendPoint(String date, long reportCount, long incidentCount, long resolvedCount, long criticalCount) {
            this.date = date;
            this.reportCount = reportCount;
            this.incidentCount = incidentCount;
            this.resolvedCount = resolvedCount;
            this.criticalCount = criticalCount;
        }

        public String getDate() { return date; }
        public void setDate(String date) { this.date = date; }

        public long getReportCount() { return reportCount; }
        public void setReportCount(long reportCount) { this.reportCount = reportCount; }

        public long getIncidentCount() { return incidentCount; }
        public void setIncidentCount(long incidentCount) { this.incidentCount = incidentCount; }

        public long getResolvedCount() { return resolvedCount; }
        public void setResolvedCount(long resolvedCount) { this.resolvedCount = resolvedCount; }

        public long getCriticalCount() { return criticalCount; }
        public void setCriticalCount(long criticalCount) { this.criticalCount = criticalCount; }
    }

    public TrendAnalyticsResponse() {}

    public TrendAnalyticsResponse(String timeframe, boolean hasSufficientHistoricalData, List<DailyTrendPoint> dailyPoints) {
        this.timeframe = timeframe;
        this.hasSufficientHistoricalData = hasSufficientHistoricalData;
        this.dailyPoints = dailyPoints;
    }

    public String getTimeframe() { return timeframe; }
    public void setTimeframe(String timeframe) { this.timeframe = timeframe; }

    public boolean isHasSufficientHistoricalData() { return hasSufficientHistoricalData; }
    public void setHasSufficientHistoricalData(boolean hasSufficientHistoricalData) { this.hasSufficientHistoricalData = hasSufficientHistoricalData; }

    public List<DailyTrendPoint> getDailyPoints() { return dailyPoints; }
    public void setDailyPoints(List<DailyTrendPoint> dailyPoints) { this.dailyPoints = dailyPoints; }
}
