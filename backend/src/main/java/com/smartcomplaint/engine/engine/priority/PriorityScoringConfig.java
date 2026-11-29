package com.smartcomplaint.engine.engine.priority;

/**
 * Centralized configuration constants for the Prioritization Scoring Engine.
 */
public final class PriorityScoringConfig {

    private PriorityScoringConfig() {}

    // Formula Component Weights (Sum = 1.0 / 100%)
    public static final double WEIGHT_SEVERITY = 0.25;
    public static final double WEIGHT_URGENCY = 0.20;
    public static final double WEIGHT_POPULATION = 0.20;
    public static final double WEIGHT_SAFETY = 0.20;
    public static final double WEIGHT_AGEING = 0.10;
    public static final double WEIGHT_CATEGORY = 0.05;

    // Thresholds for PriorityLevel Classification
    public static final double THRESHOLD_CRITICAL = 85.0;
    public static final double THRESHOLD_HIGH = 70.0;
    public static final double THRESHOLD_MEDIUM = 40.0;

    // Scoring Engine Version
    public static final String SCORING_VERSION = "2.0-DSA-ENGINE";
}
