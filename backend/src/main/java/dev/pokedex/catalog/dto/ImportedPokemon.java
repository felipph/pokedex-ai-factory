package dev.pokedex.catalog.dto;

import java.util.List;

public record ImportedPokemon(
        int nationalNumber,
        String name,
        byte[] image,
        String imageContentType,
        List<TypeRow> types,
        List<StatRow> stats,
        List<AbilityRow> abilities,
        int generation,
        List<MoveRow> moves,
        List<EncounterRow> encounters) {}
