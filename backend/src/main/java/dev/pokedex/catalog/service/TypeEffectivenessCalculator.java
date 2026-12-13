package dev.pokedex.catalog.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class TypeEffectivenessCalculator {

    public static final List<String> TYPES = List.of(
            "bug",
            "dark",
            "dragon",
            "electric",
            "fairy",
            "fighting",
            "fire",
            "flying",
            "ghost",
            "grass",
            "ground",
            "ice",
            "normal",
            "poison",
            "psychic",
            "rock",
            "steel",
            "water");

    private static final Set<String> TYPE_SET = Set.copyOf(TYPES);

    private TypeEffectivenessCalculator() {}

    public static List<Effectiveness> calculate(List<String> defendingTypes, List<Matchup> matchups) {
        if (defendingTypes == null || defendingTypes.size() < 1 || defendingTypes.size() > 2) {
            throw new IllegalArgumentException("A Pokémon needs 1 or 2 defending types.");
        }
        Map<String, Map<String, BigDecimal>> chart = new HashMap<>();
        if (matchups != null) {
            for (Matchup matchup : matchups) {
                if (matchup == null
                        || matchup.attackingType() == null
                        || !TYPE_SET.contains(matchup.attackingType())
                        || matchup.defendingType() == null) {
                    continue;
                }
                chart.computeIfAbsent(matchup.defendingType(), ignored -> new HashMap<>())
                        .put(matchup.attackingType(), matchup.multiplier());
            }
        }
        List<Effectiveness> result = new ArrayList<>(TYPES.size());
        for (String attacking : TYPES) {
            BigDecimal multiplier = BigDecimal.ONE;
            for (String defending : defendingTypes) {
                multiplier = multiplier.multiply(factor(chart, attacking, defending));
            }
            result.add(new Effectiveness(attacking, normalize(multiplier)));
        }
        return List.copyOf(result);
    }

    private static BigDecimal factor(
            Map<String, Map<String, BigDecimal>> chart, String attacking, String defending) {
        Map<String, BigDecimal> row = chart.get(defending);
        if (row == null) {
            return BigDecimal.ONE;
        }
        BigDecimal value = row.get(attacking);
        return value == null ? BigDecimal.ONE : value;
    }

    private static BigDecimal normalize(BigDecimal value) {
        BigDecimal scaled = value.setScale(2, RoundingMode.HALF_UP).stripTrailingZeros();
        if (scaled.signum() == 0) {
            return BigDecimal.ZERO;
        }
        if (scaled.scale() < 0) {
            return scaled.setScale(0);
        }
        return scaled;
    }

    record Effectiveness(String type, BigDecimal multiplier) {}

    record Matchup(String attackingType, String defendingType, BigDecimal multiplier) {}
}
