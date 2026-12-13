package dev.pokedex.catalog.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.domain.PokemonEncounter;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import dev.pokedex.catalog.dto.RegionLocationResponse;
import dev.pokedex.catalog.dto.RegionLocationsResponse;
import dev.pokedex.catalog.dto.RegionPokemonResponse;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.repository.PokemonRepository;

@Service
@Transactional(readOnly = true)
public class RegionQueryService {

    private final PokemonEncounterRepository pokemonEncounterRepository;
    private final PokemonRepository pokemonRepository;
    private final PokemonEncounterVersionRepository pokemonEncounterVersionRepository;

    public RegionQueryService(
            PokemonEncounterRepository pokemonEncounterRepository,
            PokemonRepository pokemonRepository,
            PokemonEncounterVersionRepository pokemonEncounterVersionRepository) {
        this.pokemonEncounterRepository = pokemonEncounterRepository;
        this.pokemonRepository = pokemonRepository;
        this.pokemonEncounterVersionRepository = pokemonEncounterVersionRepository;
    }

    public RegionLocationsResponse locations(String region) {
        String key = region == null ? "" : region.trim().toLowerCase(Locale.ROOT);
        List<PokemonEncounter> encounters =
                pokemonEncounterRepository.findByRegionOrderByLocationAreaAscIdNationalNumberAsc(key);
        if (encounters.isEmpty()) {
            return new RegionLocationsResponse(key, List.of());
        }
        List<Integer> numbers = encounters.stream()
                .map(encounter -> encounter.getId().getNationalNumber())
                .distinct()
                .toList();
        Map<Integer, String> namesByNumber = new HashMap<>();
        for (Pokemon pokemon : pokemonRepository.findAllById(numbers)) {
            namesByNumber.put(pokemon.getNationalNumber(), pokemon.getName());
        }
        Map<EncounterSlot, List<String>> versionsBySlot = versionsBySlot(numbers);
        Map<String, List<RegionPokemonResponse>> pokemonByArea = new LinkedHashMap<>();
        for (PokemonEncounter encounter : encounters) {
            int nationalNumber = encounter.getId().getNationalNumber();
            EncounterSlot slot = new EncounterSlot(nationalNumber, encounter.getId().getSlot());
            pokemonByArea
                    .computeIfAbsent(encounter.getLocationArea(), ignored -> new ArrayList<>())
                    .add(new RegionPokemonResponse(
                            nationalNumber,
                            namesByNumber.get(nationalNumber),
                            CatalogQueryService.imageUrl(nationalNumber),
                            encounter.getMaxChance(),
                            sortedVersions(versionsBySlot, slot)));
        }
        List<RegionLocationResponse> locations = new ArrayList<>();
        for (Map.Entry<String, List<RegionPokemonResponse>> area : pokemonByArea.entrySet()) {
            locations.add(new RegionLocationResponse(area.getKey(), List.copyOf(area.getValue())));
        }
        return new RegionLocationsResponse(key, List.copyOf(locations));
    }

    private Map<EncounterSlot, List<String>> versionsBySlot(List<Integer> numbers) {
        Map<EncounterSlot, List<String>> versionsBySlot = new HashMap<>();
        for (PokemonEncounterVersion version : pokemonEncounterVersionRepository.findByIdNationalNumberIn(numbers)) {
            EncounterSlot slot = new EncounterSlot(version.getId().getNationalNumber(), version.getId().getSlot());
            versionsBySlot.computeIfAbsent(slot, ignored -> new ArrayList<>()).add(version.getId().getVersionName());
        }
        return versionsBySlot;
    }

    private static List<String> sortedVersions(Map<EncounterSlot, List<String>> versionsBySlot, EncounterSlot slot) {
        List<String> versionNames = new ArrayList<>(versionsBySlot.getOrDefault(slot, List.of()));
        versionNames.sort(Comparator.naturalOrder());
        return List.copyOf(versionNames);
    }

    private record EncounterSlot(int nationalNumber, int slot) {}
}
