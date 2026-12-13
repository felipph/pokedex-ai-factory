package dev.pokedex.sync.service;

import java.util.concurrent.atomic.AtomicReference;
import org.springframework.stereotype.Component;
import dev.pokedex.sync.client.FetchProgressListener;
import dev.pokedex.sync.domain.SyncPhase;
import dev.pokedex.sync.domain.SyncProgress;

@Component
public class SyncProgressTracker implements FetchProgressListener {

    private final AtomicReference<SyncProgress> progress = new AtomicReference<>();

    public void begin() {
        progress.set(SyncProgress.listing());
    }

    @Override
    public void started(int total) {
        progress.set(new SyncProgress(SyncPhase.FETCHING_POKEMON, 0, total));
    }

    @Override
    public void advanced() {
        progress.updateAndGet(current -> current == null ? null : current.advance());
    }

    public void phase(SyncPhase phase) {
        progress.updateAndGet(current -> current == null ? null : current.withPhase(phase));
    }

    public void publishing() {
        progress.updateAndGet(current -> {
            if (current == null) {
                return null;
            }
            return new SyncProgress(SyncPhase.PUBLISHING, current.total(), current.total());
        });
    }

    public void clear() {
        progress.set(null);
    }

    public SyncProgress snapshot() {
        SyncProgress current = progress.get();
        return current == null ? SyncProgress.listing() : current;
    }
}
