package dev.pokedex.catalog;

class PokemonNotFoundException extends RuntimeException {

    static final String MESSAGE = "Pokémon não encontrado.";

    PokemonNotFoundException() {
        super(MESSAGE);
    }
}
