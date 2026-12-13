package dev.pokedex.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.EncounterVersionId;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.domain.PokemonEncounter;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.domain.PokemonMove;
import dev.pokedex.catalog.repository.PokemonMoveRepository;
import dev.pokedex.catalog.repository.PokemonRepository;
import dev.pokedex.catalog.domain.TypeMatchup;
import dev.pokedex.catalog.domain.TypeMatchupId;
import dev.pokedex.catalog.repository.TypeMatchupRepository;

@SpringBootTest
@Testcontainers
class EnrichmentSchemaTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    @Autowired
    private PokemonRepository pokemonRepository;

    @Autowired
    private PokemonMoveRepository pokemonMoveRepository;

    @Autowired
    private PokemonEncounterRepository pokemonEncounterRepository;

    @Autowired
    private PokemonEncounterVersionRepository pokemonEncounterVersionRepository;

    @Autowired
    private TypeMatchupRepository typeMatchupRepository;

    @BeforeEach
    void emptyEnrichmentTables() {
        pokemonEncounterVersionRepository.deleteAllInBatch();
        pokemonEncounterRepository.deleteAllInBatch();
        pokemonMoveRepository.deleteAllInBatch();
        typeMatchupRepository.deleteAllInBatch();
        pokemonRepository.deleteAllInBatch();
    }

    @Test
    void enrichmentRoundTripSurvivesPokemonDeletionForTheTypeChartOnly() {
        EncounterVersionId versionId = versionId(1, 1, "red");
        EncounterVersionId sameVersion = versionId(1, 1, "red");
        assertThat(versionId).isEqualTo(versionId);
        assertThat(versionId).isEqualTo(sameVersion);
        assertThat(versionId).isNotEqualTo(versionId(1, 2, "red"));
        assertThat(versionId).isNotEqualTo("red");
        assertThat(versionId.hashCode()).isEqualTo(sameVersion.hashCode());

        TypeMatchupId matchupId = matchupId("water", "fire");
        TypeMatchupId sameMatchup = matchupId("water", "fire");
        assertThat(matchupId).isEqualTo(matchupId);
        assertThat(matchupId).isEqualTo(sameMatchup);
        assertThat(matchupId).isNotEqualTo(matchupId("grass", "fire"));
        assertThat(matchupId).isNotEqualTo("water");
        assertThat(matchupId.hashCode()).isEqualTo(sameMatchup.hashCode());

        savePokemon(1, "bulbasaur", 1);
        savePokemon(2, "missing-generation", null);
        savePokemon(3, "ivysaur", 2);

        PokemonMove move = new PokemonMove();
        move.setId(slotId(1, 1));
        move.setName("tackle");
        move.setLevel(1);
        move.setType("normal");
        move.setPower(40);
        move.setDamageClass("physical");
        pokemonMoveRepository.saveAndFlush(move);

        PokemonEncounter encounter = new PokemonEncounter();
        encounter.setId(slotId(1, 1));
        encounter.setLocationArea("pallet-town-area");
        encounter.setRegion("kanto");
        encounter.setMaxChance(50);
        pokemonEncounterRepository.saveAndFlush(encounter);

        PokemonEncounterVersion version = new PokemonEncounterVersion();
        version.setId(versionId);
        pokemonEncounterVersionRepository.saveAndFlush(version);

        TypeMatchup matchup = new TypeMatchup();
        matchup.setId(matchupId);
        matchup.setMultiplier(new BigDecimal("2"));
        typeMatchupRepository.saveAndFlush(matchup);

        assertThat(pokemonRepository.findDistinctGenerations()).containsExactly(1, 2);

        PokemonMove storedMove = pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(1).getFirst();
        assertThat(storedMove.getName()).isEqualTo("tackle");
        assertThat(storedMove.getLevel()).isEqualTo(1);
        assertThat(storedMove.getType()).isEqualTo("normal");
        assertThat(storedMove.getPower()).isEqualTo(40);
        assertThat(storedMove.getDamageClass()).isEqualTo("physical");
        assertThat(storedMove.getId().getSlot()).isEqualTo(1);

        PokemonEncounter storedEncounter =
                pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(1).getFirst();
        assertThat(storedEncounter.getLocationArea()).isEqualTo("pallet-town-area");
        assertThat(storedEncounter.getRegion()).isEqualTo("kanto");
        assertThat(storedEncounter.getMaxChance()).isEqualTo(50);

        PokemonEncounterVersion storedVersion = pokemonEncounterVersionRepository
                .findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(1)
                .getFirst();
        assertThat(storedVersion.getId().getVersionName()).isEqualTo("red");
        assertThat(storedVersion.getId().getSlot()).isEqualTo(1);

        assertThat(typeMatchupRepository.findById(matchupId).orElseThrow().getMultiplier()).isEqualByComparingTo("2");
        assertThat(pokemonRepository.findById(2).orElseThrow().getGeneration()).isNull();

        pokemonRepository.deleteAllByIdInBatch(List.of(1));

        assertThat(pokemonRepository.findById(1)).isEmpty();
        assertThat(pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(1)).isEmpty();
        assertThat(pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(1)).isEmpty();
        assertThat(pokemonEncounterVersionRepository.findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(1))
                .isEmpty();
        assertThat(typeMatchupRepository.findById(matchupId)).isPresent();
        assertThat(pokemonRepository.findById(3)).isPresent();
    }

    @Test
    void generationZeroViolatesTheCheck() {
        Pokemon pokemon = pokemon(70, "zero");
        pokemon.setGeneration(0);

        assertThatThrownBy(() -> pokemonRepository.saveAndFlush(pokemon))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void generationTenViolatesTheCheck() {
        Pokemon pokemon = pokemon(71, "ten");
        pokemon.setGeneration(10);

        assertThatThrownBy(() -> pokemonRepository.saveAndFlush(pokemon))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private void savePokemon(int number, String name, Integer generation) {
        Pokemon pokemon = pokemon(number, name);
        pokemon.setGeneration(generation);
        pokemonRepository.saveAndFlush(pokemon);
    }

    private static Pokemon pokemon(int number, String name) {
        Pokemon pokemon = new Pokemon();
        pokemon.setNationalNumber(number);
        pokemon.setName(name);
        pokemon.setImage(new byte[] {(byte) number});
        pokemon.setImageContentType("image/png");
        return pokemon;
    }

    private static CatalogSlotId slotId(int number, int slot) {
        CatalogSlotId id = new CatalogSlotId();
        id.setNationalNumber(number);
        id.setSlot(slot);
        return id;
    }

    private static EncounterVersionId versionId(int number, int slot, String versionName) {
        EncounterVersionId id = new EncounterVersionId();
        id.setNationalNumber(number);
        id.setSlot(slot);
        id.setVersionName(versionName);
        return id;
    }

    private static TypeMatchupId matchupId(String attacking, String defending) {
        TypeMatchupId id = new TypeMatchupId();
        id.setAttackingType(attacking);
        id.setDefendingType(defending);
        return id;
    }
}
