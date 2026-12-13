import {
  damageLabel,
  encountersIn,
  formatNationalNumber,
  generationLabel,
  groupEffectiveness,
  hasChart,
  nextTab,
  orderedMoves,
  parseDetailPage,
  stepPage,
  regionsOf,
  statBarPercent,
  statLabel,
} from './detail-model';

describe('detail model', () => {
  it('formats the national number with at least three digits', () => {
    expect(formatNationalNumber(1)).toBe('#001');
    expect(formatNationalNumber(25)).toBe('#025');
    expect(formatNationalNumber(151)).toBe('#151');
    expect(formatNationalNumber(1.9)).toBe('#001');
    expect(formatNationalNumber(Number.NaN)).toBe('#000');
  });

  it('labels the six stats in portuguese and keeps an unknown name', () => {
    expect(statLabel('special-attack')).toBe('Atq. Esp.');
    expect(statLabel('special-defense')).toBe('Def. Esp.');
    expect(statLabel('accuracy')).toBe('accuracy');
  });

  it('scales stat bars to 255 and clamps the ends', () => {
    expect(statBarPercent(0)).toBe(0);
    expect(statBarPercent(-5)).toBe(0);
    expect(statBarPercent(Number.NaN)).toBe(0);
    expect(statBarPercent(255)).toBe(100);
    expect(statBarPercent(400)).toBe(100);
    expect(statBarPercent(45)).toBe((45 / 255) * 100);
  });

  it('names generations 1 through 9 and hides anything else', () => {
    expect(generationLabel(1)).toBe('Geração 1');
    expect(generationLabel(9)).toBe('Geração 9');
    expect(generationLabel(null)).toBe('Geração desconhecida');
    expect(generationLabel(0)).toBe('Geração desconhecida');
    expect(generationLabel(1.5)).toBe('Geração desconhecida');
    expect(generationLabel(10)).toBe('Geração desconhecida');
  });

  it('translates damage classes and falls back for an unknown one', () => {
    expect(damageLabel('physical')).toBe('Físico');
    expect(damageLabel(' SPECIAL ')).toBe('Especial');
    expect(damageLabel('status')).toBe('Status');
    expect(damageLabel(null)).toBe('—');
    expect(damageLabel('  ')).toBe('—');
    expect(damageLabel('cool')).toBe('Cool');
  });

  it('parses the detail page and falls back to overview', () => {
    expect(parseDetailPage(null)).toBe('overview');
    expect(parseDetailPage('')).toBe('overview');
    expect(parseDetailPage('nope')).toBe('overview');
    expect(parseDetailPage('overview')).toBe('overview');
    expect(parseDetailPage('matchups')).toBe('matchups');
    expect(parseDetailPage('moves')).toBe('moves');
    expect(parseDetailPage('encounters')).toBe('encounters');
  });

  it('steps between pages and stops at the edges', () => {
    expect(stepPage('matchups', 'left')).toBe('overview');
    expect(stepPage('matchups', 'right')).toBe('moves');
    expect(stepPage('moves', 'right')).toBe('encounters');
    expect(stepPage('encounters', 'left')).toBe('moves');
    expect(stepPage('overview', 'left')).toBeNull();
    expect(stepPage('overview', 'right')).toBe('matchups');
    expect(stepPage('encounters', 'right')).toBeNull();
  });

  it('jumps with Home and End and leaves the arrows to the d-pad', () => {
    expect(nextTab('moves', 'Home')).toBe('overview');
    expect(nextTab('overview', 'End')).toBe('encounters');
    expect(nextTab('overview', 'ArrowRight')).toBeNull();
    expect(nextTab('overview', 'ArrowDown')).toBeNull();
    expect(nextTab('overview', 'ArrowLeft')).toBeNull();
    expect(nextTab('encounters', 'ArrowUp')).toBeNull();
    expect(nextTab('moves', 'k')).toBeNull();
  });

  it('groups multipliers and ignores neutral or unknown factors', () => {
    expect(hasChart(null)).toBe(false);
    expect(hasChart([])).toBe(false);
    const groups = groupEffectiveness([
      { type: 'water', multiplier: 2 },
      { type: 'fire', multiplier: 2 },
      { type: 'bug', multiplier: 4 },
      { type: 'grass', multiplier: 0.25 },
      { type: 'electric', multiplier: 0.5 },
      { type: 'ground', multiplier: 0 },
      { type: 'normal', multiplier: 1 },
      { type: 'ghost', multiplier: 3 },
    ]);
    expect(hasChart([{ type: 'bug', multiplier: 4 }])).toBe(true);
    expect(groups.map((group) => [group.label, group.types])).toEqual([
      ['Fraquezas 4×', ['bug']],
      ['Fraquezas 2×', ['fire', 'water']],
      ['Resistências 0,5×', ['electric']],
      ['Resistências 0,25×', ['grass']],
      ['Imunidades 0×', ['ground']],
    ]);
    expect(groupEffectiveness(null).every((group) => group.types.length === 0)).toBe(true);
  });

  it('sorts level-up moves and filters by name', () => {
    const moves = [
      { name: 'vine-whip', level: 7, type: 'grass', power: 45, damageClass: 'physical' },
      { name: 'tackle', level: 1, type: 'normal', power: 40, damageClass: 'physical' },
      { name: 'growl', level: 1, type: 'normal', power: null, damageClass: 'status' },
    ];
    expect(orderedMoves(moves, '  ').map((move) => move.label)).toEqual([
      'Growl',
      'Tackle',
      'Vine Whip',
    ]);
    expect(orderedMoves(moves, 'Vine Whip').map((move) => move.key)).toEqual(['7:vine-whip:0']);
    expect(orderedMoves(null, 'tackle')).toEqual([]);
    expect(orderedMoves(moves, 'missing')).toEqual([]);
  });

  it('lists encounters of the active region ordered by location area', () => {
    const places = encountersIn(
      [
        {
          locationArea: 'viridian-forest-area',
          region: 'kanto',
          versionNames: ['yellow'],
          maxChance: 20,
        },
        {
          locationArea: 'pallet-town-area',
          region: 'Kanto',
          versionNames: ['red', 'blue'],
          maxChance: 100,
        },
        {
          locationArea: 'pallet-town-area',
          region: 'kanto',
          versionNames: [],
          maxChance: 10,
        },
        {
          locationArea: 'kanto-route-10-area',
          region: 'kanto',
          versionNames: ['red'],
          maxChance: 15,
        },
        {
          locationArea: 'kanto-route-1-area',
          region: 'kanto',
          versionNames: ['yellow'],
          maxChance: 20,
        },
        {
          locationArea: 'national-park-area',
          region: 'johto',
          versionNames: ['gold'],
          maxChance: 5,
        },
      ],
      'kanto',
    );

    expect(places.map((place) => [place.label, place.chance, place.versions])).toEqual([
      ['Rota 1', 20, 'yellow'],
      ['Rota 10', 15, 'red'],
      ['Pallet Town', 100, 'red, blue'],
      ['Pallet Town', 10, 'desconhecida'],
      ['Viridian Forest', 20, 'yellow'],
    ]);
    expect(
      encountersIn(
        [
          {
            locationArea: 'national-park-area',
            region: 'johto',
            versionNames: ['gold'],
            maxChance: 5,
          },
        ],
        'johto',
      ).map((place) => place.label),
    ).toEqual(['National Park']);
  });

  it('drops encounters outside the region and keeps region order', () => {
    expect(encountersIn(null, null)).toEqual([]);
    expect(encountersIn(null, 'kanto')).toEqual([]);
    expect(encountersIn([], 'kanto')).toEqual([]);
    expect(
      encountersIn(
        [{ locationArea: 'mystery-spot', region: ' ', versionNames: ['silver'], maxChance: 1 }],
        'kanto',
      ),
    ).toEqual([]);
    expect(regionsOf(null)).toEqual([]);
    expect(
      regionsOf([
        { locationArea: 'a', region: 'Johto', versionNames: [], maxChance: 1 },
        { locationArea: 'b', region: 'johto', versionNames: [], maxChance: 1 },
        { locationArea: 'c', region: ' ', versionNames: [], maxChance: 1 },
        { locationArea: 'd', region: 'kanto', versionNames: [], maxChance: 1 },
      ]),
    ).toEqual(['johto', 'desconhecida', 'kanto']);
  });
});
