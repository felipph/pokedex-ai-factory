package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import dev.pokedex.sync.client.PokeApiClient;
import dev.pokedex.sync.service.SyncPublisher;
import dev.pokedex.sync.domain.SyncState;
import dev.pokedex.sync.domain.SyncStatus;

class SyncApiTests extends AbstractSyncApiTests {

    @Test
    void idleIsTheInitialState() throws Exception {
        mockMvc.perform(get("/api/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("IDLE"))
                .andExpect(jsonPath("$.finishedAt").value(nullValue()))
                .andExpect(jsonPath("$.message").value(nullValue()))
                .andExpect(jsonPath("$.importedCount").value(nullValue()));
    }

    @Test
    void defaultLimitImportsTheWholeSmallFixtureAndReadsItLocally() throws Exception {
        fake.failSpecies(2, 429, 1);

        postSync(null)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.state").value("RUNNING"))
                .andExpect(jsonPath("$.finishedAt").value(nullValue()))
                .andExpect(jsonPath("$.message").value(nullValue()))
                .andExpect(jsonPath("$.importedCount").value(nullValue()));
        awaitState("SUCCESS");

        mockMvc.perform(get("/api/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("SUCCESS"))
                .andExpect(jsonPath("$.message").value(nullValue()))
                .andExpect(jsonPath("$.importedCount").value(3))
                .andExpect(jsonPath("$.finishedAt").isNotEmpty());

        mockMvc.perform(get("/api/pokemon"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[0].name").value("bulbasaur"))
                .andExpect(jsonPath("$.items[0].types", contains("grass", "poison")))
                .andExpect(jsonPath("$.items[1].nationalNumber").value(2))
                .andExpect(jsonPath("$.items[1].name").value("charmander"))
                .andExpect(jsonPath("$.items[2].nationalNumber").value(3));

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nationalNumber").value(1))
                .andExpect(jsonPath("$.name").value("bulbasaur"))
                .andExpect(jsonPath("$.types", contains("grass", "poison")))
                .andExpect(jsonPath("$.stats[0].name").value("hp"))
                .andExpect(jsonPath("$.stats[0].value").value(45))
                .andExpect(jsonPath("$.stats[1].name").value("attack"))
                .andExpect(jsonPath("$.stats[1].value").value(49))
                .andExpect(jsonPath("$.abilities[0].name").value("overgrow"))
                .andExpect(jsonPath("$.abilities[0].hidden").value(false))
                .andExpect(jsonPath("$.abilities[1].name").value("chlorophyll"))
                .andExpect(jsonPath("$.abilities[1].hidden").value(true))
                .andExpect(jsonPath("$.imageUrl").value("/api/pokemon/1/image"));

        mockMvc.perform(get("/api/pokemon/1001")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/pokemon/1/image"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(FakePokeApi.ARTWORK_1));
        mockMvc.perform(get("/api/pokemon/2/image"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(FakePokeApi.SPRITE_2));

        assertThat(fake.hits("/api/v2/pokemon/9001")).isZero();
        assertThat(fake.hits("/sprite/1")).isZero();
        assertThat(fake.hits("/artwork/1")).isEqualTo(1);
        assertThat(fake.hits("/sprite/2")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/pokemon-species/2")).isEqualTo(2);
        assertThat(fake.hits("/api/v2/pokemon-species/1")).isEqualTo(1);

        int requests = pokeApiServer.getRequestCount();
        mockMvc.perform(get("/api/pokemon")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon/1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon/1/image")).andExpect(status().isOk());
        assertThat(pokeApiServer.getRequestCount()).isEqualTo(requests);
    }

    @Test
    void allAndLimitsAboveTheTotalImportEveryEntry() throws Exception {
        postSync("ALL").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.importedCount").value(3));

        postSync("1000").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.importedCount").value(3));

        postSync("2147483648").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon")).andExpect(jsonPath("$.totalElements").value(3));
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.importedCount").value(3));
    }

    @Test
    void invalidLimitsDoNotChangeStatusOrRows() throws Exception {
        seedPokemon(50, "Keepme");
        Instant finishedAt = Instant.parse("2020-01-01T00:00:00Z");
        markSuccess("catálogo anterior", 1, finishedAt);

        int requests = pokeApiServer.getRequestCount();
        for (String limit : new String[] {"0", "-1", "abc", ""}) {
            postSync(limit)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Limite inválido. Use um inteiro positivo ou all."));
        }

        SyncState state = syncStateRepository.findById(SyncPublisher.SINGLETON_ID).orElseThrow();
        assertThat(state.getStatus()).isEqualTo(SyncStatus.SUCCESS);
        assertThat(state.getMessage()).isEqualTo("catálogo anterior");
        assertThat(state.getImportedCount()).isEqualTo(1);
        assertThat(state.getFinishedAt()).isEqualTo(finishedAt);
        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokeApiServer.getRequestCount()).isEqualTo(requests);
    }

    @Test
    void secondSyncConflictsAndTheFirstContinues() throws Exception {
        fake.holdPokedex();

        postSync(null)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.state").value("RUNNING"));
        postSync("1")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Já existe uma sincronização em andamento."));
        assertThat(pokemonRepository.count()).isZero();

        fake.release();
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon")).andExpect(jsonPath("$.totalElements").value(3));
    }

    @Test
    void failureMidRequestKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.failSpecies(2, 404, 5);

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        mockMvc.perform(get("/api/sync"))
                .andExpect(jsonPath("$.state").value("ERROR"))
                .andExpect(jsonPath("$.message").value("Falha ao sincronizar o catálogo."))
                .andExpect(jsonPath("$.importedCount").value(nullValue()));
        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(fake.hits("/api/v2/pokemon-species/2")).isEqualTo(1);
    }

    @Test
    void exhaustedServerErrorsKeepThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.failSpecies(3, 500, 5);

        postSync("all").andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(fake.hits("/api/v2/pokemon-species/3")).isEqualTo(2);
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.state").value("ERROR"));
    }

    @Test
    void smallerSyncRemovesPokemonOutsideTheNewLimit() throws Exception {
        postSync("all").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon/3")).andExpect(status().isOk());

        postSync("1").andExpect(status().isAccepted());
        awaitState("SUCCESS");

        mockMvc.perform(get("/api/pokemon"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[0].name").value("bulbasaur"));
        mockMvc.perform(get("/api/pokemon/2")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/pokemon/3")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.importedCount").value(1));
    }

    @Test
    void imageThatIsNotAnImageFailsTheSync() throws Exception {
        seedPokemon(50, "Keepme");
        fake.imageProblem(1, FakePokeApi.ImageProblem.NOT_IMAGE);

        postSync("1").andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(pokemonRepository.count()).isEqualTo(1);
    }

    @Test
    void imageAboveTwoMegabytesFailsTheSync() throws Exception {
        assertThat(PokeApiClient.MAX_IMAGE_BYTES).isEqualTo(2 * 1024 * 1024);
        seedPokemon(50, "Keepme");
        fake.imageProblem(1, FakePokeApi.ImageProblem.TOO_LARGE);

        postSync("1").andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.message").value("Falha ao sincronizar o catálogo."));
    }

    @Test
    void missingDefaultVarietyFailsTheSync() throws Exception {
        seedPokemon(50, "Keepme");
        fake.withoutDefaultVariety();

        postSync("1").andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(fake.hits("/api/v2/pokemon/1001")).isZero();
    }
}
