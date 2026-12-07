package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.NotificationResponse;
import com.smartcomplaint.engine.dto.response.UnreadCountResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.Notification;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.NotificationType;
import com.smartcomplaint.engine.repository.NotificationRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class NotificationApplicationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationApplicationService.class);

    private static final Set<NotificationType> RECURRING_WORKFLOW_TYPES = Set.of(
        NotificationType.INCIDENT_ASSIGNED,
        NotificationType.CLARIFICATION_REQUESTED,
        NotificationType.CLARIFICATION_RESPONDED
    );

    private final NotificationRepository notificationRepository;
    private final CurrentUserService currentUserService;

    public NotificationApplicationService(NotificationRepository notificationRepository,
                                          CurrentUserService currentUserService) {
        this.notificationRepository = notificationRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public Notification createNotification(User recipient, Incident incident, String title, String message, NotificationType type) {
        if (recipient == null) {
            log.warn("Skipping notification creation: recipient is null");
            return null;
        }

        UUID incidentId = (incident != null) ? incident.getId() : null;

        // Prevent duplicate unread notification bursts while allowing follow-up clarifications and reassignments once read
        if (incidentId != null) {
            boolean duplicateExists = RECURRING_WORKFLOW_TYPES.contains(type)
                ? notificationRepository.existsByRecipientIdAndIncidentIdAndTypeAndIsReadFalse(recipient.getId(), incidentId, type)
                : notificationRepository.existsByRecipientIdAndIncidentIdAndType(recipient.getId(), incidentId, type);
            if (duplicateExists) {
                log.debug("Duplicate notification prevented for recipient={}, incident={}, type={}", recipient.getEmail(), incidentId, type);
                return null;
            }
        }

        Notification notification = new Notification(recipient, incident, title, message, type);
        Notification saved = notificationRepository.save(notification);
        log.info("Persisted notification '{}' for user '{}' on incident '{}'", title, recipient.getEmail(), incidentId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(boolean unreadOnly) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        List<Notification> list = unreadOnly
            ? notificationRepository.findByRecipientIdAndIsReadFalseOrderByCreatedAtDesc(currentUser.getId())
            : notificationRepository.findByRecipientIdOrderByCreatedAtDesc(currentUser.getId());

        return list.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount() {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        long count = notificationRepository.countByRecipientIdAndIsReadFalse(currentUser.getId());
        return new UnreadCountResponse(count);
    }

    @Transactional
    public NotificationResponse markAsRead(UUID notificationId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        Notification notification = notificationRepository.findByIdAndRecipientId(notificationId, currentUser.getId())
            .orElseThrow(() -> new InvalidRequestException("Notification not found or access denied"));

        notification.markAsRead();
        Notification saved = notificationRepository.save(notification);
        return toResponse(saved);
    }

    @Transactional
    public void markAllAsRead() {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        List<Notification> unreadList = notificationRepository.findByRecipientIdAndIsReadFalseOrderByCreatedAtDesc(currentUser.getId());
        for (Notification n : unreadList) {
            n.markAsRead();
        }
        notificationRepository.saveAll(unreadList);
    }

    public NotificationResponse toResponse(Notification n) {
        if (n == null) return null;
        return new NotificationResponse(
            n.getId(),
            n.getRecipient() != null ? n.getRecipient().getId() : null,
            n.getIncident() != null ? n.getIncident().getId() : null,
            n.getIncident() != null ? n.getIncident().getDisplayId() : null,
            n.getTitle(),
            n.getMessage(),
            n.getType(),
            n.isRead(),
            n.getReadAt(),
            n.getCreatedAt()
        );
    }
}
