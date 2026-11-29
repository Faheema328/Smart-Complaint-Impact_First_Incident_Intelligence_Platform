package com.smartcomplaint.engine.dto.request;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public class CreateCommentRequest {

    @NotBlank(message = "Message content is required")
    @Size(min = 1, max = 2000, message = "Message must be between 1 and 2000 characters")
    private String content;

    @JsonProperty("isInternal")
    @JsonAlias({"internal", "is_internal"})
    private boolean isInternal = false;

    private String messageType = "MESSAGE"; // MESSAGE, CLARIFICATION_REQUEST, CLARIFICATION_RESPONSE

    private UUID attachmentId;

    public CreateCommentRequest() {}

    public CreateCommentRequest(String content, boolean isInternal, String messageType, UUID attachmentId) {
        this.content = content;
        this.isInternal = isInternal;
        this.messageType = messageType != null ? messageType : "MESSAGE";
        this.attachmentId = attachmentId;
    }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    @JsonProperty("isInternal")
    public boolean isInternal() { return isInternal; }

    @JsonProperty("isInternal")
    @JsonAlias({"internal", "is_internal"})
    public void setInternal(boolean internal) { this.isInternal = internal; }

    public void setIsInternal(boolean isInternal) { this.isInternal = isInternal; }

    public String getMessageType() { return messageType; }
    public void setMessageType(String messageType) { this.messageType = messageType; }

    public UUID getAttachmentId() { return attachmentId; }
    public void setAttachmentId(UUID attachmentId) { this.attachmentId = attachmentId; }
}
