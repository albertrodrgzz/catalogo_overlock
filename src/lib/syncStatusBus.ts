/**
 * Bus ligero de estado de sincronización offline entre /admin/finanzas (Dexie)
 * y la barra superior de AdminLayout, sin acoplar Dexie al chunk principal de /admin.
 */

export interface SyncStatusState {
  pendingCount: number;
  failedCount: number;
  syncing: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const SYNC_STATUS_STORAGE_KEY = 'overlock_finanzas_sync_state_v1';
export const SYNC_STATUS_EVENT = 'overlock:finanzas-sync-status';
export const TRIGGER_SYNC_EVENT = 'overlock:finanzas-trigger-sync';

const DEFAULT_STATE: SyncStatusState = {
  pendingCount: 0,
  failedCount: 0,
  syncing: false,
  lastSyncedAt: null,
  lastError: null,
};

export function readSyncStatus(): SyncStatusState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(SYNC_STATUS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<SyncStatusState>;
    return {
      pendingCount: Number(parsed.pendingCount) || 0,
      failedCount: Number(parsed.failedCount) || 0,
      syncing: Boolean(parsed.syncing),
      lastSyncedAt: parsed.lastSyncedAt ?? null,
      lastError: parsed.lastError ?? null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function publishSyncStatus(next: Partial<SyncStatusState>): SyncStatusState {
  const merged: SyncStatusState = {
    ...readSyncStatus(),
    ...next,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        SYNC_STATUS_STORAGE_KEY,
        JSON.stringify(merged)
      );
    } catch {
      // Silencioso
    }
    window.dispatchEvent(new CustomEvent(SYNC_STATUS_EVENT, { detail: merged }));
  }
  return merged;
}

export function requestManualSync(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TRIGGER_SYNC_EVENT));
}
