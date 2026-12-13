package dev.pokedex.catalog.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.PokemonMove;

public interface PokemonMoveRepository extends JpaRepository<PokemonMove, CatalogSlotId> {

    List<PokemonMove> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
