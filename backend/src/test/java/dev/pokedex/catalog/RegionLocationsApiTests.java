package dev.pokedex.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.EncounterVersionId;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.domain.PokemonEncounter;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.repository.PokemonRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class RegionLocationsApiTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PokemonRepository pokemonRepository;

    @Autowired
    private PokemonEncounterRepository pokemonEncounterRepository;

    @Autowired
    private PokemonEncounterVersionRepository pokemonEncounterVersionRepository;

    @BeforeEach
    void seedCatalog() {
        pokemonEncounterVersionRepository.deleteAllInBatch();
        pokemonEncounterRepository.deleteAllInBatch();
        pokemonRepository.deleteAllInBatch();

        savePokemon(25, "pikachu");
        savePokemon(10, "pidgey");
        savePokemon(4, "charmander");

        saveEncounter(25, 1, "viridian-forest-area", "kanto", 5);
        saveVersion(25, 1, "yellow");
        saveVersion(25, 1, "red");
        saveEncounter(10, 1, "viridian-forest-area", "kanto", 15);
        saveVersion(10, 1, "blue");
        saveEncounter(25, 2, "pallet-town-area", "kanto", 50);
        saveVersion(25, 2, "red");
        saveEncounter(25, 3, "safari-zone-area", "hoenn", 99);
        saveVersion(25, 3, "emerald");
        saveEncounter(4, 1, "route-1-area", "johto", 40);
        saveVersion(4, 1, "gold");
    }

    @Test
    void kantoGroupsAreasAndSortsPokemonAndVersions() throws Exception {
        mockMvc.perform(get("/api/regions/kanto/locations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.region").value("kanto"))
                .andExpect(jsonPath("$.locations", hasSize(2)))
                .andExpect(jsonPath("$.locations[0].locationArea").value("pallet-town-area"))
                .andExpect(jsonPath("$.locations[0].pokemon", hasSize(1)))
                .andExpect(jsonPath("$.locations[0].pokemon[0].nationalNumber").value(25))
                .andExpect(jsonPath("$.locations[0].pokemon[0].name").value("pikachu"))
                .andExpect(jsonPath("$.locations[0].pokemon[0].imageUrl").value("/api/pokemon/25/image"))
                .andExpect(jsonPath("$.locations[0].pokemon[0].maxChance").value(50))
                .andExpect(jsonPath("$.locations[0].pokemon[0].versionNames", contains("red")))
                .andExpect(jsonPath("$.locations[1].locationArea").value("viridian-forest-area"))
                .andExpect(jsonPath("$.locations[1].pokemon", hasSize(2)))
                .andExpect(jsonPath("$.locations[1].pokemon[0].nationalNumber").value(10))
                .andExpect(jsonPath("$.locations[1].pokemon[0].name").value("pidgey"))
                .andExpect(jsonPath("$.locations[1].pokemon[0].imageUrl").value("/api/pokemon/10/image"))
                .andExpect(jsonPath("$.locations[1].pokemon[0].maxChance").value(15))
                .andExpect(jsonPath("$.locations[1].pokemon[0].versionNames", contains("blue")))
                .andExpect(jsonPath("$.locations[1].pokemon[1].nationalNumber").value(25))
                .andExpect(jsonPath("$.locations[1].pokemon[1].name").value("pikachu"))
                .andExpect(jsonPath("$.locations[1].pokemon[1].imageUrl").value("/api/pokemon/25/image"))
                .andExpect(jsonPath("$.locations[1].pokemon[1].maxChance").value(5))
                .andExpect(jsonPath("$.locations[1].pokemon[1].versionNames", contains("red", "yellow")))
                .andExpect(jsonPath("$.locations[?(@.locationArea=='safari-zone-area')]", hasSize(0)))
                .andExpect(jsonPath("$.locations[?(@.locationArea=='route-1-area')]", hasSize(0)))
                .andExpect(jsonPath("$.locations[*].pokemon[*].versionNames[*]", contains("red", "blue", "red", "yellow")));
    }

    @Test
    void regionLookupTrimsAndIgnoresCase() throws Exception {
        String canonical = mockMvc.perform(get("/api/regions/kanto/locations"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String upperCase = mockMvc.perform(get("/api/regions/KANTO/locations"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String padded = mockMvc.perform(get("/api/regions/{region}/locations", " kanto "))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(upperCase).isEqualTo(canonical);
        assertThat(padded).isEqualTo(canonical);
    }

    @Test
    void unknownRegionReturnsNormalizedKeyAndEmptyLocations() throws Exception {
        mockMvc.perform(get("/api/regions/paldea/locations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.region").value("paldea"))
                .andExpect(jsonPath("$.locations", hasSize(0)));

        mockMvc.perform(get("/api/regions/atlantis/locations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.region").value("atlantis"))
                .andExpect(jsonPath("$.locations", hasSize(0)));
    }

    private void savePokemon(int nationalNumber, String name) {
        Pokemon pokemon = new Pokemon();
        pokemon.setNationalNumber(nationalNumber);
        pokemon.setName(name);
        pokemon.setImage(new byte[] {(byte) nationalNumber});
        pokemon.setImageContentType("image/png");
        pokemonRepository.saveAndFlush(pokemon);
    }

    private void saveEncounter(int number, int slot, String locationArea, String region, int maxChance) {
        PokemonEncounter encounter = new PokemonEncounter();
        encounter.setId(slotId(number, slot));
        encounter.setLocationArea(locationArea);
        encounter.setRegion(region);
        encounter.setMaxChance(maxChance);
        pokemonEncounterRepository.saveAndFlush(encounter);
    }

    private void saveVersion(int number, int slot, String versionName) {
        EncounterVersionId id = new EncounterVersionId();
        id.setNationalNumber(number);
        id.setSlot(slot);
        id.setVersionName(versionName);
        PokemonEncounterVersion version = new PokemonEncounterVersion();
        version.setId(id);
        pokemonEncounterVersionRepository.saveAndFlush(version);
    }

    private static CatalogSlotId slotId(int number, int slot) {
        CatalogSlotId id = new CatalogSlotId();
        id.setNationalNumber(number);
        id.setSlot(slot);
        return id;
    }
}
