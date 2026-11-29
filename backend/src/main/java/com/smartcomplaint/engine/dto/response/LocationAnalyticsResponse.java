package com.smartcomplaint.engine.dto.response;

import java.util.UUID;

public class LocationAnalyticsResponse {
    private UUID locationId;
    private String locationCode;
    private String locationName;
    private String building;
    private long incidentCount;
    private long activeIncidentCount;
    private long criticalIncidentCount;
    private long totalAffectedPopulation;

    public LocationAnalyticsResponse() {}

    public LocationAnalyticsResponse(UUID locationId, String locationCode, String locationName, String building,
                                     long incidentCount, long activeIncidentCount, long criticalIncidentCount,
                                     long totalAffectedPopulation) {
        this.locationId = locationId;
        this.locationCode = locationCode;
        this.locationName = locationName;
        this.building = building;
        this.incidentCount = incidentCount;
        this.activeIncidentCount = activeIncidentCount;
        this.criticalIncidentCount = criticalIncidentCount;
        this.totalAffectedPopulation = totalAffectedPopulation;
    }

    public UUID getLocationId() { return locationId; }
    public void setLocationId(UUID locationId) { this.locationId = locationId; }

    public String getLocationCode() { return locationCode; }
    public void setLocationCode(String locationCode) { this.locationCode = locationCode; }

    public String getLocationName() { return locationName; }
    public void setLocationName(String locationName) { this.locationName = locationName; }

    public String getBuilding() { return building; }
    public void setBuilding(String building) { this.building = building; }

    public long getIncidentCount() { return incidentCount; }
    public void setIncidentCount(long incidentCount) { this.incidentCount = incidentCount; }

    public long getActiveIncidentCount() { return activeIncidentCount; }
    public void setActiveIncidentCount(long activeIncidentCount) { this.activeIncidentCount = activeIncidentCount; }

    public long getCriticalIncidentCount() { return criticalIncidentCount; }
    public void setCriticalIncidentCount(long criticalIncidentCount) { this.criticalIncidentCount = criticalIncidentCount; }

    public long getTotalAffectedPopulation() { return totalAffectedPopulation; }
    public void setTotalAffectedPopulation(long totalAffectedPopulation) { this.totalAffectedPopulation = totalAffectedPopulation; }
}
