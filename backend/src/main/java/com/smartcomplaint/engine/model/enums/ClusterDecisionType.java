package com.smartcomplaint.engine.model.enums;

public enum ClusterDecisionType {
    MERGE,          // High confidence (>=70%), automatically attach report to Incident
    POSSIBLE_MATCH, // Medium confidence (40-69%), flag for Admin review, keep separate for now
    CREATE_NEW      // Low confidence (<40%), create new independent Master Incident
}
