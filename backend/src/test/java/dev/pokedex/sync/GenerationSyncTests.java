package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.domain.Pokemon;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.generation-sync=true")
class GenerationSyncTests extends AbstractSyncApiTests {

    @Test
    void syncStoresGenerationOneForTheFixture() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        assertThat(pokemonRepository.findById(1).orElseThrow().getGeneration()).isEqualTo(1);
        assertThat(pokemonRepository.findById(2).orElseThrow().getGeneration()).isEqualTo(1);
        assertThat(pokemonRepository.findById(3).orElseThrow().getGeneration()).isEqualTo(1);
    }

    @Test
    void unknownGenerationKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        Pokemon existing = pokemonRepository.findById(50).orElseThrow();
        existing.setGeneration(4);
        pokemonRepository.saveAndFlush(existing);
        fake.generationName(1, "generation-x");

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        mockMvc.perform(get("/api/sync"))
                .andExpect(jsonPath("$.state").value("ERROR"))
                .andExpect(jsonPath("$.message").value("Falha ao sincronizar o catálogo."));
        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokemonRepository.findById(50).orElseThrow().getGeneration()).isEqualTo(4);
    }

    @Test
    void blankGenerationKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.generationName(2, " ");

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokemonRepository.findById(50)).isPresent();
    }
}
