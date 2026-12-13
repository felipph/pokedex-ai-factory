import { SyncStatus } from '../app/core/api/sync.models';

export function syncStatus(over?: Partial<SyncStatus>): SyncStatus {
  return {
    state: 'IDLE',
    finishedAt: null,
    message: null,
    importedCount: null,
    phase: null,
    processed: null,
    total: null,
    ...over,
  };
}
