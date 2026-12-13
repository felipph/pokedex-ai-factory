package dev.pokedex.sync.domain;

public record SyncProgress(SyncPhase phase, int processed, int total) {

    public SyncProgress {
        if (phase == null) {
            throw new IllegalArgumentException("phase is required");
        }
        if (total < 0) {
            throw new IllegalArgumentException("total must be zero or positive");
        }
        if (processed < 0 || processed > total) {
            throw new IllegalArgumentException("processed must be between 0 and total");
        }
    }

    public static SyncProgress listing() {
        return new SyncProgress(SyncPhase.LISTING_SPECIES, 0, 0);
    }

    public SyncProgress advance() {
        return new SyncProgress(phase, Math.min(processed + 1, total), total);
    }

    public SyncProgress withPhase(SyncPhase phase) {
        return new SyncProgress(phase, processed, total);
    }
}
