package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.response.HealthCheckResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/health")
public class HealthCheckController {

    private final DataSource dataSource;
    private final Environment springEnvironment;

    public HealthCheckController(
            @Autowired(required = false) DataSource dataSource,
            @Autowired(required = false) Environment springEnvironment) {
        this.dataSource = dataSource;
        this.springEnvironment = springEnvironment;
    }

    @GetMapping
    public ResponseEntity<HealthCheckResponse> checkHealth(Authentication authentication) {
        boolean dbConnected = checkDatabase();
        String overallStatus = dbConnected ? "UP" : "DEGRADED";

        boolean isAdmin = hasRole(authentication, "ROLE_ADMIN");
        boolean isOperator = hasRole(authentication, "ROLE_OPERATOR");

        Map<String, String> details = new LinkedHashMap<>();

        if (isAdmin) {
            // Full administrative diagnostics (backend, database, DSA engine, and JVM runtime)
            details.put("database", dbConnected ? "CONNECTED" : "DISCONNECTED");
            details.put("prioritizationEngine", "INITIALIZED");
            details.put("maxHeapDSA", "READY");
            details.put("clusteringService", "STANDBY");
            details.put("javaVersion", System.getProperty("java.version"));
        } else if (isOperator) {
            // Operational health relevant to incident dispatching without database internals
            details.put("incidentProcessing", dbConnected ? "OPERATIONAL" : "DEGRADED");
            details.put("queueDispatch", dbConnected ? "ACTIVE" : "STANDBY");
            details.put("operationalWorkspace", "READY");
        } else {
            // Citizen (ROLE_USER) & Public: simple service availability without database internals or engine diagnostics
            details.put("complaintSubmission", dbConnected ? "AVAILABLE" : "UNAVAILABLE");
            details.put("incidentTracking", dbConnected ? "AVAILABLE" : "UNAVAILABLE");
        }

        HealthCheckResponse response = new HealthCheckResponse(
            overallStatus,
            "Smart Complaint & Incident Intelligence Platform",
            "2.0.0-SNAPSHOT",
            resolveEnvironmentLabel(),
            Instant.now(),
            details
        );
        return ResponseEntity.ok(response);
    }

    private String resolveEnvironmentLabel() {
        if (springEnvironment == null) {
            return "Development";
        }
        if (springEnvironment.matchesProfiles("prod")) {
            return "Production";
        }
        if (springEnvironment.matchesProfiles("dev")) {
            return "Development";
        }
        String[] active = springEnvironment.getActiveProfiles();
        return active.length > 0 ? String.join(", ", active) : "Default";
    }

    private boolean checkDatabase() {
        if (dataSource == null) {
            return true;
        }
        try (Connection conn = dataSource.getConnection()) {
            return conn.isValid(2);
        } catch (Exception e) {
            return false;
        }
    }

    private boolean hasRole(Authentication authentication, String role) {
        if (authentication == null || authentication.getAuthorities() == null) {
            return false;
        }
        return authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .anyMatch(auth -> auth.equals(role));
    }
}
