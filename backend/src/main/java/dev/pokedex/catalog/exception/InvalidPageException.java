package dev.pokedex.catalog.exception;

import dev.pokedex.shared.exception.BadRequestException;

public class InvalidPageException extends BadRequestException {

    public InvalidPageException(String message) {
        super(message);
    }
}
