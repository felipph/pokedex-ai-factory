import { GENERATIONS, GenerationId } from '../generation/generation';
import { DEX_STYLES, DexStyle, styleFor } from './dex-style';

describe('styleFor', () => {
  it('maps every generation, with Gen 5+ and Todas on Black/White', () => {
    const expected: Record<GenerationId, DexStyle> = {
      '1': 'rby',
      '2': 'gsc',
      '3': 'rse',
      '4': 'dppt',
      '5': 'bw',
      all: 'bw',
    };

    for (const generation of GENERATIONS) {
      expect(styleFor(generation.id)).toBe(expected[generation.id]);
    }
  });

  it('names the five game styles', () => {
    expect(DEX_STYLES.map((style) => style.id)).toEqual(['rby', 'gsc', 'rse', 'dppt', 'bw']);
    expect(DEX_STYLES.map((style) => style.label)).toEqual([
      'Red/Blue/Yellow',
      'Gold/Silver/Crystal',
      'Ruby/Sapphire/Emerald',
      'Diamond/Pearl/Platinum',
      'Black/White',
    ]);
  });
});
