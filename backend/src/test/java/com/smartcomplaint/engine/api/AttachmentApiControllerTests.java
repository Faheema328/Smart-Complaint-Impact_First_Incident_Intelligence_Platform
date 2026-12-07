package com.smartcomplaint.engine.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartcomplaint.engine.dto.request.CreateCommentRequest;
import com.smartcomplaint.engine.dto.request.CreateReportRequest;
import com.smartcomplaint.engine.dto.response.ImpactRippleResponse;
import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.model.entity.Category;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.IncidentAttachment;
import com.smartcomplaint.engine.model.entity.Location;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.CategoryRepository;
import com.smartcomplaint.engine.repository.IncidentAttachmentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.LocationRepository;
import com.smartcomplaint.engine.repository.UserRepository;
import com.smartcomplaint.engine.security.JwtService;
import com.smartcomplaint.engine.service.ReportApplicationService;
import com.smartcomplaint.engine.service.StorageApplicationService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
class AttachmentApiControllerTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private UserRepository userRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private LocationRepository locationRepository;
    @Autowired private IncidentRepository incidentRepository;
    @Autowired private IncidentAttachmentRepository attachmentRepository;
    @Autowired private ReportApplicationService reportApplicationService;

    private User citizenA;
    private User citizenB;
    private User operator;
    private String tokenCitizenA;
    private String tokenCitizenB;
    private String tokenOperator;
    private Category category;
    private Location location;
    private Incident incidentA;

    private final List<Path> filesToCleanup = new ArrayList<>();

    @BeforeEach
    void setUp() {
        citizenA = userRepository.save(new User("attach_citizen_a@campus.edu", "pass123", "Citizen Attach A", Role.ROLE_USER));
        citizenB = userRepository.save(new User("attach_citizen_b@campus.edu", "pass123", "Citizen Attach B", Role.ROLE_USER));
        operator = userRepository.save(new User("attach_operator@campus.edu", "pass123", "Operator Attach", Role.ROLE_OPERATOR));

        tokenCitizenA = jwtService.generateToken(citizenA);
        tokenCitizenB = jwtService.generateToken(citizenB);
        tokenOperator = jwtService.generateToken(operator);

        category = categoryRepository.save(new Category("ATTACH_CAT", "Attachment Category", "Desc", 1.4));
        location = locationRepository.save(new Location("ATTACH_LOC", "Hostel Roof", "Campus", "Roof", "Top"));

        CreateReportRequest reportReq = new CreateReportRequest(
            "Attachment Test Incident",
            "Testing incident attachment upload and security guards",
            category.getId(),
            location.getId(),
            12,
            false,
            7,
            7,
            citizenA.getId()
        );
        ImpactRippleResponse ripple = reportApplicationService.submitReport(reportReq);
        incidentA = incidentRepository.findById(ripple.getIncident().getId()).orElseThrow();
    }

    @AfterEach
    void tearDown() {
        for (Path p : filesToCleanup) {
            try {
                Files.deleteIfExists(p);
            } catch (IOException ignored) {}
        }
        filesToCleanup.clear();
    }

    private void trackCleanup(UUID attachmentId) {
        attachmentRepository.findById(attachmentId).ifPresent(a -> {
            if (a.getStoragePath() != null) {
                filesToCleanup.add(Paths.get(a.getStoragePath()));
            }
        });
    }

    @Test
    @DisplayName("1. Upload Allowed File — Citizen can upload valid PNG image to own incident")
    void testCitizenUploadAllowedFile() throws Exception {
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 13};
        MockMultipartFile file = new MockMultipartFile(
            "file", "panel_inspection.png", "image/png", pngContent
        );

        MvcResult result = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .param("description", "Inspection photo of damaged panel")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.fileName").value("panel_inspection.png"))
            .andExpect(jsonPath("$.data.fileType").value("image/png"))
            .andExpect(jsonPath("$.data.description").value("Inspection photo of damaged panel"))
            .andExpect(jsonPath("$.data.downloadUrl").exists())
            .andReturn();

        UUID attId = UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);
    }

    @Test
    @DisplayName("2. Retrieve Metadata — Citizen can retrieve attachment metadata list for own incident")
    void testCitizenRetrieveAttachmentMetadata() throws Exception {
        byte[] txtContent = "Multimeter reading: 230V stable".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "reading.txt", "text/plain", txtContent);

        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();
        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(1))))
            .andExpect(jsonPath("$.data[0].fileName").value("reading.txt"));
    }

    @Test
    @DisplayName("3. Stranger Metadata Isolation — Citizen cannot access another user's attachment list")
    void testCitizenCannotAccessOtherUserAttachmentList() throws Exception {
        mockMvc.perform(get("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.message").value("Citizens are only permitted to view evidence for incidents they reported"));
    }

    @Test
    @DisplayName("4. Stranger Upload Isolation — Citizen cannot upload evidence to another user's incident")
    void testCitizenCannotUploadToOtherUserIncident() throws Exception {
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3};
        MockMultipartFile file = new MockMultipartFile("file", "evidence.png", "image/png", pngContent);

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.message").value("Citizens are only permitted to upload evidence for incidents they reported"));
    }

    @Test
    @DisplayName("5. Download Own Attachment — Citizen can download their own uploaded attachment binary")
    void testCitizenCanDownloadOwnAttachment() throws Exception {
        byte[] docBytes = "Voltage reading log: 232V, 230V, 231V".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "volt_log.txt", "text/plain", docBytes);

        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();
        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attId)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(content().bytes(docBytes));
    }

    @Test
    @DisplayName("6. Stranger Download Isolation — Citizen cannot download another user's attachment")
    void testCitizenCannotDownloadOtherUserAttachment() throws Exception {
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 4, 5, 6};
        MockMultipartFile file = new MockMultipartFile("file", "secret_proof.png", "image/png", pngContent);

        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();
        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attId)
                .header("Authorization", "Bearer " + tokenCitizenB))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.error.message").value("You are not authorized to view this attachment"));
    }

    @Test
    @DisplayName("7. Size Guard — Files exceeding 10MB limit are rejected with HTTP 400 Bad Request")
    void testOversizedFileRejected() throws Exception {
        // 11MB dummy payload
        byte[] oversized = new byte[11 * 1024 * 1024];
        MockMultipartFile bigFile = new MockMultipartFile("file", "huge_dump.pdf", "application/pdf", oversized);

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(bigFile)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.message").value("File exceeds maximum allowed size of 10MB"));
    }

    @Test
    @DisplayName("8. Extension Guard — Unsupported file extensions (.exe) are rejected with HTTP 400 Bad Request")
    void testUnsupportedExtensionRejected() throws Exception {
        MockMultipartFile exeFile = new MockMultipartFile("file", "trojan.exe", "application/octet-stream", "MZ".getBytes());

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(exeFile)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.message", containsString("is not permitted")));
    }

    @Test
    @DisplayName("9. Path Traversal Guard — Malicious path traversal filenames are explicitly rejected with HTTP 400")
    void testPathTraversalAttemptRejected() throws Exception {
        MockMultipartFile traversalFile = new MockMultipartFile(
            "file", "../../../etc_passwd.txt", "text/plain", "malicious payload".getBytes()
        );

        long attachmentCountBefore = attachmentRepository.count();

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(traversalFile)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.error.message", containsString("path traversal")));

        // 1. Verify no attachment record was persisted
        assertThat(attachmentRepository.count()).isEqualTo(attachmentCountBefore);

        // 2. Verify no file exists with that name in the storage directory or outside
        Path rootUploads = Paths.get("./uploads/evidence").toAbsolutePath().normalize();
        assertThat(Files.exists(rootUploads.resolve("etc_passwd.txt"))).isFalse();
        assertThat(Files.exists(rootUploads.resolve("../../../etc_passwd.txt").normalize())).isFalse();

        // 3. Verify directory separator attempts are also rejected
        MockMultipartFile winTraversal = new MockMultipartFile(
            "file", "..\\..\\win_config.txt", "text/plain", "malicious payload".getBytes()
        );
        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(winTraversal)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
    }

    @Test
    @DisplayName("9b. Storage Directory Isolation — Legitimate files are stored strictly within the configured root")
    void testStorageDirectoryIsolation() throws Exception {
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3, 4};
        MockMultipartFile safeFile = new MockMultipartFile(
            "file", "safe_proof.png", "image/png", pngContent
        );
        MvcResult result = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(safeFile)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();

        UUID attId = UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        IncidentAttachment attachment = attachmentRepository.findById(attId).orElseThrow();
        Path storedPath = Paths.get(attachment.getStoragePath()).normalize();
        Path rootDir = Paths.get("./uploads/evidence").toAbsolutePath().normalize();
        assertThat(storedPath.startsWith(rootDir)).isTrue();
        assertThat(storedPath.getParent()).isEqualTo(rootDir);
        assertThat(Files.exists(storedPath)).isTrue();
    }

    @Test
    @DisplayName("10. Thread Linkage Consistency — Attachment linked to incident comment reflects matching metadata")
    void testAttachmentCommentLinkageConsistency() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "fluke_reading.pdf", "application/pdf", "%PDF-1.4".getBytes());
        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .param("description", "Multimeter calibration certificate")
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();

        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        // Citizen links attachment to comment thread
        String commentPayload = "{\"content\":\"Attached fluke calibration report\",\"messageType\":\"MESSAGE\",\"attachmentId\":\"" + attId + "\"}";
        mockMvc.perform(post("/api/v1/incidents/{id}/comments", incidentA.getId())
                .header("Authorization", "Bearer " + tokenCitizenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(commentPayload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.attachment.id").value(attId.toString()))
            .andExpect(jsonPath("$.data.attachment.fileName").value("fluke_reading.pdf"))
            .andExpect(jsonPath("$.data.attachment.description").value("Multimeter calibration certificate"));
    }

    @Test
    @DisplayName("11. Missing Stored File — Deleted local file returns clean HTTP 404 instead of 500")
    void testMissingLocalFileReturnsNotFound() throws Exception {
        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 7, 8, 9};
        MockMultipartFile file = new MockMultipartFile("file", "ephemeral_proof.png", "image/png", pngContent);
        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(file)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();

        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        IncidentAttachment attachment = attachmentRepository.findById(attId).orElseThrow();
        Files.deleteIfExists(Paths.get(attachment.getStoragePath()));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attId)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.error.code").value("RESOURCE_NOT_FOUND"));
    }

    @Test
    @DisplayName("12. Content-Type Spoofing Guard — .txt uploaded with text/html Content-Type downloads as text/plain with nosniff")
    void testSpoofedHtmlContentTypeOnTxtAttachmentServesTextPlainWithNosniff() throws Exception {
        byte[] payload = "<script>alert('xss')</script>".getBytes();
        MockMultipartFile spoofedFile = new MockMultipartFile(
            "file", "diagnostic_log.txt", "text/html", payload
        );

        MvcResult uploadResult = mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(spoofedFile)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isCreated())
            .andReturn();

        UUID attId = UUID.fromString(objectMapper.readTree(uploadResult.getResponse().getContentAsString()).path("data").path("id").asText());
        trackCleanup(attId);

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attId)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isOk())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("Content-Type", startsWith("text/plain")))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(content().bytes(payload));
    }

    @Test
    @DisplayName("13. Magic-Byte Validation — Executable payload renamed to .png is rejected with HTTP 400")
    void testExecutableSpoofedAsPngRejected() throws Exception {
        MockMultipartFile fakePng = new MockMultipartFile(
            "file", "malware.png", "image/png", "MZ\u0090\u0000disguised_executable".getBytes()
        );

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(fakePng)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
    }

    @Test
    @DisplayName("14. Binary-in-Text Guard — Binary NUL-byte payload disguised as .txt is rejected with HTTP 400")
    void testBinaryPayloadDisguisedAsTxtRejected() throws Exception {
        MockMultipartFile binaryAsTxt = new MockMultipartFile(
            "file", "binary_dump.txt", "text/plain", new byte[]{'E', 'L', 'F', 0x00, 0x01, 0x02}
        );

        mockMvc.perform(multipart("/api/v1/incidents/{id}/attachments", incidentA.getId())
                .file(binaryAsTxt)
                .header("Authorization", "Bearer " + tokenCitizenA))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
    }
}
