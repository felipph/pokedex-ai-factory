import type { PokemonEncounter, PokemonMove, TypeEffectiveness } from '../core/pokemon-api.service';

/** Stat bar scale. A value of 255 fills the meter. */
export const STAT_MAX = 255;

const STAT_LABELS: Record<string, string> = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defesa',
  'special-attack': 'Atq. Esp.',
  'special-defense': 'Def. Esp.',
  speed: 'Velocidade',
};

const DAMAGE_LABELS: Record<string, string> = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Status',
};

const REGION_LABELS: Record<string, string> = {
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Unova',
  kalos: 'Kalos',
  alola: 'Alola',
  galar: 'Galar',
  hisui: 'Hisui',
  paldea: 'Paldea',
  desconhecida: 'Região desconhecida',
};

export const DETAIL_TABS = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'matchups', label: 'Força e fraqueza' },
  { id: 'moves', label: 'Golpes' },
  { id: 'encounters', label: 'Onde encontrar' },
] as const;

export type DetailTab = (typeof DETAIL_TABS)[number]['id'];

export interface EffectivenessGroup {
  id: string;
  label: string;
  types: string[];
}

export interface ListedMove extends PokemonMove {
  key: string;
  label: string;
}

export interface MapPin {
  key: string;
  x: number;
  y: number;
  label: string;
  chance: number;
  versions: string;
  aria: string;
}

/**
 * Normalized points on the offline Kanto plate. Longer names win, and a route
 * number must match exactly so route 1 does not steal route 10.
 */
const KANTO_PLACES: readonly { match: string; x: number; y: number }[] = [
  { match: 'viridian-forest', x: 24, y: 46 },
  { match: 'cerulean-cave', x: 70, y: 10 },
  { match: 'mt-moon', x: 42, y: 18 },
  { match: 'rock-tunnel', x: 82, y: 28 },
  { match: 'diglett', x: 50, y: 58 },
  { match: 'seafoam', x: 36, y: 88 },
  { match: 'power-plant', x: 90, y: 22 },
  { match: 'victory-road', x: 20, y: 12 },
  { match: 'pokemon-tower', x: 78, y: 40 },
  { match: 'pokemon-mansion', x: 16, y: 90 },
  { match: 'safari-zone', x: 66, y: 76 },
  { match: 'indigo-plateau', x: 16, y: 8 },
  { match: 'pallet-town', x: 26, y: 78 },
  { match: 'viridian-city', x: 24, y: 62 },
  { match: 'pewter', x: 24, y: 24 },
  { match: 'cerulean', x: 64, y: 18 },
  { match: 'vermilion', x: 64, y: 56 },
  { match: 'lavender', x: 80, y: 40 },
  { match: 'celadon', x: 44, y: 42 },
  { match: 'saffron', x: 58, y: 42 },
  { match: 'fuchsia', x: 50, y: 72 },
  { match: 'cinnabar', x: 20, y: 90 },
  { match: 'route-1', x: 25, y: 70 },
  { match: 'route-2', x: 24, y: 52 },
  { match: 'route-3', x: 34, y: 22 },
  { match: 'route-4', x: 52, y: 18 },
  { match: 'route-5', x: 60, y: 30 },
  { match: 'route-6', x: 60, y: 50 },
  { match: 'route-7', x: 48, y: 42 },
  { match: 'route-8', x: 70, y: 42 },
  { match: 'route-9', x: 74, y: 22 },
  { match: 'route-10', x: 84, y: 34 },
  { match: 'route-11', x: 72, y: 56 },
  { match: 'route-12', x: 84, y: 52 },
  { match: 'route-13', x: 80, y: 64 },
  { match: 'route-14', x: 72, y: 70 },
  { match: 'route-15', x: 60, y: 72 },
  { match: 'route-16', x: 36, y: 48 },
  { match: 'route-17', x: 34, y: 62 },
  { match: 'route-18', x: 40, y: 72 },
  { match: 'route-19', x: 40, y: 84 },
  { match: 'route-20', x: 30, y: 90 },
  { match: 'route-21', x: 24, y: 84 },
  { match: 'route-22', x: 14, y: 62 },
  { match: 'route-23', x: 16, y: 18 },
  { match: 'route-24', x: 64, y: 12 },
  { match: 'route-25', x: 76, y: 12 },
  { match: 'route-26', x: 12, y: 28 },
  { match: 'route-27', x: 10, y: 40 },
  { match: 'route-28', x: 8, y: 16 },
];

const MATCHUP_GROUPS: readonly { id: string; label: string; multiplier: number }[] = [
  { id: 'x4', label: 'Fraquezas 4×', multiplier: 4 },
  { id: 'x2', label: 'Fraquezas 2×', multiplier: 2 },
  { id: 'x0.5', label: 'Resistências 0,5×', multiplier: 0.5 },
  { id: 'x0.25', label: 'Resistências 0,25×', multiplier: 0.25 },
  { id: 'x0', label: 'Imunidades 0×', multiplier: 0 },
];

export function formatNationalNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.trunc(Math.abs(value)) : 0;
  return `#${String(safe).padStart(3, '0')}`;
}

export function statLabel(name: string): string {
  return STAT_LABELS[name] ?? name;
}

export function statBarPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.min(100, (value / STAT_MAX) * 100);
}

export function generationLabel(generation: number | null | undefined): string {
  if (generation == null || !Number.isInteger(generation) || generation < 1 || generation > 9) {
    return 'Geração desconhecida';
  }
  return `Geração ${generation}`;
}

export function damageLabel(value: string | null | undefined): string {
  if (value == null || value.trim() === '') {
    return '—';
  }
  const key = value.trim().toLowerCase();
  return DAMAGE_LABELS[key] ?? readablePlace(value);
}

export function readablePlace(slug: string): string {
  const cleaned = slug
    .trim()
    .toLowerCase()
    .replace(/-area$/, '')
    .replace(/^(?:kanto-)?route-(\d+)$/, 'rota $1')
    .replace(/^mt-/, 'mt. ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.replace(
    /(^|\s)(\p{L})/gu,
    (_, lead: string, letter: string) => lead + letter.toUpperCase(),
  );
}

export function regionKey(region: string | null | undefined): string {
  const key = (region ?? '').trim().toLowerCase();
  return key === '' ? 'desconhecida' : key;
}

export function regionLabel(region: string): string {
  return REGION_LABELS[regionKey(region)] ?? readablePlace(region);
}

export function nextTab(current: DetailTab, key: string): DetailTab | null {
  const ids = DETAIL_TABS.map((tab) => tab.id);
  const index = ids.indexOf(current);
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return ids[(index + 1) % ids.length];
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return ids[(index - 1 + ids.length) % ids.length];
  }
  if (key === 'Home') {
    return ids[0];
  }
  if (key === 'End') {
    return ids[ids.length - 1];
  }
  return null;
}

export function hasChart(rows: readonly TypeEffectiveness[] | null | undefined): boolean {
  return (rows?.length ?? 0) > 0;
}

export function groupEffectiveness(
  rows: readonly TypeEffectiveness[] | null | undefined,
): EffectivenessGroup[] {
  const source = rows ?? [];
  return MATCHUP_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    types: source
      .filter((row) => Math.abs(row.multiplier - group.multiplier) < 0.001)
      .map((row) => row.type)
      .sort((left, right) => left.localeCompare(right)),
  }));
}

export function orderedMoves(
  moves: readonly PokemonMove[] | null | undefined,
  query: string,
): ListedMove[] {
  const needle = query.trim().toLowerCase();
  return (moves ?? [])
    .filter((move) => {
      if (needle === '') {
        return true;
      }
      const label = readablePlace(move.name).toLowerCase();
      return move.name.toLowerCase().includes(needle) || label.includes(needle);
    })
    .sort((left, right) => left.level - right.level || left.name.localeCompare(right.name))
    .map((move, index) => ({
      ...move,
      key: `${move.level}:${move.name}:${index}`,
      label: readablePlace(move.name),
    }));
}

export function regionsOf(encounters: readonly PokemonEncounter[] | null | undefined): string[] {
  const names: string[] = [];
  for (const row of encounters ?? []) {
    const key = regionKey(row.region);
    if (!names.includes(key)) {
      names.push(key);
    }
  }
  return names;
}

export function mapKind(region: string | null): 'kanto' | 'fallback' {
  return region === 'kanto' ? 'kanto' : 'fallback';
}

export function encounterPins(
  encounters: readonly PokemonEncounter[] | null | undefined,
  region: string | null,
): MapPin[] {
  if (region == null) {
    return [];
  }
  const wanted = regionKey(region);
  const rows = (encounters ?? []).filter((row) => regionKey(row.region) === wanted);
  const placed: { x: number; y: number }[] = [];
  return rows.map((row, index) => {
    const known = wanted === 'kanto' ? kantoPoint(row.locationArea) : null;
    const point = nudge(known ?? ringPoint(index, rows.length, wanted === 'kanto'), placed);
    placed.push(point);
    const label = readablePlace(row.locationArea);
    const versions =
      row.versionNames.length === 0
        ? 'Versão desconhecida'
        : row.versionNames.map((name) => readablePlace(name)).join(', ');
    return {
      key: `${index}:${row.locationArea}`,
      x: point.x,
      y: point.y,
      label,
      chance: row.maxChance,
      versions,
      aria: `${label}, ${versions}, chance ${row.maxChance}%`,
    };
  });
}

function kantoPoint(locationArea: string): { x: number; y: number } | null {
  const slug = locationArea.toLowerCase();
  let best: { match: string; x: number; y: number } | null = null;
  for (const place of KANTO_PLACES) {
    if (!containsPlace(slug, place.match)) {
      continue;
    }
    if (best == null || place.match.length > best.match.length) {
      best = place;
    }
  }
  return best == null ? null : { x: best.x, y: best.y };
}

function containsPlace(slug: string, match: string): boolean {
  const route = /^route-(\d+)$/.exec(match);
  if (route) {
    return new RegExp(`(?:^|[^0-9])route-${route[1]}(?:[^0-9]|$)`).test(slug);
  }
  return slug.includes(match);
}

function ringPoint(index: number, count: number, kanto: boolean): { x: number; y: number } {
  const angle = (Math.PI * 2 * index) / Math.max(count, 1) - Math.PI / 2;
  const radius = kanto ? 16 : 24;
  return {
    x: clamp(50 + Math.cos(angle) * radius),
    y: clamp((kanto ? 48 : 52) + Math.sin(angle) * radius),
  };
}

function nudge(
  point: { x: number; y: number },
  taken: readonly { x: number; y: number }[],
): { x: number; y: number } {
  let x = point.x;
  let y = point.y;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (!taken.some((pin) => Math.hypot(pin.x - x, pin.y - y) < 4)) {
      break;
    }
    x = clamp(x + 5);
    y = clamp(y + 3);
  }
  return { x, y };
}

function clamp(value: number): number {
  return Math.round(Math.min(92, Math.max(8, value)) * 10) / 10;
}
