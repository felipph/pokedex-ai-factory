package dev.pokedex.sync;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import okhttp3.mockwebserver.Dispatcher;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.RecordedRequest;
import okio.Buffer;
import dev.pokedex.sync.client.PokeApiClient;

final class FakePokeApi extends Dispatcher {

    static final byte[] ARTWORK_1 = {1, 2, 3, 4};
    static final byte[] SPRITE_1 = {9, 9, 9};
    static final byte[] SPRITE_2 = {2, 2, 8};
    static final byte[] ARTWORK_3 = {3, 3, 3};

    private static final Set<String> CANONICAL_TYPES = Set.of(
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

    enum ImageProblem {
        NONE,
        NOT_IMAGE,
        TOO_LARGE
    }

    private final String baseUrl;
    private final Map<String, Integer> hits = new ConcurrentHashMap<>();
    private final Map<Integer, ImageProblem> imageProblems = new ConcurrentHashMap<>();
    private final Map<Integer, String> generationNames = new ConcurrentHashMap<>();
    private final Set<String> movesWithoutType = ConcurrentHashMap.newKeySet();
    private final Set<Integer> encounterEntries = ConcurrentHashMap.newKeySet();
    private CountDownLatch pokedexHold;
    private CountDownLatch speciesHold;
    private int heldSpeciesEntry = -1;
    private int failingEntry = -1;
    private int failureStatus = 500;
    private int remainingFailures;
    private boolean defaultVariety = true;
    private boolean failRegion;
    private String failingType;
    private String duplicateAttacker;

    FakePokeApi(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    void holdPokedex() {
        pokedexHold = new CountDownLatch(1);
    }

    void holdSpecies(int entry) {
        heldSpeciesEntry = entry;
        speciesHold = new CountDownLatch(1);
    }

    void release() {
        CountDownLatch pokedex = pokedexHold;
        if (pokedex != null) {
            pokedex.countDown();
        }
        CountDownLatch species = speciesHold;
        if (species != null) {
            species.countDown();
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

    void generationName(int entry, String name) {
        generationNames.put(entry, name);
    }

    void moveWithoutType(String name) {
        movesWithoutType.add(name);
    }

    void repeatEncountersOn(int entry) {
        encounterEntries.add(entry);
    }

    void failRegion() {
        failRegion = true;
    }

    void failType(String name) {
        failingType = name;
    }

    void duplicateAttacker(String defendingType) {
        duplicateAttacker = defendingType;
    }

    int hits(String path) {
        return hits.getOrDefault(path, 0);
    }

    Map<String, Integer> hits() {
        return Map.copyOf(hits);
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
            if (path.startsWith("/api/v2/pokemon/") && path.endsWith("/encounters")) {
                return encounters(resourceId(path));
            }
            if (path.startsWith("/api/v2/pokemon/")) {
                return pokemon(Integer.parseInt(lastSegment(path)));
            }
            if (path.startsWith("/api/v2/move/")) {
                return move(lastSegment(path));
            }
            if (path.startsWith("/api/v2/location-area/")) {
                return locationArea(lastSegment(path));
            }
            if (path.startsWith("/api/v2/location/")) {
                return location(lastSegment(path));
            }
            if (path.startsWith("/api/v2/type/")) {
                return typeChart(lastSegment(path));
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
        CountDownLatch latch = pokedexHold;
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

    private MockResponse species(int entry) throws InterruptedException {
        if (entry == heldSpeciesEntry) {
            CountDownLatch latch = speciesHold;
            if (latch != null) {
                latch.await(30, TimeUnit.SECONDS);
            }
        }
        if (entry == failingEntry && remainingFailures > 0) {
            remainingFailures--;
            return new MockResponse().setResponseCode(failureStatus);
        }
        String generation = generationNames.getOrDefault(entry, "generation-i");
        String defaultPokemon = defaultVariety
                ? """
                ,{"is_default":true,"pokemon":{"name":"%s","url":"%s/api/v2/pokemon/%d"}}
                """.formatted(name(entry), baseUrl, 1000 + entry)
                : "";
        return json("""
                {"generation":{"name":"%s","url":"%s/api/v2/generation/1"},"varieties":[
                  {"is_default":false,"pokemon":{"name":"%s-mega","url":"%s/api/v2/pokemon/%d"}}
                  %s
                ]}
                """.formatted(generation, baseUrl, name(entry), baseUrl, 9000 + entry, defaultPokemon));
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
        String movesField = entry == 1 ? ",\"moves\":" + movesJson() : "";
        return json("""
                {"name":"%s","types":%s,"stats":%s,"abilities":%s%s,"sprites":{"front_default":%s,"other":{"official-artwork":{"front_default":%s}}}}
                """.formatted(name(entry), types, stats, abilities, movesField, sprite, artwork));
    }

    private String movesJson() {
        String tackle = baseUrl + "/api/v2/move/tackle";
        return """
                [
                  {"move":{"name":"tackle","url":"%s"},"version_group_details":[
                    {"level_learned_at":5,"move_learn_method":{"name":"level-up"}},
                    {"level_learned_at":1,"move_learn_method":{"name":"level-up"}}
                  ]},
                  {"move":{"name":"tackle","url":"%s"},"version_group_details":[
                    {"level_learned_at":9,"move_learn_method":{"name":"level-up"}}
                  ]},
                  {"move":{"name":"growl","url":"%s"},"version_group_details":[
                    {"level_learned_at":1,"move_learn_method":{"name":"level-up"}}
                  ]},
                  {"move":{"name":"vine-whip","url":"%s"},"version_group_details":[
                    {"level_learned_at":13,"move_learn_method":{"name":"level-up"}}
                  ]},
                  {"move":{"name":"razor-leaf","url":"%s"},"version_group_details":[
                    {"level_learned_at":0,"move_learn_method":{"name":"egg"}},
                    {"level_learned_at":0,"move_learn_method":{"name":"machine"}}
                  ]}
                ]
                """.formatted(
                        tackle,
                        tackle,
                        baseUrl + "/api/v2/move/growl",
                        baseUrl + "/api/v2/move/vine-whip",
                        baseUrl + "/api/v2/move/razor-leaf");
    }

    private MockResponse move(String name) {
        if (movesWithoutType.contains(name)) {
            return json("{\"name\":\"" + name + "\",\"power\":40,\"damage_class\":{\"name\":\"physical\"}}");
        }
        return switch (name) {
            case "tackle" -> json(
                    "{\"name\":\"tackle\",\"power\":40,\"type\":{\"name\":\"normal\"},\"damage_class\":{\"name\":\"physical\"}}");
            case "vine-whip" -> json(
                    "{\"name\":\"vine-whip\",\"power\":45,\"type\":{\"name\":\"grass\"},\"damage_class\":{\"name\":\"physical\"}}");
            case "growl" -> json(
                    "{\"name\":\"growl\",\"power\":null,\"type\":{\"name\":\"normal\"},\"damage_class\":{\"name\":\"status\"}}");
            case "razor-leaf" -> json(
                    "{\"name\":\"razor-leaf\",\"power\":55,\"type\":{\"name\":\"grass\"},\"damage_class\":{\"name\":\"physical\"}}");
            default -> new MockResponse().setResponseCode(404);
        };
    }

    private MockResponse encounters(int resourceId) {
        int entry = resourceId - 1000;
        if (entry == 1 || encounterEntries.contains(entry)) {
            return json(encountersJson());
        }
        if (entry >= 1 && entry <= 3) {
            return json("[]");
        }
        return new MockResponse().setResponseCode(404);
    }

    private String encountersJson() {
        return """
                [
                  {"location_area":{"name":"safari-zone-area","url":"%s/api/v2/location-area/safari-zone-area"},
                   "version_details":[
                     {"max_chance":10,"version":{"name":"yellow"}},
                     {"max_chance":30,"version":{"name":"red"}}
                   ]},
                  {"location_area":{"name":"pallet-town-area","url":"%s/api/v2/location-area/pallet-town-area"},
                   "version_details":[
                     {"max_chance":20,"version":{"name":"red"}},
                     {"max_chance":50,"version":{"name":"blue"}}
                   ]},
                  {"location_area":{"name":"empty-area","url":"%s/api/v2/location-area/empty-area"},
                   "version_details":[]}
                ]
                """.formatted(baseUrl, baseUrl, baseUrl);
    }

    private MockResponse locationArea(String name) {
        String location = "safari-zone-area".equals(name) ? "safari-zone" : "pallet-town";
        return json("""
                {"name":"%s","location":{"name":"%s","url":"%s/api/v2/location/%s"}}
                """.formatted(name, location, baseUrl, location));
    }

    private MockResponse location(String name) {
        if (failRegion) {
            return new MockResponse().setResponseCode(404);
        }
        String region = "safari-zone".equals(name) ? "hoenn" : "kanto";
        return json("{\"region\":{\"name\":\"" + region + "\"}}");
    }

    private MockResponse typeChart(String name) {
        if (!CANONICAL_TYPES.contains(name)) {
            return new MockResponse().setResponseCode(404);
        }
        if (name.equals(failingType)) {
            return new MockResponse().setResponseCode(500);
        }
        if (name.equals(duplicateAttacker)) {
            return json("""
                    {"name":"%s","damage_relations":{"double_damage_from":[{"name":"water"}],"half_damage_from":[{"name":"water"}],"no_damage_from":[]}}
                    """.formatted(name));
        }
        String doubleFrom = "fire".equals(name) ? "[{\"name\":\"water\"},{\"name\":\"stellar\"}]" : "[]";
        return json("""
                {"name":"%s","damage_relations":{"double_damage_from":%s,"half_damage_from":[],"no_damage_from":[]}}
                """.formatted(name, doubleFrom));
    }

    private static int resourceId(String encountersPath) {
        String withoutSuffix = encountersPath.substring(0, encountersPath.length() - "/encounters".length());
        return Integer.parseInt(lastSegment(withoutSuffix));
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
