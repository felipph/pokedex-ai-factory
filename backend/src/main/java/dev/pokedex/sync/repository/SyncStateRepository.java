package dev.pokedex.sync.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import dev.pokedex.sync.domain.SyncState;

public interface SyncStateRepository extends JpaRepository<SyncState, Short> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT state FROM SyncState state WHERE state.id = :id")
    Optional<SyncState> lockById(@Param("id") short id);
}
