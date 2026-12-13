package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.repository.PokemonRepository;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcPrint;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@Testcontainers
@Import(RunningSyncSetup.class)
class SyncStartupRecoveryTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PokemonRepository pokemonRepository;

    @Test
    void startupTurnsRunningIntoErrorWithoutDeletingPokemon() throws Exception {
        mockMvc.perform(get("/api/sync"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ERROR"))
                .andExpect(jsonPath("$.message").value("Sincronização interrompida."))
                .andExpect(jsonPath("$.importedCount").value(nullValue()));

        assertThat(pokemonRepository.count()).isEqualTo(1);
        mockMvc.perform(get("/api/pokemon/7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Squirtle"))
                .andExpect(jsonPath("$.nationalNumber").value(7));
        mockMvc.perform(get("/api/pokemon/7/image"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(new byte[] {1, 2, 3}));
    }
}
