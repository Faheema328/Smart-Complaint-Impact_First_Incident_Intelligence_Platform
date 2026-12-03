package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.service.StorageApplicationService;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AttachmentController {

    private static final Map<String, MediaType> EXTENSION_MEDIA_TYPES = Map.of(
        ".jpg", MediaType.IMAGE_JPEG,
        ".jpeg", MediaType.IMAGE_JPEG,
        ".png", MediaType.IMAGE_PNG,
        ".webp", MediaType.parseMediaType("image/webp"),
        ".gif", MediaType.IMAGE_GIF,
        ".pdf", MediaType.APPLICATION_PDF,
        ".txt", MediaType.TEXT_PLAIN
    );

    private final StorageApplicationService storageService;

    public AttachmentController(StorageApplicationService storageService) {
        this.storageService = storageService;
    }

    @PostMapping(value = "/incidents/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<IncidentAttachmentResponse>> uploadAttachment(
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "description", required = false) String description) {
        IncidentAttachmentResponse response = storageService.store(id, file, description);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/incidents/{id}/attachments")
    public ResponseEntity<ApiResponse<List<IncidentAttachmentResponse>>> getIncidentAttachments(@PathVariable UUID id) {
        List<IncidentAttachmentResponse> list = storageService.getIncidentAttachments(id);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/attachments/{id}/download")
    public ResponseEntity<Resource> downloadAttachment(@PathVariable UUID id) {
        StorageApplicationService.EvidenceDownload download = storageService.loadForDownload(id);
        MediaType mediaType = resolveMediaTypeFromFilename(download.fileName());
        ContentDisposition disposition = ContentDisposition.inline()
            .filename(download.fileName(), StandardCharsets.UTF_8)
            .build();

        ResponseEntity.BodyBuilder responseBuilder = ResponseEntity.ok()
            .contentType(mediaType)
            .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
            .header("X-Content-Type-Options", "nosniff");

        if (download.fileSize() > 0) {
            responseBuilder.contentLength(download.fileSize());
        }

        return responseBuilder.body(download.resource());
    }

    private MediaType resolveMediaTypeFromFilename(String fileName) {
        if (fileName != null) {
            int dotIdx = fileName.lastIndexOf('.');
            if (dotIdx != -1) {
                String ext = fileName.substring(dotIdx).toLowerCase(Locale.ROOT);
                MediaType mapped = EXTENSION_MEDIA_TYPES.get(ext);
                if (mapped != null) {
                    return mapped;
                }
            }
            return MediaTypeFactory.getMediaType(fileName)
                .orElse(MediaType.APPLICATION_OCTET_STREAM);
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
