package com.smartcomplaint.engine.service;

import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.SQLException;

@Service
public class IncidentDisplayIdService {

    private static final Logger log = LoggerFactory.getLogger(IncidentDisplayIdService.class);
    public static final int MAX_COLLISION_RETRIES = 10;
    public static final String SEQUENCE_NAME = "incident_display_id_seq";

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired(required = false)
    private DataSource dataSource;

    private volatile String sequenceQuery;

    public IncidentDisplayIdService() {
    }

    public IncidentDisplayIdService(EntityManager entityManager, DataSource dataSource) {
        this.entityManager = entityManager;
        this.dataSource = dataSource;
    }

    @PostConstruct
    public void init() {
        if (this.sequenceQuery == null) {
            this.sequenceQuery = resolveSequenceQuery();
        }
    }

    /**
     * Determines the database-appropriate sequence query once during initialization
     * using DataSource metadata.
     *
     * - PostgreSQL: SELECT nextval('incident_display_id_seq')
     * - H2 (PostgreSQL compatibility mode): SELECT nextval('incident_display_id_seq')
     * - Generic H2 / ANSI SQL: SELECT nextval('incident_display_id_seq') or SELECT NEXT VALUE FOR incident_display_id_seq
     */
    protected String resolveSequenceQuery() {
        if (dataSource == null) {
            log.info("No DataSource available during sequence query resolution, defaulting to PostgreSQL syntax: SELECT nextval('{}')", SEQUENCE_NAME);
            return "SELECT nextval('" + SEQUENCE_NAME + "')";
        }

        try (Connection conn = dataSource.getConnection()) {
            DatabaseMetaData metaData = conn.getMetaData();
            String dbProduct = metaData.getDatabaseProductName();
            String url = metaData.getURL();
            log.info("IncidentDisplayIdService initializing with database product: '{}', URL: '{}'", dbProduct, url);

            if (dbProduct != null && dbProduct.equalsIgnoreCase("PostgreSQL")) {
                return "SELECT nextval('" + SEQUENCE_NAME + "')";
            } else if (dbProduct != null && dbProduct.equalsIgnoreCase("H2")) {
                if (url != null && url.toUpperCase().contains("MODE=POSTGRESQL")) {
                    return "SELECT nextval('" + SEQUENCE_NAME + "')";
                }
                // H2 2.x supports nextval('sequence_name') as standard function
                return "SELECT nextval('" + SEQUENCE_NAME + "')";
            }

            // Standard sequence query
            return "SELECT nextval('" + SEQUENCE_NAME + "')";
        } catch (SQLException ex) {
            throw new IllegalStateException("Failed to inspect DatabaseMetaData to resolve sequence query for '" + SEQUENCE_NAME + "'", ex);
        }
    }

    public String getSequenceQuery() {
        if (this.sequenceQuery == null) {
            this.sequenceQuery = resolveSequenceQuery();
        }
        return this.sequenceQuery;
    }

    /**
     * Generates a safe, persistent, sequential human-readable incident identifier (e.g. INC-001, INC-002).
     * Uses database-aware sequence retrieval with bounded iterative collision retry.
     * Genuine database errors are propagated directly without masking.
     */
    @Transactional
    public synchronized String getNextDisplayId() {
        String query = getSequenceQuery();

        for (int attempt = 1; attempt <= MAX_COLLISION_RETRIES; attempt++) {
            Number nextVal;
            try {
                nextVal = (Number) entityManager.createNativeQuery(query).getSingleResult();
            } catch (Exception ex) {
                // Propagate genuine sequence retrieval failures immediately.
                // Do not catch and swallow or attempt blind dialect fallbacks.
                throw new IllegalStateException(
                    "Failed to retrieve next sequence value from '" + SEQUENCE_NAME + "' using resolved query [" + query + "]",
                    ex
                );
            }

            if (nextVal == null) {
                throw new IllegalStateException("Sequence query [" + query + "] returned null for '" + SEQUENCE_NAME + "'");
            }

            String candidateId = String.format("INC-%03d", nextVal.longValue());

            // Validate uniqueness against database
            Number exists = (Number) entityManager.createQuery(
                "SELECT COUNT(i) FROM Incident i WHERE i.displayId = :dId"
            ).setParameter("dId", candidateId).getSingleResult();

            if (exists != null && exists.longValue() > 0) {
                log.warn("Sequence collision detected for display ID '{}' (attempt {}/{}). Advancing sequence iteratively.",
                    candidateId, attempt, MAX_COLLISION_RETRIES);
                continue;
            }

            return candidateId;
        }

        throw new IllegalStateException(
            "Exceeded maximum retry attempts (" + MAX_COLLISION_RETRIES + ") resolving incident display ID collisions for sequence '" + SEQUENCE_NAME + "'"
        );
    }
}
