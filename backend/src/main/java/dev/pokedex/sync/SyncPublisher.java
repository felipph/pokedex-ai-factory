package dev.pokedex.sync;

import dev.pokedex.catalog.CatalogSlotId;
import dev.pokedex.catalog.Pokemon;
import dev.pokedex.catalog.PokemonAbility;
import dev.pokedex.catalog.PokemonAbilityRepository;
import dev.pokedex.catalog.PokemonRepository;
import dev.pokedex.catalog.PokemonStat;
import dev.pokedex.catalog.PokemonStatRepository;
import dev.pokedex.catalog.PokemonType;
import dev.pokedex.catalog.PokemonTypeRepository;
import dev.pokedex.sync.ImportedPokemon.AbilityRow;
import dev.pokedex.sync.ImportedPokemon.StatRow;
import dev.pokedex.sync.ImportedPokemon.TypeRow;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class SyncPublisher {

    static final short SINGLETON_ID = 1;
    static final String INTERRUPTED_MESSAGE = "Sincronização interrompida.";

    private final SyncStateRepository syncStateRepository;
    private final PokemonRepository pokemonRepository;
    private final PokemonTypeRepository pokemonTypeRepository;
    private final PokemonStatRepository pokemonStatRepository;
    private final PokemonAbilityRepository pokemonAbilityRepository;
    private final EntityManager entityManager;

    SyncPublisher(
            SyncStateRepository syncStateRepository,
            PokemonRepository pokemonRepository,
            PokemonTypeRepository pokemonTypeRepository,
            PokemonStatRepository pokemonStatRepository,
            PokemonAbilityRepository pokemonAbilityRepository,
            EntityManager entityManager) {
        this.syncStateRepository = syncStateRepository;
        this.pokemonRepository = pokemonRepository;
        this.pokemonTypeRepository = pokemonTypeRepository;
        this.pokemonStatRepository = pokemonStatRepository;
        this.pokemonAbilityRepository = pokemonAbilityRepository;
        this.entityManager = entityManager;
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
    public void publishSuccess(List<ImportedPokemon> imported) {
        pokemonRepository.deleteAllInBatch();
        entityManager.flush();
        entityManager.clear();
        for (ImportedPokemon item : imported) {
            pokemonRepository.saveAndFlush(pokemon(item));
            for (TypeRow type : item.types()) {
                pokemonTypeRepository.save(type(item.nationalNumber(), type));
            }
            for (StatRow stat : item.stats()) {
                pokemonStatRepository.save(stat(item.nationalNumber(), stat));
            }
            for (AbilityRow ability : item.abilities()) {
                pokemonAbilityRepository.save(ability(item.nationalNumber(), ability));
            }
        }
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

    private static Pokemon pokemon(ImportedPokemon item) {
        Pokemon pokemon = new Pokemon();
        pokemon.setNationalNumber(item.nationalNumber());
        pokemon.setName(item.name());
        pokemon.setImage(item.image());
        pokemon.setImageContentType(item.imageContentType());
        return pokemon;
    }

    private static PokemonType type(int nationalNumber, TypeRow type) {
        PokemonType row = new PokemonType();
        row.setId(slot(nationalNumber, type.slot()));
        row.setName(type.name());
        return row;
    }

    private static PokemonStat stat(int nationalNumber, StatRow stat) {
        PokemonStat row = new PokemonStat();
        row.setId(slot(nationalNumber, stat.slot()));
        row.setName(stat.name());
        row.setBaseValue(stat.baseValue());
        return row;
    }

    private static PokemonAbility ability(int nationalNumber, AbilityRow ability) {
        PokemonAbility row = new PokemonAbility();
        row.setId(slot(nationalNumber, ability.slot()));
        row.setName(ability.name());
        row.setHidden(ability.hidden());
        return row;
    }

    private static CatalogSlotId slot(int nationalNumber, int slot) {
        CatalogSlotId id = new CatalogSlotId();
        id.setNationalNumber(nationalNumber);
        id.setSlot(slot);
        return id;
    }
}
