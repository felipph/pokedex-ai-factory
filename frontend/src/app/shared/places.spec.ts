import { readablePlace, regionKey, regionLabel } from './places';

describe('places', () => {
  it('turns slugs into readable place and version names', () => {
    expect(readablePlace('pallet-town-area')).toBe('Pallet Town');
    expect(readablePlace('kanto-route-1-area')).toBe('Rota 1');
    expect(readablePlace('mt-moon-1f')).toBe('Mt. Moon 1f');
    expect(readablePlace('leaf-green')).toBe('Leaf Green');
    expect(regionLabel('kanto')).toBe('Kanto');
    expect(regionLabel('ultra-space')).toBe('Ultra Space');
    expect(regionLabel('  ')).toBe('Região desconhecida');
    expect(regionKey(null)).toBe('desconhecida');
    expect(regionKey(undefined)).toBe('desconhecida');
  });
});
