package dev.pokedex.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.Test;
import dev.pokedex.sync.exception.InvalidSyncLimitException;
import dev.pokedex.sync.domain.ResolvedLimit;
import dev.pokedex.sync.service.SyncLimitResolver;

class SyncLimitResolverTest {

    @Test
    void missingQueryUsesTheConfiguredLimit() {
        assertThat(new SyncLimitResolver("151").resolve(null)).isEqualTo(ResolvedLimit.count(151));
        assertThat(new SyncLimitResolver("  2  ").resolve(null)).isEqualTo(ResolvedLimit.count(2));
        assertThat(new SyncLimitResolver("ALL").resolve(null).importAll()).isTrue();
    }

    @Test
    void queryWinsOverTheConfiguredLimit() {
        ResolvedLimit resolved = new SyncLimitResolver("abc").resolve("025");

        assertThat(resolved).isEqualTo(ResolvedLimit.count(25));
    }

    @Test
    void allIsCaseInsensitiveAndAnIntegerPast32BitsImportsEverything() {
        SyncLimitResolver resolver = new SyncLimitResolver("151");

        assertThat(resolver.resolve(" all ").importAll()).isTrue();
        assertThat(resolver.resolve("All").importAll()).isTrue();
        assertThat(resolver.resolve("2147483648").importAll()).isTrue();
        assertThat(resolver.resolve("2147483647")).isEqualTo(ResolvedLimit.count(Integer.MAX_VALUE));
    }

    @Test
    void zeroNegativeBlankAndTextAreRejected() {
        SyncLimitResolver resolver = new SyncLimitResolver("151");

        assertInvalid(resolver, "0");
        assertInvalid(resolver, "-1");
        assertInvalid(resolver, "-2147483649");
        assertInvalid(resolver, "");
        assertInvalid(resolver, "   ");
        assertInvalid(resolver, "abc");
        assertInvalid(resolver, "+5");
        assertInvalid(resolver, "1.5");
        assertThatThrownBy(() -> new SyncLimitResolver("nope").resolve(null))
                .isInstanceOf(InvalidSyncLimitException.class)
                .hasMessage("Limite inválido. Use um inteiro positivo ou all.");
        assertThatThrownBy(() -> new SyncLimitResolver("  ").resolve(null))
                .isInstanceOf(InvalidSyncLimitException.class);
        assertThatThrownBy(() -> new SyncLimitResolver(null).resolve(null))
                .isInstanceOf(InvalidSyncLimitException.class);
    }

    private static void assertInvalid(SyncLimitResolver resolver, String query) {
        assertThatThrownBy(() -> resolver.resolve(query))
                .isInstanceOf(InvalidSyncLimitException.class)
                .hasMessage("Limite inválido. Use um inteiro positivo ou all.");
    }
}
