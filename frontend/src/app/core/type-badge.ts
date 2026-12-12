export interface TypeBadgeColors {
  background: string;
  color: string;
}

const FALLBACK: TypeBadgeColors = { background: '#e7e5e4', color: '#1c1917' };

/** Official-style colors for the 18 Pokémon types. Light badges use dark text. */
export const TYPE_BADGE_COLORS: Record<string, TypeBadgeColors> = {
  normal: { background: '#A8A77A', color: '#1c1917' },
  fire: { background: '#EE8130', color: '#1c1917' },
  water: { background: '#6390F0', color: '#1c1917' },
  electric: { background: '#F7D02C', color: '#1c1917' },
  grass: { background: '#7AC74C', color: '#1c1917' },
  ice: { background: '#96D9D6', color: '#1c1917' },
  fighting: { background: '#C22E28', color: '#fff' },
  poison: { background: '#A33EA1', color: '#fff' },
  ground: { background: '#E2BF65', color: '#1c1917' },
  flying: { background: '#A98FF3', color: '#1c1917' },
  psychic: { background: '#F95587', color: '#1c1917' },
  bug: { background: '#A6B91A', color: '#1c1917' },
  rock: { background: '#B6A136', color: '#1c1917' },
  ghost: { background: '#735797', color: '#fff' },
  dragon: { background: '#6F35FC', color: '#fff' },
  dark: { background: '#705746', color: '#fff' },
  steel: { background: '#B7B7CE', color: '#1c1917' },
  fairy: { background: '#D685AD', color: '#1c1917' },
};

export function typeBadgeColors(name: string): TypeBadgeColors {
  return TYPE_BADGE_COLORS[name.trim().toLowerCase()] ?? FALLBACK;
}
