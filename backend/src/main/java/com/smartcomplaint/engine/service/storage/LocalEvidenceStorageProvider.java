package com.smartcomplaint.engine.service.storage;

import com.smartcomplaint.engine.exception.InvalidRequestException;
import com.smartcomplaint.engine.exception.ResourceNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

/**
 * Local filesystem evidence storage provider for development and automated tests.
 */
@Component
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "local", matchIfMissing = true)
public class LocalEvidenceStorageProvider implements EvidenceStorageProvider {

    private static final Logger log = LoggerFactory.getLogger(LocalEvidenceStorageProvider.class);

    private final Path rootLocation;

    public LocalEvidenceStorageProvider(@Value("${app.upload.dir:./uploads/evidence}") String uploadDir) {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
            log.info("Initialized local evidence upload directory at: {}", this.rootLocation);
        } catch (IOException e) {
            log.error("Could not initialize local evidence upload directory", e);
        }
    }

    @Override
    public String store(UUID incidentId, String storedFilename, InputStream inputStream, long size, String contentType) {
        Path destinationFile = this.rootLocation.resolve(storedFilename).normalize();
        if (!destinationFile.getParent().equals(this.rootLocation)) {
            throw new InvalidRequestException("Cannot store file outside current storage directory");
        }

        try {
            Files.copy(inputStream, destinationFile, StandardCopyOption.REPLACE_EXISTING);
            return destinationFile.toString();
        } catch (IOException e) {
            log.error("Failed to persist evidence file '{}' locally", storedFilename, e);
            throw new InvalidRequestException("Failed to persist file storage: " + e.getMessage());
        }
    }

    @Override
    public Resource load(String storagePath, String originalFilename) {
        if (storagePath == null || storagePath.isBlank()) {
            throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
        }

        try {
            Path file = Paths.get(storagePath).normalize();
            if (!Files.isRegularFile(file) || !Files.isReadable(file)) {
                log.warn("Missing or unreadable local evidence file '{}' at '{}'", originalFilename, storagePath);
                throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
            }
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
            }
            return resource;
        } catch (MalformedURLException | java.nio.file.InvalidPathException e) {
            log.warn("Invalid local evidence storage path for '{}': {}", originalFilename, e.getMessage());
            throw new ResourceNotFoundException("Evidence file not found in storage: " + originalFilename);
        }
    }

    @Override
    public void deleteQuietly(String storagePath) {
        if (storagePath == null || storagePath.isBlank()) {
            return;
        }
        try {
            Files.deleteIfExists(Paths.get(storagePath));
        } catch (Exception e) {
            log.warn("Failed best-effort deletion of local evidence file '{}': {}", storagePath, e.getMessage());
        }
    }
}
