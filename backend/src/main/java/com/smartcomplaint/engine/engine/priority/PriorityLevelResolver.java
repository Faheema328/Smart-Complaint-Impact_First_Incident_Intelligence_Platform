package com.smartcomplaint.engine.engine.priority;

import com.smartcomplaint.engine.model.enums.PriorityLevel;

/**
 * Resolves numerical priority scores into categorical PriorityLevels.
 */
public final class PriorityLevelResolver {

    private PriorityLevelResolver() {}

    public static PriorityLevel resolve(double score) {
        if (score >= PriorityScoringConfig.THRESHOLD_CRITICAL) {
            return PriorityLevel.CRITICAL;
        } else if (score >= PriorityScoringConfig.THRESHOLD_HIGH) {
            return PriorityLevel.HIGH;
        } else if (score >= PriorityScoringConfig.THRESHOLD_MEDIUM) {
            return PriorityLevel.MEDIUM;
        } else {
            return PriorityLevel.LOW;
        }
    }
}
