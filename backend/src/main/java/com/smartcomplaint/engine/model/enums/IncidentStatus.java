package com.smartcomplaint.engine.model.enums;

public enum IncidentStatus {
    REPORTED,    // Initial master incident created
    TRIAGED,     // Priority assessed and heap position verified
    ASSIGNED,    // Assigned to a field technician / resolver
    IN_PROGRESS, // Technician actively resolving issue
    RESOLVED,    // Issue fixed, resolution evidence submitted
    CLOSED       // Confirmed closed by reporter or admin
}
