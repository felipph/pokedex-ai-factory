package dev.pokedex;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManagerFactory;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.env.Environment;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

@SpringBootTest
@Testcontainers
class PokedexApplicationTests {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private Flyway flyway;

    @Autowired
    private Environment environment;

    @Test
    void applicationStartsAndAppliesCatalogMigration() {
        assertThat(entityManagerFactory.isOpen()).isTrue();
        assertThat(flyway.info().applied()).hasSize(3);
        assertThat(flyway.info().applied()[0].getVersion().getVersion()).isEqualTo("1");
        assertThat(flyway.info().applied()[1].getVersion().getVersion()).isEqualTo("2");
        assertThat(flyway.info().applied()[2].getVersion().getVersion()).isEqualTo("3");
        assertThat(environment.getProperty("pokedex.sync.default-limit", Integer.class)).isEqualTo(151);
        assertThat(environment.getProperty("pokedex.pokeapi.base-url")).isEqualTo("https://pokeapi.co");
    }
}
