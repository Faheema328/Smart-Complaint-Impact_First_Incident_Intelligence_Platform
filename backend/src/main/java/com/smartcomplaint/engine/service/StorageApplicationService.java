package com.smartcomplaint.engine.service;

import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.dto.response.UserSummaryResponse;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.IncidentAttachment;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.IncidentAttachmentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import com.smartcomplaint.engine.service.storage.EvidenceStorageProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Collectors;

@Service
public class StorageApplicationService {

    private static final Logger log = LoggerFactory.getLogger(StorageApplicationService.class);

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".txt");
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
        "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "text/plain"
    );
    private static final Map<String, String> CANONICAL_CONTENT_TYPES = Map.of(
        ".jpg", "image/jpeg",
        ".jpeg", "image/jpeg",
        ".png", "image/png",
        ".webp", "image/webp",
        ".gif", "image/gif",
        ".pdf", "application/pdf",
        ".txt", "text/plain"
    );
    private static final byte[] PNG_MAGIC = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};

    private final EvidenceStorageProvider storageProvider;
    private final IncidentAttachmentRepository attachmentRepository;
    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final CurrentUserService currentUserService;

    public StorageApplicationService(
            EvidenceStorageProvider storageProvider,
            IncidentAttachmentRepository attachmentRepository,
            IncidentRepository incidentRepository,
            ReportRepository reportRepository,
            CurrentUserService currentUserService) {
        this.storageProvider = storageProvider;
        this.attachmentRepository = attachmentRepository;
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.currentUserService = currentUserService;
    }

    public record EvidenceDownload(Resource resource, String fileName, String contentType, long fileSize) {
    }

    @Transactional
    public IncidentAttachmentResponse store(UUID incidentId, MultipartFile file, String description) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        if (file == null || file.isEmpty()) {
            throw new InvalidRequestException("Cannot upload empty file");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new InvalidRequestException("File exceeds maximum allowed size of 10MB");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.isBlank()) {
            throw new InvalidRequestException("Filename cannot be blank");
        }

        // Explicitly reject path traversal attempts and directory separators before file processing
        if (originalFilename.contains("..") || originalFilename.contains("/") || originalFilename.contains("\\")) {
            throw new InvalidRequestException("Invalid filename: path traversal sequences and directory separators are not permitted");
        }

        // Validate extension and prevent path traversal
        String cleanName = Paths.get(originalFilename).getFileName().toString();
        int dotIdx = cleanName.lastIndexOf('.');
        if (dotIdx == -1) {
            throw new InvalidRequestException("File extension is missing");
        }
        String ext = cleanName.substring(dotIdx).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new InvalidRequestException("File type '" + ext + "' is not permitted. Allowed: " + ALLOWED_EXTENSIONS);
        }

        String contentType = file.getContentType();
        if (contentType != null && !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            log.warn("Content type mismatch: {} for file {}", contentType, cleanName);
        }

        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new InvalidRequestException("Incident not found with ID: " + incidentId));

        // Ownership / Authorization check: Admins allowed; Operators must be assigned; Citizens must have reported
        verifyIncidentEvidenceAccess(
            currentUser,
            incident,
            "Citizens are only permitted to upload evidence for incidents they reported",
            "Operators are only permitted to upload evidence for incidents assigned to them"
        );

        // Validate actual file signature (magic bytes) against declared extension and enforce canonical MIME type
        validateMagicBytes(ext, file);

        // Generate collision-proof file name for backend storage
        String resolvedContentType = CANONICAL_CONTENT_TYPES.getOrDefault(ext, "application/octet-stream");
        String storedFilename = UUID.randomUUID().toString() + ext;
        String storagePath;
        try (InputStream inputStream = file.getInputStream()) {
            storagePath = storageProvider.store(
                incidentId,
                storedFilename,
                inputStream,
                file.getSize(),
                resolvedContentType
            );
        } catch (IOException e) {
            log.error("Failed to store file: " + cleanName, e);
            throw new InvalidRequestException("Failed to persist file storage: " + e.getMessage());
        }

        AtomicBoolean cleanedUp = new AtomicBoolean(false);
        registerRollbackCleanup(storagePath, cleanedUp);

        IncidentAttachment attachment = new IncidentAttachment(
            incident,
            currentUser,
            cleanName,
            resolvedContentType,
            file.getSize(),
            storagePath,
            description != null ? description.trim() : null
        );

        try {
            IncidentAttachment saved = attachmentRepository.saveAndFlush(attachment);
            log.info("Persisted evidence attachment '{}' ({}) for incident '{}'", cleanName, storedFilename, incidentId);
            return toResponse(saved);
        } catch (RuntimeException | Error ex) {
            if (cleanedUp.compareAndSet(false, true)) {
                log.warn("Database persistence failed for attachment '{}'; removing stored object '{}'", cleanName, storagePath);
                storageProvider.deleteQuietly(storagePath);
            }
            throw ex;
        }
    }

    private void registerRollbackCleanup(String storagePath, AtomicBoolean cleanedUp) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED && cleanedUp.compareAndSet(false, true)) {
                        storageProvider.deleteQuietly(storagePath);
                    }
                }
            });
        }
    }

    private void validateMagicBytes(String ext, MultipartFile file) {
        try (InputStream is = file.getInputStream()) {
            switch (ext) {
                case ".png" -> {
                    byte[] header = is.readNBytes(PNG_MAGIC.length);
                    if (header.length < PNG_MAGIC.length) {
                        throw new InvalidRequestException("File content does not match declared .png format");
                    }
                    for (int i = 0; i < PNG_MAGIC.length; i++) {
                        if (header[i] != PNG_MAGIC[i]) {
                            throw new InvalidRequestException("File content does not match declared .png format");
                        }
                    }
                }
                case ".jpg", ".jpeg" -> {
                    byte[] header = is.readNBytes(3);
                    if (header.length < 3
                            || header[0] != (byte) 0xFF
                            || header[1] != (byte) 0xD8
                            || header[2] != (byte) 0xFF) {
                        throw new InvalidRequestException("File content does not match declared " + ext + " format");
                    }
                }
                case ".gif" -> {
                    byte[] header = is.readNBytes(6);
                    String sig = new String(header, StandardCharsets.US_ASCII);
                    if (!"GIF87a".equals(sig) && !"GIF89a".equals(sig)) {
                        throw new InvalidRequestException("File content does not match declared .gif format");
                    }
                }
                case ".webp" -> {
                    byte[] header = is.readNBytes(12);
                    if (header.length < 12
                            || !"RIFF".equals(new String(header, 0, 4, StandardCharsets.US_ASCII))
                            || !"WEBP".equals(new String(header, 8, 4, StandardCharsets.US_ASCII))) {
                        throw new InvalidRequestException("File content does not match declared .webp format");
                    }
                }
                case ".pdf" -> {
                    byte[] header = is.readNBytes(5);
                    if (!"%PDF-".equals(new String(header, StandardCharsets.US_ASCII))) {
                        throw new InvalidRequestException("File content does not match declared .pdf format");
                    }
                }
                case ".txt" -> {
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = is.read(buffer)) != -1) {
                        for (int i = 0; i < read; i++) {
                            if (buffer[i] == 0x00) {
                                throw new InvalidRequestException("Binary content is not permitted inside .txt files");
                            }
                        }
                    }
                }
                default -> throw new InvalidRequestException("Unsupported file extension: " + ext);
            }
        } catch (IOException ex) {
            throw new InvalidRequestException("Unable to inspect uploaded file content: " + ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<IncidentAttachmentResponse> getIncidentAttachments(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        Incident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new InvalidRequestException("Incident not found with ID: " + incidentId));

        // Authorization check
        verifyIncidentEvidenceAccess(
            currentUser,
            incident,
            "Citizens are only permitted to view evidence for incidents they reported",
            "Operators are only permitted to view evidence for incidents assigned to them"
        );

        return attachmentRepository.findByIncidentIdOrderByCreatedAtDesc(incidentId)
            .stream()
            .map(this::toResponse)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public EvidenceDownload loadForDownload(UUID attachmentId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        IncidentAttachment attachment = attachmentRepository.findById(attachmentId)
            .orElseThrow(() -> new InvalidRequestException("Attachment not found with ID: " + attachmentId));

        // Authorization check
        verifyIncidentEvidenceAccess(
            currentUser,
            attachment.getIncident(),
            "You are not authorized to view this attachment",
            "Operators are only permitted to download evidence for incidents assigned to them"
        );

        Resource resource = storageProvider.load(attachment.getStoragePath(), attachment.getFileName());
        return new EvidenceDownload(
            resource,
            attachment.getFileName(),
            attachment.getFileType(),
            attachment.getFileSize()
        );
    }

    private void verifyIncidentEvidenceAccess(
            User currentUser,
            Incident incident,
            String citizenDeniedMessage,
            String operatorDeniedMessage) {
        if (currentUser.getRole() == Role.ROLE_ADMIN) {
            return;
        }
        if (currentUser.getRole() == Role.ROLE_OPERATOR) {
            if (incident == null || incident.getAssignedUser() == null
                    || !currentUser.getId().equals(incident.getAssignedUser().getId())) {
                throw new AccessDeniedException(operatorDeniedMessage);
            }
            return;
        }
        if (currentUser.getRole() == Role.ROLE_USER) {
            boolean isReporter = incident != null && reportRepository.findByIncidentId(incident.getId()).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException(citizenDeniedMessage);
            }
            return;
        }
        throw new AccessDeniedException(operatorDeniedMessage);
    }

    @Transactional(readOnly = true)
    public Resource loadAsResource(UUID attachmentId) {
        return loadForDownload(attachmentId).resource();
    }

    @Transactional(readOnly = true)
    public IncidentAttachment getAttachmentEntity(UUID attachmentId) {
        return attachmentRepository.findById(attachmentId).orElse(null);
    }

    public IncidentAttachmentResponse toResponse(IncidentAttachment a) {
        if (a == null) return null;
        User uploader = a.getUploader();
        UserSummaryResponse uploaderSummary = (uploader != null)
            ? new UserSummaryResponse(uploader.getId(), uploader.getEmail(), uploader.getFullName(), uploader.getRole())
            : null;

        return new IncidentAttachmentResponse(
            a.getId(),
            a.getIncident() != null ? a.getIncident().getId() : null,
            a.getFileName(),
            a.getFileType(),
            a.getFileSize(),
            a.getDescription(),
            uploaderSummary,
            a.getCreatedAt(),
            "/api/v1/attachments/" + a.getId() + "/download"
        );
    }
}
