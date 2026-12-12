package dev.pokedex.catalog;

class InvalidPageException extends RuntimeException {

    InvalidPageException(String message) {
        super(message);
    }
}
