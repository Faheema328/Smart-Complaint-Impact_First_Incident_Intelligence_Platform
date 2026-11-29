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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class StorageApplicationService {

    private static final Logger log = LoggerFactory.getLogger(StorageApplicationService.class);

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".txt");
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
        "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf", "text/plain"
    );

    private final Path rootLocation;
    private final IncidentAttachmentRepository attachmentRepository;
    private final IncidentRepository incidentRepository;
    private final ReportRepository reportRepository;
    private final CurrentUserService currentUserService;

    public StorageApplicationService(
            @Value("${app.upload.dir:./uploads/evidence}") String uploadDir,
            IncidentAttachmentRepository attachmentRepository,
            IncidentRepository incidentRepository,
            ReportRepository reportRepository,
            CurrentUserService currentUserService) {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.attachmentRepository = attachmentRepository;
        this.incidentRepository = incidentRepository;
        this.reportRepository = reportRepository;
        this.currentUserService = currentUserService;

        try {
            Files.createDirectories(this.rootLocation);
            log.info("Initialized secure evidence upload directory at: {}", this.rootLocation);
        } catch (IOException e) {
            log.error("Could not initialize upload storage location", e);
        }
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

        // Ownership / Authorization check: Citizens can only upload for incidents they filed
        if (currentUser.getRole() == Role.ROLE_USER) {
            boolean isReporter = reportRepository.findByIncidentId(incidentId).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("Citizens are only permitted to upload evidence for incidents they reported");
            }
        }

        // Generate collision-proof file name on disk
        String storedFilename = UUID.randomUUID().toString() + ext;
        Path destinationFile = this.rootLocation.resolve(storedFilename).normalize();

        // Path traversal guard
        if (!destinationFile.getParent().equals(this.rootLocation)) {
            throw new InvalidRequestException("Cannot store file outside current storage directory");
        }

        try {
            Files.copy(file.getInputStream(), destinationFile, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            log.error("Failed to store file: " + cleanName, e);
            throw new InvalidRequestException("Failed to persist file storage: " + e.getMessage());
        }

        IncidentAttachment attachment = new IncidentAttachment(
            incident,
            currentUser,
            cleanName,
            contentType != null ? contentType : "application/octet-stream",
            file.getSize(),
            destinationFile.toString(),
            description != null ? description.trim() : null
        );

        IncidentAttachment saved = attachmentRepository.save(attachment);
        log.info("Persisted evidence attachment '{}' ({}) for incident '{}'", cleanName, storedFilename, incidentId);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<IncidentAttachmentResponse> getIncidentAttachments(UUID incidentId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        // Authorization check
        if (currentUser.getRole() == Role.ROLE_USER) {
            boolean isReporter = reportRepository.findByIncidentId(incidentId).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("Citizens are only permitted to view evidence for incidents they reported");
            }
        }

        return attachmentRepository.findByIncidentIdOrderByCreatedAtDesc(incidentId)
            .stream()
            .map(this::toResponse)
            .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Resource loadAsResource(UUID attachmentId) {
        User currentUser = currentUserService.getCurrentUser()
            .orElseThrow(() -> new AccessDeniedException("Authentication required"));

        IncidentAttachment attachment = attachmentRepository.findById(attachmentId)
            .orElseThrow(() -> new InvalidRequestException("Attachment not found with ID: " + attachmentId));

        // Authorization check
        if (currentUser.getRole() == Role.ROLE_USER) {
            boolean isReporter = reportRepository.findByIncidentId(attachment.getIncident().getId()).stream()
                .anyMatch(r -> r.getReporter() != null && currentUser.getId().equals(r.getReporter().getId()));
            if (!isReporter) {
                throw new AccessDeniedException("You are not authorized to view this attachment");
            }
        }

        try {
            Path file = Paths.get(attachment.getStoragePath());
            Resource resource = new UrlResource(file.toUri());
            if (resource.exists() || resource.isReadable()) {
                return resource;
            } else {
                throw new InvalidRequestException("Could not read file: " + attachment.getFileName());
            }
        } catch (MalformedURLException e) {
            throw new InvalidRequestException("Could not read file: " + attachment.getFileName());
        }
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
