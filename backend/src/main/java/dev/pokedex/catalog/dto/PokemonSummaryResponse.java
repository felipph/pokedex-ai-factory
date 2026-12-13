package dev.pokedex.catalog.dto;

import java.util.List;

public record PokemonSummaryResponse(
        int nationalNumber, String name, List<String> types, String imageUrl, Integer generation) {}
