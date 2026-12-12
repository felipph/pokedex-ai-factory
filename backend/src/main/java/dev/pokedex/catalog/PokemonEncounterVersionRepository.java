package dev.pokedex.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PokemonEncounterVersionRepository extends JpaRepository<PokemonEncounterVersion, EncounterVersionId> {

    List<PokemonEncounterVersion> findByIdNationalNumberOrderByIdSlotAscIdVersionNameAsc(int nationalNumber);
}
