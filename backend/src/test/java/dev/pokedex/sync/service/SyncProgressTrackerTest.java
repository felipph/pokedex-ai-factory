package dev.pokedex.sync.service;

import static org.assertj.core.api.Assertions.assertThat;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import dev.pokedex.sync.domain.SyncPhase;
import dev.pokedex.sync.domain.SyncProgress;

class SyncProgressTrackerTest {

    @Test
    void snapshotWithoutASyncIsListing() {
        assertThat(new SyncProgressTracker().snapshot()).isEqualTo(SyncProgress.listing());
    }

    @Test
    void followsBeginStartedAdvancePhasePublishingAndClear() {
        SyncProgressTracker tracker = new SyncProgressTracker();

        tracker.begin();
        assertThat(tracker.snapshot()).isEqualTo(SyncProgress.listing());

        tracker.started(5);
        assertThat(tracker.snapshot()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 0, 5));

        tracker.advanced();
        assertThat(tracker.snapshot()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 1, 5));

        tracker.phase(SyncPhase.FETCHING_TYPE_CHART);
        assertThat(tracker.snapshot()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_TYPE_CHART, 1, 5));

        tracker.publishing();
        assertThat(tracker.snapshot()).isEqualTo(new SyncProgress(SyncPhase.PUBLISHING, 5, 5));

        tracker.clear();
        assertThat(tracker.snapshot()).isEqualTo(SyncProgress.listing());
    }

    @Test
    void ignoresUpdatesWhenNoSyncIsRunning() {
        SyncProgressTracker tracker = new SyncProgressTracker();

        tracker.advanced();
        tracker.phase(SyncPhase.PUBLISHING);
        tracker.publishing();

        assertThat(tracker.snapshot()).isEqualTo(SyncProgress.listing());
    }

    @Test
    void concurrentAdvancesReachTheTotalAndNeverPassASmallerCap() throws Exception {
        SyncProgressTracker exact = new SyncProgressTracker();
        exact.begin();
        exact.started(4000);
        advanceConcurrently(exact, 4, 1000, 4000);
        assertThat(exact.snapshot()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 4000, 4000));

        SyncProgressTracker capped = new SyncProgressTracker();
        capped.begin();
        capped.started(10);
        advanceConcurrently(capped, 4, 1000, 10);
        assertThat(capped.snapshot()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 10, 10));
    }

    private static void advanceConcurrently(SyncProgressTracker tracker, int threads, int perThread, int total)
            throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Void>> futures = new ArrayList<>();
            for (int thread = 0; thread < threads; thread++) {
                futures.add(pool.submit(() -> {
                    start.await();
                    for (int step = 0; step < perThread; step++) {
                        tracker.advanced();
                        int processed = tracker.snapshot().processed();
                        if (processed > total) {
                            throw new IllegalStateException("processed " + processed + " passed total " + total);
                        }
                    }
                    return null;
                }));
            }
            start.countDown();
            for (Future<Void> future : futures) {
                future.get(30, TimeUnit.SECONDS);
            }
        } finally {
            pool.shutdownNow();
        }
    }
}
