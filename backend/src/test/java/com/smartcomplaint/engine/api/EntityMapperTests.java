package com.smartcomplaint.engine.api;

import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class EntityMapperTests {

    private EntityMapper mapper;

    @BeforeEach
    void setUp() {
        mapper = new EntityMapper();
    }

    @Test
    @DisplayName("Category, Location, and User mapping to DTOs")
    void testBasicEntityMappings() {
        Category category = new Category("WATER", "Water", "Water issues", 1.5);
        CategoryResponse catResp = mapper.toCategoryResponse(category);

        assertThat(catResp.getCode()).isEqualTo("WATER");
        assertThat(catResp.getDefaultSeverityWeight()).isEqualTo(1.5);

        Location location = new Location("HOSTEL_A", "Hostel A", "Building A", "Block A", "1st Floor");
        LocationResponse locResp = mapper.toLocationResponse(location);

        assertThat(locResp.getCode()).isEqualTo("HOSTEL_A");
        assertThat(locResp.getBuilding()).isEqualTo("Building A");

        User user = new User("alice@campus.edu", "password", "Alice Smith", Role.ROLE_USER);
        UserSummaryResponse userResp = mapper.toUserSummaryResponse(user);

        assertThat(userResp.getEmail()).isEqualTo("alice@campus.edu");
        assertThat(userResp.getRole()).isEqualTo(Role.ROLE_USER);
    }

    @Test
    @DisplayName("Report entity maps cleanly to ReportResponse")
    void testReportMapping() {
        Category category = new Category("ELEC", "Electrical", "Power issues", 1.8);
        Location location = new Location("HOSTEL_B", "Hostel B", "Building B", "Block B", "2nd Floor");
        User reporter = new User("bob@campus.edu", "pass", "Bob Jones", Role.ROLE_USER);

        Report report = new Report(reporter, "Power Cut", "Blackout in room 201", category, location, 8, 8, 5, false);
        report.setFingerprint("abc123sha256");

        ReportResponse response = mapper.toReportResponse(report);

        assertThat(response.getTitle()).isEqualTo("Power Cut");
        assertThat(response.getFingerprint()).isEqualTo("abc123sha256");
        assertThat(response.getCategory().getCode()).isEqualTo("ELEC");
        assertThat(response.getLocation().getCode()).isEqualTo("HOSTEL_B");
        assertThat(response.getReporter().getEmail()).isEqualTo("bob@campus.edu");
        assertThat(response.getIncidentId()).isNull();
        assertThat(response.getIncidentDisplayId()).isNull();
        assertThat(response.getIncidentStatus()).isNull();
        assertThat(response.getPriorityScore()).isNull();
        assertThat(response.getPriorityLevel()).isNull();
    }

    @Test
    @DisplayName("ClusteringDecision entity maps cleanly with 5 similarity signals")
    void testClusteringDecisionMapping() {
        Report report = new Report();
        Incident incident = new Incident();

        ClusteringDecision decision = new ClusteringDecision(
            report, incident, 87.5, ClusterDecisionType.MERGE,
            DuplicateClassification.SAME_INCIDENT, 100.0, 90.0, 100.0, 75.0, 50.0, "Matched exact location and category"
        );

        ClusteringDecisionResponse response = mapper.toClusteringDecisionResponse(decision);

        assertThat(response.getDecision()).isEqualTo(ClusterDecisionType.MERGE);
        assertThat(response.getOverallConfidence()).isEqualTo(87.5);
        assertThat(response.getSignals()).containsKeys("spatial", "temporal", "category", "text", "context");
        assertThat(response.getSignals().get("spatial")).isEqualTo(100.0);
    }

    @Test
    @DisplayName("ResolutionRecord entity maps cleanly to ResolutionRecordResponse with summary and rootCause")
    void testResolutionRecordMapping() {
        Incident incident = new Incident();
        User operator = new User("operator@campus.edu", "pass", "Primary Operator", Role.ROLE_OPERATOR);
        ResolutionRecord record = new ResolutionRecord(
            incident,
            operator,
            "Replaced valve and verified water pressure",
            "Worn valve gasket",
            "https://proof.campus.edu/resolved.jpg"
        );

        ResolutionRecordResponse response = mapper.toResolutionRecordResponse(record);

        assertThat(response).isNotNull();
        assertThat(response.getResolutionSummary()).isEqualTo("Replaced valve and verified water pressure");
        assertThat(response.getRootCause()).isEqualTo("Worn valve gasket");
        assertThat(response.getProofImageUrl()).isEqualTo("https://proof.campus.edu/resolved.jpg");
        assertThat(response.getResolvedBy()).isNotNull();
        assertThat(response.getResolvedBy().getEmail()).isEqualTo("operator@campus.edu");
        assertThat(response.getResolvedAt()).isNotNull();
    }

    @Test
    @DisplayName("Incident displayId is mapped consistently across incident summary, report response, and heap queue node")
    void testIncidentDisplayIdMappingAcrossResponses() {
        Category category = new Category("ELEC", "Electrical", "Wiring", 1.5);
        Location location = new Location("LOC_A", "Block A", "Block A", "Ground Floor", "Area A");
        Incident incident = new Incident("Exposed Wire", "Hazardous live wire", category, location);
        incident.setId(UUID.randomUUID());
        incident.setDisplayId("INC-001");
        incident.setCurrentStatus(IncidentStatus.IN_PROGRESS);
        incident.setCurrentPriorityScore(79.5);
        incident.setPriorityLevel(PriorityLevel.HIGH);

        // 1. IncidentSummaryResponse
        IncidentSummaryResponse summary = mapper.toIncidentSummaryResponse(incident);
        assertThat(summary).isNotNull();
        assertThat(summary.getDisplayId()).isEqualTo("INC-001");

        // 2. ReportResponse with linked incident
        User reporter = new User("citizen@campus.edu", "pass", "Citizen User", Role.ROLE_USER);
        Report report = new Report(reporter, "Live Wire Report", "Exposed wire spotted", category, location, 8, 5, 10, true);
        report.setId(UUID.randomUUID());
        report.setStatus(ReportStatus.LINKED);
        report.setIncident(incident);

        ReportResponse reportResponse = mapper.toReportResponse(report);
        assertThat(reportResponse).isNotNull();
        assertThat(reportResponse.getStatus()).isEqualTo(ReportStatus.LINKED);
        assertThat(reportResponse.getIncidentId()).isEqualTo(incident.getId());
        assertThat(reportResponse.getIncidentDisplayId()).isEqualTo("INC-001");
        assertThat(reportResponse.getIncidentStatus()).isEqualTo(IncidentStatus.IN_PROGRESS);
        assertThat(reportResponse.getPriorityScore()).isEqualTo(79.5);
        assertThat(reportResponse.getPriorityLevel()).isEqualTo(PriorityLevel.HIGH);

        // 3. HeapQueueNodeResponse
        com.smartcomplaint.engine.engine.heap.HeapSnapshot.HeapNodeView nodeView =
            new com.smartcomplaint.engine.engine.heap.HeapSnapshot.HeapNodeView(
                0,
                incident.getId(),
                85.0,
                PriorityLevel.HIGH,
                true,
                8,
                Instant.now()
            );
        HeapQueueNodeResponse heapNode = mapper.toHeapQueueNodeResponse(1, nodeView, incident);
        assertThat(heapNode).isNotNull();
        assertThat(heapNode.getDisplayId()).isEqualTo("INC-001");
        assertThat(heapNode.getIncidentId()).isEqualTo(incident.getId());
    }
}
