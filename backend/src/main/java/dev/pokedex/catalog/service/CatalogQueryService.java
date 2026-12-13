package dev.pokedex.catalog.service;

import dev.pokedex.catalog.service.TypeEffectivenessCalculator.Matchup;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import dev.pokedex.catalog.dto.AbilityResponse;
import dev.pokedex.catalog.dto.CatalogImage;
import dev.pokedex.catalog.dto.EffectivenessResponse;
import dev.pokedex.catalog.dto.EncounterResponse;
import dev.pokedex.catalog.exception.InvalidGenerationException;
import dev.pokedex.catalog.exception.InvalidPageException;
import dev.pokedex.catalog.dto.MoveResponse;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.repository.PokemonAbilityRepository;
import dev.pokedex.catalog.dto.PokemonDetailResponse;
import dev.pokedex.catalog.repository.PokemonEncounterRepository;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;
import dev.pokedex.catalog.repository.PokemonEncounterVersionRepository;
import dev.pokedex.catalog.repository.PokemonMoveRepository;
import dev.pokedex.catalog.exception.PokemonNotFoundException;
import dev.pokedex.catalog.dto.PokemonPageResponse;
import dev.pokedex.catalog.repository.PokemonRepository;
import dev.pokedex.catalog.repository.PokemonSpecifications;
import dev.pokedex.catalog.repository.PokemonStatRepository;
import dev.pokedex.catalog.dto.PokemonSummaryResponse;
import dev.pokedex.catalog.domain.PokemonType;
import dev.pokedex.catalog.repository.PokemonTypeRepository;
import dev.pokedex.catalog.dto.StatResponse;
import dev.pokedex.catalog.domain.TypeMatchup;
import dev.pokedex.catalog.repository.TypeMatchupRepository;

@Service
@Transactional(readOnly = true)
public class CatalogQueryService {

    static final int PAGE_SIZE = 20;
    static final String NEGATIVE_PAGE_MESSAGE = "O parâmetro page não pode ser negativo.";
    static final String INVALID_GENERATION_MESSAGE = "O parâmetro generation deve estar entre 1 e 9.";

    private final PokemonRepository pokemonRepository;
    private final PokemonTypeRepository pokemonTypeRepository;
    private final PokemonStatRepository pokemonStatRepository;
    private final PokemonAbilityRepository pokemonAbilityRepository;
    private final PokemonMoveRepository pokemonMoveRepository;
    private final PokemonEncounterRepository pokemonEncounterRepository;
    private final PokemonEncounterVersionRepository pokemonEncounterVersionRepository;
    private final TypeMatchupRepository typeMatchupRepository;

    public CatalogQueryService(
            PokemonRepository pokemonRepository,
            PokemonTypeRepository pokemonTypeRepository,
            PokemonStatRepository pokemonStatRepository,
            PokemonAbilityRepository pokemonAbilityRepository,
            PokemonMoveRepository pokemonMoveRepository,
            PokemonEncounterRepository pokemonEncounterRepository,
            PokemonEncounterVersionRepository pokemonEncounterVersionRepository,
            TypeMatchupRepository typeMatchupRepository) {
        this.pokemonRepository = pokemonRepository;
        this.pokemonTypeRepository = pokemonTypeRepository;
        this.pokemonStatRepository = pokemonStatRepository;
        this.pokemonAbilityRepository = pokemonAbilityRepository;
        this.pokemonMoveRepository = pokemonMoveRepository;
        this.pokemonEncounterRepository = pokemonEncounterRepository;
        this.pokemonEncounterVersionRepository = pokemonEncounterVersionRepository;
        this.typeMatchupRepository = typeMatchupRepository;
    }

    public PokemonPageResponse list(int page, String q, String type, Integer generation) {
        if (page < 0) {
            throw new InvalidPageException(NEGATIVE_PAGE_MESSAGE);
        }
        if (generation != null && (generation < 1 || generation > 9)) {
            throw new InvalidGenerationException(INVALID_GENERATION_MESSAGE);
        }
        String term = blankToNull(q);
        String typeName = blankToNull(type);
        if (typeName != null) {
            typeName = typeName.toLowerCase(Locale.ROOT);
        }
        Integer nationalNumber = null;
        String namePattern = null;
        if (term != null && asciiDigits(term)) {
            nationalNumber = parseNationalNumber(term);
            if (nationalNumber == null) {
                return emptyPage(page);
            }
        } else if (term != null) {
            namePattern = toLikePattern(term);
        }
        Page<Pokemon> result = pokemonRepository.findAll(
                PokemonSpecifications.matching(nationalNumber, namePattern, typeName, generation),
                PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.ASC, "nationalNumber")));
        return toPage(result);
    }

    public List<String> types() {
        return pokemonTypeRepository.findDistinctNames();
    }

    public List<Integer> generations() {
        return pokemonRepository.findDistinctGenerations();
    }

    public PokemonDetailResponse detail(int nationalNumber) {
        Pokemon pokemon = findPublished(nationalNumber);
        List<String> types = pokemonTypeRepository.findByIdNationalNumberOrderByIdSlotAsc(nationalNumber).stream()
                .map(PokemonType::getName)
                .toList();
        List<StatResponse> stats = pokemonStatRepository.findByIdNationalNumberOrderByIdSlotAsc(nationalNumber).stream()
                .map(stat -> new StatResponse(stat.getName(), stat.getBaseValue()))
                .toList();
        List<AbilityResponse> abilities = pokemonAbilityRepository.findByIdNationalNumberOrderByIdSlotAsc(nationalNumber).stream()
                .map(ability -> new AbilityResponse(ability.getName(), ability.isHidden()))
                .toList();
        return new PokemonDetailResponse(
                pokemon.getNationalNumber(),
                pokemon.getName(),
                types,
                stats,
                abilities,
                imageUrl(nationalNumber),
                pokemon.getGeneration(),
                moves(nationalNumber),
                encounters(nationalNumber),
                effectiveness(types));
    }

    private List<MoveResponse> moves(int nationalNumber) {
        return pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(nationalNumber).stream()
                .map(move -> new MoveResponse(
                        move.getName(), move.getLevel(), move.getType(), move.getPower(), move.getDamageClass()))
                .toList();
    }

    private List<EncounterResponse> encounters(int nationalNumber) {
        Map<Integer, List<String>> namesBySlot = new LinkedHashMap<>();
        for (PokemonEncounterVersion version :
                pokemonEncounterVersionRepository.findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(
                        nationalNumber)) {
            namesBySlot
                    .computeIfAbsent(version.getId().getSlot(), ignored -> new ArrayList<>())
                    .add(version.getId().getVersionName());
        }
        return pokemonEncounterRepository.findByIdNationalNumberOrderByIdSlotAsc(nationalNumber).stream()
                .map(encounter -> new EncounterResponse(
                        encounter.getLocationArea(),
                        encounter.getRegion(),
                        List.copyOf(namesBySlot.getOrDefault(encounter.getId().getSlot(), List.of())),
                        encounter.getMaxChance()))
                .toList();
    }

    private List<EffectivenessResponse> effectiveness(List<String> types) {
        List<TypeMatchup> matchups = typeMatchupRepository.findAll();
        if (matchups.isEmpty()) {
            return List.of();
        }
        try {
            List<Matchup> rows = matchups.stream()
                    .map(row -> new Matchup(
                            row.getId().getAttackingType(), row.getId().getDefendingType(), row.getMultiplier()))
                    .toList();
            return TypeEffectivenessCalculator.calculate(types, rows).stream()
                    .map(row -> new EffectivenessResponse(row.type(), row.multiplier()))
                    .toList();
        } catch (IllegalArgumentException exception) {
            return List.of();
        }
    }

    public CatalogImage image(int nationalNumber) {
        Pokemon pokemon = findPublished(nationalNumber);
        return new CatalogImage(pokemon.getImage(), pokemon.getImageContentType());
    }

    private Pokemon findPublished(int nationalNumber) {
        return pokemonRepository.findById(nationalNumber).orElseThrow(PokemonNotFoundException::new);
    }

    private PokemonPageResponse toPage(Page<Pokemon> result) {
        Map<Integer, List<String>> typesByNumber = loadTypes(result.getContent());
        List<PokemonSummaryResponse> items = result.getContent().stream()
                .map(pokemon -> new PokemonSummaryResponse(
                        pokemon.getNationalNumber(),
                        pokemon.getName(),
                        typesByNumber.getOrDefault(pokemon.getNationalNumber(), List.of()),
                        imageUrl(pokemon.getNationalNumber()),
                        pokemon.getGeneration()))
                .toList();
        return new PokemonPageResponse(
                result.getNumber(),
                PAGE_SIZE,
                result.getTotalElements(),
                result.getTotalPages(),
                items);
    }

    private Map<Integer, List<String>> loadTypes(List<Pokemon> pokemon) {
        if (pokemon.isEmpty()) {
            return Map.of();
        }
        List<Integer> nationalNumbers = pokemon.stream().map(Pokemon::getNationalNumber).toList();
        Map<Integer, List<String>> grouped = new LinkedHashMap<>();
        for (PokemonType type : pokemonTypeRepository.findByNationalNumbers(nationalNumbers)) {
            grouped.computeIfAbsent(type.getId().getNationalNumber(), ignored -> new ArrayList<>()).add(type.getName());
        }
        return grouped;
    }

    private static PokemonPageResponse emptyPage(int page) {
        return new PokemonPageResponse(page, PAGE_SIZE, 0, 0, List.of());
    }

    private static String imageUrl(int nationalNumber) {
        return "/api/pokemon/" + nationalNumber + "/image";
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value;
    }

    private static boolean asciiDigits(String value) {
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            if (character < '0' || character > '9') {
                return false;
            }
        }
        return true;
    }

    private static Integer parseNationalNumber(String digits) {
        try {
            return Math.toIntExact(Long.parseLong(digits));
        } catch (NumberFormatException | ArithmeticException ex) {
            return null;
        }
    }

    private static String toLikePattern(String term) {
        String escaped = term.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
