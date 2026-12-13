package dev.pokedex.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.EncounterVersionId;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.domain.PokemonAbility;
import dev.pokedex.catalog.repository.PokemonAbilityRepository;
import dev.pokedex.catalog.domain.PokemonEncounter;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.domain.PokemonMove;
import dev.pokedex.catalog.repository.PokemonMoveRepository;
import dev.pokedex.catalog.repository.PokemonRepository;
import dev.pokedex.catalog.domain.PokemonStat;
import dev.pokedex.catalog.repository.PokemonStatRepository;
import dev.pokedex.catalog.domain.PokemonType;
import dev.pokedex.catalog.repository.PokemonTypeRepository;
import dev.pokedex.catalog.domain.TypeMatchup;
import dev.pokedex.catalog.domain.TypeMatchupId;
import dev.pokedex.catalog.repository.TypeMatchupRepository;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CatalogApiTests {

    private static final byte[] PIKACHU_IMAGE = {10, 20, 30, 40};

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PokemonRepository pokemonRepository;

    @Autowired
    private PokemonTypeRepository pokemonTypeRepository;

    @Autowired
    private PokemonStatRepository pokemonStatRepository;

    @Autowired
    private PokemonAbilityRepository pokemonAbilityRepository;

    @Autowired
    private PokemonMoveRepository pokemonMoveRepository;

    @Autowired
    private PokemonEncounterRepository pokemonEncounterRepository;

    @Autowired
    private PokemonEncounterVersionRepository pokemonEncounterVersionRepository;

    @Autowired
    private TypeMatchupRepository typeMatchupRepository;

    @BeforeEach
    void seedCatalog() {
        pokemonEncounterVersionRepository.deleteAllInBatch();
        pokemonEncounterRepository.deleteAllInBatch();
        pokemonMoveRepository.deleteAllInBatch();
        typeMatchupRepository.deleteAllInBatch();
        pokemonAbilityRepository.deleteAllInBatch();
        pokemonStatRepository.deleteAllInBatch();
        pokemonTypeRepository.deleteAllInBatch();
        pokemonRepository.deleteAllInBatch();

        savePokemon(1, "Bulbasaur", "image/png", bytes(1), "grass", "poison");
        saveStat(1, 1, "hp", 45);
        saveAbility(1, 1, "overgrow", false);

        savePokemon(2, "mon25", "image/png", bytes(2), "normal");
        savePokemon(3, "100%_pure", "image/png", bytes(3), "normal");
        for (int number = 4; number <= 15; number++) {
            savePokemon(number, "pokemon" + number, "image/png", bytes(number), "normal");
        }
        savePokemon(16, "Pikablu", "image/png", bytes(16), "water");
        for (int number = 17; number <= 23; number++) {
            savePokemon(number, "pokemon" + number, "image/png", bytes(number), "normal");
        }
        savePokemon(24, "pokemon24", "image/png", bytes(24));
        savePokemon(25, "Pikachu", "image/webp", PIKACHU_IMAGE, "electric");
        saveStat(25, 1, "hp", 35);
        saveStat(25, 2, "attack", 55);
        saveStat(25, 3, "defense", 40);
        saveStat(25, 4, "special-attack", 50);
        saveStat(25, 5, "special-defense", 50);
        saveStat(25, 6, "speed", 90);
        saveAbility(25, 1, "static", false);
        saveAbility(25, 2, "lightning-rod", true);
    }

    @Test
    void listIsOrderedInPagesOfTwentyAndIgnoresSize() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("page", "0").param("size", "1").param("q", "   ").param("type", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(25))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[0].name").value("Bulbasaur"))
                .andExpect(jsonPath("$.items[0].types", contains("grass", "poison")))
                .andExpect(jsonPath("$.items[0].imageUrl").value("/api/pokemon/1/image"))
                .andExpect(jsonPath("$.items[19].nationalNumber").value(20));

        mockMvc.perform(get("/api/pokemon").param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.items", hasSize(5)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(21))
                .andExpect(jsonPath("$.items[3].nationalNumber").value(24))
                .andExpect(jsonPath("$.items[3].types", hasSize(0)))
                .andExpect(jsonPath("$.items[4].nationalNumber").value(25));

        mockMvc.perform(get("/api/pokemon").param("page", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(2))
                .andExpect(jsonPath("$.totalElements").value(25))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void searchByNameIsCaseInsensitiveContains() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "pika"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(16))
                .andExpect(jsonPath("$.items[0].name").value("Pikablu"))
                .andExpect(jsonPath("$.items[1].nationalNumber").value(25))
                .andExpect(jsonPath("$.items[1].name").value("Pikachu"));

        mockMvc.perform(get("/api/pokemon").param("q", "PIKA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].nationalNumber", contains(16, 25)));
    }

    @Test
    void searchByNationalNumberDoesNotSearchByName() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "25"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(25))
                .andExpect(jsonPath("$.items[0].name").value("Pikachu"));
    }

    @Test
    void searchByNationalNumberAcceptsLeadingZeros() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "025").param("type", "electric"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(25));

        mockMvc.perform(get("/api/pokemon").param("q", "025").param("type", "water"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void filterByTypeIncludesDualTypePokemon() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("type", "PoIsOn"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(1))
                .andExpect(jsonPath("$.items[0].types", contains("grass", "poison")));
    }

    @Test
    void searchAndTypeFilterCombine() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "pika").param("type", "electric"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(25))
                .andExpect(jsonPath("$.items[0].types", contains("electric")));
    }

    @Test
    void unknownTypeReturnsEmptyPage() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("type", "dragon"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void nameSearchEscapesLikeWildcards() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "100%_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(3))
                .andExpect(jsonPath("$.items[0].name").value("100%_pure"));
    }

    @Test
    void digitQueryThatDoesNotFitInAnIntegerReturnsEmptyPage() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("q", "99999999999999999999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void detailReturnsStoredOrderAndLocalImageUrl() throws Exception {
        mockMvc.perform(get("/api/pokemon/25"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nationalNumber").value(25))
                .andExpect(jsonPath("$.name").value("Pikachu"))
                .andExpect(jsonPath("$.types", contains("electric")))
                .andExpect(jsonPath("$.stats", hasSize(6)))
                .andExpect(jsonPath("$.stats[0].name").value("hp"))
                .andExpect(jsonPath("$.stats[0].value").value(35))
                .andExpect(jsonPath("$.stats[1].name").value("attack"))
                .andExpect(jsonPath("$.stats[1].value").value(55))
                .andExpect(jsonPath("$.stats[2].name").value("defense"))
                .andExpect(jsonPath("$.stats[2].value").value(40))
                .andExpect(jsonPath("$.stats[3].name").value("special-attack"))
                .andExpect(jsonPath("$.stats[3].value").value(50))
                .andExpect(jsonPath("$.stats[4].name").value("special-defense"))
                .andExpect(jsonPath("$.stats[4].value").value(50))
                .andExpect(jsonPath("$.stats[5].name").value("speed"))
                .andExpect(jsonPath("$.stats[5].value").value(90))
                .andExpect(jsonPath("$.abilities", hasSize(2)))
                .andExpect(jsonPath("$.abilities[0].name").value("static"))
                .andExpect(jsonPath("$.abilities[0].hidden").value(false))
                .andExpect(jsonPath("$.abilities[1].name").value("lightning-rod"))
                .andExpect(jsonPath("$.abilities[1].hidden").value(true))
                .andExpect(jsonPath("$.imageUrl").value("/api/pokemon/25/image"));
    }

    @Test
    void imageReturnsStoredBytesAndContentType() throws Exception {
        mockMvc.perform(get("/api/pokemon/25/image").accept(MediaType.ALL))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/webp"))
                .andExpect(content().bytes(PIKACHU_IMAGE));
    }

    @Test
    void missingPokemonReturns404() throws Exception {
        mockMvc.perform(get("/api/pokemon/9999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Pokémon não encontrado."));

        mockMvc.perform(get("/api/pokemon/9999/image"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Pokémon não encontrado."));
    }

    @Test
    void negativePageReturns400() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("page", "-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro page não pode ser negativo."));
    }

    @Test
    void invalidParameterReturns400() throws Exception {
        mockMvc.perform(get("/api/pokemon").param("page", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro page é inválido."));

        mockMvc.perform(get("/api/pokemon/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro nationalNumber é inválido."));
    }

    @Test
    void typesAreDistinctAndAlphabetical() throws Exception {
        mockMvc.perform(get("/api/pokemon/types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", contains("electric", "grass", "normal", "poison", "water")));
    }

    @Test
    void generationFilterCombinesWithTypeAndRejectsOutOfRangeValues() throws Exception {
        setGeneration(1, 1);
        setGeneration(25, 1);

        mockMvc.perform(get("/api/pokemon").param("generation", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[*].nationalNumber", contains(1, 25)))
                .andExpect(jsonPath("$.items[0].generation").value(1))
                .andExpect(jsonPath("$.items[1].generation").value(1));

        mockMvc.perform(get("/api/pokemon").param("generation", "1").param("type", "electric"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].nationalNumber").value(25))
                .andExpect(jsonPath("$.items[0].generation").value(1));

        mockMvc.perform(get("/api/pokemon").param("generation", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));

        mockMvc.perform(get("/api/pokemon").param("generation", "9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));

        mockMvc.perform(get("/api/pokemon").param("generation", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(25));

        mockMvc.perform(get("/api/pokemon").param("generation", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro generation deve estar entre 1 e 9."));

        mockMvc.perform(get("/api/pokemon").param("generation", "10"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro generation deve estar entre 1 e 9."));

        mockMvc.perform(get("/api/pokemon").param("generation", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("O parâmetro generation é inválido."));

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(1));

        mockMvc.perform(get("/api/pokemon/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.generation").value(nullValue()));
    }

    @Test
    void generationsAreTheDistinctValuesPresentInTheCatalog() throws Exception {
        mockMvc.perform(get("/api/pokemon/generations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        setGeneration(25, 2);
        setGeneration(1, 1);
        setGeneration(16, 1);

        mockMvc.perform(get("/api/pokemon/generations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", contains(1, 2)));
    }

    @Test
    void detailReturnsMovesEncountersAndEffectivenessFromPostgres() throws Exception {
        saveMove(1, 1, "tackle", 1, "normal", 40, "physical");
        saveMove(1, 2, "vine-whip", 13, "grass", 45, "physical");
        saveEncounter(1, 1, "pallet-town-area", "kanto", 50);
        saveVersion(1, 1, "red");
        saveVersion(1, 1, "blue");
        saveEncounter(1, 2, "safari-zone-area", "hoenn", 30);
        saveVersion(1, 2, "yellow");
        saveVersion(1, 2, "red");
        saveMatchup("grass", "grass", "0.5");
        saveMatchup("grass", "poison", "0.5");
        saveMatchup("water", "grass", "2");
        saveMatchup("water", "poison", "2");
        saveMatchup("ghost", "grass", "0");
        saveMatchup("ghost", "poison", "1");

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moves", hasSize(2)))
                .andExpect(jsonPath("$.moves[0].name").value("tackle"))
                .andExpect(jsonPath("$.moves[0].level").value(1))
                .andExpect(jsonPath("$.moves[0].type").value("normal"))
                .andExpect(jsonPath("$.moves[0].power").value(40))
                .andExpect(jsonPath("$.moves[0].damageClass").value("physical"))
                .andExpect(jsonPath("$.moves[1].name").value("vine-whip"))
                .andExpect(jsonPath("$.moves[1].level").value(13))
                .andExpect(jsonPath("$.encounters", hasSize(2)))
                .andExpect(jsonPath("$.encounters[0].locationArea").value("pallet-town-area"))
                .andExpect(jsonPath("$.encounters[0].region").value("kanto"))
                .andExpect(jsonPath("$.encounters[0].versionNames", contains("blue", "red")))
                .andExpect(jsonPath("$.encounters[0].maxChance").value(50))
                .andExpect(jsonPath("$.encounters[1].locationArea").value("safari-zone-area"))
                .andExpect(jsonPath("$.encounters[1].region").value("hoenn"))
                .andExpect(jsonPath("$.encounters[1].versionNames", contains("red", "yellow")))
                .andExpect(jsonPath("$.encounters[1].maxChance").value(30))
                .andExpect(jsonPath("$.effectiveness", hasSize(18)))
                .andExpect(jsonPath("$.effectiveness[?(@.type=='grass')].multiplier", contains(0.25)))
                .andExpect(jsonPath("$.effectiveness[?(@.type=='water')].multiplier", contains(4)))
                .andExpect(jsonPath("$.effectiveness[?(@.type=='ghost')].multiplier", contains(0)));

        mockMvc.perform(get("/api/pokemon").param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].moves").doesNotExist())
                .andExpect(jsonPath("$.items[0].encounters").doesNotExist())
                .andExpect(jsonPath("$.items[0].effectiveness").doesNotExist());
    }

    @Test
    void detailWithoutATypeChartOrChildrenReturnsEmptyArrays() throws Exception {
        mockMvc.perform(get("/api/pokemon/25"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moves", hasSize(0)))
                .andExpect(jsonPath("$.encounters", hasSize(0)))
                .andExpect(jsonPath("$.effectiveness", hasSize(0)))
                .andExpect(jsonPath("$.stats", hasSize(6)))
                .andExpect(jsonPath("$.abilities", hasSize(2)));

        mockMvc.perform(get("/api/pokemon/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moves", hasSize(0)))
                .andExpect(jsonPath("$.encounters", hasSize(0)))
                .andExpect(jsonPath("$.effectiveness", hasSize(0)));
    }

    @Test
    void detailWithThreeTypesOrNoTypesReturnsEmptyEffectiveness() throws Exception {
        savePokemon(30, "typeless", "image/png", bytes(30));
        PokemonType third = new PokemonType();
        third.setId(slotId(1, 3));
        third.setName("flying");
        pokemonTypeRepository.saveAndFlush(third);
        saveMatchup("water", "grass", "2");

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.effectiveness", hasSize(0)))
                .andExpect(jsonPath("$.types", contains("grass", "poison", "flying")));

        mockMvc.perform(get("/api/pokemon/30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.types", hasSize(0)))
                .andExpect(jsonPath("$.effectiveness", hasSize(0)))
                .andExpect(jsonPath("$.moves", hasSize(0)))
                .andExpect(jsonPath("$.encounters", hasSize(0)));
    }

    @Test
    void emptyCatalogReturns200() throws Exception {
        pokemonEncounterVersionRepository.deleteAllInBatch();
        pokemonEncounterRepository.deleteAllInBatch();
        pokemonMoveRepository.deleteAllInBatch();
        typeMatchupRepository.deleteAllInBatch();
        pokemonAbilityRepository.deleteAllInBatch();
        pokemonStatRepository.deleteAllInBatch();
        pokemonTypeRepository.deleteAllInBatch();
        pokemonRepository.deleteAllInBatch();

        mockMvc.perform(get("/api/pokemon"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.items", hasSize(0)));

        mockMvc.perform(get("/api/pokemon/types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/pokemon/generations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/pokemon/1"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Pokémon não encontrado."));
    }

    @Test
    void deletingPokemonRemovesChildren() {
        CatalogSlotId left = slotId(1, 1);
        CatalogSlotId same = slotId(1, 1);
        assertThat(left).isEqualTo(same);
        assertThat(left).isEqualTo(left);
        assertThat(left).isNotEqualTo(slotId(1, 2));
        assertThat(left).isNotEqualTo("1-1");
        assertThat(left.hashCode()).isEqualTo(same.hashCode());

        pokemonRepository.deleteAllByIdInBatch(java.util.List.of(1));

        assertThat(pokemonRepository.findById(1)).isEmpty();
        assertThat(pokemonTypeRepository.findByIdNationalNumberOrderByIdSlotAsc(1)).isEmpty();
        assertThat(pokemonStatRepository.findByIdNationalNumberOrderByIdSlotAsc(1)).isEmpty();
        assertThat(pokemonAbilityRepository.findByIdNationalNumberOrderByIdSlotAsc(1)).isEmpty();
        assertThat(pokemonRepository.findById(25)).isPresent();
        assertThat(pokemonTypeRepository.findByIdNationalNumberOrderByIdSlotAsc(25)).hasSize(1);
    }

    @Test
    void duplicateNameIsRejected() {
        Pokemon copy = new Pokemon();
        copy.setNationalNumber(999);
        copy.setName("Bulbasaur");
        copy.setImage(bytes(999));
        copy.setImageContentType("image/png");

        assertThatThrownBy(() -> pokemonRepository.saveAndFlush(copy))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private void savePokemon(int number, String name, String contentType, byte[] image, String... types) {
        Pokemon pokemon = new Pokemon();
        pokemon.setNationalNumber(number);
        pokemon.setName(name);
        pokemon.setImageContentType(contentType);
        pokemon.setImage(image);
        pokemonRepository.saveAndFlush(pokemon);
        int slot = 1;
        for (String type : types) {
            PokemonType row = new PokemonType();
            row.setId(slotId(number, slot));
            row.setName(type);
            pokemonTypeRepository.saveAndFlush(row);
            slot++;
        }
    }

    private void saveStat(int number, int slot, String name, int value) {
        PokemonStat stat = new PokemonStat();
        stat.setId(slotId(number, slot));
        stat.setName(name);
        stat.setBaseValue(value);
        pokemonStatRepository.saveAndFlush(stat);
    }

    private void saveAbility(int number, int slot, String name, boolean hidden) {
        PokemonAbility ability = new PokemonAbility();
        ability.setId(slotId(number, slot));
        ability.setName(name);
        ability.setHidden(hidden);
        pokemonAbilityRepository.saveAndFlush(ability);
    }

    private void setGeneration(int number, int generation) {
        Pokemon pokemon = pokemonRepository.findById(number).orElseThrow();
        pokemon.setGeneration(generation);
        pokemonRepository.saveAndFlush(pokemon);
    }

    private void saveMove(
            int number, int slot, String name, int level, String type, Integer power, String damageClass) {
        PokemonMove move = new PokemonMove();
        move.setId(slotId(number, slot));
        move.setName(name);
        move.setLevel(level);
        move.setType(type);
        move.setPower(power);
        move.setDamageClass(damageClass);
        pokemonMoveRepository.saveAndFlush(move);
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

    private void saveMatchup(String attacking, String defending, String multiplier) {
        TypeMatchupId id = new TypeMatchupId();
        id.setAttackingType(attacking);
        id.setDefendingType(defending);
        TypeMatchup matchup = new TypeMatchup();
        matchup.setId(id);
        matchup.setMultiplier(new BigDecimal(multiplier));
        typeMatchupRepository.saveAndFlush(matchup);
    }

    private static CatalogSlotId slotId(int number, int slot) {
        CatalogSlotId id = new CatalogSlotId();
        id.setNationalNumber(number);
        id.setSlot(slot);
        return id;
    }

    private static byte[] bytes(int number) {
        return new byte[] {(byte) number};
    }
}
