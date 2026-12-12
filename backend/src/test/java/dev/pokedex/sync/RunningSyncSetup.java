package dev.pokedex.sync;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

@TestConfiguration
class RunningSyncSetup {

    @Bean
    FlywayMigrationStrategy runningSyncBeforeStartup() {
        return flyway -> {
            flyway.migrate();
            insertRunningCatalog(flyway);
        };
    }

    private static void insertRunningCatalog(Flyway flyway) {
        DataSource dataSource = flyway.getConfiguration().getDataSource();
        try (Connection connection = dataSource.getConnection();
                Statement statement = connection.createStatement()) {
            connection.setAutoCommit(true);
            statement.executeUpdate("""
                    INSERT INTO pokemon (national_number, name, image, image_content_type)
                    VALUES (7, 'Squirtle', decode('010203', 'hex'), 'image/png')
                    """);
            statement.executeUpdate("""
                    UPDATE sync_state
                    SET status = 'RUNNING', started_at = NOW(), finished_at = NULL,
                        message = NULL, imported_count = NULL
                    WHERE id = 1
                    """);
        } catch (SQLException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
