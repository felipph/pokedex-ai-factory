package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class EncounterVersionId implements Serializable {

    @Column(name = "national_number", nullable = false)
    private Integer nationalNumber;

    @Column(name = "slot", nullable = false)
    private Integer slot;

    @Column(name = "version_name", nullable = false, length = 255)
    private String versionName;

    public EncounterVersionId() {
    }

    public Integer getNationalNumber() {
        return nationalNumber;
    }

    public void setNationalNumber(Integer nationalNumber) {
        this.nationalNumber = nationalNumber;
    }

    public Integer getSlot() {
        return slot;
    }

    public void setSlot(Integer slot) {
        this.slot = slot;
    }

    public String getVersionName() {
        return versionName;
    }

    public void setVersionName(String versionName) {
        this.versionName = versionName;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof EncounterVersionId that)) {
            return false;
        }
        return Objects.equals(nationalNumber, that.nationalNumber)
                && Objects.equals(slot, that.slot)
                && Objects.equals(versionName, that.versionName);
    }

    @Override
    public int hashCode() {
        return Objects.hash(nationalNumber, slot, versionName);
    }
}
