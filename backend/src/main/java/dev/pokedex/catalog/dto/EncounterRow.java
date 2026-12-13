package dev.pokedex.catalog.dto;

import java.util.List;

public record EncounterRow(String locationArea, String region, List<String> versionNames, int maxChance) {}
