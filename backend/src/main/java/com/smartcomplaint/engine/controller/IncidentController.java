package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.common.PageMetadata;
import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.model.enums.IncidentStatus;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import com.smartcomplaint.engine.service.ClusteringApplicationService;
import com.smartcomplaint.engine.service.IncidentApplicationService;
import com.smartcomplaint.engine.service.PriorityApplicationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/incidents")
public class IncidentController {

    private final IncidentApplicationService incidentApplicationService;
    private final PriorityApplicationService priorityApplicationService;
    private final ClusteringApplicationService clusteringApplicationService;

    public IncidentController(IncidentApplicationService incidentApplicationService,
                              PriorityApplicationService priorityApplicationService,
                              ClusteringApplicationService clusteringApplicationService) {
        this.incidentApplicationService = incidentApplicationService;
        this.priorityApplicationService = priorityApplicationService;
        this.clusteringApplicationService = clusteringApplicationService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<IncidentSummaryResponse>>> getIncidents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "currentPriorityScore") String sortBy,
            @RequestParam(defaultValue = "DESC") String direction,
            @RequestParam(required = false) IncidentStatus status,
            @RequestParam(required = false) PriorityLevel priorityLevel,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID locationId,
            @RequestParam(required = false) String search) {

        Sort.Direction sortDirection = "ASC".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(sortDirection, sortBy));

        Page<IncidentSummaryResponse> incidentPage = incidentApplicationService.getIncidents(
            pageable, status, priorityLevel, categoryId, locationId, search
        );

        PageMetadata metadata = new PageMetadata(
            incidentPage.getNumber(),
            incidentPage.getSize(),
            incidentPage.getTotalElements(),
            incidentPage.getTotalPages()
        );

        return ResponseEntity.ok(ApiResponse.success(incidentPage.getContent(), metadata));
    }

    /**
     * Exposes the current priority queue from Phase 4 IncidentMaxHeap array snapshot.
     */
    @GetMapping("/queue")
    public ResponseEntity<ApiResponse<List<HeapQueueNodeResponse>>> getIncidentPriorityQueue(
            @RequestParam(defaultValue = "50") int limit) {
        List<HeapQueueNodeResponse> queue = incidentApplicationService.getIncidentPriorityQueue(limit);
        return ResponseEntity.ok(ApiResponse.success(queue));
    }

    /**
     * Deep Dive incident detail endpoint for administrative inspection.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentDetailResponse>> getIncidentById(@PathVariable UUID id) {
        IncidentDetailResponse detail = incidentApplicationService.getIncidentDetail(id);
        return ResponseEntity.ok(ApiResponse.success(detail));
    }

    @GetMapping("/{id}/priority")
    public ResponseEntity<ApiResponse<PriorityBreakdownResponse>> getIncidentPriority(@PathVariable UUID id) {
        PriorityBreakdownResponse priority = priorityApplicationService.getIncidentPriority(id);
        return ResponseEntity.ok(ApiResponse.success(priority));
    }

    @GetMapping("/{id}/priority/history")
    public ResponseEntity<ApiResponse<List<PriorityBreakdownResponse>>> getIncidentPriorityHistory(@PathVariable UUID id) {
        List<PriorityBreakdownResponse> history = priorityApplicationService.getIncidentPriorityHistory(id);
        return ResponseEntity.ok(ApiResponse.success(history));
    }

    @GetMapping("/{id}/clustering-decisions")
    public ResponseEntity<ApiResponse<List<ClusteringDecisionResponse>>> getIncidentClusteringDecisions(@PathVariable UUID id) {
        List<ClusteringDecisionResponse> decisions = clusteringApplicationService.getIncidentClusteringDecisions(id);
        return ResponseEntity.ok(ApiResponse.success(decisions));
    }
}
