package dev.pokedex.sync.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.Test;

class SyncProgressTest {

    @Test
    void listingStartsAtZeroSpecies() {
        assertThat(SyncProgress.listing()).isEqualTo(new SyncProgress(SyncPhase.LISTING_SPECIES, 0, 0));
    }

    @Test
    void rejectsANullPhaseANegativeTotalAndProcessedOutsideTheTotal() {
        assertThatThrownBy(() -> new SyncProgress(null, 0, 1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SyncProgress(SyncPhase.LISTING_SPECIES, 0, -1))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SyncProgress(SyncPhase.FETCHING_POKEMON, -1, 1))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new SyncProgress(SyncPhase.FETCHING_POKEMON, 2, 1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void advanceStopsAtTheTotal() {
        SyncProgress progress = new SyncProgress(SyncPhase.FETCHING_POKEMON, 1, 2);

        assertThat(progress.advance()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 2, 2));
        assertThat(progress.advance().advance()).isEqualTo(new SyncProgress(SyncPhase.FETCHING_POKEMON, 2, 2));
        assertThat(SyncProgress.listing().advance()).isEqualTo(SyncProgress.listing());
    }

    @Test
    void withPhaseKeepsTheCounters() {
        SyncProgress progress = new SyncProgress(SyncPhase.FETCHING_POKEMON, 4, 10);

        assertThat(progress.withPhase(SyncPhase.FETCHING_TYPE_CHART))
                .isEqualTo(new SyncProgress(SyncPhase.FETCHING_TYPE_CHART, 4, 10));
        assertThatThrownBy(() -> progress.withPhase(null)).isInstanceOf(IllegalArgumentException.class);
    }
}
