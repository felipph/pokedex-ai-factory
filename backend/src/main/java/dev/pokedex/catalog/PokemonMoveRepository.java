package dev.pokedex.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PokemonMoveRepository extends JpaRepository<PokemonMove, CatalogSlotId> {

    List<PokemonMove> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
