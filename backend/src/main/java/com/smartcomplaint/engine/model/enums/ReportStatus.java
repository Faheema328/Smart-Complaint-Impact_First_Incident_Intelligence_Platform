package com.smartcomplaint.engine.model.enums;

public enum ReportStatus {
    SUBMITTED, // Newly created user report, awaiting clustering/assignment
    LINKED,    // Report associated with a master Incident
    DISMISSED  // Report flagged as invalid or duplicate spam
}
