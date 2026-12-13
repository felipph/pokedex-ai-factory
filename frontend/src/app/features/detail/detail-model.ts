import type {
  PokemonEncounter,
  PokemonMove,
  TypeEffectiveness,
} from '../../core/api/catalog.models';
import { readablePlace, regionKey } from '../../shared/places';

export { readablePlace, regionKey, regionLabel } from '../../shared/places';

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

export const DETAIL_PAGES = [
  { id: 'overview', label: 'Dados' },
  { id: 'matchups', label: 'Tipos' },
  { id: 'moves', label: 'Golpes' },
  { id: 'encounters', label: 'Encontros' },
] as const;

export type DetailPage = (typeof DETAIL_PAGES)[number]['id'];

export interface EffectivenessGroup {
  id: string;
  label: string;
  types: string[];
}

export interface ListedMove extends PokemonMove {
  key: string;
  label: string;
}

export interface EncounterPlace {
  key: string;
  label: string;
  chance: number;
  versions: string;
}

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

export function parseDetailPage(raw: string | null): DetailPage {
  const match = DETAIL_PAGES.find((item) => item.id === raw);
  return match?.id ?? 'overview';
}

/** Próxima página, ou null na borda. Não dá a volta. */
export function stepPage(current: DetailPage, direction: 'left' | 'right'): DetailPage | null {
  const ids = DETAIL_PAGES.map((item) => item.id);
  const next = direction === 'right' ? ids.indexOf(current) + 1 : ids.indexOf(current) - 1;
  return ids[next] ?? null;
}

/** Home e End no tablist. As setas ficam com o d-pad (`stepPage`). */
export function nextTab(_current: DetailPage, key: string): DetailPage | null {
  if (key === 'Home') {
    return DETAIL_PAGES[0].id;
  }
  if (key === 'End') {
    return DETAIL_PAGES[DETAIL_PAGES.length - 1].id;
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

/** Encounters of one region, ordered by the location-area slug. */
export function encountersIn(
  encounters: readonly PokemonEncounter[] | null | undefined,
  region: string | null,
): EncounterPlace[] {
  if (region == null) {
    return [];
  }
  const wanted = regionKey(region);
  return (encounters ?? [])
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => regionKey(row.region) === wanted)
    .sort(
      (left, right) =>
        left.row.locationArea.localeCompare(right.row.locationArea) || left.index - right.index,
    )
    .map(({ row, index }) => ({
      key: `${index}:${row.locationArea}`,
      label: readablePlace(row.locationArea),
      chance: row.maxChance,
      versions: row.versionNames.length > 0 ? row.versionNames.join(', ') : 'desconhecida',
    }));
}
