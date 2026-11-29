package com.smartcomplaint.engine.dto.response;

import com.smartcomplaint.engine.model.enums.NotificationType;
import java.time.Instant;
import java.util.UUID;

public class NotificationResponse {
    private UUID id;
    private UUID recipientId;
    private UUID incidentId;
    private String incidentDisplayId;
    private String title;
    private String message;
    private NotificationType type;
    private boolean isRead;
    private Instant readAt;
    private Instant createdAt;

    public NotificationResponse() {}

    public NotificationResponse(UUID id, UUID recipientId, UUID incidentId, String incidentDisplayId,
                                String title, String message, NotificationType type,
                                boolean isRead, Instant readAt, Instant createdAt) {
        this.id = id;
        this.recipientId = recipientId;
        this.incidentId = incidentId;
        this.incidentDisplayId = incidentDisplayId;
        this.title = title;
        this.message = message;
        this.type = type;
        this.isRead = isRead;
        this.readAt = readAt;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getRecipientId() { return recipientId; }
    public void setRecipientId(UUID recipientId) { this.recipientId = recipientId; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public String getIncidentDisplayId() { return incidentDisplayId; }
    public void setIncidentDisplayId(String incidentDisplayId) { this.incidentDisplayId = incidentDisplayId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public NotificationType getType() { return type; }
    public void setType(NotificationType type) { this.type = type; }

    public boolean isRead() { return isRead; }
    public void setRead(boolean read) { isRead = read; }

    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
