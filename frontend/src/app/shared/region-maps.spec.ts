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

  it('points each region at a public webp or png under /maps/', () => {
    for (const id of REGION_IDS) {
      expect(REGION_MAPS[id].file).toMatch(/^\/maps\/[a-z]+\.(webp|png)$/);
      expect(REGION_MAPS[id].file).toBe(`/maps/${id}.webp`);
      expect(REGION_MAPS[id].credit).toBe('Bulbapedia');
    }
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
