package dev.pokedex.sync.client;

import static dev.pokedex.sync.client.PokeApiPayloads.AbilityDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.DamageRelations;
import static dev.pokedex.sync.client.PokeApiPayloads.EncounterDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.LocationAreaDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.LocationDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.MoveDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.MoveSlotDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.NamedResource;
import static dev.pokedex.sync.client.PokeApiPayloads.OfficialArtwork;
import static dev.pokedex.sync.client.PokeApiPayloads.PokedexDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.PokedexEntry;
import static dev.pokedex.sync.client.PokeApiPayloads.PokemonDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.SpeciesDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.Sprites;
import static dev.pokedex.sync.client.PokeApiPayloads.StatDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.TypeChartDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.TypeDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.VarietyDocument;
import static dev.pokedex.sync.client.PokeApiPayloads.VersionDetail;
import static dev.pokedex.sync.client.PokeApiPayloads.VersionGroupDetail;
import java.math.BigDecimal;
import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import dev.pokedex.catalog.dto.AbilityRow;
import dev.pokedex.catalog.dto.EncounterRow;
import dev.pokedex.catalog.dto.ImportedPokemon;
import dev.pokedex.catalog.dto.MoveRow;
import dev.pokedex.sync.domain.ResolvedLimit;
import dev.pokedex.catalog.dto.StatRow;
import dev.pokedex.sync.exception.SyncFailedException;
import dev.pokedex.catalog.dto.TypeMatchupRow;
import dev.pokedex.catalog.dto.TypeRow;

@Component
public class PokeApiClient {

    public static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final int ATTEMPTS = 2;
    private static final int CONCURRENCY = 4;
    private static final List<String> CANONICAL_TYPES = List.of(
            "bug",
            "dark",
            "dragon",
            "electric",
            "fairy",
            "fighting",
            "fire",
            "flying",
            "ghost",
            "grass",
            "ground",
            "ice",
            "normal",
            "poison",
            "psychic",
            "rock",
            "steel",
            "water");
    public static final int TYPE_COUNT = CANONICAL_TYPES.size();
    private static final Set<String> CANONICAL_TYPE_SET = Set.copyOf(CANONICAL_TYPES);
    private static final Map<String, Integer> GENERATION_NUMBERS = Map.of(
            "generation-i", 1,
            "generation-ii", 2,
            "generation-iii", 3,
            "generation-iv", 4,
            "generation-v", 5,
            "generation-vi", 6,
            "generation-vii", 7,
            "generation-viii", 8,
            "generation-ix", 9);

    private final RestClient restClient;
    private final String baseUrl;

    PokeApiClient(RestClient.Builder builder, @Value("${pokedex.pokeapi.base-url}") String baseUrl) {
        this.restClient = builder.build();
        this.baseUrl = stripTrailingSlash(baseUrl);
    }

    public List<ImportedPokemon> fetch(ResolvedLimit limit, FetchProgressListener listener) {
        PokedexDocument pokedex = getJson(baseUrl + "/api/v2/pokedex/1", PokedexDocument.class);
        List<PokedexEntry> entries = new ArrayList<>(Objects.requireNonNullElse(pokedex.pokemonEntries(), List.of()));
        entries.sort(Comparator.comparingInt(PokedexEntry::entryNumber));
        List<PokedexEntry> selected = List.copyOf(entries.subList(0, limit.limitTo(entries.size())));
        listener.started(selected.size() + TYPE_COUNT);
        FetchCache cache = new FetchCache();
        ExecutorService pool = Executors.newFixedThreadPool(CONCURRENCY, runnable -> {
            Thread thread = new Thread(runnable, "pokedex-pokeapi");
            thread.setDaemon(true);
            return thread;
        });
        try {
            List<CompletableFuture<ImportedPokemon>> futures = selected.stream()
                    .map(entry -> CompletableFuture.supplyAsync(() -> {
                        ImportedPokemon imported = fetchOne(entry, cache);
                        listener.advanced();
                        return imported;
                    }, pool))
                    .toList();
            List<ImportedPokemon> imported = new ArrayList<>(futures.size());
            for (CompletableFuture<ImportedPokemon> future : futures) {
                imported.add(future.join());
            }
            return List.copyOf(imported);
        } catch (CompletionException exception) {
            Throwable cause = exception.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new SyncFailedException(cause);
        } finally {
            pool.shutdownNow();
        }
    }

    public List<TypeMatchupRow> fetchTypeChart(FetchProgressListener listener) {
        List<TypeMatchupRow> rows = new ArrayList<>(CANONICAL_TYPES.size() * CANONICAL_TYPES.size());
        for (String defending : CANONICAL_TYPES) {
            TypeChartDocument document = getJson(baseUrl + "/api/v2/type/" + defending, TypeChartDocument.class);
            rows.addAll(rowsFor(defending, document));
            listener.advanced();
        }
        return List.copyOf(rows);
    }

    private ImportedPokemon fetchOne(PokedexEntry entry, FetchCache cache) {
        NamedResource speciesRef = entry.pokemonSpecies();
        SpeciesDocument species = getJson(requiredUrl(speciesRef == null ? null : speciesRef.url()), SpeciesDocument.class);
        int generation = generationOf(species);
        NamedResource pokemonRef = defaultPokemon(species);
        PokemonDocument pokemon = getJson(requiredUrl(pokemonRef.url()), PokemonDocument.class);
        if (pokemon.name() == null || pokemon.name().isBlank()) {
            throw new SyncFailedException();
        }
        StoredImage image = downloadImage(imageUrl(pokemon.sprites()));
        return new ImportedPokemon(
                entry.entryNumber(),
                pokemon.name(),
                image.bytes(),
                image.contentType(),
                typesOf(pokemon),
                statsOf(pokemon),
                abilitiesOf(pokemon),
                generation,
                movesOf(pokemon, cache),
                encountersOf(pokemonRef.url(), cache));
    }

    private static int generationOf(SpeciesDocument species) {
        NamedResource generation = species.generation();
        String name = generation == null ? null : generation.name();
        if (!hasText(name)) {
            throw new SyncFailedException();
        }
        Integer number = GENERATION_NUMBERS.get(name.toLowerCase(Locale.ROOT));
        if (number == null) {
            throw new SyncFailedException();
        }
        return number;
    }

    private List<MoveRow> movesOf(PokemonDocument pokemon, FetchCache cache) {
        List<MoveSlotDocument> documents = pokemon.moves() == null ? List.of() : pokemon.moves();
        Map<String, PendingMove> collapsed = new LinkedHashMap<>();
        for (MoveSlotDocument slot : documents) {
            Integer level = lowestLevelUp(slot);
            if (level == null) {
                continue;
            }
            if (slot.move() == null || !hasText(slot.move().url())) {
                throw new SyncFailedException();
            }
            String url = slot.move().url();
            PendingMove existing = collapsed.get(url);
            if (existing == null || level < existing.level) {
                collapsed.put(url, new PendingMove(url, slot.move().name(), level));
            }
        }
        List<MoveRow> rows = new ArrayList<>();
        for (PendingMove pending : collapsed.values()) {
            MoveDetails details = cache.moves.get(pending.url, () -> loadMove(pending.url));
            String name = hasText(pending.name) ? pending.name : details.name;
            if (!hasText(name)) {
                throw new SyncFailedException();
            }
            rows.add(new MoveRow(name, pending.level, details.type, details.power, details.damageClass));
        }
        rows.sort(Comparator.comparingInt(MoveRow::level).thenComparing(MoveRow::name));
        return List.copyOf(rows);
    }

    private static Integer lowestLevelUp(MoveSlotDocument slot) {
        List<VersionGroupDetail> details = slot.versionGroupDetails() == null ? List.of() : slot.versionGroupDetails();
        Integer lowest = null;
        for (VersionGroupDetail detail : details) {
            if (detail == null) {
                continue;
            }
            String method = detail.moveLearnMethod() == null ? null : detail.moveLearnMethod().name();
            if (!"level-up".equals(method) || detail.levelLearnedAt() < 0) {
                continue;
            }
            if (lowest == null || detail.levelLearnedAt() < lowest) {
                lowest = detail.levelLearnedAt();
            }
        }
        return lowest;
    }

    private MoveDetails loadMove(String url) {
        MoveDocument document = getJson(url, MoveDocument.class);
        if (document.type() == null || !hasText(document.type().name())) {
            throw new SyncFailedException();
        }
        String damageClass = null;
        if (document.damageClass() != null && hasText(document.damageClass().name())) {
            damageClass = document.damageClass().name();
        }
        return new MoveDetails(document.name(), document.type().name(), document.power(), damageClass);
    }

    private List<EncounterRow> encountersOf(String pokemonUrl, FetchCache cache) {
        EncounterDocument[] documents =
                getJson(stripTrailingSlash(requiredUrl(pokemonUrl)) + "/encounters", EncounterDocument[].class);
        Map<String, PendingEncounter> collapsed = new LinkedHashMap<>();
        for (EncounterDocument document : documents) {
            if (document == null) {
                continue;
            }
            List<VersionDetail> details = document.versionDetails() == null ? List.of() : document.versionDetails();
            if (details.isEmpty()) {
                continue;
            }
            NamedResource area = document.locationArea();
            if (area == null || !hasText(area.name()) || !hasText(area.url())) {
                throw new SyncFailedException();
            }
            TreeSet<String> versions = new TreeSet<>();
            int maxChance = Integer.MIN_VALUE;
            boolean anyChance = false;
            for (VersionDetail detail : details) {
                if (detail == null) {
                    continue;
                }
                anyChance = true;
                maxChance = Math.max(maxChance, detail.maxChance());
                if (detail.version() != null && hasText(detail.version().name())) {
                    versions.add(detail.version().name());
                }
            }
            if (!anyChance || versions.isEmpty()) {
                continue;
            }
            PendingEncounter existing = collapsed.get(area.name());
            if (existing == null) {
                collapsed.put(area.name(), new PendingEncounter(area.name(), area.url(), versions, maxChance));
            } else {
                existing.versions.addAll(versions);
                existing.maxChance = Math.max(existing.maxChance, maxChance);
            }
        }
        List<EncounterRow> rows = new ArrayList<>();
        for (PendingEncounter pending : collapsed.values()) {
            rows.add(new EncounterRow(
                    pending.locationArea,
                    regionOf(pending.areaUrl, cache),
                    List.copyOf(pending.versions),
                    pending.maxChance));
        }
        rows.sort(Comparator.comparing(EncounterRow::region).thenComparing(EncounterRow::locationArea));
        return List.copyOf(rows);
    }

    private String regionOf(String areaUrl, FetchCache cache) {
        LocationAreaDocument area = cache.areas.get(areaUrl, () -> getJson(areaUrl, LocationAreaDocument.class));
        if (area.location() == null || !hasText(area.location().url())) {
            throw new SyncFailedException();
        }
        String locationUrl = area.location().url();
        LocationDocument location = cache.locations.get(locationUrl, () -> getJson(locationUrl, LocationDocument.class));
        if (location.region() == null || !hasText(location.region().name())) {
            throw new SyncFailedException();
        }
        return location.region().name().toLowerCase(Locale.ROOT);
    }

    private List<TypeMatchupRow> rowsFor(String defending, TypeChartDocument document) {
        DamageRelations relations = document.damageRelations();
        if (relations == null) {
            throw new SyncFailedException();
        }
        Map<String, BigDecimal> factors = new HashMap<>();
        putFactors(factors, relations.doubleDamageFrom(), new BigDecimal("2"));
        putFactors(factors, relations.halfDamageFrom(), new BigDecimal("0.5"));
        putFactors(factors, relations.noDamageFrom(), BigDecimal.ZERO);
        List<TypeMatchupRow> rows = new ArrayList<>(CANONICAL_TYPES.size());
        for (String attacking : CANONICAL_TYPES) {
            rows.add(new TypeMatchupRow(attacking, defending, factors.getOrDefault(attacking, BigDecimal.ONE)));
        }
        return rows;
    }

    private static void putFactors(Map<String, BigDecimal> factors, List<NamedResource> sources, BigDecimal multiplier) {
        if (sources == null) {
            return;
        }
        for (NamedResource source : sources) {
            if (source == null || !hasText(source.name())) {
                continue;
            }
            String name = source.name().toLowerCase(Locale.ROOT);
            if (!CANONICAL_TYPE_SET.contains(name)) {
                continue;
            }
            if (factors.containsKey(name)) {
                throw new SyncFailedException();
            }
            factors.put(name, multiplier);
        }
    }

    private NamedResource defaultPokemon(SpeciesDocument species) {
        List<VarietyDocument> varieties = species.varieties() == null ? List.of() : species.varieties();
        for (VarietyDocument variety : varieties) {
            if (variety.isDefault() && variety.pokemon() != null && hasText(variety.pokemon().url())) {
                return variety.pokemon();
            }
        }
        throw new SyncFailedException();
    }

    private String imageUrl(Sprites sprites) {
        String official = null;
        if (sprites != null && sprites.other() != null && sprites.other().officialArtwork() != null) {
            OfficialArtwork artwork = sprites.other().officialArtwork();
            official = artwork.frontDefault();
        }
        if (hasText(official)) {
            return official;
        }
        if (sprites != null && hasText(sprites.frontDefault())) {
            return sprites.frontDefault();
        }
        throw new SyncFailedException();
    }

    private List<TypeRow> typesOf(PokemonDocument pokemon) {
        List<TypeRow> types = new ArrayList<>();
        List<TypeDocument> documents = pokemon.types() == null ? List.of() : pokemon.types();
        for (TypeDocument type : documents) {
            types.add(new TypeRow(type.slot(), type.type().name()));
        }
        return List.copyOf(types);
    }

    private List<StatRow> statsOf(PokemonDocument pokemon) {
        List<StatRow> stats = new ArrayList<>();
        List<StatDocument> documents = pokemon.stats() == null ? List.of() : pokemon.stats();
        for (int index = 0; index < documents.size(); index++) {
            StatDocument stat = documents.get(index);
            stats.add(new StatRow(index + 1, stat.stat().name(), stat.baseStat()));
        }
        return List.copyOf(stats);
    }

    private List<AbilityRow> abilitiesOf(PokemonDocument pokemon) {
        List<AbilityRow> abilities = new ArrayList<>();
        List<AbilityDocument> documents = pokemon.abilities() == null ? List.of() : pokemon.abilities();
        for (AbilityDocument ability : documents) {
            abilities.add(new AbilityRow(ability.slot(), ability.ability().name(), ability.hidden()));
        }
        return List.copyOf(abilities);
    }

    private StoredImage downloadImage(String url) {
        return withRetry(() -> restClient.get().uri(URI.create(url)).exchange((request, response) -> {
            int status = response.getStatusCode().value();
            if (status == 429 || response.getStatusCode().is5xxServerError()) {
                throw response.createException();
            }
            if (response.getStatusCode().isError()) {
                throw new SyncFailedException();
            }
            MediaType contentType = response.getHeaders().getContentType();
            if (contentType == null || !"image".equalsIgnoreCase(contentType.getType())) {
                throw new SyncFailedException();
            }
            byte[] body = response.getBody().readNBytes(MAX_IMAGE_BYTES + 1);
            if (body.length > MAX_IMAGE_BYTES) {
                throw new SyncFailedException();
            }
            String storedType = contentType.getType().toLowerCase(Locale.ROOT)
                    + "/"
                    + contentType.getSubtype().toLowerCase(Locale.ROOT);
            return new StoredImage(body, storedType);
        }));
    }

    private <T> T getJson(String url, Class<T> type) {
        T body = withRetry(() -> restClient.get().uri(URI.create(url)).retrieve().body(type));
        if (body == null) {
            throw new SyncFailedException();
        }
        return body;
    }

    private <T> T withRetry(Supplier<T> request) {
        RestClientResponseException last = null;
        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            try {
                return request.get();
            } catch (RestClientResponseException exception) {
                int status = exception.getStatusCode().value();
                if (status != 429 && status < 500) {
                    throw new SyncFailedException(exception);
                }
                last = exception;
            }
        }
        throw new SyncFailedException(last);
    }

    private static String requiredUrl(String url) {
        if (!hasText(url)) {
            throw new SyncFailedException();
        }
        return url;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String stripTrailingSlash(String url) {
        String trimmed = url.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private record StoredImage(byte[] bytes, String contentType) {}

    private record MoveDetails(String name, String type, Integer power, String damageClass) {}

    private record PendingMove(String url, String name, int level) {}

    private static final class PendingEncounter {
        private final String locationArea;
        private final String areaUrl;
        private final TreeSet<String> versions;
        private int maxChance;

        private PendingEncounter(String locationArea, String areaUrl, TreeSet<String> versions, int maxChance) {
            this.locationArea = locationArea;
            this.areaUrl = areaUrl;
            this.versions = versions;
            this.maxChance = maxChance;
        }
    }

    private static final class FetchCache {
        private final Memo<MoveDetails> moves = new Memo<>();
        private final Memo<LocationAreaDocument> areas = new Memo<>();
        private final Memo<LocationDocument> locations = new Memo<>();
    }

    private static final class Memo<T> {
        private final ConcurrentHashMap<String, T> values = new ConcurrentHashMap<>();
        private final ConcurrentHashMap<String, Object> locks = new ConcurrentHashMap<>();

        private T get(String url, Supplier<T> loader) {
            T existing = values.get(url);
            if (existing != null) {
                return existing;
            }
            synchronized (locks.computeIfAbsent(url, ignored -> new Object())) {
                T cached = values.get(url);
                if (cached != null) {
                    return cached;
                }
                T loaded = loader.get();
                values.put(url, loaded);
                return loaded;
            }
        }
    }
}
