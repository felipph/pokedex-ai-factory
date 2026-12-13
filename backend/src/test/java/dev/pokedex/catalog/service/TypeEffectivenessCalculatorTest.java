package dev.pokedex.catalog.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.pokedex.catalog.service.TypeEffectivenessCalculator.Effectiveness;
import dev.pokedex.catalog.service.TypeEffectivenessCalculator.Matchup;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class TypeEffectivenessCalculatorTest {

    @Test
    void singleTypeUsesTheChartAndDefaultsMissingPairsToOne() {
        List<Effectiveness> fire = TypeEffectivenessCalculator.calculate(List.of("fire"), chart());

        assertThat(fire).extracting(Effectiveness::type).containsExactlyElementsOf(TypeEffectivenessCalculator.TYPES);
        assertThat(multiplier(fire, "water")).isEqualTo("2");
        assertThat(multiplier(fire, "grass")).isEqualTo("0.5");
        assertThat(multiplier(fire, "electric")).isEqualTo("1");
        assertThat(fire).hasSize(18);
    }

    @Test
    void normalTakesNoDamageFromGhost() {
        List<Effectiveness> normal = TypeEffectivenessCalculator.calculate(List.of("normal"), chart());

        assertThat(multiplier(normal, "ghost")).isEqualTo("0");
    }

    @Test
    void dualTypesMultiplyFactors() {
        List<Effectiveness> waterGround = TypeEffectivenessCalculator.calculate(List.of("water", "ground"), chart());
        List<Effectiveness> bugSteel = TypeEffectivenessCalculator.calculate(List.of("bug", "steel"), chart());
        List<Effectiveness> normalFlying = TypeEffectivenessCalculator.calculate(List.of("normal", "flying"), chart());

        assertThat(multiplier(waterGround, "grass")).isEqualTo("4");
        assertThat(multiplier(bugSteel, "grass")).isEqualTo("0.25");
        assertThat(multiplier(normalFlying, "ghost")).isEqualTo("0");
    }

    @Test
    void attackersOutsideTheEighteenTypesAreIgnored() {
        List<Matchup> withOutsider = new java.util.ArrayList<>(chart());
        withOutsider.add(new Matchup("stellar", "fire", BigDecimal.ZERO));

        List<Effectiveness> fire = TypeEffectivenessCalculator.calculate(List.of("fire"), withOutsider);

        assertThat(fire).extracting(Effectiveness::type).containsExactlyElementsOf(TypeEffectivenessCalculator.TYPES);
        assertThat(fire).noneMatch(row -> "stellar".equals(row.type()));
        assertThat(multiplier(fire, "water")).isEqualTo("2");
    }

    @Test
    void zeroOrThreeDefendingTypesAreRejected() {
        assertThatThrownBy(() -> TypeEffectivenessCalculator.calculate(List.of(), chart()))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> TypeEffectivenessCalculator.calculate(null, chart()))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> TypeEffectivenessCalculator.calculate(List.of("fire", "water", "flying"), chart()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static String multiplier(List<Effectiveness> rows, String type) {
        return rows.stream()
                .filter(row -> type.equals(row.type()))
                .findFirst()
                .orElseThrow()
                .multiplier()
                .toPlainString();
    }

    private static List<Matchup> chart() {
        return List.of(
                new Matchup("water", "fire", new BigDecimal("2")),
                new Matchup("grass", "fire", new BigDecimal("0.5")),
                new Matchup("ghost", "normal", BigDecimal.ZERO),
                new Matchup("grass", "water", new BigDecimal("2")),
                new Matchup("grass", "ground", new BigDecimal("2")),
                new Matchup("grass", "bug", new BigDecimal("0.5")),
                new Matchup("grass", "steel", new BigDecimal("0.5")),
                new Matchup("ghost", "flying", BigDecimal.ONE));
    }
}
