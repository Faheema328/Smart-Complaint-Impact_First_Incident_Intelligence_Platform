package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.common.PageMetadata;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ClusteringDecisionResponse;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.dto.response.ReportResponse;
import com.smartcomplaint.engine.model.enums.ReportStatus;
import com.smartcomplaint.engine.service.ClusteringApplicationService;
import com.smartcomplaint.engine.service.ReportApplicationService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    private final ReportApplicationService reportApplicationService;
    private final ClusteringApplicationService clusteringApplicationService;

    public ReportController(ReportApplicationService reportApplicationService,
                            ClusteringApplicationService clusteringApplicationService) {
        this.reportApplicationService = reportApplicationService;
        this.clusteringApplicationService = clusteringApplicationService;
    }

    /**
     * Submits a raw Report and triggers multi-signal clustering, priority scoring,
     * anti-inflation impact aggregation, and O(log N) Max-Heap updates.
     * Returns structured Impact Ripple response.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<ImpactRippleResponse>> submitReport(@Valid @RequestBody CreateReportRequest request) {
        ImpactRippleResponse response = reportApplicationService.submitReport(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ReportResponse>> getReportById(@PathVariable UUID id) {
        ReportResponse report = reportApplicationService.getReportById(id);
        return ResponseEntity.ok(ApiResponse.success(report));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ReportResponse>>> getReports(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "DESC") String direction,
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID locationId,
            @RequestParam(required = false) UUID incidentId,
            @RequestParam(required = false) String search) {

        Sort.Direction sortDirection = "ASC".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(sortDirection, sortBy));
        Page<ReportResponse> reportPage = reportApplicationService.getReports(
            pageable, status, categoryId, locationId, incidentId, search
        );

        PageMetadata metadata = new PageMetadata(
            reportPage.getNumber(),
            reportPage.getSize(),
            reportPage.getTotalElements(),
            reportPage.getTotalPages()
        );

        return ResponseEntity.ok(ApiResponse.success(reportPage.getContent(), metadata));
    }

    @GetMapping("/{id}/clustering")
    public ResponseEntity<ApiResponse<ClusteringDecisionResponse>> getReportClustering(@PathVariable UUID id) {
        ClusteringDecisionResponse decision = clusteringApplicationService.getReportClustering(id);
        return ResponseEntity.ok(ApiResponse.success(decision));
    }
}
