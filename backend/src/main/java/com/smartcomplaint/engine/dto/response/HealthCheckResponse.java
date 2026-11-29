package com.smartcomplaint.engine.dto.response;

import java.time.Instant;
import java.util.Map;

public record HealthCheckResponse(
    String status,
    String applicationName,
    String version,
    String environment,
    Instant timestamp,
    Map<String, String> details
) {}
