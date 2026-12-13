package dev.pokedex.sync.service;

import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import dev.pokedex.catalog.dto.ImportedPokemon;
import dev.pokedex.catalog.dto.TypeMatchupRow;
import dev.pokedex.sync.client.PokeApiClient;
import dev.pokedex.sync.domain.ResolvedLimit;
import dev.pokedex.sync.domain.SyncPhase;
import dev.pokedex.sync.dto.SyncResponse;
import dev.pokedex.sync.exception.SyncFailedException;

@Service
public class SyncService {

    private static final Logger log = LoggerFactory.getLogger(SyncService.class);

    private final SyncLimitResolver limitResolver;
    private final SyncPublisher publisher;
    private final PokeApiClient pokeApiClient;
    private final SyncProgressTracker tracker;
    private final Object admission = new Object();
    private final ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "pokedex-sync");
        thread.setDaemon(true);
        return thread;
    });

    SyncService(
            SyncLimitResolver limitResolver,
            SyncPublisher publisher,
            PokeApiClient pokeApiClient,
            SyncProgressTracker tracker) {
        this.limitResolver = limitResolver;
        this.publisher = publisher;
        this.pokeApiClient = pokeApiClient;
        this.tracker = tracker;
    }

    public SyncResponse current() {
        SyncResponse base = publisher.current();
        if ("RUNNING".equals(base.state())) {
            return base.withProgress(tracker.snapshot());
        }
        return base;
    }

    public SyncResponse start(String rawLimit) {
        ResolvedLimit limit = limitResolver.resolve(rawLimit);
        synchronized (admission) {
            SyncResponse running = publisher.beginRunning();
            tracker.begin();
            executor.execute(() -> execute(limit));
            return running.withProgress(tracker.snapshot());
        }
    }

    private void execute(ResolvedLimit limit) {
        try {
            List<ImportedPokemon> imported = pokeApiClient.fetch(limit, tracker);
            tracker.phase(SyncPhase.FETCHING_TYPE_CHART);
            List<TypeMatchupRow> typeChart = pokeApiClient.fetchTypeChart(tracker);
            tracker.publishing();
            publisher.publishSuccess(imported, typeChart);
        } catch (RuntimeException exception) {
            log.warn("Catalog sync failed ({})", exception.getClass().getSimpleName());
            publisher.markError(SyncFailedException.MESSAGE);
        } finally {
            tracker.clear();
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdownNow();
    }
}
