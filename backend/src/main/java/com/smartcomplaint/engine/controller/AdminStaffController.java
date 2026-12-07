package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.request.CreateStaffRequest;
import com.smartcomplaint.engine.dto.request.UpdateStaffStatusRequest;
import com.smartcomplaint.engine.dto.response.StaffResponse;
import com.smartcomplaint.engine.service.AdminStaffApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/staff")
public class AdminStaffController {

    private final AdminStaffApplicationService staffService;

    public AdminStaffController(AdminStaffApplicationService staffService) {
        this.staffService = staffService;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<StaffResponse>> createStaff(@Valid @RequestBody CreateStaffRequest request) {
        StaffResponse response = staffService.createStaffAccount(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<List<StaffResponse>>> getStaffList() {
        List<StaffResponse> staff = staffService.getStaffList();
        return ResponseEntity.ok(ApiResponse.success(staff));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<StaffResponse>> updateStaffStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStaffStatusRequest request) {
        StaffResponse updated = staffService.updateStaffStatus(id, Boolean.TRUE.equals(request.getActive()));
        return ResponseEntity.ok(ApiResponse.success(updated));
    }
}
