package dev.pokedex.catalog.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.PokemonAbility;

public interface PokemonAbilityRepository extends JpaRepository<PokemonAbility, CatalogSlotId> {

    List<PokemonAbility> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
