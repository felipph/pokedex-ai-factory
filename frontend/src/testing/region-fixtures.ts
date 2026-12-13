import { RegionLocation, RegionLocations, RegionPokemon } from '../app/core/api/catalog.models';

export function regionPokemon(over?: Partial<RegionPokemon>): RegionPokemon {
  const nationalNumber = over?.nationalNumber ?? 25;
  return {
    nationalNumber,
    name: 'pikachu',
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
    maxChance: 5,
    versionNames: ['red', 'yellow'],
    ...over,
  };
}

export function regionLocation(over?: Partial<RegionLocation>): RegionLocation {
  return {
    locationArea: 'viridian-forest-area',
    pokemon: [regionPokemon()],
    ...over,
  };
}

export function regionLocations(over?: Partial<RegionLocations>): RegionLocations {
  return {
    region: 'kanto',
    locations: [regionLocation()],
    ...over,
  };
}
