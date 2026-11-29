package com.smartcomplaint.engine.dto.response;

import java.util.UUID;

public class LocationResponse {
    private UUID id;
    private String code;
    private String name;
    private String building;
    private String block;
    private String floor;

    public LocationResponse() {}

    public LocationResponse(UUID id, String code, String name, String building, String block, String floor) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.building = building;
        this.block = block;
        this.floor = floor;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getBuilding() { return building; }
    public void setBuilding(String building) { this.building = building; }

    public String getBlock() { return block; }
    public void setBlock(String block) { this.block = block; }

    public String getFloor() { return floor; }
    public void setFloor(String floor) { this.floor = floor; }
}
