package dev.pokedex.sync;

import java.math.BigDecimal;

record TypeMatchupRow(String attackingType, String defendingType, BigDecimal multiplier) {}
