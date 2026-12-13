import { SyncPhase, SyncStatus } from '../api/sync.models';

export const SYNC_PHASE_LABELS: Record<SyncPhase, string> = {
  LISTING_SPECIES: 'Listando espécies',
  FETCHING_POKEMON: 'Baixando Pokémon',
  FETCHING_TYPE_CHART: 'Baixando tabela de tipos',
  PUBLISHING: 'Publicando catálogo',
};

/** Null outside RUNNING, or while the total is still unknown (null or 0). */
export function progressPercent(status: SyncStatus | null): number | null {
  if (status == null || status.state !== 'RUNNING') {
    return null;
  }
  const processed = status.processed;
  const total = status.total;
  if (processed == null || total == null || total <= 0) {
    return null;
  }
  const percent = Math.floor((processed * 100) / total);
  if (percent < 0) {
    return 0;
  }
  if (percent > 100) {
    return 100;
  }
  return percent;
}
