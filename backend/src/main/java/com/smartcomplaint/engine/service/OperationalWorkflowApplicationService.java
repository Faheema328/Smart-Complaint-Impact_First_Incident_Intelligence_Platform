package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.AssignIncidentRequest;
import com.smartcomplaint.engine.dto.request.UpdateStatusRequest;
import com.smartcomplaint.engine.dto.response.*;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.mapper.EntityMapper;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.*;
import com.smartcomplaint.engine.repository.*;
import com.smartcomplaint.engine.security.CurrentUserService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class OperationalWorkflowApplicationService {

    private final IncidentRepository incidentRepository;
    private final UserRepository userRepository;
    private final AssignmentRepository assignmentRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final ResolutionRecordRepository resolutionRecordRepository;
    private final AuditLogRepository auditLogRepository;
    private final ReportRepository reportRepository;
    private final NotificationApplicationService notificationService;
    private final IncidentPriorityService priorityService;
    private final CurrentUserService currentUserService;
    private final EntityMapper entityMapper;

    public OperationalWorkflowApplicationService(
            IncidentRepository incidentRepository,
            UserRepository userRepository,
            AssignmentRepository assignmentRepository,
            StatusHistoryRepository statusHistoryRepository,
            ResolutionRecordRepository resolutionRecordRepository,
            AuditLogRepository auditLogRepository,
            ReportRepository reportRepository,
            NotificationApplicationService notificationService,
            IncidentPriorityService priorityService,
            CurrentUserService currentUserService,
            EntityMapper entityMapper) {
        this.incidentRepository = incidentRepository;
        this.userRepository = userRepository;
        this.assignmentRepository = assignmentRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.resolutionRecordRepository = resolutionRecordRepository;
        this.auditLogRepository = auditLogRepository;
        this.reportRepository = reportRepository;
        this.notificationService = notificationService;
        this.priorityService = priorityService;
        this.currentUserService = currentUserService;
        this.entityMapper = entityMapper;
    }

    @Transactional
    public AssignmentResponse assignIncident(UUID incidentId, AssignIncidentRequest request) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (currentUser.getRole() == Role.ROLE_USER) {
            throw new AccessDeniedException("Citizens are not authorized to assign incidents");
        }
        if (currentUser.getRole() != Role.ROLE_ADMIN) {
            throw new AccessDeniedException("Only administrators are authorized to assign incidents");
        }

        if (request == null || request.getAssigneeId() == null) {
            throw new InvalidRequestException("Assignee user ID is required");
        }

        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new InvalidRequestException("Incident not found with ID: " + incidentId));

        if (incident.getCurrentStatus() == IncidentStatus.CLOSED) {
            throw new InvalidRequestException("Cannot assign or reassign a CLOSED incident");
        }

        if (incident.getCurrentStatus() == IncidentStatus.RESOLVED) {
            throw new InvalidRequestException("Cannot assign or reassign a RESOLVED incident");
        }

        User assignee = userRepository.findById(request.getAssigneeId())
            .orElseThrow(() -> new InvalidRequestException("Target user not found with ID: " + request.getAssigneeId()));

        if (!assignee.isActive()) {
            throw new InvalidRequestException("Cannot assign incident to an inactive user");
        }

        if (assignee.getRole() == Role.ROLE_USER) {
            throw new InvalidRequestException("Cannot assign incident to a ROLE_USER account. Target user must be staff.");
        }

        AuditAction auditAction = (incident.getAssignedUser() != null)
            ? AuditAction.INCIDENT_REASSIGNED
            : AuditAction.INCIDENT_ASSIGNED;

        // Update assigned user
        incident.setAssignedUser(assignee);

        // Update status to ASSIGNED if currently in initial state
        if (incident.getCurrentStatus() == IncidentStatus.REPORTED || incident.getCurrentStatus() == IncidentStatus.TRIAGED) {
            StatusHistory history = new StatusHistory(
                incident,
                incident.getCurrentStatus(),
                IncidentStatus.ASSIGNED,
                currentUser,
                "Assigned to operator: " + assignee.getFullName()
            );
            statusHistoryRepository.save(history);
            incident.setCurrentStatus(IncidentStatus.ASSIGNED);
        }

        Incident savedIncident = incidentRepository.save(incident);

        // Save Assignment entity
        Assignment assignment = new Assignment(savedIncident, assignee, request.getNotes());
        Assignment savedAssignment = assignmentRepository.save(assignment);

        // Save AuditLog entity safely with truncated reason for VARCHAR(255) and full notes in metadata
        String rawNotes = request.getNotes();
        String auditReason;
        if (rawNotes != null && !rawNotes.isBlank()) {
            auditReason = rawNotes.length() > 250 ? rawNotes.substring(0, 247) + "..." : rawNotes;
        } else {
            auditReason = "Incident assignment updated";
        }

        String auditMetadata = "Assignee: " + assignee.getEmail() + " (" + assignee.getRole() + ")"
            + (rawNotes != null && !rawNotes.isBlank() ? " | Notes: " + rawNotes : "");

        AuditLog auditLog = new AuditLog(
            currentUser,
            auditAction,
            "INCIDENT",
            incidentId.toString(),
            auditReason,
            auditMetadata
        );
        auditLogRepository.save(auditLog);

        // Notify assignee and reporting citizens
        if (notificationService != null) {
            String displayRef = savedIncident.getDisplayId() != null ? savedIncident.getDisplayId() : "INCIDENT";
            notificationService.createNotification(
                assignee,
                savedIncident,
                "Assigned to Incident: " + displayRef,
                "You have been assigned to resolve incident '" + savedIncident.getTitle() + "'.",
                com.smartcomplaint.engine.model.enums.NotificationType.INCIDENT_ASSIGNED
            );

            List<Report> linkedReports = reportRepository.findByIncidentId(incidentId);
            for (Report r : linkedReports) {
                if (r.getReporter() != null) {
                    notificationService.createNotification(
                        r.getReporter(),
                        savedIncident,
                        "Complaint Assigned: " + displayRef,
                        "Your complaint has been assigned to resolver " + assignee.getFullName() + ".",
                        com.smartcomplaint.engine.model.enums.NotificationType.INCIDENT_ASSIGNED
                    );
                }
            }
        }

        return entityMapper.toAssignmentResponse(savedAssignment);
    }

    @Transactional
    public IncidentSummaryResponse updateIncidentStatus(UUID incidentId, UpdateStatusRequest request) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (currentUser.getRole() == Role.ROLE_USER) {
            throw new AccessDeniedException("Citizens are not authorized to update incident operational status");
        }

        if (request == null || request.getStatus() == null) {
            throw new InvalidRequestException("New incident status is required");
        }

        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new InvalidRequestException("Incident not found with ID: " + incidentId));

        // Authorization scoping for Operators
        if (currentUser.getRole() == Role.ROLE_OPERATOR) {
            if (incident.getAssignedUser() == null || !incident.getAssignedUser().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("Operator is only authorized to update status for assigned incidents");
            }
        } else if (currentUser.getRole() != Role.ROLE_ADMIN) {
            throw new AccessDeniedException("User is not authorized to update incident operational status");
        }

        IncidentStatus previousStatus = incident.getCurrentStatus();
        IncidentStatus newStatus = request.getStatus();

        if (previousStatus == IncidentStatus.CLOSED) {
            if (currentUser.getRole() != Role.ROLE_ADMIN) {
                throw new AccessDeniedException("Cannot modify status of a CLOSED incident without admin authority");
            }
            throw new InvalidRequestException("Invalid status transition: CLOSED incidents are terminal and cannot transition to " + newStatus);
        }

        if (previousStatus == newStatus) {
            return entityMapper.toIncidentSummaryResponse(incident);
        }

        // State machine transition validation
        if (newStatus == IncidentStatus.ASSIGNED && incident.getAssignedUser() == null) {
            throw new InvalidRequestException("Cannot set status to ASSIGNED without an assigned resolver. Use the assignment workflow instead.");
        }

        if (newStatus == IncidentStatus.TRIAGED) {
            throw new InvalidRequestException("TRIAGED is a reserved state and cannot be set directly");
        }

        switch (previousStatus) {
            case REPORTED:
            case TRIAGED:
                throw new InvalidRequestException("Incident in " + previousStatus + " status cannot transition directly to " + newStatus + ". It must be assigned via the assignment workflow.");
            case ASSIGNED:
                if (newStatus != IncidentStatus.IN_PROGRESS) {
                    throw new InvalidRequestException("Invalid status transition: Cannot transition from ASSIGNED to " + newStatus + ". Work must be initiated (IN_PROGRESS) first.");
                }
                break;
            case IN_PROGRESS:
                if (newStatus != IncidentStatus.RESOLVED) {
                    throw new InvalidRequestException("Invalid status transition: Cannot transition from IN_PROGRESS to " + newStatus + ". Incident must be resolved through the resolution workflow.");
                }
                if (request.getResolutionSummary() == null || request.getResolutionSummary().trim().isEmpty()) {
                    throw new InvalidRequestException("Resolution summary is mandatory when resolving an incident.");
                }
                if (request.getRootCause() == null || request.getRootCause().trim().isEmpty()) {
                    throw new InvalidRequestException("Root cause classification is mandatory when resolving an incident.");
                }
                break;
            case RESOLVED:
                if (newStatus == IncidentStatus.CLOSED) {
                    if (currentUser.getRole() != Role.ROLE_ADMIN) {
                        throw new AccessDeniedException("Only administrators are authorized to close resolved incidents");
                    }
                } else {
                    throw new InvalidRequestException("Invalid status transition: Cannot transition from RESOLVED to " + newStatus + ". Resolved incidents can only transition to CLOSED.");
                }
                break;
            case CLOSED:
                if (currentUser.getRole() != Role.ROLE_ADMIN) {
                    throw new AccessDeniedException("Cannot modify status of a CLOSED incident without admin authority");
                }
                throw new InvalidRequestException("Invalid status transition: CLOSED incidents are terminal and cannot transition to " + newStatus);
        }

        // Update status
        incident.setCurrentStatus(newStatus);

        if (newStatus == IncidentStatus.RESOLVED && incident.getResolvedAt() == null) {
            incident.setResolvedAt(Instant.now());
        }

        Incident savedIncident = incidentRepository.save(incident);

        // Remove terminal incidents from the active priority Max-Heap so resolved/closed items do not linger until restart
        if ((newStatus == IncidentStatus.RESOLVED || newStatus == IncidentStatus.CLOSED) && priorityService != null) {
            priorityService.removeIncident(savedIncident.getId());
        }

        // Save StatusHistory with safely bounded reason
        String rawReason = request.getReason();
        String safeReason = (rawReason != null && !rawReason.isBlank())
            ? (rawReason.length() > 250 ? rawReason.substring(0, 247) + "..." : rawReason)
            : "Status updated to " + newStatus;

        StatusHistory statusHistory = new StatusHistory(
            savedIncident,
            previousStatus,
            newStatus,
            currentUser,
            safeReason
        );
        statusHistoryRepository.save(statusHistory);

        // Handle ResolutionRecord when transitioning to RESOLVED
        if (newStatus == IncidentStatus.RESOLVED) {
            String summary = request.getResolutionSummary() != null ? request.getResolutionSummary() : "Incident marked resolved by operator";
            ResolutionRecord record = resolutionRecordRepository.findByIncidentId(savedIncident.getId())
                .orElseGet(() -> new ResolutionRecord(
                    savedIncident,
                    currentUser,
                    summary,
                    request.getRootCause(),
                    request.getProofImageUrl()
                ));
            record.setResolutionSummary(summary);
            record.setRootCause(request.getRootCause());
            if (request.getProofImageUrl() != null) {
                record.setProofImageUrl(request.getProofImageUrl());
            }
            record.setResolvedBy(currentUser);
            record.setResolvedAt(Instant.now());
            resolutionRecordRepository.save(record);
        }

        // Save AuditLog
        AuditAction auditAction = (newStatus == IncidentStatus.RESOLVED)
            ? AuditAction.INCIDENT_RESOLVED
            : AuditAction.STATUS_CHANGED;

        AuditLog auditLog = new AuditLog(
            currentUser,
            auditAction,
            "INCIDENT",
            incidentId.toString(),
            safeReason,
            "From: " + previousStatus + " To: " + newStatus
        );
        auditLogRepository.save(auditLog);

        // Notify reporting citizens on status lifecycle events
        if (notificationService != null) {
            String displayRef = savedIncident.getDisplayId() != null ? savedIncident.getDisplayId() : "INCIDENT";
            List<Report> linkedReports = reportRepository.findByIncidentId(incidentId);

            for (Report r : linkedReports) {
                if (r.getReporter() == null) continue;

                if (newStatus == IncidentStatus.IN_PROGRESS) {
                    notificationService.createNotification(
                        r.getReporter(),
                        savedIncident,
                        "Work In Progress: " + displayRef,
                        "Response work has commenced on complaint '" + savedIncident.getTitle() + "'.",
                        com.smartcomplaint.engine.model.enums.NotificationType.WORK_STARTED
                    );
                } else if (newStatus == IncidentStatus.RESOLVED) {
                    notificationService.createNotification(
                        r.getReporter(),
                        savedIncident,
                        "Complaint Resolved: " + displayRef,
                        "Your complaint has been resolved. Resolution Summary: " + (request.getResolutionSummary() != null ? request.getResolutionSummary() : "Issue rectified."),
                        com.smartcomplaint.engine.model.enums.NotificationType.INCIDENT_RESOLVED
                    );
                } else if (newStatus == IncidentStatus.CLOSED) {
                    notificationService.createNotification(
                        r.getReporter(),
                        savedIncident,
                        "Complaint Closed: " + displayRef,
                        "Administrator confirmed verification and permanently closed complaint '" + savedIncident.getTitle() + "'.",
                        com.smartcomplaint.engine.model.enums.NotificationType.INCIDENT_CLOSED
                    );
                }
            }
        }

        return entityMapper.toIncidentSummaryResponse(savedIncident);
    }

    @Transactional(readOnly = true)
    public List<AssignmentResponse> getIncidentAssignments(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == Role.ROLE_USER) {
            throw new AccessDeniedException("Access denied: Citizens may not view internal assignment logs");
        }
        return assignmentRepository.findByIncidentIdOrderByAssignedAtDesc(incidentId).stream()
            .map(entityMapper::toAssignmentResponse)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StatusHistoryResponse> getIncidentStatusHistory(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser().orElse(null);
        boolean isCitizen = currentUser != null && currentUser.getRole() == Role.ROLE_USER;
        if (isCitizen) {
            boolean isReporter = reportRepository.findByIncidentId(incidentId).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("Access denied: Citizens may only view status history for incidents they reported");
            }
        }

        return statusHistoryRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId).stream()
            .map(entityMapper::toStatusHistoryResponse)
            .map(entry -> isCitizen ? sanitizeStatusHistoryForCitizen(entry, currentUser) : entry)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> getIncidentAuditLogs(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser().orElse(null);
        if (currentUser != null && currentUser.getRole() == Role.ROLE_USER) {
            throw new AccessDeniedException("Access denied: Citizens may not view internal audit logs");
        }
        return auditLogRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc("INCIDENT", incidentId.toString()).stream()
            .map(entityMapper::toAuditLogResponse)
            .collect(Collectors.toList());
    }

    private StatusHistoryResponse sanitizeStatusHistoryForCitizen(StatusHistoryResponse entry, User currentUser) {
        if (entry == null || entry.getChangedBy() == null || currentUser == null) {
            return entry;
        }
        UserSummaryResponse actor = entry.getChangedBy();
        if (actor.getRole() == Role.ROLE_USER
                && actor.getId() != null
                && !currentUser.getId().equals(actor.getId())) {
            entry.setChangedBy(new UserSummaryResponse(null, null, "Verified Citizen", Role.ROLE_USER));
        }
        return entry;
    }

    @Transactional(readOnly = true)
    public OperatorWorkloadResponse getOperatorWorkload() {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (currentUser.getRole() == Role.ROLE_USER) {
            throw new AccessDeniedException("Citizens do not have an operational workload");
        }

        List<Incident> assigned = incidentRepository.findByAssignedUserId(currentUser.getId());

        int myAssignedCount = assigned.size();
        int criticalHigh = (int) assigned.stream()
            .filter(i -> i.getPriorityLevel() == PriorityLevel.CRITICAL || i.getPriorityLevel() == PriorityLevel.HIGH)
            .count();
        int inProgress = (int) assigned.stream()
            .filter(i -> i.getCurrentStatus() == IncidentStatus.IN_PROGRESS)
            .count();
        int awaitingAction = (int) assigned.stream()
            .filter(i -> i.getCurrentStatus() == IncidentStatus.ASSIGNED || i.getCurrentStatus() == IncidentStatus.REPORTED || i.getCurrentStatus() == IncidentStatus.TRIAGED)
            .count();
        int recentlyResolved = (int) assigned.stream()
            .filter(i -> i.getCurrentStatus() == IncidentStatus.RESOLVED || i.getCurrentStatus() == IncidentStatus.CLOSED)
            .count();

        List<IncidentSummaryResponse> assignedSummaries = assigned.stream()
            .map(entityMapper::toIncidentSummaryResponse)
            .collect(Collectors.toList());

        UserSummaryResponse operatorSummary = entityMapper.toUserSummaryResponse(currentUser);

        return new OperatorWorkloadResponse(
            operatorSummary,
            myAssignedCount,
            criticalHigh,
            inProgress,
            awaitingAction,
            recentlyResolved,
            assignedSummaries
        );
    }
}
