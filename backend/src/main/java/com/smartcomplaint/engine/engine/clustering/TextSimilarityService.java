package com.smartcomplaint.engine.engine.clustering;

import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class TextSimilarityService {

    private static final Set<String> STOP_WORDS = Set.of(
        "a", "an", "the", "in", "on", "at", "is", "of", "to", "for", "with",
        "and", "or", "no", "not", "has", "have", "had", "been", "was", "were", "my", "our", "there", "are"
    );

    public record TextSimilarityResult(
        double similarityScore,
        Set<String> matchedTokens,
        String explanation
    ) {}

    /**
     * Calculates Token Jaccard Similarity between two texts.
     */
    public TextSimilarityResult calculateSimilarity(String textA, String textB) {
        Set<String> tokensA = extractNormalizedTokens(textA);
        Set<String> tokensB = extractNormalizedTokens(textB);

        if (tokensA.isEmpty() || tokensB.isEmpty()) {
            return new TextSimilarityResult(0.0, Collections.emptySet(), "One or both texts contain no meaningful tokens.");
        }

        Set<String> intersection = new HashSet<>(tokensA);
        intersection.retainAll(tokensB);

        Set<String> union = new HashSet<>(tokensA);
        union.addAll(tokensB);

        double jaccardRatio = (double) intersection.size() / union.size();
        double score = Math.round(jaccardRatio * 100.0 * 10.0) / 10.0; // Scale 0-100, 1 decimal place

        String explanation = String.format("Text similarity: %.1f%% (%d/%d matched terms: %s)",
            score, intersection.size(), union.size(), intersection.stream().limit(5).collect(Collectors.joining(", ")));

        return new TextSimilarityResult(score, intersection, explanation);
    }

    public Set<String> extractNormalizedTokens(String text) {
        if (text == null || text.isBlank()) return Collections.emptySet();

        String[] rawTokens = text.toLowerCase()
            .replaceAll("[^a-z0-9]", " ")
            .split("\\s+");

        return Arrays.stream(rawTokens)
            .filter(t -> !t.isBlank())
            .filter(t -> t.length() >= 1)
            .filter(t -> !STOP_WORDS.contains(t))
            .collect(Collectors.toSet());
    }
}
