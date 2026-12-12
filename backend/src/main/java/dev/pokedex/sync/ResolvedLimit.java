package dev.pokedex.sync;

record ResolvedLimit(boolean importAll, int count) {

    static ResolvedLimit all() {
        return new ResolvedLimit(true, 0);
    }

    static ResolvedLimit count(int count) {
        return new ResolvedLimit(false, count);
    }

    int limitTo(int available) {
        if (importAll || count >= available) {
            return available;
        }
        return count;
    }
}
