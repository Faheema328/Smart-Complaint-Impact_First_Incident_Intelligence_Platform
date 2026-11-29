package com.smartcomplaint.engine.dto.common;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class ApiErrorResponse {

    public record ErrorDetails(
        String code,
        String message,
        List<String> details
    ) {}

    private ErrorDetails error;
    private Instant timestamp;
    private String requestId;

    public ApiErrorResponse() {
        this.timestamp = Instant.now();
        this.requestId = UUID.randomUUID().toString();
    }

    public ApiErrorResponse(String code, String message, List<String> details) {
        this();
        this.error = new ErrorDetails(code, message, details != null ? details : List.of());
    }

    public static ApiErrorResponse of(String code, String message, List<String> details) {
        return new ApiErrorResponse(code, message, details);
    }

    public static ApiErrorResponse of(String code, String message) {
        return new ApiErrorResponse(code, message, List.of());
    }

    public ErrorDetails getError() { return error; }
    public void setError(ErrorDetails error) { this.error = error; }

    public Instant getTimestamp() { return timestamp; }
    public void setTimestamp(Instant timestamp) { this.timestamp = timestamp; }

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
}
