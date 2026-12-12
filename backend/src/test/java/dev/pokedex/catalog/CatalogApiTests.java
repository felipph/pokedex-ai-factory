package dev.pokedex.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

    @BeforeEach
    void seedCatalog() {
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
    void emptyCatalogReturns200() throws Exception {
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
