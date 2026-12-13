package dev.pokedex.catalog.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.TypeMatchup;
import dev.pokedex.catalog.domain.TypeMatchupId;

public interface TypeMatchupRepository extends JpaRepository<TypeMatchup, TypeMatchupId> {
}
