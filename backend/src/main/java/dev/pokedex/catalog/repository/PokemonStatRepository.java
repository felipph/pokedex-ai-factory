package dev.pokedex.catalog.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.PokemonStat;

public interface PokemonStatRepository extends JpaRepository<PokemonStat, CatalogSlotId> {

    List<PokemonStat> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
