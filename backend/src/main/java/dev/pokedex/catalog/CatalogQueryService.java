package dev.pokedex.catalog;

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

@Service
@Transactional(readOnly = true)
public class CatalogQueryService {

    static final int PAGE_SIZE = 20;
    static final String NEGATIVE_PAGE_MESSAGE = "O parâmetro page não pode ser negativo.";

    private final PokemonRepository pokemonRepository;
    private final PokemonTypeRepository pokemonTypeRepository;
    private final PokemonStatRepository pokemonStatRepository;
    private final PokemonAbilityRepository pokemonAbilityRepository;

    public CatalogQueryService(
            PokemonRepository pokemonRepository,
            PokemonTypeRepository pokemonTypeRepository,
            PokemonStatRepository pokemonStatRepository,
            PokemonAbilityRepository pokemonAbilityRepository) {
        this.pokemonRepository = pokemonRepository;
        this.pokemonTypeRepository = pokemonTypeRepository;
        this.pokemonStatRepository = pokemonStatRepository;
        this.pokemonAbilityRepository = pokemonAbilityRepository;
    }

    public PokemonPageResponse list(int page, String q, String type) {
        if (page < 0) {
            throw new InvalidPageException(NEGATIVE_PAGE_MESSAGE);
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
                PokemonSpecifications.matching(nationalNumber, namePattern, typeName),
                PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.ASC, "nationalNumber")));
        return toPage(result);
    }

    public List<String> types() {
        return pokemonTypeRepository.findDistinctNames();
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
                imageUrl(nationalNumber));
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
                        imageUrl(pokemon.getNationalNumber())))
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
