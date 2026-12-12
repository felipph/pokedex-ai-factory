package dev.pokedex.sync;

import static dev.pokedex.sync.PokeApiPayloads.AbilityDocument;
import static dev.pokedex.sync.PokeApiPayloads.NamedResource;
import static dev.pokedex.sync.PokeApiPayloads.OfficialArtwork;
import static dev.pokedex.sync.PokeApiPayloads.PokedexDocument;
import static dev.pokedex.sync.PokeApiPayloads.PokedexEntry;
import static dev.pokedex.sync.PokeApiPayloads.PokemonDocument;
import static dev.pokedex.sync.PokeApiPayloads.SpeciesDocument;
import static dev.pokedex.sync.PokeApiPayloads.Sprites;
import static dev.pokedex.sync.PokeApiPayloads.StatDocument;
import static dev.pokedex.sync.PokeApiPayloads.TypeDocument;
import static dev.pokedex.sync.PokeApiPayloads.VarietyDocument;

import dev.pokedex.sync.ImportedPokemon.AbilityRow;
import dev.pokedex.sync.ImportedPokemon.StatRow;
import dev.pokedex.sync.ImportedPokemon.TypeRow;
import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Component
class PokeApiClient {

    static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final int ATTEMPTS = 2;
    private static final int CONCURRENCY = 4;

    private final RestClient restClient;
    private final String baseUrl;

    PokeApiClient(RestClient.Builder builder, @Value("${pokedex.pokeapi.base-url}") String baseUrl) {
        this.restClient = builder.build();
        this.baseUrl = stripTrailingSlash(baseUrl);
    }

    List<ImportedPokemon> fetch(ResolvedLimit limit) {
        PokedexDocument pokedex = getJson(baseUrl + "/api/v2/pokedex/1", PokedexDocument.class);
        List<PokedexEntry> entries = new ArrayList<>(Objects.requireNonNullElse(pokedex.pokemonEntries(), List.of()));
        entries.sort(Comparator.comparingInt(PokedexEntry::entryNumber));
        List<PokedexEntry> selected = List.copyOf(entries.subList(0, limit.limitTo(entries.size())));
        ExecutorService pool = Executors.newFixedThreadPool(CONCURRENCY, runnable -> {
            Thread thread = new Thread(runnable, "pokedex-pokeapi");
            thread.setDaemon(true);
            return thread;
        });
        try {
            List<CompletableFuture<ImportedPokemon>> futures = selected.stream()
                    .map(entry -> CompletableFuture.supplyAsync(() -> fetchOne(entry), pool))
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

    private ImportedPokemon fetchOne(PokedexEntry entry) {
        NamedResource speciesRef = entry.pokemonSpecies();
        SpeciesDocument species = getJson(requiredUrl(speciesRef == null ? null : speciesRef.url()), SpeciesDocument.class);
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
                abilitiesOf(pokemon));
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
}
