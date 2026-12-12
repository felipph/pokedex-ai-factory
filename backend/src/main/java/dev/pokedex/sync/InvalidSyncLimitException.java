package dev.pokedex.sync;

class InvalidSyncLimitException extends RuntimeException {

    static final String MESSAGE = "Limite inválido. Use um inteiro positivo ou all.";

    InvalidSyncLimitException() {
        super(MESSAGE);
    }
}
