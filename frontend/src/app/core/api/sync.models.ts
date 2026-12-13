export type SyncState = 'IDLE' | 'RUNNING' | 'SUCCESS' | 'ERROR';

export type SyncPhase =
  'LISTING_SPECIES' | 'FETCHING_POKEMON' | 'FETCHING_TYPE_CHART' | 'PUBLISHING';

export interface SyncStatus {
  state: SyncState;
  finishedAt: string | null;
  message: string | null;
  importedCount: number | null;
  phase: SyncPhase | null;
  processed: number | null;
  total: number | null;
}
