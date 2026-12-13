import { syncStatus } from '../../../testing/sync-fixtures';
import { SyncStatus } from '../api/sync.models';
import { SYNC_PHASE_LABELS, progressPercent } from './sync-phase';

describe('progressPercent', () => {
  const running = (
    processed: number | null,
    total: number | null,
    phase: SyncStatus['phase'] = 'FETCHING_POKEMON',
  ): SyncStatus => syncStatus({ state: 'RUNNING', phase, processed, total });

  it('names every phase in Portuguese', () => {
    expect(SYNC_PHASE_LABELS).toEqual({
      LISTING_SPECIES: 'Listando espécies',
      FETCHING_POKEMON: 'Baixando Pokémon',
      FETCHING_TYPE_CHART: 'Baixando tabela de tipos',
      PUBLISHING: 'Publicando catálogo',
    });
  });

  it.each<[string, SyncStatus | null, number | null]>([
    ['null status', null, null],
    ['IDLE', syncStatus(), null],
    ['SUCCESS', syncStatus({ state: 'SUCCESS', processed: 5, total: 20 }), null],
    ['LISTING_SPECIES 0/0', running(0, 0, 'LISTING_SPECIES'), null],
    ['total 0', running(5, 0), null],
    ['total null', running(5, null), null],
    ['5/20', running(5, 20), 25],
    ['0/20', running(0, 20), 0],
    ['processed above total', running(30, 20, 'PUBLISHING'), 100],
    ['processed below zero', running(-5, 20), 0],
  ])('%s → %s', (_label, status, expected) => {
    expect(progressPercent(status)).toBe(expected);
  });
});
