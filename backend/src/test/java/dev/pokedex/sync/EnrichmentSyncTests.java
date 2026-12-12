package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.enrichment-sync=true")
class EnrichmentSyncTests extends AbstractSyncApiTests {

    @Test
    void syncedEnrichmentIsReadLocallyWithoutCallingPokeApiAgain() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        mockMvc.perform(get("/api/pokemon").param("generation", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.items[*].nationalNumber", contains(1, 2, 3)))
                .andExpect(jsonPath("$.items[*].generation", contains(1, 1, 1)));

        mockMvc.perform(get("/api/pokemon").param("generation", "9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));

        mockMvc.perform(get("/api/pokemon/generations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", contains(1)));

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(1))
                .andExpect(jsonPath("$.moves", hasSize(3)))
                .andExpect(jsonPath("$.moves[0].name").value("growl"))
                .andExpect(jsonPath("$.moves[0].level").value(1))
                .andExpect(jsonPath("$.moves[1].name").value("tackle"))
                .andExpect(jsonPath("$.moves[2].name").value("vine-whip"))
                .andExpect(jsonPath("$.encounters", hasSize(2)))
                .andExpect(jsonPath("$.encounters[0].locationArea").value("safari-zone-area"))
                .andExpect(jsonPath("$.encounters[0].region").value("hoenn"))
                .andExpect(jsonPath("$.encounters[1].locationArea").value("pallet-town-area"))
                .andExpect(jsonPath("$.effectiveness", hasSize(18)));

        mockMvc.perform(get("/api/pokemon/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moves", hasSize(0)))
                .andExpect(jsonPath("$.encounters", hasSize(0)))
                .andExpect(jsonPath("$.effectiveness", hasSize(18)))
                .andExpect(jsonPath("$.effectiveness[?(@.type=='water')].multiplier", contains(2)));

        Map<String, Integer> hits = fake.hits();
        mockMvc.perform(get("/api/pokemon").param("generation", "1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon").param("generation", "9")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon/generations")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon/1")).andExpect(status().isOk());
        mockMvc.perform(get("/api/pokemon/2")).andExpect(status().isOk());
        assertThat(fake.hits()).isEqualTo(hits);
    }
}
