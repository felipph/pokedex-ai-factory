package dev.pokedex.catalog.controller;

import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import dev.pokedex.catalog.dto.CatalogImage;
import dev.pokedex.catalog.service.CatalogQueryService;
import dev.pokedex.catalog.dto.PokemonDetailResponse;
import dev.pokedex.catalog.dto.PokemonPageResponse;

@RestController
@RequestMapping("/api/pokemon")
public class PokemonController {

    private final CatalogQueryService catalogQueryService;

    public PokemonController(CatalogQueryService catalogQueryService) {
        this.catalogQueryService = catalogQueryService;
    }

    @GetMapping
    public PokemonPageResponse list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer generation) {
        return catalogQueryService.list(page, q, type, generation);
    }

    @GetMapping("/types")
    public List<String> types() {
        return catalogQueryService.types();
    }

    @GetMapping("/generations")
    public List<Integer> generations() {
        return catalogQueryService.generations();
    }

    @GetMapping("/{nationalNumber}")
    public PokemonDetailResponse detail(@PathVariable int nationalNumber) {
        return catalogQueryService.detail(nationalNumber);
    }

    @GetMapping("/{nationalNumber}/image")
    public ResponseEntity<byte[]> image(@PathVariable int nationalNumber) {
        CatalogImage image = catalogQueryService.image(nationalNumber);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .body(image.bytes());
    }
}
