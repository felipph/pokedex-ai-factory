package dev.pokedex.sync;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.sync.default-limit=1")
class SyncLimitPrecedenceTests extends AbstractSyncApiTests {

    @Test
    void queryLimitOverridesTheEnvironment() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[0].name").value("bulbasaur"));

        postSync("3").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon")).andExpect(jsonPath("$.totalElements").value(3));
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.importedCount").value(3));
    }
}
