package com.smartcomplaint.engine.model.enums;

public enum DuplicateClassification {
    EXACT_DUPLICATE,       // Identical fingerprint or text
    NEAR_DUPLICATE,        // High text & location similarity (>=90%)
    SAME_INCIDENT,         // Describes same underlying issue
    RELATED_BUT_DISTINCT,  // Same area/category but distinct physical issue
    UNRELATED              // Distinct issue
}
