package com.smartcomplaint.engine.dto.response;

import java.time.Instant;
import java.util.UUID;

public class CommentResponse {
    private UUID id;
    private UUID incidentId;
    private UserSummaryResponse author;
    private String content;
    private boolean isInternal;
    private String messageType;
    private IncidentAttachmentResponse attachment;
    private Instant createdAt;

    public CommentResponse() {}

    public CommentResponse(UUID id, UUID incidentId, UserSummaryResponse author, String content,
                           boolean isInternal, String messageType, IncidentAttachmentResponse attachment,
                           Instant createdAt) {
        this.id = id;
        this.incidentId = incidentId;
        this.author = author;
        this.content = content;
        this.isInternal = isInternal;
        this.messageType = messageType;
        this.attachment = attachment;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public UserSummaryResponse getAuthor() { return author; }
    public void setAuthor(UserSummaryResponse author) { this.author = author; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public boolean isInternal() { return isInternal; }
    public void setInternal(boolean internal) { isInternal = internal; }

    public String getMessageType() { return messageType; }
    public void setMessageType(String messageType) { this.messageType = messageType; }

    public IncidentAttachmentResponse getAttachment() { return attachment; }
    public void setAttachment(IncidentAttachmentResponse attachment) { this.attachment = attachment; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
