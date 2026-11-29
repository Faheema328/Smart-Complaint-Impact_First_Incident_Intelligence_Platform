package com.smartcomplaint.engine.engine.clustering;

import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

@Service
public class TemporalSimilarityService {

    public record TemporalSimilarityResult(
        double temporalScore,
        long elapsedMinutes,
        String explanation
    ) {}

    public TemporalSimilarityResult calculateTemporalSimilarity(Instant reportTime, Instant incidentTime) {
        if (reportTime == null || incidentTime == null) {
            return new TemporalSimilarityResult(0.0, 0, "Temporal similarity unknown (timestamp missing)");
        }

        long elapsedMinutes = Math.abs(Duration.between(reportTime, incidentTime).toMinutes());

        double score;
        if (elapsedMinutes <= 15) {
            score = 100.0;
        } else if (elapsedMinutes <= 60) {
            score = 85.0;
        } else if (elapsedMinutes <= 180) { // 3 hours
            score = 65.0;
        } else if (elapsedMinutes <= 360) { // 6 hours
            score = 40.0;
        } else {
            score = 10.0;
        }

        String explanation = String.format("✓ Reported %d minutes after incident onset", elapsedMinutes);
        return new TemporalSimilarityResult(score, elapsedMinutes, explanation);
    }
}
