package com.smartcomplaint.engine.engine.clustering;

import com.smartcomplaint.engine.model.enums.ClusterDecisionType;
import com.smartcomplaint.engine.model.enums.DuplicateClassification;

import java.util.Collections;
import java.util.List;

public record SimilarityResult(
    double overallConfidence,
    ClusterDecisionType decision,
    DuplicateClassification duplicateClassification,
    double spatialScore,
    double temporalScore,
    double categoryScore,
    double textScore,
    double contextScore,
    List<String> reasons,
    String explanationSummary
) {
    public SimilarityResult {
        reasons = Collections.unmodifiableList(reasons);
    }
}
