package dev.pokedex.sync.dto;

import java.time.Instant;
import dev.pokedex.sync.domain.SyncState;

public record SyncResponse(String state, Instant finishedAt, String message, Integer importedCount) {

    public static SyncResponse from(SyncState state) {
        return new SyncResponse(state.getStatus().name(), state.getFinishedAt(), state.getMessage(), state.getImportedCount());
    }
}
