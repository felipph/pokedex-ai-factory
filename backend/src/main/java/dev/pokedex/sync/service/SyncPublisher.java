package dev.pokedex.sync.service;

import dev.pokedex.catalog.dto.ImportedPokemon;
import dev.pokedex.catalog.dto.TypeMatchupRow;
import dev.pokedex.catalog.service.CatalogImportService;
import dev.pokedex.sync.domain.SyncState;
import dev.pokedex.sync.domain.SyncStatus;
import dev.pokedex.sync.dto.SyncResponse;
import dev.pokedex.sync.exception.SyncAlreadyRunningException;
import dev.pokedex.sync.repository.SyncStateRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SyncPublisher {

    public static final short SINGLETON_ID = 1;
    static final String INTERRUPTED_MESSAGE = "Sincronização interrompida.";

    private final SyncStateRepository syncStateRepository;
    private final CatalogImportService catalogImportService;

    SyncPublisher(SyncStateRepository syncStateRepository, CatalogImportService catalogImportService) {
        this.syncStateRepository = syncStateRepository;
        this.catalogImportService = catalogImportService;
    }

    @Transactional(readOnly = true)
    public SyncResponse current() {
        return SyncResponse.from(load());
    }

    @Transactional
    public SyncResponse beginRunning() {
        SyncState state = lock();
        if (state.getStatus() == SyncStatus.RUNNING) {
            throw new SyncAlreadyRunningException();
        }
        state.setStatus(SyncStatus.RUNNING);
        state.setStartedAt(Instant.now());
        state.setFinishedAt(null);
        state.setMessage(null);
        state.setImportedCount(null);
        return SyncResponse.from(state);
    }

    @Transactional
    public void publishSuccess(List<ImportedPokemon> imported, List<TypeMatchupRow> chart) {
        catalogImportService.replace(imported, chart);
        SyncState state = lock();
        state.setStatus(SyncStatus.SUCCESS);
        state.setFinishedAt(Instant.now());
        state.setMessage(null);
        state.setImportedCount(imported.size());
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markError(String message) {
        SyncState state = lock();
        state.setStatus(SyncStatus.ERROR);
        state.setFinishedAt(Instant.now());
        state.setMessage(message);
    }

    @Transactional
    public void markInterruptedIfRunning() {
        SyncState state = lock();
        if (state.getStatus() != SyncStatus.RUNNING) {
            return;
        }
        state.setStatus(SyncStatus.ERROR);
        state.setFinishedAt(Instant.now());
        state.setMessage(INTERRUPTED_MESSAGE);
    }

    private SyncState load() {
        return syncStateRepository.findById(SINGLETON_ID).orElseThrow();
    }

    private SyncState lock() {
        return syncStateRepository.lockById(SINGLETON_ID).orElseThrow();
    }
}
