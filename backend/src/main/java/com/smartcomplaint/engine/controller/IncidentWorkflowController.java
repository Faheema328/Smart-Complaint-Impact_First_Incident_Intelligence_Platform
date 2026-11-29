package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.request.AssignIncidentRequest;
import com.smartcomplaint.engine.dto.request.UpdateStatusRequest;
import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.service.OperationalWorkflowApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/incidents")
public class IncidentWorkflowController {

    private final OperationalWorkflowApplicationService workflowService;

    public IncidentWorkflowController(OperationalWorkflowApplicationService workflowService) {
        this.workflowService = workflowService;
    }

    @PostMapping("/{id}/assign")
    public ResponseEntity<ApiResponse<AssignmentResponse>> assignIncident(
            @PathVariable UUID id,
            @Valid @RequestBody AssignIncidentRequest request) {
        AssignmentResponse response = workflowService.assignIncident(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/reassign")
    public ResponseEntity<ApiResponse<AssignmentResponse>> reassignIncident(
            @PathVariable UUID id,
            @Valid @RequestBody AssignIncidentRequest request) {
        AssignmentResponse response = workflowService.assignIncident(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/status")
    public ResponseEntity<ApiResponse<IncidentSummaryResponse>> updateIncidentStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStatusRequest request) {
        IncidentSummaryResponse response = workflowService.updateIncidentStatus(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}/assignments")
    public ResponseEntity<ApiResponse<List<AssignmentResponse>>> getIncidentAssignments(@PathVariable UUID id) {
        List<AssignmentResponse> assignments = workflowService.getIncidentAssignments(id);
        return ResponseEntity.ok(ApiResponse.success(assignments));
    }

    @GetMapping("/{id}/status-history")
    public ResponseEntity<ApiResponse<List<StatusHistoryResponse>>> getIncidentStatusHistory(@PathVariable UUID id) {
        List<StatusHistoryResponse> history = workflowService.getIncidentStatusHistory(id);
        return ResponseEntity.ok(ApiResponse.success(history));
    }

    @GetMapping("/{id}/audit")
    public ResponseEntity<ApiResponse<List<AuditLogResponse>>> getIncidentAuditLogs(@PathVariable UUID id) {
        List<AuditLogResponse> logs = workflowService.getIncidentAuditLogs(id);
        return ResponseEntity.ok(ApiResponse.success(logs));
    }
}
