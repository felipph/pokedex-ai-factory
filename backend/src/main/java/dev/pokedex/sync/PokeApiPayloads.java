package dev.pokedex.sync;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

final class PokeApiPayloads {

    private PokeApiPayloads() {}

    record PokedexDocument(@JsonProperty("pokemon_entries") List<PokedexEntry> pokemonEntries) {}

    record PokedexEntry(
            @JsonProperty("entry_number") int entryNumber,
            @JsonProperty("pokemon_species") NamedResource pokemonSpecies) {}

    record NamedResource(@JsonProperty("name") String name, @JsonProperty("url") String url) {}

    record SpeciesDocument(@JsonProperty("varieties") List<VarietyDocument> varieties) {}

    record VarietyDocument(
            @JsonProperty("is_default") boolean isDefault, @JsonProperty("pokemon") NamedResource pokemon) {}

    record PokemonDocument(
            @JsonProperty("name") String name,
            @JsonProperty("types") List<TypeDocument> types,
            @JsonProperty("stats") List<StatDocument> stats,
            @JsonProperty("abilities") List<AbilityDocument> abilities,
            @JsonProperty("sprites") Sprites sprites) {}

    record TypeDocument(@JsonProperty("slot") int slot, @JsonProperty("type") NamedType type) {}

    record NamedType(@JsonProperty("name") String name) {}

    record StatDocument(@JsonProperty("base_stat") int baseStat, @JsonProperty("stat") NamedStat stat) {}

    record NamedStat(@JsonProperty("name") String name) {}

    record AbilityDocument(
            @JsonProperty("is_hidden") boolean hidden,
            @JsonProperty("slot") int slot,
            @JsonProperty("ability") NamedAbility ability) {}

    record NamedAbility(@JsonProperty("name") String name) {}

    record Sprites(@JsonProperty("front_default") String frontDefault, @JsonProperty("other") OtherSprites other) {}

    record OtherSprites(@JsonProperty("official-artwork") OfficialArtwork officialArtwork) {}

    record OfficialArtwork(@JsonProperty("front_default") String frontDefault) {}
}
