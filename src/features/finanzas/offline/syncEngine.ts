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
let lastQueuedTimestampMs = 0;

function nextMonotonicIsoTimestamp(): string {
  const nowMs = Date.now();
  lastQueuedTimestampMs = nowMs > lastQueuedTimestampMs ? nowMs : lastQueuedTimestampMs + 1;
  return new Date(lastQueuedTimestampMs).toISOString();
}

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
  const [count, failedCount] = await Promise.all([
    finanzasDb.sync_queue
      .where('status')
      .anyOf('pending', 'syncing')
      .count(),
    finanzasDb.sync_queue.where('status').equals('failed').count(),
  ]);
  publishSyncStatus({
    pendingCount: count,
    failedCount,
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
    created_at: nextMonotonicIsoTimestamp(),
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
  const { error } = await supabase.rpc('decrement_product_size_stock', {
    p_product_id: productId,
    p_size: sizeKey,
  });
  if (error) throw error;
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
    } else if (
      item.entity === 'multi_sale' &&
      item.action === 'register_multi_sale'
    ) {
      const decrements = Array.isArray(item.payload.stockDecrements)
        ? (item.payload.stockDecrements as Array<{
            productId: string;
            sizeKey: SizeKey;
          }>)
        : [];
      for (const dec of decrements) {
        await applyStockDecrementMock(dec.productId, dec.sizeKey);
      }
    }
    return;
  }

  if (item.entity === 'multi_sale' && item.action === 'register_multi_sale') {
    const rpcArgs = item.payload.rpcArgs as Record<string, unknown> | undefined;
    const stockDecrements = Array.isArray(item.payload.stockDecrements)
      ? (item.payload.stockDecrements as Array<{
          productId: string;
          sizeKey: SizeKey;
        }>)
      : [];

    if (rpcArgs) {
      const { error: rpcError } = await supabase.rpc(
        'register_multi_sale',
        rpcArgs
      );
      if (rpcError) {
        const msg = `${rpcError.code ?? ''} ${rpcError.message ?? ''}`.toLowerCase();
        const isMissingRpc =
          rpcError.code === 'PGRST202' ||
          rpcError.code === '42883' ||
          msg.includes('register_multi_sale');

        if (!isMissingRpc) {
          throw rpcError;
        }

        console.warn(
          '[OVERLOCK] RPC register_multi_sale no encontrada en Supabase; usando fallback secuencial.'
        );
        const fallback = item.payload.fallback as
          | {
              sales: Array<Record<string, unknown>>;
              unitUpdates: Array<{
                id: string;
                updates: Record<string, unknown>;
              }>;
              payments: Array<Record<string, unknown>>;
            }
          | undefined;
        if (fallback) {
          for (const sale of fallback.sales) {
            const { error } = await supabase
              .from('sales')
              .upsert(sale, { onConflict: 'id', ignoreDuplicates: true });
            if (error) throw error;
          }
          for (const u of fallback.unitUpdates) {
            const { error } = await supabase
              .from('inventory_units')
              .update(u.updates)
              .eq('id', u.id);
            if (error) throw error;
          }
          for (const pay of fallback.payments) {
            const { error } = await supabase
              .from('payments')
              .upsert(pay, { onConflict: 'id', ignoreDuplicates: true });
            if (error) throw error;
          }
        }
      }
    }

    for (const dec of stockDecrements) {
      await applyStockDecrementRemote(dec.productId, dec.sizeKey);
    }
    return;
  }

  if (item.entity === 'products_stock') {
    if (item.action === 'decrement_stock') {
      await applyStockDecrementRemote(
        String(item.payload.productId),
        String(item.payload.sizeKey) as SizeKey
      );
    }
    return;
  }

  if (item.action === 'delete') {
    const id = String(item.payload.id);
    const { error } = await supabase.from(item.entity).delete().eq('id', id);
    if (error) throw error;
    return;
  }

  if (item.action === 'update') {
    const id = String(item.payload.id);
    const updates = { ...(item.payload.updates as Record<string, unknown>) };
    if (item.entity === 'batches') {
      delete updates.unit_cost_bcv;
    }
    const { error } = await supabase
      .from(item.entity)
      .update(updates)
      .eq('id', id);
    if (error) throw error;
    return;
  }

  // action === 'upsert'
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
      const { error } = await supabase
        .from('inventory_units')
        .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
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
      // Idempotencia por UUID en cliente: ON CONFLICT (id) DO NOTHING
      const { error } = await supabase
        .from('payments')
        .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return;
    }
  }
}

async function runFlush(): Promise<SyncFlushResult> {
  const queue = await finanzasDb.sync_queue
    .where('status')
    .anyOf('pending', 'syncing')
    .sortBy('created_at');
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

  // Asegura token válido antes de enviar operaciones pendientes tras reconectar
  if (!isMockMode && supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const expiresAtMs = (data.session?.expires_at ?? 0) * 1000;
      const needsRefresh = !data.session || expiresAtMs <= Date.now() + 60_000;
      if (needsRefresh) {
        const { error: refreshErr } = await supabase.auth.refreshSession();
        if (refreshErr) {
          const msg = isNetworkFailure(refreshErr)
            ? null
            : 'Sesión expirada. Inicia sesión nuevamente para sincronizar.';
          await refreshPendingStatus(msg);
          return { processed: 0, remaining: queue.length, error: msg };
        }
      }
    } catch (err) {
      const msg = isNetworkFailure(err)
        ? null
        : 'No se pudo validar la sesión de administrador.';
      await refreshPendingStatus(msg);
      return { processed: 0, remaining: queue.length, error: msg };
    }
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
      const remainingNow = await finanzasDb.sync_queue
        .where('status')
        .anyOf('pending', 'syncing')
        .count();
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
      const networkFailure = isNetworkFailure(err);
      await finanzasDb.sync_queue.update(item.id, {
        status: networkFailure ? 'pending' : 'failed',
        retries: (item.retries ?? 0) + 1,
        last_error: msg,
      });
      lastError = msg;
      // Solo detiene la cola por fallo de red; errores lógicos quedan en 'failed' sin bloquear el resto (HoL)
      if (networkFailure) {
        break;
      }
    }
  }

  const remaining = await finanzasDb.sync_queue
    .where('status')
    .anyOf('pending', 'syncing')
    .count();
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

export async function retryFailedSyncItems(): Promise<SyncFlushResult> {
  const failedItems = await finanzasDb.sync_queue
    .where('status')
    .equals('failed')
    .toArray();
  for (const item of failedItems) {
    await finanzasDb.sync_queue.update(item.id, {
      status: 'pending',
      last_error: undefined,
    });
  }
  await refreshPendingStatus(null);
  return flushSyncQueue();
}

export async function discardFailedSyncItems(): Promise<number> {
  const failedItems = await finanzasDb.sync_queue
    .where('status')
    .equals('failed')
    .toArray();
  if (failedItems.length > 0) {
    await finanzasDb.sync_queue.bulkDelete(failedItems.map((i) => i.id));
  }
  await refreshPendingStatus(null);
  return failedItems.length;
}
