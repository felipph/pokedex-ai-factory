package dev.pokedex.catalog.repository;

import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import dev.pokedex.catalog.domain.Pokemon;
import dev.pokedex.catalog.domain.PokemonType;

public final class PokemonSpecifications {

    public static Specification<Pokemon> matching(
            Integer nationalNumber, String namePattern, String typeName, Integer generation) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (nationalNumber != null) {
                predicates.add(criteriaBuilder.equal(root.get("nationalNumber"), nationalNumber));
            }
            if (namePattern != null) {
                predicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("name")), namePattern, '\\'));
            }
            if (generation != null) {
                predicates.add(criteriaBuilder.equal(root.get("generation"), generation));
            }
            if (typeName != null) {
                Subquery<Integer> types = query.subquery(Integer.class);
                Root<PokemonType> typeRoot = types.from(PokemonType.class);
                types.select(typeRoot.get("id").get("nationalNumber"));
                types.where(
                        criteriaBuilder.equal(typeRoot.get("id").get("nationalNumber"), root.get("nationalNumber")),
                        criteriaBuilder.equal(criteriaBuilder.lower(typeRoot.get("name")), typeName));
                predicates.add(criteriaBuilder.exists(types));
            }
            if (predicates.isEmpty()) {
                return criteriaBuilder.conjunction();
            }
            return criteriaBuilder.and(predicates.toArray(Predicate[]::new));
        };
    }
}
