package com.smartcomplaint.engine.service.storage;

import com.smartcomplaint.engine.controller.AttachmentController;
import com.smartcomplaint.engine.dto.response.IncidentAttachmentResponse;
import com.smartcomplaint.engine.exception.GlobalExceptionHandler;
import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import com.smartcomplaint.engine.model.entity.Incident;
import com.smartcomplaint.engine.model.entity.IncidentAttachment;
import com.smartcomplaint.engine.model.entity.Report;
import com.smartcomplaint.engine.model.entity.User;
import com.smartcomplaint.engine.model.enums.Role;
import com.smartcomplaint.engine.repository.IncidentAttachmentRepository;
import com.smartcomplaint.engine.repository.IncidentRepository;
import com.smartcomplaint.engine.repository.ReportRepository;
import com.smartcomplaint.engine.security.CurrentUserService;
import com.smartcomplaint.engine.service.StorageApplicationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectResponse;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class EvidenceStorageTests {

    @TempDir
    Path tempDir;

    private static final S3StorageProperties SUPABASE_TEST_PROPS = new S3StorageProperties(
        "https://xyzprojectref.storage.supabase.co/storage/v1/s3",
        "smart-complaint-evidence",
        "test-access-key",
        "test-secret-key",
        "ap-south-1"
    );

    @Configuration
    @EnableConfigurationProperties(S3StorageProperties.class)
    static class StoragePropertiesTestConfig {
    }

    @Test
    @DisplayName("LocalEvidenceStorageProvider stores, loads, and cleans up files safely")
    void localProviderRoundTripAndMissingGuard() throws Exception {
        LocalEvidenceStorageProvider provider = new LocalEvidenceStorageProvider(tempDir.toString());
        UUID incidentId = UUID.randomUUID();
        byte[] payload = "local evidence bytes".getBytes(StandardCharsets.UTF_8);

        String storedPath = provider.store(
            incidentId,
            "sample.txt",
            new ByteArrayInputStream(payload),
            payload.length,
            "text/plain"
        );

        Resource loaded = provider.load(storedPath, "sample.txt");
        assertThat(loaded.exists()).isTrue();
        try (var in = loaded.getInputStream()) {
            assertThat(in.readAllBytes()).isEqualTo(payload);
        }

        provider.deleteQuietly(storedPath);
        assertThatThrownBy(() -> provider.load(storedPath, "sample.txt"))
            .isInstanceOf(ResourceNotFoundException.class);

        assertThatThrownBy(() -> provider.store(
            incidentId,
            "../escape.txt",
            new ByteArrayInputStream(payload),
            payload.length,
            "text/plain"
        )).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    @DisplayName("S3CompatibleStorageProvider uploads object key and streams downloads without local filesystem dependency")
    void s3ProviderUploadAndStreamingDownload() throws Exception {
        InMemoryS3Fake fakeS3 = new InMemoryS3Fake();
        S3CompatibleStorageProvider provider = new S3CompatibleStorageProvider(fakeS3.asClient(), SUPABASE_TEST_PROPS);

        UUID incidentId = UUID.randomUUID();
        byte[] pngBytes = new byte[]{(byte) 0x89, 'P', 'N', 'G', 1, 2, 3};

        String objectKey = provider.store(
            incidentId,
            "proof.png",
            new ByteArrayInputStream(pngBytes),
            pngBytes.length,
            "image/png"
        );

        assertThat(objectKey).isEqualTo("evidence/" + incidentId + "/proof.png");
        assertThat(fakeS3.putCalls).hasSize(1);
        assertThat(fakeS3.putCalls.get(0).bucket()).isEqualTo("smart-complaint-evidence");
        assertThat(fakeS3.putCalls.get(0).key()).isEqualTo(objectKey);
        assertThat(fakeS3.putCalls.get(0).contentType()).isEqualTo("image/png");
        assertThat(fakeS3.putCalls.get(0).contentLength()).isEqualTo(pngBytes.length);

        Resource downloaded = provider.load(objectKey, "damage_photo.png");
        assertThat(downloaded).isInstanceOf(InputStreamResource.class);
        assertThat(downloaded.getFilename()).isEqualTo("damage_photo.png");
        assertThat(downloaded.contentLength()).isEqualTo(pngBytes.length);
        try (var in = downloaded.getInputStream()) {
            assertThat(in.readAllBytes()).isEqualTo(pngBytes);
        }
    }

    @Test
    @DisplayName("S3CompatibleStorageProvider handles missing objects and legacy filesystem paths with 404 ResourceNotFoundException")
    void s3ProviderHandlesMissingObjectsAndLegacyPathsGracefully() {
        InMemoryS3Fake fakeS3 = new InMemoryS3Fake();
        S3CompatibleStorageProvider provider = new S3CompatibleStorageProvider(fakeS3.asClient(), SUPABASE_TEST_PROPS);

        assertThatThrownBy(() -> provider.load("/app/uploads/evidence/legacy.png", "legacy.png"))
            .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> provider.load("C:\\uploads\\evidence\\legacy.png", "legacy.png"))
            .isInstanceOf(ResourceNotFoundException.class);
        assertThat(fakeS3.getCalls).isEmpty();

        assertThatThrownBy(() -> provider.load("evidence/" + UUID.randomUUID() + "/missing.png", "missing.png"))
            .isInstanceOf(ResourceNotFoundException.class);
        assertThat(fakeS3.getCalls).hasSize(1);
    }

    @Test
    @DisplayName("StorageApplicationService cleans up uploaded object when database persistence fails")
    void databasePersistenceFailureCleansUpUploadedObject() {
        InMemoryS3Fake fakeS3 = new InMemoryS3Fake();
        S3CompatibleStorageProvider s3Provider = new S3CompatibleStorageProvider(fakeS3.asClient(), SUPABASE_TEST_PROPS);

        UUID incidentId = UUID.randomUUID();
        User citizen = new User("citizen@campus.edu", "hash", "Citizen One", Role.ROLE_USER);
        citizen.setId(UUID.randomUUID());
        Incident incident = new Incident();
        incident.setId(incidentId);
        Report report = new Report();
        report.setReporter(citizen);

        IncidentAttachmentRepository failingAttachmentRepo = stubAttachmentRepo(Map.of(), true);
        IncidentRepository incidentRepo = stubIncidentRepo(Map.of(incidentId, incident));
        ReportRepository reportRepo = stubReportRepo(Map.of(incidentId, List.of(report)));

        StorageApplicationService service = new StorageApplicationService(
            s3Provider, failingAttachmentRepo, incidentRepo, reportRepo, fixedUserService(citizen)
        );

        byte[] pngContent = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2, 3, 4};
        MockMultipartFile file = new MockMultipartFile(
            "file", "leak_evidence.png", "image/png", pngContent
        );

        assertThatThrownBy(() -> service.store(incidentId, file, "Pipe burst"))
            .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(fakeS3.putCalls).hasSize(1);
        assertThat(fakeS3.deleteCalls).hasSize(1);
        assertThat(fakeS3.deleteCalls.get(0).bucket()).isEqualTo("smart-complaint-evidence");
        assertThat(fakeS3.deleteCalls.get(0).key()).isEqualTo(fakeS3.putCalls.get(0).key());
        assertThat(fakeS3.objects).isEmpty();
    }

    @Test
    @DisplayName("StorageApplicationService enforces citizen ownership checks when using S3-compatible provider")
    void citizenAuthorizationEnforcedWithS3Provider() {
        InMemoryS3Fake fakeS3 = new InMemoryS3Fake();
        S3CompatibleStorageProvider s3Provider = new S3CompatibleStorageProvider(fakeS3.asClient(), SUPABASE_TEST_PROPS);

        UUID incidentId = UUID.randomUUID();
        UUID attachmentId = UUID.randomUUID();
        User owner = new User("owner@campus.edu", "hash", "Owner", Role.ROLE_USER);
        owner.setId(UUID.randomUUID());
        User stranger = new User("stranger@campus.edu", "hash", "Stranger", Role.ROLE_USER);
        stranger.setId(UUID.randomUUID());

        Incident incident = new Incident();
        incident.setId(incidentId);
        Report report = new Report();
        report.setReporter(owner);

        IncidentAttachment stored = new IncidentAttachment(
            incident,
            owner,
            "evidence.pdf",
            "application/pdf",
            12L,
            "evidence/" + incidentId + "/obj.pdf",
            "Private proof"
        );
        stored.setId(attachmentId);

        StorageApplicationService service = new StorageApplicationService(
            s3Provider,
            stubAttachmentRepo(Map.of(attachmentId, stored), false),
            stubIncidentRepo(Map.of(incidentId, incident)),
            stubReportRepo(Map.of(incidentId, List.of(report))),
            fixedUserService(stranger)
        );

        byte[] hackPng = new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 1, 2};
        MockMultipartFile uploadFile = new MockMultipartFile("file", "hack.png", "image/png", hackPng);
        assertThatThrownBy(() -> service.store(incidentId, uploadFile, null))
            .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.loadForDownload(attachmentId))
            .isInstanceOf(AccessDeniedException.class);

        assertThat(fakeS3.putCalls).isEmpty();
        assertThat(fakeS3.getCalls).isEmpty();
    }

    @Test
    @DisplayName("AttachmentController streams InputStreamResource from S3 without resource.getFile() and handles MaxUploadSizeExceededException")
    void attachmentControllerStreamsS3ResourceAndHandlesMaxUploadSize() throws Exception {
        InMemoryS3Fake fakeS3 = new InMemoryS3Fake();
        S3CompatibleStorageProvider s3Provider = new S3CompatibleStorageProvider(fakeS3.asClient(), SUPABASE_TEST_PROPS);

        UUID incidentId = UUID.randomUUID();
        User owner = new User("owner@campus.edu", "hash", "Owner", Role.ROLE_USER);
        owner.setId(UUID.randomUUID());
        Incident incident = new Incident();
        incident.setId(incidentId);
        Report report = new Report();
        report.setReporter(owner);

        Map<UUID, IncidentAttachment> attachmentStore = new HashMap<>();
        StorageApplicationService service = new StorageApplicationService(
            s3Provider,
            stubAttachmentRepo(attachmentStore, false),
            stubIncidentRepo(Map.of(incidentId, incident)),
            stubReportRepo(Map.of(incidentId, List.of(report))),
            fixedUserService(owner)
        );

        byte[] content = "streamed-from-supabase-s3".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile upload = new MockMultipartFile("file", "meter_log.txt", "text/plain", content);
        IncidentAttachmentResponse uploaded = service.store(incidentId, upload, "Meter log");
        assertThat(uploaded.getDownloadUrl()).startsWith("/api/v1/attachments/").endsWith("/download");
        assertThat(fakeS3.objects).hasSize(1);

        AttachmentController controller = new AttachmentController(service);
        MockMvc standaloneMvc = MockMvcBuilders.standaloneSetup(controller)
            .setControllerAdvice(new GlobalExceptionHandler())
            .build();

        standaloneMvc.perform(get("/api/v1/attachments/{id}/download", uploaded.getId()))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", org.hamcrest.Matchers.startsWith("text/plain")))
            .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("meter_log.txt")))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(content().bytes(content));

        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        var oversizedResponse = handler.handleMaxUploadSizeExceeded(new MaxUploadSizeExceededException(10L * 1024 * 1024));
        assertThat(oversizedResponse.getStatusCode().value()).isEqualTo(413);
        assertThat(oversizedResponse.getBody()).isNotNull();
        assertThat(oversizedResponse.getBody().getError().code()).isEqualTo("FILE_TOO_LARGE");
        assertThat(oversizedResponse.getBody().getError().message()).isEqualTo("File exceeds maximum allowed size of 10MB");
    }

    @Test
    @DisplayName("S3StorageProperties and S3CompatibleStorageProvider enforce explicit region, valid Supabase endpoint, and path-style access")
    void supabaseEndpointExplicitRegionValidationAndPathStyleAccess() {
        // 1. Default region must be blank (no R2-specific 'auto' default)
        S3StorageProperties defaultProps = new S3StorageProperties();
        assertThat(defaultProps.getRegion()).isEmpty();
        assertThat(defaultProps.isConfigured()).isFalse();

        // 2. Missing region is rejected even when endpoint, bucket, and credentials are present
        S3StorageProperties missingRegionProps = new S3StorageProperties(
            "https://xyzprojectref.storage.supabase.co/storage/v1/s3",
            "smart-complaint-evidence",
            "access-key",
            "secret-key",
            "   "
        );
        assertThat(missingRegionProps.isConfigured()).isFalse();
        S3CompatibleStorageProvider missingRegionProvider = new S3CompatibleStorageProvider(missingRegionProps);
        assertThatThrownBy(missingRegionProvider::buildS3Client)
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("STORAGE_REGION");

        // 3. Endpoint without scheme/host is rejected
        S3StorageProperties invalidEndpointProps = new S3StorageProperties(
            "xyzprojectref.storage.supabase.co/storage/v1/s3",
            "smart-complaint-evidence",
            "access-key",
            "secret-key",
            "us-east-1"
        );
        S3CompatibleStorageProvider invalidEndpointProvider = new S3CompatibleStorageProvider(invalidEndpointProps);
        assertThatThrownBy(invalidEndpointProvider::buildS3Client)
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("scheme and host");

        // 4. Path-style access is always enabled
        assertThat(S3CompatibleStorageProvider.buildServiceConfiguration().pathStyleAccessEnabled()).isTrue();

        // 5. Valid Supabase S3 config builds S3Client cleanly and configures endpoint/region
        assertThat(SUPABASE_TEST_PROPS.isConfigured()).isTrue();
        S3CompatibleStorageProvider validProvider = new S3CompatibleStorageProvider(SUPABASE_TEST_PROPS);
        try (S3Client builtClient = validProvider.buildS3Client()) {
            assertThat(builtClient.serviceClientConfiguration().endpointOverride())
                .hasValue(java.net.URI.create("https://xyzprojectref.storage.supabase.co/storage/v1/s3"));
            assertThat(builtClient.serviceClientConfiguration().region().id()).isEqualTo("ap-south-1");
        }
    }

    @Test
    @DisplayName("Storage provider conditional wiring supports s3, supabase, legacy r2, and local fallback")
    void storageProviderConditionalWiringSupportsSupabaseAndLegacyR2() {
        ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(
                StoragePropertiesTestConfig.class,
                LocalEvidenceStorageProvider.class,
                S3CompatibleStorageProvider.class
            );

        runner.run(ctx -> {
            assertThat(ctx).hasSingleBean(LocalEvidenceStorageProvider.class);
            assertThat(ctx).doesNotHaveBean(S3CompatibleStorageProvider.class);
        });

        for (String providerValue : List.of("s3", "supabase", "r2")) {
            runner.withPropertyValues(
                "app.storage.provider=" + providerValue,
                "app.storage.s3.endpoint=https://xyzprojectref.storage.supabase.co/storage/v1/s3",
                "app.storage.s3.region=us-east-1",
                "app.storage.s3.bucket=smart-complaint-evidence",
                "app.storage.s3.access-key-id=test-key",
                "app.storage.s3.secret-access-key=test-secret"
            ).run(ctx -> {
                assertThat(ctx).hasSingleBean(S3CompatibleStorageProvider.class);
                assertThat(ctx).doesNotHaveBean(LocalEvidenceStorageProvider.class);
                S3StorageProperties props = ctx.getBean(S3StorageProperties.class);
                assertThat(props.isConfigured()).isTrue();
                assertThat(props.getRegion()).isEqualTo("us-east-1");
            });
        }
    }

    private static CurrentUserService fixedUserService(User user) {
        return new CurrentUserService(null) {
            @Override
            public Optional<User> getCurrentUser() {
                return Optional.ofNullable(user);
            }
        };
    }

    private static IncidentRepository stubIncidentRepo(Map<UUID, Incident> store) {
        return (IncidentRepository) Proxy.newProxyInstance(
            IncidentRepository.class.getClassLoader(),
            new Class<?>[]{IncidentRepository.class},
            (proxy, method, args) -> {
                if ("findById".equals(method.getName()) && args != null && args.length == 1) {
                    return Optional.ofNullable(store.get(args[0]));
                }
                throw new UnsupportedOperationException("Unexpected IncidentRepository method: " + method.getName());
            }
        );
    }

    private static ReportRepository stubReportRepo(Map<UUID, List<Report>> byIncident) {
        return (ReportRepository) Proxy.newProxyInstance(
            ReportRepository.class.getClassLoader(),
            new Class<?>[]{ReportRepository.class},
            (proxy, method, args) -> {
                if ("findByIncidentId".equals(method.getName()) && args != null && args.length == 1) {
                    return byIncident.getOrDefault(args[0], List.of());
                }
                throw new UnsupportedOperationException("Unexpected ReportRepository method: " + method.getName());
            }
        );
    }

    private static IncidentAttachmentRepository stubAttachmentRepo(Map<UUID, IncidentAttachment> store, boolean failOnSave) {
        Map<UUID, IncidentAttachment> mutableStore = new HashMap<>(store);
        return (IncidentAttachmentRepository) Proxy.newProxyInstance(
            IncidentAttachmentRepository.class.getClassLoader(),
            new Class<?>[]{IncidentAttachmentRepository.class},
            (proxy, method, args) -> {
                switch (method.getName()) {
                    case "saveAndFlush", "save" -> {
                        if (failOnSave) {
                            throw new DataIntegrityViolationException("Simulated DB write failure");
                        }
                        IncidentAttachment entity = (IncidentAttachment) args[0];
                        if (entity.getId() == null) {
                            entity.setId(UUID.randomUUID());
                        }
                        mutableStore.put(entity.getId(), entity);
                        return entity;
                    }
                    case "findById" -> {
                        return Optional.ofNullable(mutableStore.get(args[0]));
                    }
                    default -> throw new UnsupportedOperationException("Unexpected IncidentAttachmentRepository method: " + method.getName());
                }
            }
        );
    }

    private static final class InMemoryS3Fake {
        final Map<String, byte[]> objects = new HashMap<>();
        final Map<String, String> contentTypes = new HashMap<>();
        final List<PutObjectRequest> putCalls = new ArrayList<>();
        final List<GetObjectRequest> getCalls = new ArrayList<>();
        final List<DeleteObjectRequest> deleteCalls = new ArrayList<>();

        S3Client asClient() {
            return (S3Client) Proxy.newProxyInstance(
                S3Client.class.getClassLoader(),
                new Class<?>[]{S3Client.class},
                (proxy, method, args) -> {
                    switch (method.getName()) {
                        case "putObject" -> {
                            PutObjectRequest req = (PutObjectRequest) args[0];
                            RequestBody body = (RequestBody) args[1];
                            putCalls.add(req);
                            byte[] bytes;
                            try (var in = body.contentStreamProvider().newStream()) {
                                bytes = in.readAllBytes();
                            } catch (IOException e) {
                                throw new RuntimeException(e);
                            }
                            objects.put(req.bucket() + "/" + req.key(), bytes);
                            contentTypes.put(req.bucket() + "/" + req.key(), req.contentType());
                            return PutObjectResponse.builder().build();
                        }
                        case "getObject" -> {
                            GetObjectRequest req = (GetObjectRequest) args[0];
                            getCalls.add(req);
                            String fullKey = req.bucket() + "/" + req.key();
                            byte[] bytes = objects.get(fullKey);
                            if (bytes == null) {
                                throw NoSuchKeyException.builder().message("No such key: " + req.key()).build();
                            }
                            return new ResponseInputStream<>(
                                GetObjectResponse.builder()
                                    .contentLength((long) bytes.length)
                                    .contentType(contentTypes.getOrDefault(fullKey, "application/octet-stream"))
                                    .build(),
                                AbortableInputStream.create(new ByteArrayInputStream(bytes))
                            );
                        }
                        case "deleteObject" -> {
                            DeleteObjectRequest req = (DeleteObjectRequest) args[0];
                            deleteCalls.add(req);
                            objects.remove(req.bucket() + "/" + req.key());
                            return DeleteObjectResponse.builder().build();
                        }
                        case "close" -> {
                            return null;
                        }
                        default -> throw new UnsupportedOperationException("Unexpected S3Client method: " + method.getName());
                    }
                }
            );
        }
    }
}
