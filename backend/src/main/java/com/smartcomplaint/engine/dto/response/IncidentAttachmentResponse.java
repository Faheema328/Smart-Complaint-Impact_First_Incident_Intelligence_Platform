package com.smartcomplaint.engine.dto.response;

import java.time.Instant;
import java.util.UUID;

public class IncidentAttachmentResponse {
    private UUID id;
    private UUID incidentId;
    private String fileName;
    private String fileType;
    private long fileSize;
    private String description;
    private UserSummaryResponse uploader;
    private Instant createdAt;
    private String downloadUrl;

    public IncidentAttachmentResponse() {}

    public IncidentAttachmentResponse(UUID id, UUID incidentId, String fileName, String fileType,
                                      long fileSize, String description, UserSummaryResponse uploader,
                                      Instant createdAt, String downloadUrl) {
        this.id = id;
        this.incidentId = incidentId;
        this.fileName = fileName;
        this.fileType = fileType;
        this.fileSize = fileSize;
        this.description = description;
        this.uploader = uploader;
        this.createdAt = createdAt;
        this.downloadUrl = downloadUrl;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }

    public long getFileSize() { return fileSize; }
    public void setFileSize(long fileSize) { this.fileSize = fileSize; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public UserSummaryResponse getUploader() { return uploader; }
    public void setUploader(UserSummaryResponse uploader) { this.uploader = uploader; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public String getDownloadUrl() { return downloadUrl; }
    public void setDownloadUrl(String downloadUrl) { this.downloadUrl = downloadUrl; }
}
