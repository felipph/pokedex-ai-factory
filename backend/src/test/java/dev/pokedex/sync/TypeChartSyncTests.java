package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.domain.TypeMatchup;
import dev.pokedex.catalog.domain.TypeMatchupId;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.type-chart-sync=true")
class TypeChartSyncTests extends AbstractSyncApiTests {

    @Test
    void syncReplacesTheChartWithEighteenByEighteenSimpleFactors() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        assertThat(typeMatchupRepository.count()).isEqualTo(324);
        assertThat(multiplier("water", "fire")).isEqualByComparingTo("2");
        assertThat(multiplier("grass", "fire")).isEqualByComparingTo("1");
        assertThat(typeMatchupRepository.findAll()).allSatisfy(row -> assertThat(simpleFactor(row.getMultiplier())).isTrue());
    }

    @Test
    void typeServerErrorKeepsThePreviousCatalogAndChart() throws Exception {
        seedPokemon(50, "Keepme");
        TypeMatchupId id = matchupId("water", "fire");
        TypeMatchup previous = new TypeMatchup();
        previous.setId(id);
        previous.setMultiplier(BigDecimal.ZERO);
        typeMatchupRepository.saveAndFlush(previous);
        fake.failType("bug");

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(typeMatchupRepository.count()).isEqualTo(1);
        assertThat(typeMatchupRepository.findById(id).orElseThrow().getMultiplier()).isEqualByComparingTo("0");
        assertThat(fake.hits("/api/v2/type/bug")).isEqualTo(2);
    }

    @Test
    void duplicateAttackerKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.duplicateAttacker("fire");

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(typeMatchupRepository.count()).isZero();
    }

    private static boolean simpleFactor(BigDecimal multiplier) {
        return multiplier.compareTo(BigDecimal.ZERO) == 0
                || multiplier.compareTo(new BigDecimal("0.5")) == 0
                || multiplier.compareTo(BigDecimal.ONE) == 0
                || multiplier.compareTo(new BigDecimal("2")) == 0;
    }

    private BigDecimal multiplier(String attacking, String defending) {
        return typeMatchupRepository.findById(matchupId(attacking, defending)).orElseThrow().getMultiplier();
    }

    private static TypeMatchupId matchupId(String attacking, String defending) {
        TypeMatchupId id = new TypeMatchupId();
        id.setAttackingType(attacking);
        id.setDefendingType(defending);
        return id;
    }
}
