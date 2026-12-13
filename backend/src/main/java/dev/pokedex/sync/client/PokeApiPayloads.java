package dev.pokedex.sync.client;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

final class PokeApiPayloads {

    private PokeApiPayloads() {}

    record PokedexDocument(@JsonProperty("pokemon_entries") List<PokedexEntry> pokemonEntries) {}

    record PokedexEntry(
            @JsonProperty("entry_number") int entryNumber,
            @JsonProperty("pokemon_species") NamedResource pokemonSpecies) {}

    record NamedResource(@JsonProperty("name") String name, @JsonProperty("url") String url) {}

    record SpeciesDocument(
            @JsonProperty("varieties") List<VarietyDocument> varieties,
            @JsonProperty("generation") NamedResource generation) {}

    record VarietyDocument(
            @JsonProperty("is_default") boolean isDefault, @JsonProperty("pokemon") NamedResource pokemon) {}

    record PokemonDocument(
            @JsonProperty("name") String name,
            @JsonProperty("types") List<TypeDocument> types,
            @JsonProperty("stats") List<StatDocument> stats,
            @JsonProperty("abilities") List<AbilityDocument> abilities,
            @JsonProperty("moves") List<MoveSlotDocument> moves,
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

    record MoveSlotDocument(
            @JsonProperty("move") NamedResource move,
            @JsonProperty("version_group_details") List<VersionGroupDetail> versionGroupDetails) {}

    record VersionGroupDetail(
            @JsonProperty("level_learned_at") int levelLearnedAt,
            @JsonProperty("move_learn_method") NamedResource moveLearnMethod) {}

    record MoveDocument(
            @JsonProperty("name") String name,
            @JsonProperty("power") Integer power,
            @JsonProperty("type") NamedType type,
            @JsonProperty("damage_class") NamedResource damageClass) {}

    record EncounterDocument(
            @JsonProperty("location_area") NamedResource locationArea,
            @JsonProperty("version_details") List<VersionDetail> versionDetails) {}

    record VersionDetail(
            @JsonProperty("max_chance") int maxChance, @JsonProperty("version") NamedResource version) {}

    record LocationAreaDocument(
            @JsonProperty("name") String name, @JsonProperty("location") NamedResource location) {}

    record LocationDocument(@JsonProperty("region") NamedResource region) {}

    record TypeChartDocument(
            @JsonProperty("name") String name, @JsonProperty("damage_relations") DamageRelations damageRelations) {}

    record DamageRelations(
            @JsonProperty("double_damage_from") List<NamedResource> doubleDamageFrom,
            @JsonProperty("half_damage_from") List<NamedResource> halfDamageFrom,
            @JsonProperty("no_damage_from") List<NamedResource> noDamageFrom) {}

    record Sprites(@JsonProperty("front_default") String frontDefault, @JsonProperty("other") OtherSprites other) {}

    record OtherSprites(@JsonProperty("official-artwork") OfficialArtwork officialArtwork) {}

    record OfficialArtwork(@JsonProperty("front_default") String frontDefault) {}
}
