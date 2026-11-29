package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.service.AnalyticsApplicationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final AnalyticsApplicationService analyticsService;

    public AnalyticsController(AnalyticsApplicationService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<AnalyticsOverviewResponse>> getOverview() {
        AnalyticsOverviewResponse data = analyticsService.getOverview();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/priority-distribution")
    public ResponseEntity<ApiResponse<PriorityDistributionResponse>> getPriorityDistribution() {
        PriorityDistributionResponse data = analyticsService.getPriorityDistribution();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/status-distribution")
    public ResponseEntity<ApiResponse<StatusDistributionResponse>> getStatusDistribution() {
        StatusDistributionResponse data = analyticsService.getStatusDistribution();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<CategoryAnalyticsResponse>>> getCategoryAnalytics() {
        List<CategoryAnalyticsResponse> data = analyticsService.getCategoryAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/locations")
    public ResponseEntity<ApiResponse<List<LocationAnalyticsResponse>>> getLocationAnalytics() {
        List<LocationAnalyticsResponse> data = analyticsService.getLocationAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/resolution")
    public ResponseEntity<ApiResponse<ResolutionAnalyticsResponse>> getResolutionAnalytics() {
        ResolutionAnalyticsResponse data = analyticsService.getResolutionAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/operators")
    public ResponseEntity<ApiResponse<List<OperatorAnalyticsResponse>>> getOperatorAnalytics() {
        List<OperatorAnalyticsResponse> data = analyticsService.getOperatorAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/safety")
    public ResponseEntity<ApiResponse<SafetyAnalyticsResponse>> getSafetyAnalytics() {
        SafetyAnalyticsResponse data = analyticsService.getSafetyAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/clustering")
    public ResponseEntity<ApiResponse<ClusteringAnalyticsResponse>> getClusteringAnalytics() {
        ClusteringAnalyticsResponse data = analyticsService.getClusteringAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @GetMapping("/trends")
    public ResponseEntity<ApiResponse<TrendAnalyticsResponse>> getTrendAnalytics() {
        TrendAnalyticsResponse data = analyticsService.getTrendAnalytics();
        return ResponseEntity.ok(ApiResponse.success(data));
    }
}
