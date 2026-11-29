package com.smartcomplaint.engine.dto.common;

import java.time.Instant;
import java.util.UUID;

public class ApiResponse<T> {
    private T data;
    private PageMetadata page;
    private Instant timestamp;
    private String requestId;

    public ApiResponse() {
        this.timestamp = Instant.now();
        this.requestId = UUID.randomUUID().toString();
    }

    public ApiResponse(T data) {
        this();
        this.data = data;
    }

    public ApiResponse(T data, PageMetadata page) {
        this();
        this.data = data;
        this.page = page;
    }

    public static <T> ApiResponse<T> success(T data) {
        return new ApiResponse<>(data);
    }

    public static <T> ApiResponse<T> success(T data, PageMetadata page) {
        return new ApiResponse<>(data, page);
    }

    public T getData() { return data; }
    public void setData(T data) { this.data = data; }

    public PageMetadata getPage() { return page; }
    public void setPage(PageMetadata page) { this.page = page; }

    public Instant getTimestamp() { return timestamp; }
    public void setTimestamp(Instant timestamp) { this.timestamp = timestamp; }

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
}
