package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "pokemon_ability")
public class PokemonAbility {

    @EmbeddedId
    private CatalogSlotId id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "is_hidden", nullable = false)
    private boolean hidden;

    public CatalogSlotId getId() {
        return id;
    }

    public void setId(CatalogSlotId id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public boolean isHidden() {
        return hidden;
    }

    public void setHidden(boolean hidden) {
        this.hidden = hidden;
    }
}
