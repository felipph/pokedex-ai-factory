export type SyncState = 'IDLE' | 'RUNNING' | 'SUCCESS' | 'ERROR';

export interface SyncStatus {
  state: SyncState;
  finishedAt: string | null;
  message: string | null;
  importedCount: number | null;
}
