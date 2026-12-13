export interface PokemonListItem {
  nationalNumber: number;
  name: string;
  types: string[];
  imageUrl: string;
}

export interface PokemonPage {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  items: PokemonListItem[];
}

export interface PokemonStat {
  name: string;
  value: number;
}

export interface PokemonAbility {
  name: string;
  hidden: boolean;
}

export interface PokemonMove {
  name: string;
  level: number;
  type: string | null;
  power: number | null;
  damageClass: string | null;
}

export interface PokemonEncounter {
  locationArea: string;
  region: string;
  versionNames: string[];
  maxChance: number;
}

export interface TypeEffectiveness {
  type: string;
  multiplier: number;
}

export interface PokemonDetail {
  nationalNumber: number;
  name: string;
  types: string[];
  stats: PokemonStat[];
  abilities: PokemonAbility[];
  imageUrl: string;
  generation?: number | null;
  moves?: PokemonMove[];
  encounters?: PokemonEncounter[];
  effectiveness?: TypeEffectiveness[];
}

export interface RegionPokemon {
  nationalNumber: number;
  name: string;
  imageUrl: string;
  maxChance: number;
  versionNames: string[];
}

export interface RegionLocation {
  locationArea: string;
  pokemon: RegionPokemon[];
}

export interface RegionLocations {
  region: string;
  locations: RegionLocation[];
}
