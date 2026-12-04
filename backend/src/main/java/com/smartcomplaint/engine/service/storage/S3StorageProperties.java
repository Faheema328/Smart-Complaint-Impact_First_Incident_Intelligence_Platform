package com.smartcomplaint.engine.service.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Environment-backed configuration properties for S3-compatible evidence object storage
 * (e.g., Supabase Storage S3 protocol or Cloudflare R2).
 */
@Component
@ConfigurationProperties(prefix = "app.storage.s3")
public class S3StorageProperties {

    private String endpoint = "";
    private String region = "";
    private String bucket = "";
    private String accessKeyId = "";
    private String secretAccessKey = "";

    public S3StorageProperties() {
    }

    public S3StorageProperties(String endpoint, String bucket, String accessKeyId, String secretAccessKey, String region) {
        this.endpoint = endpoint != null ? endpoint : "";
        this.bucket = bucket != null ? bucket : "";
        this.accessKeyId = accessKeyId != null ? accessKeyId : "";
        this.secretAccessKey = secretAccessKey != null ? secretAccessKey : "";
        this.region = region != null ? region : "";
    }

    public String getEndpoint() {
        return endpoint;
    }

    public void setEndpoint(String endpoint) {
        this.endpoint = endpoint != null ? endpoint : "";
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String region) {
        this.region = region != null ? region : "";
    }

    public String getBucket() {
        return bucket;
    }

    public void setBucket(String bucket) {
        this.bucket = bucket != null ? bucket : "";
    }

    public String getAccessKeyId() {
        return accessKeyId;
    }

    public void setAccessKeyId(String accessKeyId) {
        this.accessKeyId = accessKeyId != null ? accessKeyId : "";
    }

    public String getSecretAccessKey() {
        return secretAccessKey;
    }

    public void setSecretAccessKey(String secretAccessKey) {
        this.secretAccessKey = secretAccessKey != null ? secretAccessKey : "";
    }

    public boolean isConfigured() {
        return hasText(endpoint)
            && hasText(region)
            && hasText(bucket)
            && hasText(accessKeyId)
            && hasText(secretAccessKey);
    }

    private static boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
