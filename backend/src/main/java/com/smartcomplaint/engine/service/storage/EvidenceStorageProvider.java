package com.smartcomplaint.engine.service.storage;

import org.springframework.core.io.Resource;

import java.io.InputStream;
import java.util.UUID;

/**
 * Abstraction for persisting and streaming incident evidence binaries.
 */
public interface EvidenceStorageProvider {

    /**
     * Persists an evidence stream and returns the storage path or object key.
     */
    String store(UUID incidentId, String storedFilename, InputStream inputStream, long size, String contentType);

    /**
     * Loads the stored evidence object as a streamable Resource.
     */
    Resource load(String storagePath, String originalFilename);

    /**
     * Best-effort cleanup used to avoid orphaned objects if database persistence fails.
     */
    void deleteQuietly(String storagePath);
}
