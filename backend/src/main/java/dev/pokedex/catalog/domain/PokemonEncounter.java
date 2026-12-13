package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
        name = "pokemon_encounter",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "pokemon_encounter_national_number_location_area_key",
                        columnNames = {"national_number", "location_area"}))
public class PokemonEncounter {

    @EmbeddedId
    private CatalogSlotId id;

    @Column(name = "location_area", nullable = false, length = 255)
    private String locationArea;

    @Column(name = "region", nullable = false, length = 64)
    private String region;

    @Column(name = "max_chance", nullable = false)
    private int maxChance;

    public CatalogSlotId getId() {
        return id;
    }

    public void setId(CatalogSlotId id) {
        this.id = id;
    }

    public String getLocationArea() {
        return locationArea;
    }

    public void setLocationArea(String locationArea) {
        this.locationArea = locationArea;
    }

    public String getRegion() {
        return region;
    }

    public void setRegion(String region) {
        this.region = region;
    }

    public int getMaxChance() {
        return maxChance;
    }

    public void setMaxChance(int maxChance) {
        this.maxChance = maxChance;
    }
}
