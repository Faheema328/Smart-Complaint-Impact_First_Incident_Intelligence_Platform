package com.smartcomplaint.engine.dto.response;

import java.util.UUID;

public class CategoryResponse {
    private UUID id;
    private String code;
    private String name;
    private String description;
    private double defaultSeverityWeight;

    public CategoryResponse() {}

    public CategoryResponse(UUID id, String code, String name, String description, double defaultSeverityWeight) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.description = description;
        this.defaultSeverityWeight = defaultSeverityWeight;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public double getDefaultSeverityWeight() { return defaultSeverityWeight; }
    public void setDefaultSeverityWeight(double defaultSeverityWeight) { this.defaultSeverityWeight = defaultSeverityWeight; }
}
