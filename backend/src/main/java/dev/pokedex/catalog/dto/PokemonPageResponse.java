package dev.pokedex.catalog.dto;

import java.util.List;

public record PokemonPageResponse(
        int page, int size, long totalElements, int totalPages, List<PokemonSummaryResponse> items) {}
