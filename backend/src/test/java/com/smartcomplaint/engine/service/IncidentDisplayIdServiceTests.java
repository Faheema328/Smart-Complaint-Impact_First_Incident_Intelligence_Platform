package com.smartcomplaint.engine.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class IncidentDisplayIdServiceTests {

    @Mock private EntityManager entityManager;
    @Mock private DataSource dataSource;
    @Mock private Connection connection;
    @Mock private DatabaseMetaData databaseMetaData;
    @Mock private Query nativeQuery;
    @Mock private Query countQuery;

    @Test
    @DisplayName("resolveSequenceQuery selects nextval for PostgreSQL product")
    void testResolveSequenceQueryForPostgreSql() throws SQLException {
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(databaseMetaData);
        when(databaseMetaData.getDatabaseProductName()).thenReturn("PostgreSQL");
        when(databaseMetaData.getURL()).thenReturn("jdbc:postgresql://localhost:5432/smartcomplaintdb");

        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, dataSource);
        service.init();

        assertThat(service.getSequenceQuery()).isEqualTo("SELECT nextval('incident_display_id_seq')");
    }

    @Test
    @DisplayName("resolveSequenceQuery selects nextval for H2 product in PostgreSQL mode")
    void testResolveSequenceQueryForH2PostgreSqlMode() throws SQLException {
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(databaseMetaData);
        when(databaseMetaData.getDatabaseProductName()).thenReturn("H2");
        when(databaseMetaData.getURL()).thenReturn("jdbc:h2:mem:smartcomplaintdb;MODE=PostgreSQL");

        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, dataSource);
        service.init();

        assertThat(service.getSequenceQuery()).isEqualTo("SELECT nextval('incident_display_id_seq')");
    }

    @Test
    @DisplayName("resolveSequenceQuery selects nextval for standard H2 product")
    void testResolveSequenceQueryForStandardH2() throws SQLException {
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(databaseMetaData);
        when(databaseMetaData.getDatabaseProductName()).thenReturn("H2");
        when(databaseMetaData.getURL()).thenReturn("jdbc:h2:mem:smartcomplaintdb");

        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, dataSource);
        service.init();

        assertThat(service.getSequenceQuery()).isEqualTo("SELECT nextval('incident_display_id_seq')");
    }

    @Test
    @DisplayName("getNextDisplayId formats candidate ID and returns without collision")
    void testGetNextDisplayIdSuccess() {
        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, null);

        when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        when(nativeQuery.getSingleResult()).thenReturn(1L);

        when(entityManager.createQuery(anyString())).thenReturn(countQuery);
        when(countQuery.setParameter(eq("dId"), eq("INC-001"))).thenReturn(countQuery);
        when(countQuery.getSingleResult()).thenReturn(0L);

        String displayId = service.getNextDisplayId();

        assertThat(displayId).isEqualTo("INC-001");
        verify(entityManager, times(1)).createNativeQuery("SELECT nextval('incident_display_id_seq')");
        verify(entityManager, times(1)).createQuery(contains("COUNT(i)"));
    }

    @Test
    @DisplayName("getNextDisplayId retries sequentially on collision and resolves")
    void testGetNextDisplayIdCollisionRetrySuccess() {
        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, null);

        when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        // First returns 1, then returns 2
        when(nativeQuery.getSingleResult()).thenReturn(1L, 2L);

        when(entityManager.createQuery(anyString())).thenReturn(countQuery);
        when(countQuery.setParameter(eq("dId"), anyString())).thenReturn(countQuery);
        // First attempt (INC-001) exists, second attempt (INC-002) does not exist
        when(countQuery.getSingleResult()).thenReturn(1L, 0L);

        String displayId = service.getNextDisplayId();

        assertThat(displayId).isEqualTo("INC-002");
        verify(nativeQuery, times(2)).getSingleResult();
    }

    @Test
    @DisplayName("getNextDisplayId throws IllegalStateException when retry limit exceeded")
    void testGetNextDisplayIdExceedsMaxRetries() {
        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, null);

        when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        when(nativeQuery.getSingleResult()).thenReturn(1L);

        when(entityManager.createQuery(anyString())).thenReturn(countQuery);
        when(countQuery.setParameter(eq("dId"), anyString())).thenReturn(countQuery);
        when(countQuery.getSingleResult()).thenReturn(1L); // Always collides

        assertThatThrownBy(service::getNextDisplayId)
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Exceeded maximum retry attempts");

        verify(nativeQuery, times(IncidentDisplayIdService.MAX_COLLISION_RETRIES)).getSingleResult();
    }

    @Test
    @DisplayName("getNextDisplayId propagates sequence query failure immediately without masking")
    void testGetNextDisplayIdPropagatesFailureDirectly() {
        IncidentDisplayIdService service = new IncidentDisplayIdService(entityManager, null);

        RuntimeException dbError = new RuntimeException("DB Connection Terminated");
        when(entityManager.createNativeQuery(anyString())).thenReturn(nativeQuery);
        when(nativeQuery.getSingleResult()).thenThrow(dbError);

        assertThatThrownBy(service::getNextDisplayId)
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Failed to retrieve next sequence value")
            .hasCause(dbError);

        // Verify only 1 query attempt made - no blind fallbacks
        verify(entityManager, times(1)).createNativeQuery(anyString());
        verify(entityManager, never()).createQuery(anyString());
    }
}
