package dev.pokedex.catalog.repository;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import dev.pokedex.catalog.domain.CatalogSlotId;
import dev.pokedex.catalog.domain.PokemonType;

public interface PokemonTypeRepository extends JpaRepository<PokemonType, CatalogSlotId> {

    List<PokemonType> findByIdNationalNumberOrderByIdSlotAsc(int nationalNumber);

    @Query("""
            SELECT type
            FROM PokemonType type
            WHERE type.id.nationalNumber IN :nationalNumbers
            ORDER BY type.id.nationalNumber ASC, type.id.slot ASC
            """)
    List<PokemonType> findByNationalNumbers(@Param("nationalNumbers") Collection<Integer> nationalNumbers);

    @Query(value = """
            SELECT name
            FROM pokemon_type
            GROUP BY name
            ORDER BY LOWER(name) ASC, name ASC
            """, nativeQuery = true)
    List<String> findDistinctNames();
}
