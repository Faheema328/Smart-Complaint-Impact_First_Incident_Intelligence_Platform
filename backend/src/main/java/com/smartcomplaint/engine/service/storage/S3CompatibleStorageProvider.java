package com.smartcomplaint.engine.service.storage;

import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.util.UUID;

/**
 * Private S3-compatible evidence storage provider using AWS SDK v2
 * (supports Supabase Storage S3 protocol and legacy R2 configuration).
 */
@Component
@ConditionalOnExpression(
    "'${app.storage.provider:local}'.equalsIgnoreCase('s3') "
    + "|| '${app.storage.provider:local}'.equalsIgnoreCase('supabase') "
    + "|| '${app.storage.provider:local}'.equalsIgnoreCase('r2')"
)
public class S3CompatibleStorageProvider implements EvidenceStorageProvider {

    private static final Logger log = LoggerFactory.getLogger(S3CompatibleStorageProvider.class);

    private final S3StorageProperties properties;
    private final boolean ownsClient;
    private volatile S3Client s3Client;

    @Autowired
    public S3CompatibleStorageProvider(S3StorageProperties properties) {
        this.properties = properties;
        this.ownsClient = true;
        if (properties.isConfigured()) {
            log.info(
                "Configured S3-compatible evidence storage provider for bucket '{}' in region '{}'",
                properties.getBucket().trim(),
                properties.getRegion().trim()
            );
        } else {
            log.warn(
                "S3-compatible evidence storage provider is active, but storage environment variables "
                + "(STORAGE_ENDPOINT, STORAGE_REGION, STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY) are not fully configured"
            );
        }
    }

    public S3CompatibleStorageProvider(S3Client s3Client, S3StorageProperties properties) {
        this.s3Client = s3Client;
        this.properties = properties;
        this.ownsClient = false;
    }

    @Override
    public String store(UUID incidentId, String storedFilename, InputStream inputStream, long size, String contentType) {
        S3Client client = getOrCreateClient();
        String bucket = requireBucket();
        String objectKey = buildObjectKey(incidentId, storedFilename);
        String resolvedContentType = (contentType != null && !contentType.isBlank())
            ? contentType
            : "application/octet-stream";

        PutObjectRequest putRequest = PutObjectRequest.builder()
            .bucket(bucket)
            .key(objectKey)
            .contentType(resolvedContentType)
            .contentLength(size)
            .build();

        try {
            client.putObject(putRequest, RequestBody.fromInputStream(inputStream, size));
            return objectKey;
        } catch (SdkException e) {
            log.error("Failed to upload evidence object '{}' to bucket '{}': {}", objectKey, bucket, e.getMessage());
            throw new InvalidRequestException("Failed to persist evidence file to object storage");
        }
    }

    @Override
    public Resource load(String storagePath, String originalFilename) {
        if (storagePath == null || storagePath.isBlank()) {
            throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
        }
        if (looksLikeLegacyFilesystemPath(storagePath)) {
            log.warn("Evidence '{}' references a legacy local filesystem path '{}' unavailable in object storage", originalFilename, storagePath);
            throw new ResourceNotFoundException("Evidence file is no longer available in storage: " + originalFilename);
        }

        S3Client client = getOrCreateClient();
        String bucket = requireBucket();
        GetObjectRequest getRequest = GetObjectRequest.builder()
            .bucket(bucket)
            .key(storagePath)
            .build();

        try {
            ResponseInputStream<GetObjectResponse> s3Stream = client.getObject(getRequest);
            Long contentLength = s3Stream.response().contentLength();
            return new StreamingEvidenceResource(
                s3Stream,
                originalFilename,
                contentLength != null ? contentLength : -1L
            );
        } catch (NoSuchKeyException e) {
            log.warn("Evidence object '{}' missing in bucket '{}'", storagePath, bucket);
            throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                log.warn("Evidence object '{}' returned 404 from bucket '{}'", storagePath, bucket);
                throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
            }
            log.error("Failed to retrieve evidence object '{}' from bucket '{}' (HTTP {})", storagePath, bucket, e.statusCode());
            throw new IllegalStateException("Failed to retrieve evidence file from object storage");
        } catch (SdkException e) {
            log.error("Failed to stream evidence object '{}' from bucket '{}': {}", storagePath, bucket, e.getMessage());
            throw new IllegalStateException("Failed to retrieve evidence file from object storage");
        }
    }

    @Override
    public void deleteQuietly(String storagePath) {
        if (storagePath == null || storagePath.isBlank() || looksLikeLegacyFilesystemPath(storagePath)) {
            return;
        }
        if (!properties.isConfigured() && s3Client == null) {
            return;
        }

        try {
            S3Client client = getOrCreateClient();
            String bucket = requireBucket();
            client.deleteObject(DeleteObjectRequest.builder()
                .bucket(bucket)
                .key(storagePath)
                .build());
            log.info("Deleted orphaned evidence object '{}'", storagePath);
        } catch (Exception e) {
            log.warn("Failed best-effort cleanup of object '{}': {}", storagePath, e.getMessage());
        }
    }

    @PreDestroy
    public void close() {
        if (ownsClient && s3Client != null) {
            s3Client.close();
        }
    }

    static String buildObjectKey(UUID incidentId, String storedFilename) {
        return "evidence/" + incidentId + "/" + storedFilename;
    }

    static boolean looksLikeLegacyFilesystemPath(String storagePath) {
        String normalized = storagePath.trim();
        return normalized.startsWith("/")
            || normalized.startsWith("\\")
            || normalized.startsWith("./")
            || normalized.startsWith(".\\")
            || normalized.matches("^[A-Za-z]:[/\\\\].*");
    }

    static S3Configuration buildServiceConfiguration() {
        return S3Configuration.builder()
            .pathStyleAccessEnabled(true)
            .build();
    }

    S3Client buildS3Client() {
        if (properties.getEndpoint() == null || properties.getEndpoint().isBlank()) {
            throw new IllegalStateException("Object storage endpoint (STORAGE_ENDPOINT) must be configured explicitly");
        }
        if (properties.getRegion() == null || properties.getRegion().isBlank()) {
            throw new IllegalStateException("Object storage region (STORAGE_REGION) must be configured explicitly");
        }
        if (properties.getBucket() == null || properties.getBucket().isBlank()) {
            throw new IllegalStateException("Object storage bucket (STORAGE_BUCKET) must be configured explicitly");
        }
        if (properties.getAccessKeyId() == null || properties.getAccessKeyId().isBlank()
                || properties.getSecretAccessKey() == null || properties.getSecretAccessKey().isBlank()) {
            throw new IllegalStateException("Object storage credentials (STORAGE_ACCESS_KEY_ID / STORAGE_SECRET_ACCESS_KEY) are not configured");
        }

        URI endpointUri;
        try {
            endpointUri = URI.create(properties.getEndpoint().trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("Invalid object storage endpoint URI");
        }
        if (endpointUri.getScheme() == null || endpointUri.getHost() == null) {
            throw new IllegalStateException("Object storage endpoint URI must include scheme and host");
        }

        return S3Client.builder()
            .endpointOverride(endpointUri)
            .region(Region.of(properties.getRegion().trim()))
            .credentialsProvider(StaticCredentialsProvider.create(
                AwsBasicCredentials.create(
                    properties.getAccessKeyId().trim(),
                    properties.getSecretAccessKey().trim()
                )
            ))
            .serviceConfiguration(buildServiceConfiguration())
            .build();
    }

    private String requireBucket() {
        if (properties.getBucket() == null || properties.getBucket().isBlank()) {
            throw new IllegalStateException("Object storage bucket (STORAGE_BUCKET) is not configured");
        }
        return properties.getBucket().trim();
    }

    private S3Client getOrCreateClient() {
        S3Client existing = this.s3Client;
        if (existing != null) {
            return existing;
        }
        synchronized (this) {
            if (this.s3Client == null) {
                this.s3Client = buildS3Client();
            }
            return this.s3Client;
        }
    }

    static final class StreamingEvidenceResource extends InputStreamResource {
        private final String filename;
        private final long contentLength;

        StreamingEvidenceResource(InputStream inputStream, String filename, long contentLength) {
            super(inputStream);
            this.filename = filename;
            this.contentLength = contentLength;
        }

        @Override
        public String getFilename() {
            return filename;
        }

        @Override
        public long contentLength() throws IOException {
            return contentLength >= 0 ? contentLength : super.contentLength();
        }
    }
}
