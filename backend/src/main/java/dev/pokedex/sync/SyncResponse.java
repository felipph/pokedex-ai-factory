package dev.pokedex.sync;

import java.time.Instant;

record SyncResponse(String state, Instant finishedAt, String message, Integer importedCount) {

    static SyncResponse from(SyncState state) {
        return new SyncResponse(state.getStatus().name(), state.getFinishedAt(), state.getMessage(), state.getImportedCount());
    }
}
