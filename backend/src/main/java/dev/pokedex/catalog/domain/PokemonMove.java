package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
        name = "pokemon_move",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "pokemon_move_national_number_move_name_key",
                        columnNames = {"national_number", "move_name"}))
public class PokemonMove {

    @EmbeddedId
    private CatalogSlotId id;

    @Column(name = "move_name", nullable = false, length = 255)
    private String name;

    @Column(name = "level", nullable = false)
    private int level;

    @Column(name = "move_type", nullable = false, length = 64)
    private String type;

    @Column(name = "power")
    private Integer power;

    @Column(name = "damage_class", length = 32)
    private String damageClass;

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

    public int getLevel() {
        return level;
    }

    public void setLevel(int level) {
        this.level = level;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public Integer getPower() {
        return power;
    }

    public void setPower(Integer power) {
        this.power = power;
    }

    public String getDamageClass() {
        return damageClass;
    }

    public void setDamageClass(String damageClass) {
        this.damageClass = damageClass;
    }
}
