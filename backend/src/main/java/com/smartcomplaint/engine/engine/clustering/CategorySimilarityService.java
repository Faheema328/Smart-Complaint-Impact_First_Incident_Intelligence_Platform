package com.smartcomplaint.engine.engine.clustering;

import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.enums.CategoryRelationship;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
public class CategorySimilarityService {

    private static final Map<String, Set<String>> RELATED_CATEGORY_MAP = Map.of(
        "ELECTRICAL", Set.of("LIGHTING", "HAZARD", "POWER"),
        "LIGHTING", Set.of("ELECTRICAL"),
        "WATER", Set.of("PLUMBING", "SANITATION"),
        "PLUMBING", Set.of("WATER", "SANITATION"),
        "NETWORK", Set.of("INFRASTRUCTURE", "WIFI"),
        "HAZARD", Set.of("ELECTRICAL", "SAFETY", "INFRASTRUCTURE")
    );

    public record CategorySimilarityResult(
        double categoryScore,
        CategoryRelationship relationship,
        String explanation
    ) {}

    public CategorySimilarityResult calculateCategorySimilarity(Category catA, Category catB) {
        if (catA == null || catB == null) {
            return new CategorySimilarityResult(0.0, CategoryRelationship.UNRELATED_CATEGORY, "Category similarity unknown");
        }

        String codeA = catA.getCode().toUpperCase();
        String codeB = catB.getCode().toUpperCase();

        if (Objects.equals(catA.getId(), catB.getId()) || codeA.equals(codeB)) {
            return new CategorySimilarityResult(100.0, CategoryRelationship.EXACT_MATCH, "✓ Exact category match (" + catA.getName() + ")");
        }

        Set<String> relatedSet = RELATED_CATEGORY_MAP.getOrDefault(codeA, Set.of());
        if (relatedSet.contains(codeB)) {
            return new CategorySimilarityResult(75.0, CategoryRelationship.RELATED_CATEGORY, "✓ Related categories (" + catA.getName() + " ↔ " + catB.getName() + ")");
        }

        return new CategorySimilarityResult(0.0, CategoryRelationship.UNRELATED_CATEGORY, "Unrelated categories (" + catA.getName() + " vs " + catB.getName() + ")");
    }
}
