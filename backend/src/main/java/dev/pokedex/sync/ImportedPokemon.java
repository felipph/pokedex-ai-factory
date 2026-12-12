package dev.pokedex.sync;

import java.util.List;

record ImportedPokemon(
        int nationalNumber,
        String name,
        byte[] image,
        String imageContentType,
        List<TypeRow> types,
        List<StatRow> stats,
        List<AbilityRow> abilities) {

    record TypeRow(int slot, String name) {}

    record StatRow(int slot, String name, int baseValue) {}

    record AbilityRow(int slot, String name, boolean hidden) {}
}
