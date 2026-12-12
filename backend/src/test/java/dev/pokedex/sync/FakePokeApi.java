package dev.pokedex.sync;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import okhttp3.mockwebserver.Dispatcher;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.RecordedRequest;
import okio.Buffer;

final class FakePokeApi extends Dispatcher {

    static final byte[] ARTWORK_1 = {1, 2, 3, 4};
    static final byte[] SPRITE_1 = {9, 9, 9};
    static final byte[] SPRITE_2 = {2, 2, 8};
    static final byte[] ARTWORK_3 = {3, 3, 3};

    enum ImageProblem {
        NONE,
        NOT_IMAGE,
        TOO_LARGE
    }

    private final String baseUrl;
    private final Map<String, Integer> hits = new ConcurrentHashMap<>();
    private final Map<Integer, ImageProblem> imageProblems = new ConcurrentHashMap<>();
    private CountDownLatch hold;
    private int failingEntry = -1;
    private int failureStatus = 500;
    private int remainingFailures;
    private boolean defaultVariety = true;

    FakePokeApi(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    void holdPokedex() {
        hold = new CountDownLatch(1);
    }

    void release() {
        CountDownLatch latch = hold;
        if (latch != null) {
            latch.countDown();
        }
    }

    void failSpecies(int entry, int status, int times) {
        failingEntry = entry;
        failureStatus = status;
        remainingFailures = times;
    }

    void imageProblem(int entry, ImageProblem problem) {
        imageProblems.put(entry, problem);
    }

    void withoutDefaultVariety() {
        defaultVariety = false;
    }

    int hits(String path) {
        return hits.getOrDefault(path, 0);
    }

    @Override
    public MockResponse dispatch(RecordedRequest request) {
        String path = normalize(request.getPath());
        hits.merge(path, 1, Integer::sum);
        try {
            if ("/api/v2/pokedex/1".equals(path)) {
                return pokedex();
            }
            if (path.startsWith("/api/v2/pokemon-species/")) {
                return species(Integer.parseInt(lastSegment(path)));
            }
            if (path.startsWith("/api/v2/pokemon/")) {
                return pokemon(Integer.parseInt(lastSegment(path)));
            }
            if (path.startsWith("/artwork/")) {
                return image(Integer.parseInt(lastSegment(path)), true);
            }
            if (path.startsWith("/sprite/")) {
                return image(Integer.parseInt(lastSegment(path)), false);
            }
            return new MockResponse().setResponseCode(404);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return new MockResponse().setResponseCode(500);
        }
    }

    private MockResponse pokedex() throws InterruptedException {
        CountDownLatch latch = hold;
        if (latch != null) {
            latch.await(30, TimeUnit.SECONDS);
        }
        return json("""
                {"pokemon_entries":[
                  {"entry_number":3,"pokemon_species":{"name":"squirtle","url":"%s/api/v2/pokemon-species/3"}},
                  {"entry_number":2,"pokemon_species":{"name":"charmander","url":"%s/api/v2/pokemon-species/2"}},
                  {"entry_number":1,"pokemon_species":{"name":"bulbasaur","url":"%s/api/v2/pokemon-species/1"}}
                ]}
                """.formatted(baseUrl, baseUrl, baseUrl));
    }

    private MockResponse species(int entry) {
        if (entry == failingEntry && remainingFailures > 0) {
            remainingFailures--;
            return new MockResponse().setResponseCode(failureStatus);
        }
        String defaultPokemon = defaultVariety
                ? """
                ,{"is_default":true,"pokemon":{"name":"%s","url":"%s/api/v2/pokemon/%d"}}
                """.formatted(name(entry), baseUrl, 1000 + entry)
                : "";
        return json("""
                {"varieties":[
                  {"is_default":false,"pokemon":{"name":"%s-mega","url":"%s/api/v2/pokemon/%d"}}
                  %s
                ]}
                """.formatted(name(entry), baseUrl, 9000 + entry, defaultPokemon));
    }

    private MockResponse pokemon(int resourceId) {
        int entry = resourceId - 1000;
        if (entry < 1 || entry > 3) {
            return new MockResponse().setResponseCode(404);
        }
        ImageProblem problem = imageProblems.getOrDefault(entry, ImageProblem.NONE);
        boolean badOfficial = problem == ImageProblem.NOT_IMAGE || problem == ImageProblem.TOO_LARGE;
        boolean spriteFallback = entry == 2 && problem == ImageProblem.NONE;
        String artwork = spriteFallback ? "null" : quoted(baseUrl + "/artwork/" + entry);
        String sprite = badOfficial ? "null" : quoted(baseUrl + "/sprite/" + entry);
        String types = entry == 1
                ? """
                [{"slot":1,"type":{"name":"grass"}},{"slot":2,"type":{"name":"poison"}}]
                """
                : "[{\"slot\":1,\"type\":{\"name\":\"" + typeName(entry) + "\"}}]";
        String stats = entry == 1
                ? """
                [{"base_stat":45,"stat":{"name":"hp"}},{"base_stat":49,"stat":{"name":"attack"}}]
                """
                : "[{\"base_stat\":" + (40 + entry) + ",\"stat\":{\"name\":\"hp\"}}]";
        String abilities = entry == 1
                ? """
                [{"is_hidden":false,"slot":1,"ability":{"name":"overgrow"}},{"is_hidden":true,"slot":2,"ability":{"name":"chlorophyll"}}]
                """
                : "[{\"is_hidden\":false,\"slot\":1,\"ability\":{\"name\":\"ability-" + entry + "\"}}]";
        return json("""
                {"name":"%s","types":%s,"stats":%s,"abilities":%s,"sprites":{"front_default":%s,"other":{"official-artwork":{"front_default":%s}}}}
                """.formatted(name(entry), types, stats, abilities, sprite, artwork));
    }

    private MockResponse image(int entry, boolean artwork) {
        ImageProblem problem = imageProblems.getOrDefault(entry, ImageProblem.NONE);
        if (artwork && problem == ImageProblem.NOT_IMAGE) {
            return new MockResponse().setResponseCode(200).setHeader("Content-Type", "text/plain").setBody("nope");
        }
        if (artwork && problem == ImageProblem.TOO_LARGE) {
            return bytes(new byte[PokeApiClient.MAX_IMAGE_BYTES + 1], "image/png");
        }
        if (artwork) {
            byte[] body = entry == 3 ? ARTWORK_3 : ARTWORK_1;
            String contentType = entry == 1 ? "image/png; profile=srgb" : "image/png";
            return bytes(body, contentType);
        }
        byte[] body = entry == 2 ? SPRITE_2 : SPRITE_1;
        String contentType = entry == 2 ? "image/jpeg" : "image/png";
        return bytes(body, contentType);
    }

    private static String name(int entry) {
        return switch (entry) {
            case 1 -> "bulbasaur";
            case 2 -> "charmander";
            case 3 -> "squirtle";
            default -> "unknown";
        };
    }

    private static String typeName(int entry) {
        return switch (entry) {
            case 2 -> "fire";
            case 3 -> "water";
            default -> "normal";
        };
    }

    private static String quoted(String value) {
        return "\"" + value + "\"";
    }

    private static String normalize(String path) {
        int query = path.indexOf('?');
        if (query >= 0) {
            path = path.substring(0, query);
        }
        if (path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    private static String lastSegment(String path) {
        return path.substring(path.lastIndexOf('/') + 1);
    }

    private static MockResponse json(String body) {
        return new MockResponse().setResponseCode(200).setHeader("Content-Type", "application/json").setBody(body);
    }

    private static MockResponse bytes(byte[] body, String contentType) {
        Buffer buffer = new Buffer();
        buffer.write(body);
        return new MockResponse().setResponseCode(200).setHeader("Content-Type", contentType).setBody(buffer);
    }
}
