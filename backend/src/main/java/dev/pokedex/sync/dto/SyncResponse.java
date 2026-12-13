package dev.pokedex.sync.dto;

import java.time.Instant;
import dev.pokedex.sync.domain.SyncProgress;
import dev.pokedex.sync.domain.SyncState;

public record SyncResponse(
        String state,
        Instant finishedAt,
        String message,
        Integer importedCount,
        String phase,
        Integer processed,
        Integer total) {

    public static SyncResponse from(SyncState state) {
        return new SyncResponse(
                state.getStatus().name(),
                state.getFinishedAt(),
                state.getMessage(),
                state.getImportedCount(),
                null,
                null,
                null);
    }

    public SyncResponse withProgress(SyncProgress progress) {
        return new SyncResponse(
                state,
                finishedAt,
                message,
                importedCount,
                progress.phase().name(),
                progress.processed(),
                progress.total());
    }
}
