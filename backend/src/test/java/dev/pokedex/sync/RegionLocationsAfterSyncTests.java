package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.region-locations=true")
class RegionLocationsAfterSyncTests extends AbstractSyncApiTests {

    @Test
    void regionLocationsReadTheLocalCatalogWithoutCallingPokeApi() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        int requests = pokeApiServer.getRequestCount();
        mockMvc.perform(get("/api/regions/kanto/locations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.region").value("kanto"))
                .andExpect(jsonPath(
                        "$.locations[?(@.locationArea=='pallet-town-area')].locationArea",
                        contains("pallet-town-area")));
        assertThat(pokeApiServer.getRequestCount()).isEqualTo(requests);
    }
}
