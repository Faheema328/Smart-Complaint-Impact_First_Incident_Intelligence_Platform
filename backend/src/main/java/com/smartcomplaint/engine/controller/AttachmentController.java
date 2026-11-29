package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.service.StorageApplicationService;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AttachmentController {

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
        Resource resource = storageService.loadAsResource(id);

        String contentType = "application/octet-stream";
        try {
            String probeType = Files.probeContentType(Paths.get(resource.getFile().getAbsolutePath()));
            if (probeType != null) {
                contentType = probeType;
            }
        } catch (IOException ignored) {}

        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resource.getFilename() + "\"")
            .body(resource);
    }
}
