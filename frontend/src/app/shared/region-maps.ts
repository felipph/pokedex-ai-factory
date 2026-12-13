export const REGION_IDS = [
  'kanto',
  'johto',
  'hoenn',
  'sinnoh',
  'unova',
  'kalos',
  'alola',
  'galar',
  'hisui',
  'paldea',
] as const;

export type RegionId = (typeof REGION_IDS)[number];

export interface RegionMapAsset {
  file: string;
  credit: string;
}

/** Public URLs under `frontend/public/maps/`. This manifest is the only file-name source. */
export const REGION_MAPS: Readonly<Record<RegionId, RegionMapAsset>> = {
  kanto: { file: '/maps/kanto.webp', credit: 'Bulbapedia' },
  johto: { file: '/maps/johto.webp', credit: 'Bulbapedia' },
  hoenn: { file: '/maps/hoenn.webp', credit: 'Bulbapedia' },
  sinnoh: { file: '/maps/sinnoh.webp', credit: 'Bulbapedia' },
  unova: { file: '/maps/unova.webp', credit: 'Bulbapedia' },
  kalos: { file: '/maps/kalos.webp', credit: 'Bulbapedia' },
  alola: { file: '/maps/alola.webp', credit: 'Bulbapedia' },
  galar: { file: '/maps/galar.webp', credit: 'Bulbapedia' },
  hisui: { file: '/maps/hisui.webp', credit: 'Bulbapedia' },
  paldea: { file: '/maps/paldea.webp', credit: 'Bulbapedia' },
};

export function isRegionId(value: string): value is RegionId {
  return REGION_IDS.some((id) => id === value);
}

/** Trims and lowercases. Unknown, blank, null, or undefined returns null. */
export function regionMapAsset(region: string | null | undefined): RegionMapAsset | null {
  if (region == null) {
    return null;
  }
  const id = region.trim().toLowerCase();
  return isRegionId(id) ? REGION_MAPS[id] : null;
}
