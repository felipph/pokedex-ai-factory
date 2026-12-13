package dev.pokedex.sync.client;

public interface FetchProgressListener {

    void started(int total);

    void advanced();
}
