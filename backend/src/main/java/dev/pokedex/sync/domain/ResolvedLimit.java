package dev.pokedex.sync.domain;

public record ResolvedLimit(boolean importAll, int count) {

    public static ResolvedLimit all() {
        return new ResolvedLimit(true, 0);
    }

    public static ResolvedLimit count(int count) {
        return new ResolvedLimit(false, count);
    }

    public int limitTo(int available) {
        if (importAll || count >= available) {
            return available;
        }
        return count;
    }
}
