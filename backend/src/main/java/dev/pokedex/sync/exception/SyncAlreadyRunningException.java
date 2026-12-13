package dev.pokedex.sync.exception;

import dev.pokedex.shared.exception.ConflictException;

public class SyncAlreadyRunningException extends ConflictException {

    static final String MESSAGE = "Já existe uma sincronização em andamento.";

    public SyncAlreadyRunningException() {
        super(MESSAGE);
    }
}
