package dev.pokedex.sync.exception;

import dev.pokedex.shared.exception.BadRequestException;

public class InvalidSyncLimitException extends BadRequestException {

    static final String MESSAGE = "Limite inválido. Use um inteiro positivo ou all.";

    public InvalidSyncLimitException() {
        super(MESSAGE);
    }
}
