package com.smartcomplaint.engine.engine.clustering;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.ZoneOffset;

public final class DuplicateFingerprintGenerator {

    private DuplicateFingerprintGenerator() {}

    /**
     * Generates a canonical SHA-256 fingerprint hash based on normalized text, category code,
     * location code, and 1-hour temporal bucket.
     */
    public static String generateFingerprint(String title, String description, String categoryCode, String locationCode, Instant createdAt) {
        String normalizedText = (title + " " + description)
                .toLowerCase()
                .replaceAll("[^a-z0-9]", " ")
                .replaceAll("\\s+", " ")
                .trim();

        String cat = categoryCode != null ? categoryCode.toUpperCase() : "UNKNOWN";
        String loc = locationCode != null ? locationCode.toUpperCase() : "UNKNOWN";

        long hourBucket = createdAt != null ? createdAt.atZone(ZoneOffset.UTC).toEpochSecond() / 3600 : 0;

        String rawCanonicalString = normalizedText + "|" + cat + "|" + loc + "|" + hourBucket;

        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawCanonicalString.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            return String.valueOf(rawCanonicalString.hashCode());
        }
    }
}
