package dev.pokedex.catalog.dto;

import java.util.List;

public record RegionLocationsResponse(String region, List<RegionLocationResponse> locations) {}
