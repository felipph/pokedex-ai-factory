package dev.pokedex.sync;

class SyncFailedException extends RuntimeException {

    static final String MESSAGE = "Falha ao sincronizar o catálogo.";

    SyncFailedException() {
        super(MESSAGE);
    }

    SyncFailedException(Throwable cause) {
        super(MESSAGE, cause);
    }
}
