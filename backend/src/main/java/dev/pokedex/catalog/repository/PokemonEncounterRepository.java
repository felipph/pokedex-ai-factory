package dev.pokedex.catalog.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.PokemonEncounter;

public interface PokemonEncounterRepository extends JpaRepository<PokemonEncounter, CatalogSlotId> {

    List<PokemonEncounter> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);

    List<PokemonEncounter> findByRegionOrderByLocationAreaAscIdNationalNumberAsc(String region);
}
