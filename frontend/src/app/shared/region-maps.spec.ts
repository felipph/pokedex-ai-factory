import { isRegionId, REGION_IDS, REGION_MAPS, regionMapAsset } from './region-maps';

describe('region maps', () => {
  it('lists the ten region ids in PokéAPI order', () => {
    expect(REGION_IDS).toEqual([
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
    ]);
    expect(Object.keys(REGION_MAPS)).toEqual([...REGION_IDS]);
  });

  it('points each region at a public webp and a 960w srcset candidate', () => {
    for (const id of REGION_IDS) {
      const asset = REGION_MAPS[id];
      expect(asset.file).toBe(`/maps/${id}.webp`);
      expect(asset.credit).toBe('Bulbapedia');
      expect(asset.width).toBeGreaterThan(960);
      expect(asset.height).toBeGreaterThan(0);
      expect(asset.srcset).toBe(`/maps/${id}-960.webp 960w, /maps/${id}.webp ${asset.width}w`);
    }
    expect(REGION_MAPS.kanto.width).toBe(1600);
    expect(REGION_MAPS.kanto.height).toBe(1131);
    expect(REGION_MAPS.galar.width).toBe(1554);
    expect(REGION_MAPS.galar.height).toBe(2198);
  });

  it('accepts a canonical id and rejects unknown or uppercase text', () => {
    expect(isRegionId('kanto')).toBe(true);
    expect(isRegionId('paldea')).toBe(true);
    expect(isRegionId('atlantis')).toBe(false);
    expect(isRegionId('KANTO')).toBe(false);
    expect(isRegionId('')).toBe(false);
  });

  it('resolves a padded mixed-case name and rejects an unknown region', () => {
    expect(regionMapAsset('  KANTO ')).toEqual(REGION_MAPS.kanto);
    expect(regionMapAsset('atlantis')).toBeNull();
    expect(regionMapAsset(null)).toBeNull();
    expect(regionMapAsset(undefined)).toBeNull();
    expect(regionMapAsset('   ')).toBeNull();
  });
});
