package com.smartcomplaint.engine.engine.clustering;

import com.smartcomplaint.engine.model.entity.Location;
import org.springframework.stereotype.Service;

import java.util.Objects;

@Service
public class SpatialSimilarityService {

    public record SpatialSimilarityResult(
        double spatialScore,
        String explanation
    ) {}

    public SpatialSimilarityResult calculateSpatialSimilarity(Location locA, Location locB) {
        if (locA == null || locB == null) {
            return new SpatialSimilarityResult(0.0, "Spatial similarity unknown (location data missing)");
        }

        if (Objects.equals(locA.getId(), locB.getId()) || Objects.equals(locA.getCode(), locB.getCode())) {
            return new SpatialSimilarityResult(100.0, "✓ Exact same location (" + locA.getName() + ")");
        }

        boolean sameBuilding = locA.getBuilding() != null && locA.getBuilding().equalsIgnoreCase(locB.getBuilding());
        boolean sameBlock = locA.getBlock() != null && locA.getBlock().equalsIgnoreCase(locB.getBlock());

        if (sameBuilding && sameBlock) {
            return new SpatialSimilarityResult(85.0, "✓ Same building (" + locA.getBuilding() + ") and block (" + locA.getBlock() + ")");
        } else if (sameBuilding) {
            return new SpatialSimilarityResult(60.0, "✓ Same building quad (" + locA.getBuilding() + ")");
        } else {
            return new SpatialSimilarityResult(0.0, "Different campus locations (" + locA.getBuilding() + " vs " + locB.getBuilding() + ")");
        }
    }
}
