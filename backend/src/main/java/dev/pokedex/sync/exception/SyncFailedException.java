package dev.pokedex.sync.exception;

public class SyncFailedException extends RuntimeException {

    public static final String MESSAGE = "Falha ao sincronizar o catálogo.";

    public SyncFailedException() {
        super(MESSAGE);
    }

    public SyncFailedException(Throwable cause) {
        super(MESSAGE, cause);
    }
}
