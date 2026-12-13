package dev.pokedex.catalog.dto;

import java.util.List;

public record PokemonDetailResponse(
        int nationalNumber,
        String name,
        List<String> types,
        List<StatResponse> stats,
        List<AbilityResponse> abilities,
        String imageUrl,
        Integer generation,
        List<MoveResponse> moves,
        List<EncounterResponse> encounters,
        List<EffectivenessResponse> effectiveness) {}
