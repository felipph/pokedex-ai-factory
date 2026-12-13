package dev.pokedex.catalog.exception;

import dev.pokedex.shared.exception.NotFoundException;

public class PokemonNotFoundException extends NotFoundException {

    static final String MESSAGE = "Pokémon não encontrado.";

    public PokemonNotFoundException() {
        super(MESSAGE);
    }
}
