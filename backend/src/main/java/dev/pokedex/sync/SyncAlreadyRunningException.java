package dev.pokedex.sync;

class SyncAlreadyRunningException extends RuntimeException {

    static final String MESSAGE = "Já existe uma sincronização em andamento.";

    SyncAlreadyRunningException() {
        super(MESSAGE);
    }
}
