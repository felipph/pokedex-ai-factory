package dev.pokedex.catalog.dto;

import java.util.List;

public record RegionLocationResponse(String locationArea, List<RegionPokemonResponse> pokemon) {}
