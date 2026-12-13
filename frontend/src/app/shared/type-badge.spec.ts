import { TYPE_BADGE_COLORS, typeBadgeColors } from './type-badge';

const OFFICIAL_TYPES = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
];

describe('typeBadgeColors', () => {
  it('covers the 18 official types with a distinct background', () => {
    expect(Object.keys(TYPE_BADGE_COLORS).sort()).toEqual([...OFFICIAL_TYPES].sort());
    const backgrounds = new Set(Object.values(TYPE_BADGE_COLORS).map((colors) => colors.background));
    expect(backgrounds.size).toBe(18);
  });

  it('matches a type name regardless of case and surrounding space', () => {
    expect(typeBadgeColors('  FiRe ')).toEqual(TYPE_BADGE_COLORS['fire']);
    expect(typeBadgeColors('ghost').color).toBe('#fff');
    expect(typeBadgeColors('electric').color).toBe('#1c1917');
  });

  it('falls back to a neutral badge for an unknown type', () => {
    expect(typeBadgeColors('stellar')).toEqual({ background: '#e7e5e4', color: '#1c1917' });
  });
});
