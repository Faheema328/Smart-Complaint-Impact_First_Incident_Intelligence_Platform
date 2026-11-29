package com.smartcomplaint.engine;

import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.engine.priority.PriorityScoringEngine;
import com.smartcomplaint.engine.exception.InvalidPriorityContextException;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PriorityScoringEngineTests {

    private PriorityScoringEngine engine;
    private Instant fixedNow;

    @BeforeEach
    void setUp() {
        fixedNow = Instant.parse("2026-09-28T12:00:00Z");
        Clock fixedClock = Clock.fixed(fixedNow, ZoneOffset.UTC);
        engine = new PriorityScoringEngine(fixedClock);
    }

    @Test
    @DisplayName("1. Basic Priority Scoring Test — High Severity & Hazard calculates deterministic score")
    void testBasicScoring() {
        UUID id = UUID.randomUUID();
        IncidentPriorityContext context = new IncidentPriorityContext(
            id, 9, 10, 50, true, 1.5, fixedNow
        );

        PriorityScore score = engine.calculateScore(context, fixedNow);

        // 0.25*90 + 0.20*100 + 0.20*(20*log10(51)) + 0.20*100 + 0.10*0 + 0.05*30 = 70.8
        assertThat(score.getFinalScore()).isEqualTo(70.8);
        assertThat(score.getPriorityLevel()).isEqualTo(PriorityLevel.HIGH);
        assertThat(score.getSeverityScore()).isEqualTo(90.0);
        assertThat(score.getUrgencyScore()).isEqualTo(100.0);
        assertThat(score.getSafetyScore()).isEqualTo(100.0);
        assertThat(score.getScoringVersion()).contains("2.0");
    }

    @Test
    @DisplayName("2. Score Boundary Test — Scores remain clamped within [0.0, 100.0]")
    void testScoreBoundaries() {
        UUID id = UUID.randomUUID();
        // Lowest possible values
        IncidentPriorityContext minContext = new IncidentPriorityContext(id, 1, 1, 0, false, 0.1, fixedNow);
        PriorityScore minScore = engine.calculateScore(minContext, fixedNow);
        assertThat(minScore.getFinalScore()).isGreaterThanOrEqualTo(0.0);

        // Max possible values
        IncidentPriorityContext maxContext = new IncidentPriorityContext(id, 10, 10, 100000, true, 5.0, fixedNow);
        PriorityScore maxScore = engine.calculateScore(maxContext, fixedNow.plusSeconds(86400 * 30));
        assertThat(maxScore.getFinalScore()).isLessThanOrEqualTo(100.0);
    }

    @Test
    @DisplayName("3. Population Logarithmic Scoring Test — 20 * log10(P + 1) prevents mass manipulation")
    void testPopulationLogarithmicScoring() {
        UUID id = UUID.randomUUID();
        // 0 affected -> 0 pts
        IncidentPriorityContext c0 = new IncidentPriorityContext(id, 5, 5, 0, false, 1.0, fixedNow);
        PriorityScore s0 = engine.calculateScore(c0, fixedNow);
        assertThat(s0.getPopulationScore()).isEqualTo(0.0);

        // 9 affected -> 20 * log10(10) = 20 pts
        IncidentPriorityContext c9 = new IncidentPriorityContext(id, 5, 5, 9, false, 1.0, fixedNow);
        PriorityScore s9 = engine.calculateScore(c9, fixedNow);
        assertThat(s9.getPopulationScore()).isEqualTo(20.0);

        // 99 affected -> 20 * log10(100) = 40 pts
        IncidentPriorityContext c99 = new IncidentPriorityContext(id, 5, 5, 99, false, 1.0, fixedNow);
        PriorityScore s99 = engine.calculateScore(c99, fixedNow);
        assertThat(s99.getPopulationScore()).isEqualTo(40.0);

        // 999 affected -> 20 * log10(1000) = 60 pts
        IncidentPriorityContext c999 = new IncidentPriorityContext(id, 5, 5, 999, false, 1.0, fixedNow);
        PriorityScore s999 = engine.calculateScore(c999, fixedNow);
        assertThat(s999.getPopulationScore()).isEqualTo(60.0);
    }

    @Test
    @DisplayName("4. Safety Hazard Test — Direct hazard flag adds 100.0 safety sub-score")
    void testSafetyHazardFlag() {
        UUID id = UUID.randomUUID();
        IncidentPriorityContext hazardCtx = new IncidentPriorityContext(id, 5, 5, 10, true, 1.0, fixedNow);
        IncidentPriorityContext normalCtx = new IncidentPriorityContext(id, 5, 5, 10, false, 1.0, fixedNow);

        PriorityScore hazardScore = engine.calculateScore(hazardCtx, fixedNow);
        PriorityScore normalScore = engine.calculateScore(normalCtx, fixedNow);

        assertThat(hazardScore.getSafetyScore()).isEqualTo(100.0);
        assertThat(normalScore.getSafetyScore()).isEqualTo(0.0);
        assertThat(hazardScore.getFinalScore()).isGreaterThan(normalScore.getFinalScore());
    }

    @Test
    @DisplayName("5. Anti-Starvation Ageing Test — Time progression increases ageing sub-score deterministically")
    void testAgeingSubScore() {
        UUID id = UUID.randomUUID();
        Instant createdAt = fixedNow.minusSeconds(86400 * 2); // 48 hours ago

        IncidentPriorityContext ctx = new IncidentPriorityContext(id, 5, 5, 10, false, 1.0, createdAt);
        
        PriorityScore scoreAfter48h = engine.calculateScore(ctx, fixedNow);
        
        // 48 hours -> (48 / 24) * 25.0 = 50.0 pts
        assertThat(scoreAfter48h.getAgeingScore()).isEqualTo(50.0);
    }

    @Test
    @DisplayName("6. Priority Threshold Classification Test — Score to Level mappings")
    void testPriorityThresholds() {
        UUID id = UUID.randomUUID();
        
        // Low priority score
        IncidentPriorityContext lowCtx = new IncidentPriorityContext(id, 2, 2, 0, false, 0.5, fixedNow);
        assertThat(engine.calculateScore(lowCtx, fixedNow).getPriorityLevel()).isEqualTo(PriorityLevel.LOW);

        // High priority score
        IncidentPriorityContext highCtx = new IncidentPriorityContext(id, 9, 9, 100, true, 4.0, fixedNow);
        PriorityScore highScore = engine.calculateScore(highCtx, fixedNow);
        assertThat(highScore.getPriorityLevel()).isIn(PriorityLevel.HIGH, PriorityLevel.CRITICAL);
    }

    @Test
    @DisplayName("7. Validation Edge Cases — Rejects invalid input parameters")
    void testValidationEdgeCases() {
        UUID id = UUID.randomUUID();

        assertThatThrownBy(() -> new IncidentPriorityContext(null, 5, 5, 10, false, 1.0, fixedNow))
            .isInstanceOf(InvalidPriorityContextException.class);

        assertThatThrownBy(() -> new IncidentPriorityContext(id, 11, 5, 10, false, 1.0, fixedNow))
            .isInstanceOf(InvalidPriorityContextException.class);

        assertThatThrownBy(() -> new IncidentPriorityContext(id, 5, 0, 10, false, 1.0, fixedNow))
            .isInstanceOf(InvalidPriorityContextException.class);

        assertThatThrownBy(() -> new IncidentPriorityContext(id, 5, 5, -5, false, 1.0, fixedNow))
            .isInstanceOf(InvalidPriorityContextException.class);
    }
}
