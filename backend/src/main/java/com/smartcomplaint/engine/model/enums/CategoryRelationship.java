package com.smartcomplaint.engine.model.enums;

public enum CategoryRelationship {
    EXACT_MATCH,       // Same category (100% score)
    RELATED_CATEGORY,  // Configured related category (75% score)
    UNRELATED_CATEGORY // Completely unrelated categories (0% score)
}
