package dev.pokedex.catalog.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import dev.pokedex.catalog.dto.RegionLocationsResponse;
import dev.pokedex.catalog.service.RegionQueryService;

@RestController
@RequestMapping("/api/regions")
public class RegionController {

    private final RegionQueryService regionQueryService;

    public RegionController(RegionQueryService regionQueryService) {
        this.regionQueryService = regionQueryService;
    }

    @GetMapping("/{region}/locations")
    public RegionLocationsResponse locations(@PathVariable String region) {
        return regionQueryService.locations(region);
    }
}
