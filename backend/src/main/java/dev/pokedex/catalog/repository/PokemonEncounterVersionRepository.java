package dev.pokedex.catalog.repository;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.pokedex.catalog.domain.EncounterVersionId;
import dev.pokedex.catalog.domain.PokemonEncounterVersion;

public interface PokemonEncounterVersionRepository extends JpaRepository<PokemonEncounterVersion, EncounterVersionId> {

    List<PokemonEncounterVersion> findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(int nationalNumber);

    List<PokemonEncounterVersion> findByIdNationalNumberIn(Collection<Integer> nationalNumbers);
}
