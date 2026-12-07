package com.smartcomplaint.engine.repository;

import com.smartcomplaint.engine.model.entity.Notification;
import com.smartcomplaint.engine.model.enums.NotificationType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    List<Notification> findByRecipientIdOrderByCreatedAtDesc(UUID recipientId);
    List<Notification> findByRecipientIdAndIsReadFalseOrderByCreatedAtDesc(UUID recipientId);
    long countByRecipientIdAndIsReadFalse(UUID recipientId);
    boolean existsByRecipientIdAndIncidentIdAndType(UUID recipientId, UUID incidentId, NotificationType type);
    boolean existsByRecipientIdAndIncidentIdAndTypeAndIsReadFalse(UUID recipientId, UUID incidentId, NotificationType type);
    Optional<Notification> findByIdAndRecipientId(UUID id, UUID recipientId);
}
