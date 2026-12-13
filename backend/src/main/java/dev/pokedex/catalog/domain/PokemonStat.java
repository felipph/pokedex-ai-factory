package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "pokemon_stat")
public class PokemonStat {

    @EmbeddedId
    private CatalogSlotId id;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "base_value", nullable = false)
    private int baseValue;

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

    public int getBaseValue() {
        return baseValue;
    }

    public void setBaseValue(int baseValue) {
        this.baseValue = baseValue;
    }
}
