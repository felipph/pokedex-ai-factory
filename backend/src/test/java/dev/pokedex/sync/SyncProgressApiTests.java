package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.jayway.jsonpath.DocumentContext;
import com.jayway.jsonpath.JsonPath;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import dev.pokedex.sync.client.PokeApiClient;

@TestPropertySource(properties = "pokedex.it.sync-progress=true")
class SyncProgressApiTests extends AbstractSyncApiTests {

    @Test
    void heldPokedexStaysOnListingSpecies() throws Exception {
        fake.holdPokedex();

        postSync(null)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.state").value("RUNNING"))
                .andExpect(jsonPath("$.phase").value("LISTING_SPECIES"))
                .andExpect(jsonPath("$.processed").value(0))
                .andExpect(jsonPath("$.total").value(0))
                .andExpect(jsonPath("$.finishedAt").value(nullValue()))
                .andExpect(jsonPath("$.message").value(nullValue()))
                .andExpect(jsonPath("$.importedCount").value(nullValue()));

        mockMvc.perform(get("/api/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("RUNNING"))
                .andExpect(jsonPath("$.phase").value("LISTING_SPECIES"))
                .andExpect(jsonPath("$.processed").value(0))
                .andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void heldSpeciesReportsPokemonFetchProgressBelowTheTotal() throws Exception {
        assertThat(PokeApiClient.TYPE_COUNT).isEqualTo(18);
        fake.holdSpecies(2);

        postSync(null).andExpect(status().isAccepted());
        DocumentContext body = JsonPath.parse(awaitPhase("FETCHING_POKEMON"));
        int total = body.read("$.total", Integer.class);
        int processed = body.read("$.processed", Integer.class);

        assertThat(body.read("$.state", String.class)).isEqualTo("RUNNING");
        assertThat(total).isEqualTo(3 + PokeApiClient.TYPE_COUNT);
        assertThat(processed).isBetween(0, total - 1);
    }

    @Test
    void successAndErrorOmitProgress() throws Exception {
        mockMvc.perform(get("/api/sync"))
                .andExpect(jsonPath("$.state").value("IDLE"))
                .andExpect(jsonPath("$.phase").value(nullValue()))
                .andExpect(jsonPath("$.processed").value(nullValue()))
                .andExpect(jsonPath("$.total").value(nullValue()));

        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/sync"))
                .andExpect(jsonPath("$.state").value("SUCCESS"))
                .andExpect(jsonPath("$.importedCount").value(3))
                .andExpect(jsonPath("$.phase").value(nullValue()))
                .andExpect(jsonPath("$.processed").value(nullValue()))
                .andExpect(jsonPath("$.total").value(nullValue()));

        fake.failSpecies(2, 404, 5);
        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");
        mockMvc.perform(get("/api/sync"))
                .andExpect(jsonPath("$.state").value("ERROR"))
                .andExpect(jsonPath("$.message").value("Falha ao sincronizar o catálogo."))
                .andExpect(jsonPath("$.phase").value(nullValue()))
                .andExpect(jsonPath("$.processed").value(nullValue()))
                .andExpect(jsonPath("$.total").value(nullValue()));
    }

    @Test
    void secondSyncStillConflictsWithTheSameMessage() throws Exception {
        fake.holdPokedex();

        postSync(null).andExpect(status().isAccepted()).andExpect(jsonPath("$.state").value("RUNNING"));
        postSync("1")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Já existe uma sincronização em andamento."));
    }

    private String awaitPhase(String phase) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        String body = "";
        while (System.nanoTime() < deadline) {
            body = mockMvc.perform(get("/api/sync")).andReturn().getResponse().getContentAsString();
            if (body.contains("\"phase\":\"" + phase + "\"")) {
                return body;
            }
            if (body.contains("\"state\":\"ERROR\"") || body.contains("\"state\":\"SUCCESS\"")) {
                throw new AssertionError("sync left RUNNING before " + phase + ": " + body);
            }
            Thread.sleep(25);
        }
        throw new AssertionError("timed out waiting for " + phase + ": " + body);
    }
}
