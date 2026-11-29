package com.smartcomplaint.engine;

import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("dev")
class EntityRelationshipTests {

    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private PriorityAssessmentRepository priorityAssessmentRepository;
    @Autowired private AssignmentRepository assignmentRepository;
    @Autowired private StatusHistoryRepository statusHistoryRepository;
    @Autowired private CommentRepository commentRepository;
    @Autowired private ResolutionRecordRepository resolutionRecordRepository;
    @Autowired private AuditLogRepository auditLogRepository;

    private User testUser;
    private User testTechnician;
    private User testAdmin;
    private Category electricalCategory;
    private Location hostelLocation;

    @BeforeEach
    void setUp() {
        testUser = userRepository.save(new User("student@campus.edu", "hashed_pass", "Alex Student", Role.ROLE_USER));
        testTechnician = userRepository.save(new User("tech@campus.edu", "hashed_pass", "Tech Sam", Role.ROLE_OPERATOR));
        testAdmin = userRepository.save(new User("admin@campus.edu", "hashed_pass", "Director Jordan", Role.ROLE_ADMIN));

        electricalCategory = categoryRepository.save(new Category("ELECTRICAL", "Electrical Systems", "Power & Wiring", 1.5));
        hostelLocation = locationRepository.save(new Location("HOSTEL_A", "Hostel Block A", "Main Residential", "Block A", "3rd Floor"));
    }

    @Test
    @DisplayName("Verify User -> Unassigned Report creation (Incident is NULL initially)")
    void testUserToUnassignedReportRelationship() {
        Report report = new Report(testUser, "Exposed Wire in Corridor", "Dangerous wire hanging near room 302",
                electricalCategory, hostelLocation, 9, 10, 45, true);
        
        Report savedReport = reportRepository.save(report);

        assertThat(savedReport.getId()).isNotNull();
        assertThat(savedReport.getReporter().getEmail()).isEqualTo("student@campus.edu");
        assertThat(savedReport.getIncident()).isNull(); // Unassigned initially
        assertThat(savedReport.getStatus()).isEqualTo(ReportStatus.SUBMITTED);

        List<Report> unassignedReports = reportRepository.findByIncidentIsNull();
        assertThat(unassignedReports).hasSize(1);
    }

    @Test
    @DisplayName("Verify Incident -> Multiple Reports linking and PriorityAssessment aggregation")
    void testIncidentToReportsAndPriorityAssessment() {
        // 1. Create master Incident
        Incident incident = new Incident("Corridor Electrical Hazard", "Multiple exposed wiring reports in Block A",
                electricalCategory, hostelLocation);
        incidentRepository.save(incident);

        // 2. Attach Report 1 and Report 2
        Report r1 = reportRepository.save(new Report(testUser, "Wire Hazard 1", "Exposed wire 3rd floor", electricalCategory, hostelLocation, 9, 10, 30, true));
        Report r2 = reportRepository.save(new Report(testUser, "Sparking Lights 2", "Sparks from light box", electricalCategory, hostelLocation, 8, 9, 20, true));

        incident.addReport(r1);
        incident.addReport(r2);

        // 3. Attach Priority Assessment
        PriorityAssessment assessment = new PriorityAssessment(incident, 94.5, PriorityLevel.CRITICAL,
                22.5, 18.0, 15.0, 20.0, 5.0, 14.0, 20.0);
        incident.addPriorityAssessment(assessment);

        Incident savedIncident = incidentRepository.save(incident);

        assertThat(savedIncident.getReportCount()).isEqualTo(2);
        assertThat(savedIncident.getCurrentPriorityScore()).isEqualTo(94.5);
        assertThat(savedIncident.getPriorityLevel()).isEqualTo(PriorityLevel.CRITICAL);

        List<Report> linkedReports = reportRepository.findByIncidentId(savedIncident.getId());
        assertThat(linkedReports).hasSize(2);

        List<PriorityAssessment> assessments = priorityAssessmentRepository.findByIncidentIdOrderByEvaluatedAtDesc(savedIncident.getId());
        assertThat(assessments).hasSize(1);
        assertThat(assessments.get(0).getOverallScore()).isEqualTo(94.5);
    }

    @Test
    @DisplayName("Verify Incident -> StatusHistory timeline and Assignment work orders")
    void testIncidentLifecycleAssignmentsAndHistory() {
        Incident incident = incidentRepository.save(new Incident("Hostel Block A Main Pump Failure", "Water supply interrupted across Block A", electricalCategory, hostelLocation));

        // State transition: REPORTED -> ASSIGNED
        StatusHistory status1 = new StatusHistory(incident, IncidentStatus.REPORTED, IncidentStatus.ASSIGNED, testAdmin, "Assigned to Lead Electrician");
        incident.addStatusHistory(status1);

        // Assignment
        Assignment assignment = new Assignment(incident, testTechnician, "Inspect main pump breaker in basement");
        incident.addAssignment(assignment);

        Incident updatedIncident = incidentRepository.save(incident);

        assertThat(updatedIncident.getCurrentStatus()).isEqualTo(IncidentStatus.ASSIGNED);
        assertThat(updatedIncident.getAssignedUser().getFullName()).isEqualTo("Tech Sam");

        List<StatusHistory> histories = statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(updatedIncident.getId());
        assertThat(histories).hasSize(1);
        assertThat(histories.get(0).getNewStatus()).isEqualTo(IncidentStatus.ASSIGNED);

        List<Assignment> assignments = assignmentRepository.findByAssigneeIdAndStatus(testTechnician.getId(), AssignmentStatus.PENDING);
        assertThat(assignments).hasSize(1);
    }

    @Test
    @DisplayName("Verify Incident -> Comments and ResolutionRecord completion")
    void testIncidentCommentsAndResolution() {
        Incident incident = incidentRepository.save(new Incident("Broken Breaker Box", "Breaker tripping repeatedly", electricalCategory, hostelLocation));

        // Add Comment
        Comment comment = new Comment(incident, testTechnician, "Breaker unit replaced with 40A industrial fuse", true);
        incident.addComment(comment);

        // Add Resolution Record
        ResolutionRecord resolution = new ResolutionRecord(incident, testTechnician, "Replaced blown 40A fuse and verified load stability.", "Electrical overload", "https://evidence.campus.edu/img123.jpg");
        incident.setResolutionRecord(resolution);

        Incident resolvedIncident = incidentRepository.save(incident);

        assertThat(resolvedIncident.getCurrentStatus()).isEqualTo(IncidentStatus.RESOLVED);
        assertThat(resolvedIncident.getResolvedAt()).isNotNull();

        List<Comment> comments = commentRepository.findByIncidentIdOrderByCreatedAtAsc(resolvedIncident.getId());
        assertThat(comments).hasSize(1);
        assertThat(comments.get(0).isInternal()).isTrue();

        ResolutionRecord record = resolutionRecordRepository.findByIncidentId(resolvedIncident.getId()).orElse(null);
        assertThat(record).isNotNull();
        assertThat(record.getResolutionSummary()).contains("Replaced blown 40A fuse");
    }

    @Test
    @DisplayName("Verify AuditLog transparency logging")
    void testAuditLogRecording() {
        AuditLog log = new AuditLog(testAdmin, AuditAction.PRIORITY_OVERRIDDEN, "INCIDENT", "INC-101", "Manual hazard escalation by Director", "{\"oldScore\": 65.0, \"newScore\": 95.0}");
        AuditLog savedLog = auditLogRepository.save(log);

        assertThat(savedLog.getId()).isNotNull();
        assertThat(savedLog.getAction()).isEqualTo(AuditAction.PRIORITY_OVERRIDDEN);

        List<AuditLog> logs = auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", "INC-101");
        assertThat(logs).hasSize(1);
        assertThat(logs.get(0).getReason()).contains("Manual hazard escalation");
    }
}
