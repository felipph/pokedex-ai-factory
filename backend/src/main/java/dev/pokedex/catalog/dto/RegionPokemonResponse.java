package dev.pokedex.catalog.dto;

import java.util.List;

public record RegionPokemonResponse(
        int nationalNumber, String name, String imageUrl, int maxChance, List<String> versionNames) {}
