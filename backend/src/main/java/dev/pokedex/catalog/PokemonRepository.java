package dev.pokedex.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface PokemonRepository extends JpaRepository<Pokemon, Integer>, JpaSpecificationExecutor<Pokemon> {

    @Query("""
            SELECT DISTINCT pokemon.generation
            FROM Pokemon pokemon
            WHERE pokemon.generation IS NOT NULL
            ORDER BY pokemon.generation ASC
            """)
    List<Integer> findDistinctGenerations();
}
