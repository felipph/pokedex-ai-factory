package dev.pokedex.catalog.exception;

import dev.pokedex.shared.exception.BadRequestException;

public class InvalidGenerationException extends BadRequestException {

    public InvalidGenerationException(String message) {
        super(message);
    }
}
