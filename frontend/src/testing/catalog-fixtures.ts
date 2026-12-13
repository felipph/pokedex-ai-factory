import { PokemonDetail, PokemonListItem, PokemonPage } from '../app/core/api/catalog.models';

export function pokemonListItem(over?: Partial<PokemonListItem>): PokemonListItem {
  const nationalNumber = over?.nationalNumber ?? 1;
  return {
    nationalNumber,
    name: 'bulbasaur',
    types: ['grass', 'poison'],
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
    ...over,
  };
}

export function pokemonPage(over?: Partial<PokemonPage>): PokemonPage {
  const items = over?.items ?? [];
  return {
    page: 0,
    size: 20,
    totalElements: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    items,
    ...over,
  };
}

export function pokemonDetail(over?: Partial<PokemonDetail>): PokemonDetail {
  const nationalNumber = over?.nationalNumber ?? 1;
  return {
    nationalNumber,
    name: 'bulbasaur',
    types: ['grass', 'poison'],
    stats: [
      { name: 'hp', value: 45 },
      { name: 'attack', value: 49 },
      { name: 'defense', value: 49 },
      { name: 'special-attack', value: 65 },
      { name: 'special-defense', value: 65 },
      { name: 'speed', value: 45 },
    ],
    abilities: [
      { name: 'overgrow', hidden: false },
      { name: 'chlorophyll', hidden: true },
    ],
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
    ...over,
  };
}
