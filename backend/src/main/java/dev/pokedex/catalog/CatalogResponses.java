package dev.pokedex.catalog;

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
        String imageUrl) {
}

record PokemonDetailResponse(
        int nationalNumber,
        String name,
        List<String> types,
        List<StatResponse> stats,
        List<AbilityResponse> abilities,
        String imageUrl) {
}

record StatResponse(String name, int value) {
}

record AbilityResponse(String name, boolean hidden) {
}

record ErrorResponse(String message) {
}

record CatalogImage(byte[] bytes, String contentType) {
}
