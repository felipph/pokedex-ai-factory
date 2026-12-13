package dev.pokedex.catalog.dto;

import java.math.BigDecimal;

public record TypeMatchupRow(String attackingType, String defendingType, BigDecimal multiplier) {}
