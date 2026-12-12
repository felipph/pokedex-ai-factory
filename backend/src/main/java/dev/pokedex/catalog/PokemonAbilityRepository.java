package dev.pokedex.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PokemonAbilityRepository extends JpaRepository<PokemonAbility, CatalogSlotId> {

    List<PokemonAbility> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
