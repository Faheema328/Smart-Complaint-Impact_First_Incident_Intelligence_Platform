package com.smartcomplaint.engine.controller;

import com.smartcomplaint.engine.dto.common.ApiResponse;
import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.response.CommentResponse;
import com.smartcomplaint.engine.service.CommunicationApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/incidents")
public class CommunicationController {

    private final CommunicationApplicationService communicationService;

    public CommunicationController(CommunicationApplicationService communicationService) {
        this.communicationService = communicationService;
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<ApiResponse<CommentResponse>> addComment(
            @PathVariable UUID id,
            @Valid @RequestBody CreateCommentRequest request) {
        CommentResponse response = communicationService.addComment(id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{id}/comments")
    public ResponseEntity<ApiResponse<List<CommentResponse>>> getIncidentComments(@PathVariable UUID id) {
        List<CommentResponse> comments = communicationService.getIncidentComments(id);
        return ResponseEntity.ok(ApiResponse.success(comments));
    }
}
