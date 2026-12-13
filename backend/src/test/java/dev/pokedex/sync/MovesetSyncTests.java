package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import dev.pokedex.catalog.domain.PokemonMove;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "pokedex.it.moveset-sync=true")
class MovesetSyncTests extends AbstractSyncApiTests {

    @Test
    void syncStoresTheLowestLevelUpAndSkipsOtherMethods() throws Exception {
        postSync(null).andExpect(status().isAccepted());
        awaitState("SUCCESS");

        List<PokemonMove> moves = pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(1);
        assertThat(moves).extracting(PokemonMove::getName).containsExactly("growl", "tackle", "vine-whip");
        assertThat(moves).extracting(PokemonMove::getLevel).containsExactly(1, 1, 13);
        assertThat(moves).extracting(PokemonMove::getId).extracting(id -> id.getSlot()).containsExactly(1, 2, 3);
        assertThat(moves.get(0).getType()).isEqualTo("normal");
        assertThat(moves.get(0).getPower()).isNull();
        assertThat(moves.get(0).getDamageClass()).isEqualTo("status");
        assertThat(moves.get(1).getType()).isEqualTo("normal");
        assertThat(moves.get(1).getPower()).isEqualTo(40);
        assertThat(moves.get(1).getDamageClass()).isEqualTo("physical");
        assertThat(moves.get(2).getType()).isEqualTo("grass");
        assertThat(moves.get(2).getPower()).isEqualTo(45);
        assertThat(moves.get(2).getDamageClass()).isEqualTo("physical");
        assertThat(pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(2)).isEmpty();
        assertThat(pokemonMoveRepository.findByIdNationalNumberOrderByIdSlotAsc(3)).isEmpty();
        assertThat(fake.hits("/api/v2/move/tackle")).isEqualTo(1);
        assertThat(fake.hits("/api/v2/move/razor-leaf")).isZero();
    }

    @Test
    void moveWithoutATypeKeepsThePreviousCatalog() throws Exception {
        seedPokemon(50, "Keepme");
        fake.moveWithoutType("tackle");

        postSync(null).andExpect(status().isAccepted());
        awaitState("ERROR");

        assertThat(pokemonRepository.count()).isEqualTo(1);
        assertThat(pokemonRepository.findById(50)).isPresent();
        assertThat(pokemonMoveRepository.count()).isZero();
    }
}
