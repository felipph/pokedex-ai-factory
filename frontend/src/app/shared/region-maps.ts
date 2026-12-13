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
  width: number;
  height: number;
  /** 960w derivative plus the original. Narrow layouts download the smaller file. */
  srcset: string;
  credit: string;
}

/**
 * Slot of the map column: the full bezel below 600px, otherwise about 3/5 of the shell.
 * Kept near the rendered width so a 1× screen picks the 960w file instead of the full raster.
 */
export const REGION_MAP_SIZES = '(max-width: 600px) calc(100vw - 3rem), min(36rem, 42vw)';

/** Public URLs under `frontend/public/maps/`. This manifest is the only file-name source. */
export const REGION_MAPS: Readonly<Record<RegionId, RegionMapAsset>> = {
  kanto: mapAsset('kanto', 1600, 1131),
  johto: mapAsset('johto', 1600, 1074),
  hoenn: mapAsset('hoenn', 1250, 884),
  sinnoh: mapAsset('sinnoh', 1280, 905),
  unova: mapAsset('unova', 1280, 837),
  kalos: mapAsset('kalos', 1032, 676),
  alola: mapAsset('alola', 1280, 905),
  galar: mapAsset('galar', 1554, 2198),
  hisui: mapAsset('hisui', 1280, 711),
  paldea: mapAsset('paldea', 1280, 905),
};

function mapAsset(id: RegionId, width: number, height: number): RegionMapAsset {
  const file = `/maps/${id}.webp`;
  return {
    file,
    width,
    height,
    srcset: `/maps/${id}-960.webp 960w, ${file} ${width}w`,
    credit: 'Bulbapedia',
  };
}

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
