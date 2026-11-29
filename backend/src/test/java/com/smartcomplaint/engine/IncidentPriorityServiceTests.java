package com.smartcomplaint.engine;

import com.smartcomplaint.engine.engine.heap.HeapEntry;
import com.smartcomplaint.engine.engine.heap.HeapSnapshot;
import com.smartcomplaint.engine.engine.model.IncidentPriorityContext;
import com.smartcomplaint.engine.engine.priority.PriorityScore;
import com.smartcomplaint.engine.engine.priority.PriorityScoringEngine;
import com.smartcomplaint.engine.engine.service.IncidentPriorityService;
import com.smartcomplaint.engine.model.enums.PriorityLevel;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;

class IncidentPriorityServiceTests {

    private IncidentPriorityService priorityService;
    private Instant fixedNow;

    @BeforeEach
    void setUp() {
        fixedNow = Instant.parse("2026-09-28T12:00:00Z");
        Clock fixedClock = Clock.fixed(fixedNow, ZoneOffset.UTC);
        PriorityScoringEngine engine = new PriorityScoringEngine(fixedClock);
        priorityService = new IncidentPriorityService(engine);
    }

    @Test
    @DisplayName("1. Calculate Score & Insert Service Integration Test")
    void testCalculateScoreAndInsert() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        IncidentPriorityContext ctx1 = new IncidentPriorityContext(id1, 4, 4, 5, false, 1.0, fixedNow);
        IncidentPriorityContext ctx2 = new IncidentPriorityContext(id2, 10, 10, 1000, true, 5.0, fixedNow);

        priorityService.insertOrUpdateIncident(ctx1, fixedNow);
        priorityService.insertOrUpdateIncident(ctx2, fixedNow);

        assertThat(priorityService.getHeapSize()).isEqualTo(2);
        HeapEntry top = priorityService.peekHighestPriority();

        assertThat(top.getIncidentId()).isEqualTo(id2);
        assertThat(top.getPriorityScore().getFinalScore()).isGreaterThan(70.0);
    }

    @Test
    @DisplayName("2. Dynamic Reprioritization Service Test")
    void testDynamicReprioritization() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        IncidentPriorityContext ctx1 = new IncidentPriorityContext(id1, 8, 8, 50, false, 1.0, fixedNow);
        IncidentPriorityContext ctx2 = new IncidentPriorityContext(id2, 2, 2, 2, false, 1.0, fixedNow);

        priorityService.insertOrUpdateIncident(ctx1, fixedNow);
        priorityService.insertOrUpdateIncident(ctx2, fixedNow);

        assertThat(priorityService.peekHighestPriority().getIncidentId()).isEqualTo(id1);

        // Update ctx2 with hazard and high severity
        IncidentPriorityContext updatedCtx2 = new IncidentPriorityContext(id2, 10, 10, 1000, true, 5.0, fixedNow);
        priorityService.insertOrUpdateIncident(updatedCtx2, fixedNow);

        assertThat(priorityService.peekHighestPriority().getIncidentId()).isEqualTo(id2);
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }

    @Test
    @DisplayName("3. Extract Highest Priority Test")
    void testExtractHighestPriority() {
        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();

        IncidentPriorityContext ctx1 = new IncidentPriorityContext(id1, 9, 9, 80, true, 1.5, fixedNow);
        IncidentPriorityContext ctx2 = new IncidentPriorityContext(id2, 3, 3, 5, false, 1.0, fixedNow);

        priorityService.insertOrUpdateIncident(ctx1, fixedNow);
        priorityService.insertOrUpdateIncident(ctx2, fixedNow);

        HeapEntry extracted = priorityService.extractHighestPriority();
        assertThat(extracted.getIncidentId()).isEqualTo(id1);
        assertThat(priorityService.getHeapSize()).isEqualTo(1);
    }

    @Test
    @DisplayName("4. Concurrent Read/Write Concurrency Safety Test")
    void testConcurrentReadWriteOperations() throws InterruptedException {
        int threadCount = 20;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch latch = new CountDownLatch(threadCount);

        for (int i = 0; i < threadCount; i++) {
            final int index = i;
            executor.submit(() -> {
                try {
                    UUID id = UUID.randomUUID();
                    IncidentPriorityContext ctx = new IncidentPriorityContext(
                        id, 1 + (index % 10), 1 + (index % 10), index * 5, (index % 2 == 0), 1.0, fixedNow
                    );
                    priorityService.insertOrUpdateIncident(ctx, fixedNow);
                    priorityService.getHeapSnapshot();
                } finally {
                    latch.countDown();
                }
            });
        }

        latch.await();
        executor.shutdown();

        assertThat(priorityService.getHeapSize()).isEqualTo(threadCount);
        assertThat(priorityService.verifyHeapInvariants()).isTrue();
    }
}
