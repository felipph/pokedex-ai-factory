package dev.pokedex.sync;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.repository.PokemonAbilityRepository;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.repository.PokemonMoveRepository;
import dev.pokedex.catalog.repository.PokemonRepository;
import dev.pokedex.catalog.repository.PokemonStatRepository;
import dev.pokedex.catalog.repository.PokemonTypeRepository;
import dev.pokedex.catalog.repository.TypeMatchupRepository;
import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import okhttp3.mockwebserver.Dispatcher;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcPrint;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.postgresql.PostgreSQLContainer;
import dev.pokedex.sync.service.SyncPublisher;
import dev.pokedex.sync.domain.SyncState;
import dev.pokedex.sync.repository.SyncStateRepository;
import dev.pokedex.sync.domain.SyncStatus;

@SpringBootTest
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@Testcontainers
abstract class AbstractSyncApiTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    protected static final MockWebServer pokeApiServer = startServer();

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected PokemonRepository pokemonRepository;

    @Autowired
    protected PokemonTypeRepository pokemonTypeRepository;

    @Autowired
    protected PokemonStatRepository pokemonStatRepository;

    @Autowired
    protected PokemonAbilityRepository pokemonAbilityRepository;

    @Autowired
    protected PokemonMoveRepository pokemonMoveRepository;

    @Autowired
    protected PokemonEncounterRepository pokemonEncounterRepository;

    @Autowired
    protected PokemonEncounterVersionRepository pokemonEncounterVersionRepository;

    @Autowired
    protected TypeMatchupRepository typeMatchupRepository;

    @Autowired
    protected SyncStateRepository syncStateRepository;

    protected FakePokeApi fake;

    @DynamicPropertySource
    static void pokeApiBaseUrl(DynamicPropertyRegistry registry) {
        registry.add("pokedex.pokeapi.base-url", AbstractSyncApiTests::baseUrl);
    }

    @BeforeEach
    void resetCatalogAndPokeApi() {
        pokemonEncounterVersionRepository.deleteAllInBatch();
        pokemonEncounterRepository.deleteAllInBatch();
        pokemonMoveRepository.deleteAllInBatch();
        typeMatchupRepository.deleteAllInBatch();
        pokemonAbilityRepository.deleteAllInBatch();
        pokemonStatRepository.deleteAllInBatch();
        pokemonTypeRepository.deleteAllInBatch();
        pokemonRepository.deleteAllInBatch();
        SyncState state = syncStateRepository.findById(SyncPublisher.SINGLETON_ID).orElseThrow();
        state.setStatus(SyncStatus.IDLE);
        state.setStartedAt(null);
        state.setFinishedAt(null);
        state.setMessage(null);
        state.setImportedCount(null);
        syncStateRepository.saveAndFlush(state);
        fake = new FakePokeApi(baseUrl());
        pokeApiServer.setDispatcher(fake);
    }

    @AfterEach
    void waitUntilTheSyncReleasesTheCatalog() throws Exception {
        if (fake != null) {
            fake.release();
        }
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (System.nanoTime() < deadline) {
            SyncStatus status = syncStateRepository.findById(SyncPublisher.SINGLETON_ID).orElseThrow().getStatus();
            if (status != SyncStatus.RUNNING) {
                return;
            }
            Thread.sleep(25);
        }
        throw new AssertionError("sync still running");
    }

    protected ResultActions postSync(String limit) throws Exception {
        if (limit == null) {
            return mockMvc.perform(post("/api/sync"));
        }
        return mockMvc.perform(post("/api/sync").param("limit", limit));
    }

    protected String awaitState(String expected) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        String body = "";
        while (System.nanoTime() < deadline) {
            body = mockMvc.perform(get("/api/sync")).andReturn().getResponse().getContentAsString();
            if (body.contains("\"state\":\"" + expected + "\"")) {
                return body;
            }
            if (body.contains("\"state\":\"ERROR\"") && !"ERROR".equals(expected)) {
                throw new AssertionError("sync failed: " + body);
            }
            if (body.contains("\"state\":\"SUCCESS\"") && !"SUCCESS".equals(expected)) {
                throw new AssertionError("sync finished as SUCCESS: " + body);
            }
            Thread.sleep(25);
        }
        throw new AssertionError("timed out waiting for " + expected + ": " + body);
    }

    protected void seedPokemon(int nationalNumber, String name) {
        Pokemon pokemon = new Pokemon();
        pokemon.setNationalNumber(nationalNumber);
        pokemon.setName(name);
        pokemon.setImage(new byte[] {7});
        pokemon.setImageContentType("image/png");
        pokemonRepository.saveAndFlush(pokemon);
    }

    protected void markSuccess(String message, int importedCount, Instant finishedAt) {
        SyncState state = syncStateRepository.findById(SyncPublisher.SINGLETON_ID).orElseThrow();
        state.setStatus(SyncStatus.SUCCESS);
        state.setMessage(message);
        state.setImportedCount(importedCount);
        state.setFinishedAt(finishedAt);
        syncStateRepository.saveAndFlush(state);
    }

    static String baseUrl() {
        String url = pokeApiServer.url("/").toString();
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private static MockWebServer startServer() {
        MockWebServer server = new MockWebServer();
        try {
            server.start();
        } catch (IOException exception) {
            throw new ExceptionInInitializerError(exception);
        }
        server.setDispatcher(new Dispatcher() {
            @Override
            public MockResponse dispatch(RecordedRequest request) {
                return new MockResponse().setResponseCode(500);
            }
        });
        return server;
    }
}
