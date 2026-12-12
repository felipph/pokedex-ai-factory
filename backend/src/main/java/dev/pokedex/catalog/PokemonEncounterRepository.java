package dev.pokedex.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PokemonEncounterRepository extends JpaRepository<PokemonEncounter, CatalogSlotId> {

    List<PokemonEncounter> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);
}
