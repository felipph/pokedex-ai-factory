package dev.pokedex.catalog;

import java.math.BigDecimal;
import java.util.List;

record PokemonPageResponse(
        int page,
        int size,
        long totalElements,
        int totalPages,
        List<PokemonSummaryResponse> items) {
}

record PokemonSummaryResponse(
        int nationalNumber,
        String name,
        List<String> types,
        String imageUrl,
        Integer generation) {
}

record PokemonDetailResponse(
        int nationalNumber,
        String name,
        List<String> types,
        List<StatResponse> stats,
        List<AbilityResponse> abilities,
        String imageUrl,
        Integer generation,
        List<MoveResponse> moves,
        List<EncounterResponse> encounters,
        List<EffectivenessResponse> effectiveness) {
}

record MoveResponse(String name, int level, String type, Integer power, String damageClass) {
}

record EncounterResponse(String locationArea, String region, List<String> versionNames, int maxChance) {
}

record EffectivenessResponse(String type, BigDecimal multiplier) {
}

record StatResponse(String name, int value) {
}

record AbilityResponse(String name, boolean hidden) {
}

record ErrorResponse(String message) {
}

record CatalogImage(byte[] bytes, String contentType) {
}
