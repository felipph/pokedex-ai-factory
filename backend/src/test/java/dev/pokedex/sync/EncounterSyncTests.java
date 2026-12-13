package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.domain.PokemonEncounter;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.encounter-sync=true")
class EncounterSyncTests extends AbstractSyncApiTests {

    @Test
    void syncStoresRegionVersionsAndMaxChanceAndCachesSharedAreas() throws Exception {
        fake.repeatEncountersOn(2);

        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        List<PokemonEncounter> encounters = pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(1);
        assertThat(encounters).extracting(PokemonEncounter::getLocationArea)
                .containsExactly("safari-zone-area", "pallet-town-area");
        assertThat(encounters).extracting(PokemonEncounter::getRegion).containsExactly("hoenn", "kanto");
        assertThat(encounters).extracting(PokemonEncounter::getMaxChance).containsExactly(30, 50);
        assertThat(encounters).extracting(row -> row.getId().getSlot()).containsExactly(1, 2);

        List<PokemonEncounterVersion> versions =
                pokemonEncounterVersionRepository.findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(1);
        assertThat(versions).extracting(version -> version.getId().getSlot()).containsExactly(1, 1, 2, 2);
        assertThat(versions).extracting(version -> version.getId().getVersionName())
                .containsExactly("red", "yellow", "blue", "red");

        assertThat(pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(2)).hasSize(2);
        assertThat(pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(3)).isEmpty();
        assertThat(fake.hits("/api/v2/location-area/pallet-town-area")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/location-area/safari-zone-area")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/location-area/empty-area")).isZero();
        assertThat(fake.hits("/api/v2/location/pallet-town")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/pokemon/1002/encounters")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/pokemon/1003/encounters")).isEqualTo(1);
    }

    @Test
    void unresolvedRegionKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.failRegion();

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(pokemonEncounterRepository.count()).isZero();
    }
}
