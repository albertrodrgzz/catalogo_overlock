import { isMockMode, mockStorage, supabase } from '../../../lib/supabase';
import { publishSyncStatus } from '../../../lib/syncStatusBus';
import type { SizeKey } from '../../../types';
import {
  finanzasDb,
  type SyncAction,
  type SyncEntity,
  type SyncQueueItem,
} from './finanzasDb';

export interface SyncFlushResult {
  processed: number;
  remaining: number;
  error: string | null;
}

let activeFlushPromise: Promise<SyncFlushResult> | null = null;

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err instanceof TypeError) return true;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: unknown }).message).toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('load failed') ||
      msg.includes('offline')
    );
  }
  return false;
}

export async function refreshPendingStatus(
  lastError: string | null = null,
  lastSyncedAt?: string | null
): Promise<number> {
  const count = await finanzasDb.sync_queue.count();
  publishSyncStatus({
    pendingCount: count,
    syncing: false,
    lastError,
    ...(lastSyncedAt !== undefined ? { lastSyncedAt } : {}),
  });
  return count;
}

export async function enqueueSyncItem(
  entity: SyncEntity,
  action: SyncAction,
  payload: Record<string, unknown>
): Promise<SyncQueueItem> {
  const item: SyncQueueItem = {
    id: crypto.randomUUID(),
    entity,
    action,
    payload,
    created_at: new Date().toISOString(),
    retries: 0,
    status: 'pending',
  };
  await finanzasDb.sync_queue.put(item);
  await refreshPendingStatus(null);
  return item;
}

async function applyStockDecrementRemote(
  productId: string,
  sizeKey: SizeKey
): Promise<void> {
  if (!supabase) return;
  const { data: prod, error: fetchError } = await supabase
    .from('products')
    .select('id, modality, stock_by_size')
    .eq('id', productId)
    .single();

  if (fetchError) throw fetchError;
  if (!prod || prod.modality !== 'inmediata') return;

  const currentStock = (prod.stock_by_size ?? {}) as Record<string, number>;
  const currentQty = Number(currentStock[sizeKey] ?? 0);
  if (!Number.isFinite(currentQty) || currentQty <= 0) return;

  const nextStock = {
    ...currentStock,
    [sizeKey]: Math.max(0, currentQty - 1),
  };

  const { error: updateError } = await supabase
    .from('products')
    .update({ stock_by_size: nextStock })
    .eq('id', productId);

  if (updateError) throw updateError;
}

async function applyStockDecrementMock(
  productId: string,
  sizeKey: SizeKey
): Promise<void> {
  const products = mockStorage.getProducts();
  const idx = products.findIndex((p) => p.id === productId);
  if (idx === -1) return;
  const prod = products[idx];
  if (prod.modality !== 'inmediata') return;
  const currentQty = Number(prod.stock_by_size?.[sizeKey] ?? 0);
  if (!Number.isFinite(currentQty) || currentQty <= 0) return;
  products[idx] = {
    ...prod,
    stock_by_size: {
      ...prod.stock_by_size,
      [sizeKey]: Math.max(0, currentQty - 1),
    },
    updated_at: new Date().toISOString(),
  };
  mockStorage.saveProducts(products);
}

async function processSyncItem(item: SyncQueueItem): Promise<void> {
  if (isMockMode || !supabase) {
    if (item.entity === 'products_stock' && item.action === 'decrement_stock') {
      await applyStockDecrementMock(
        String(item.payload.productId),
        String(item.payload.sizeKey) as SizeKey
      );
    }
    return;
  }

  switch (item.entity) {
    case 'batches': {
      // unit_cost_bcv es GENERATED ALWAYS en PostgreSQL; se omite en el INSERT
      const { unit_cost_bcv: _generated, ...insertable } = item.payload;
      const { error } = await supabase
        .from('batches')
        .upsert(insertable, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return;
    }

    case 'customers': {
      const { error } = await supabase
        .from('customers')
        .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return;
    }

    case 'inventory_units': {
      if (item.action === 'upsert') {
        const { error } = await supabase
          .from('inventory_units')
          .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
        if (error) throw error;
        return;
      }
      if (item.action === 'update') {
        const id = String(item.payload.id);
        const updates = item.payload.updates as Record<string, unknown>;
        const { error } = await supabase
          .from('inventory_units')
          .update(updates)
          .eq('id', id);
        if (error) throw error;
      }
      return;
    }

    case 'sales': {
      const { error } = await supabase
        .from('sales')
        .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return;
    }

    case 'payments': {
      // Idempotencia estricta por UUID en cliente: ON CONFLICT (id) DO NOTHING
      const { error } = await supabase
        .from('payments')
        .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return;
    }

    case 'products_stock': {
      if (item.action === 'decrement_stock') {
        await applyStockDecrementRemote(
          String(item.payload.productId),
          String(item.payload.sizeKey) as SizeKey
        );
      }
      return;
    }
  }
}

async function runFlush(): Promise<SyncFlushResult> {
  const queue = await finanzasDb.sync_queue.orderBy('created_at').toArray();
  if (queue.length === 0) {
    publishSyncStatus({ pendingCount: 0, syncing: false, lastError: null });
    return { processed: 0, remaining: 0, error: null };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    publishSyncStatus({
      pendingCount: queue.length,
      syncing: false,
      lastError: null,
    });
    return { processed: 0, remaining: queue.length, error: null };
  }

  publishSyncStatus({
    pendingCount: queue.length,
    syncing: true,
    lastError: null,
  });

  let processed = 0;
  let lastError: string | null = null;

  for (const item of queue) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      break;
    }

    await finanzasDb.sync_queue.update(item.id, { status: 'syncing' });

    try {
      await processSyncItem(item);
      await finanzasDb.sync_queue.delete(item.id);
      processed += 1;
      const remainingNow = await finanzasDb.sync_queue.count();
      publishSyncStatus({
        pendingCount: remainingNow,
        syncing: remainingNow > 0,
        lastError: null,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error sincronizando operación pendiente.';
      await finanzasDb.sync_queue.update(item.id, {
        status: isNetworkFailure(err) ? 'pending' : 'failed',
        retries: (item.retries ?? 0) + 1,
        last_error: msg,
      });
      lastError = msg;
      break;
    }
  }

  const remaining = await finanzasDb.sync_queue.count();
  const nowIso = remaining === 0 ? new Date().toISOString() : undefined;
  await refreshPendingStatus(lastError, nowIso);

  return { processed, remaining, error: lastError };
}

export function flushSyncQueue(): Promise<SyncFlushResult> {
  if (!activeFlushPromise) {
    activeFlushPromise = runFlush().finally(() => {
      activeFlushPromise = null;
    });
  }
  return activeFlushPromise;
}
