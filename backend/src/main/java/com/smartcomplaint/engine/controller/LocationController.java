package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.response.LocationResponse;
import com.smartcomplaint.engine.service.ReferenceDataService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/locations")
public class LocationController {

    private final ReferenceDataService referenceDataService;

    public LocationController(ReferenceDataService referenceDataService) {
        this.referenceDataService = referenceDataService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<LocationResponse>>> getLocations() {
        List<LocationResponse> locations = referenceDataService.getAllLocations();
        return ResponseEntity.ok(ApiResponse.success(locations));
    }
}
