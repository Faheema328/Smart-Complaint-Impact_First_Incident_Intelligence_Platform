package com.smartcomplaint.engine.model.enums;

public enum AssignmentStatus {
    PENDING,     // Work order assigned to technician
    ACCEPTED,    // Technician acknowledged work order
    IN_PROGRESS, // Technician on-site
    COMPLETED,   // Work complete
    REJECTED     // Reassigned due to capacity/skill match
}
