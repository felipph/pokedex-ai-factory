package dev.pokedex.catalog.domain;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "pokemon_encounter_version")
public class PokemonEncounterVersion {

    @EmbeddedId
    private EncounterVersionId id;

    public EncounterVersionId getId() {
        return id;
    }

    public void setId(EncounterVersionId id) {
        this.id = id;
    }
}
