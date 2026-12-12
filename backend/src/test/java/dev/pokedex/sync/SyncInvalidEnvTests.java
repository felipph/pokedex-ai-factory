package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.sync.default-limit=abc")
class SyncInvalidEnvTests extends AbstractSyncApiTests {

    @Test
    void invalidEnvironmentDoesNotStopStartupAndAValidQueryIgnoresIt() throws Exception {
        mockMvc.perform(get("/api/sync")).andExpect(jsonPath("$.state").value("IDLE"));

        postSync("2").andExpect(status().isAccepted());
        awaitState("SUCCESS");
        mockMvc.perform(get("/api/pokemon"))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[1].nationalNumber").value(2));

        postSync(null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Limite inválido. Use um inteiro positivo ou all."));

        SyncState state = syncStateRepository.findById(SyncPublisher.SINGLETON_ID).orElseThrow();
        assertThat(state.getStatus()).isEqualTo(SyncStatus.SUCCESS);
        assertThat(state.getImportedCount()).isEqualTo(2);
        assertThat(pokemonRepository.count()).isEqualTo(2);
    }
}
