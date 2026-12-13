package dev.pokedex.sync.service;

import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import dev.pokedex.catalog.dto.ImportedPokemon;
import dev.pokedex.sync.client.PokeApiClient;
import dev.pokedex.sync.domain.ResolvedLimit;
import dev.pokedex.sync.exception.SyncFailedException;
import dev.pokedex.sync.dto.SyncResponse;

@Service
public class SyncService {

    private static final Logger log = LoggerFactory.getLogger(SyncService.class);

    private final SyncLimitResolver limitResolver;
    private final SyncPublisher publisher;
    private final PokeApiClient pokeApiClient;
    private final Object admission = new Object();
    private final ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "pokedex-sync");
        thread.setDaemon(true);
        return thread;
    });

    SyncService(SyncLimitResolver limitResolver, SyncPublisher publisher, PokeApiClient pokeApiClient) {
        this.limitResolver = limitResolver;
        this.publisher = publisher;
        this.pokeApiClient = pokeApiClient;
    }

    public SyncResponse current() {
        return publisher.current();
    }

    public SyncResponse start(String rawLimit) {
        ResolvedLimit limit = limitResolver.resolve(rawLimit);
        synchronized (admission) {
            SyncResponse running = publisher.beginRunning();
            executor.execute(() -> execute(limit));
            return running;
        }
    }

    private void execute(ResolvedLimit limit) {
        try {
            List<ImportedPokemon> imported = pokeApiClient.fetch(limit);
            publisher.publishSuccess(imported, pokeApiClient.fetchTypeChart());
        } catch (RuntimeException exception) {
            log.warn("Catalog sync failed ({})", exception.getClass().getSimpleName());
            publisher.markError(SyncFailedException.MESSAGE);
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdownNow();
    }
}
