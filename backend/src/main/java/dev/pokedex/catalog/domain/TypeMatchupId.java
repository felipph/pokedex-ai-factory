package dev.pokedex.catalog.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class TypeMatchupId implements Serializable {

    @Column(name = "attacking_type", nullable = false, length = 64)
    private String attackingType;

    @Column(name = "defending_type", nullable = false, length = 64)
    private String defendingType;

    public TypeMatchupId() {
    }

    public String getAttackingType() {
        return attackingType;
    }

    public void setAttackingType(String attackingType) {
        this.attackingType = attackingType;
    }

    public String getDefendingType() {
        return defendingType;
    }

    public void setDefendingType(String defendingType) {
        this.defendingType = defendingType;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof TypeMatchupId that)) {
            return false;
        }
        return Objects.equals(attackingType, that.attackingType) && Objects.equals(defendingType, that.defendingType);
    }

    @Override
    public int hashCode() {
        return Objects.hash(attackingType, defendingType);
    }
}
