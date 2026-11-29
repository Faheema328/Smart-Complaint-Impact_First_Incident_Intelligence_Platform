package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.response.OperatorWorkloadResponse;
import com.smartcomplaint.engine.service.OperationalWorkflowApplicationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/operator")
public class OperatorWorkloadController {

    private final OperationalWorkflowApplicationService workflowService;

    public OperatorWorkloadController(OperationalWorkflowApplicationService workflowService) {
        this.workflowService = workflowService;
    }

    @GetMapping("/workload")
    public ResponseEntity<ApiResponse<OperatorWorkloadResponse>> getOperatorWorkload() {
        OperatorWorkloadResponse workload = workflowService.getOperatorWorkload();
        return ResponseEntity.ok(ApiResponse.success(workload));
    }
}
