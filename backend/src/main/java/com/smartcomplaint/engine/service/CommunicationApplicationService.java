package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.response.CommentResponse;
import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.dto.response.UserSummaryResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.model.entity.*;
import com.smartcomplaint.engine.model.enums.NotificationType;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CommentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CommunicationApplicationService {

    private static final Logger log = LoggerFactory.getLogger(CommunicationApplicationService.class);

    private final CommentRepository commentRepository;
    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final StorageApplicationService storageService;
    private final NotificationApplicationService notificationService;
    private final CurrentUserService currentUserService;

    public CommunicationApplicationService(
            CommentRepository commentRepository,
            IncidentRepository incidentRepository,
            ReportRepository reportRepository,
            StorageApplicationService storageService,
            NotificationApplicationService notificationService,
            CurrentUserService currentUserService) {
        this.commentRepository = commentRepository;
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.storageService = storageService;
        this.notificationService = notificationService;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public CommentResponse addComment(UUID incidentId, CreateCommentRequest request) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (request == null || request.getContent() == null || request.getContent().trim().isEmpty()) {
            throw new InvalidRequestException("Message content cannot be blank");
        }

        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new InvalidRequestException("Incident not found with ID: " + incidentId));

        String content = request.getContent().trim();
        boolean isInternal = false;
        String messageType = request.getMessageType() != null ? request.getMessageType() : "MESSAGE";

        IncidentAttachment attachment = null;
        if (request.getAttachmentId() != null) {
            attachment = storageService.getAttachmentEntity(request.getAttachmentId());
            if (attachment == null) {
                throw new InvalidRequestException("Attachment not found with ID: " + request.getAttachmentId());
            }
            if (attachment.getIncident() == null || !incidentId.equals(attachment.getIncident().getId())) {
                throw new AccessDeniedException("Attachment does not belong to the target incident");
            }
        }

        // Role-based logic
        if (currentUser.getRole() == Role.ROLE_USER) {
            // Citizen ownership check
            boolean isReporter = reportRepository.findByIncidentId(incidentId).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("You are not authorized to post messages on this incident");
            }

            // Citizens can NEVER post internal staff notes
            isInternal = false;

            // Notify assigned operator if present
            if (incident.getAssignedUser() != null) {
                notificationService.createNotification(
                    incident.getAssignedUser(),
                    incident,
                    "Citizen Update: " + (incident.getDisplayId() != null ? incident.getDisplayId() : "INCIDENT"),
                    "Citizen " + currentUser.getFullName() + " posted an update on '" + incident.getTitle() + "': " + content,
                    NotificationType.CLARIFICATION_RESPONDED
                );
            }
        } else {
            // Operator / Admin
            isInternal = request.isInternal();

            // If operator asks for clarification and not internal, notify reporting citizens
            if (!isInternal && "CLARIFICATION_REQUEST".equalsIgnoreCase(messageType)) {
                List<Report> linkedReports = reportRepository.findByIncidentId(incidentId);
                for (Report r : linkedReports) {
                    if (r.getReporter() != null) {
                        notificationService.createNotification(
                            r.getReporter(),
                            incident,
                            "Action Required: Clarification Requested for " + (incident.getDisplayId() != null ? incident.getDisplayId() : "INCIDENT"),
                            "The response team requested information regarding '" + incident.getTitle() + "': " + content,
                            NotificationType.CLARIFICATION_REQUESTED
                        );
                    }
                }
            }
        }

        Comment comment = new Comment(incident, currentUser, content, isInternal, messageType, attachment);
        Comment saved = commentRepository.save(comment);
        log.info("Saved comment on incident {} by {} (type={}, internal={})", incidentId, currentUser.getEmail(), messageType, isInternal);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> getIncidentComments(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (!incidentRepository.existsById(incidentId)) {
            throw new InvalidRequestException("Incident not found with ID: " + incidentId);
        }

        // If Citizen: verify ownership and hide internal notes
        if (currentUser.getRole() == Role.ROLE_USER) {
            boolean isReporter = reportRepository.findByIncidentId(incidentId).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("You are not authorized to view communications for this incident");
            }
            return commentRepository.findByIncidentIdAndIsInternalFalseOrderByCreatedAtAsc(incidentId)
                .stream().map(this::toResponse).collect(Collectors.toList());
        }

        // Operators & Admins see all communications (both external and internal)
        return commentRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)
            .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public CommentResponse toResponse(Comment c) {
        if (c == null) return null;
        User author = c.getAuthor();
        UserSummaryResponse authorSummary = (author != null)
            ? new UserSummaryResponse(author.getId(), author.getEmail(), author.getFullName(), author.getRole())
            : null;

        IncidentAttachmentResponse attachmentResponse = (c.getAttachment() != null)
            ? storageService.toResponse(c.getAttachment())
            : null;

        return new CommentResponse(
            c.getId(),
            c.getIncident() != null ? c.getIncident().getId() : null,
            authorSummary,
            c.getContent(),
            c.isInternal(),
            c.getMessageType(),
            attachmentResponse,
            c.getCreatedAt()
        );
    }
}
