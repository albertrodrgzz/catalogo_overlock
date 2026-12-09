import Dexie, { type Table } from 'dexie';
import type {
  Batch,
  CatalogProductSummary,
  Customer,
  InventoryUnit,
  PaymentMode,
  PaymentRecord,
  SalesLedgerRow,
} from '../domain/types';

export interface LocalSaleRecord {
  id: string;
  unit_id: string;
  customer_id: string;
  sale_group_id?: string | null;
  total_price_bcv: number;
  payment_mode: PaymentMode;
  installment_count: number;
  installment_amount_bcv: number | null;
  next_due_date: string | null;
  created_at: string;
  updated_at: string;
}

export type SyncEntity =
  | 'batches'
  | 'inventory_units'
  | 'customers'
  | 'sales'
  | 'payments'
  | 'products_stock'
  | 'multi_sale';

export type SyncAction =
  | 'upsert'
  | 'update'
  | 'delete'
  | 'decrement_stock'
  | 'register_multi_sale';

export type SyncQueueStatus = 'pending' | 'syncing' | 'failed';

export interface SyncQueueItem {
  id: string;
  entity: SyncEntity;
  action: SyncAction;
  payload: Record<string, unknown>;
  created_at: string;
  retries: number;
  status: SyncQueueStatus;
  last_error?: string;
}

class OverlockFinanzasDb extends Dexie {
  batches!: Table<Batch, string>;
  inventory_units!: Table<InventoryUnit, string>;
  customers!: Table<Customer, string>;
  sales!: Table<LocalSaleRecord, string>;
  payments!: Table<PaymentRecord, string>;
  catalog_products!: Table<CatalogProductSummary, string>;
  sync_queue!: Table<SyncQueueItem, string>;

  constructor() {
    super('overlock_finanzas_erp_v1');
    this.version(1).stores({
      batches: 'id, batch_number',
      inventory_units: 'id, batch_id, status, product_id',
      customers: 'id, full_name',
      sales: 'id, unit_id, customer_id, next_due_date',
      payments: 'id, sale_id, payment_date',
      catalog_products: 'id, sku',
      sync_queue: 'id, entity, action, status, created_at',
    });
  }
}

export const finanzasDb = new OverlockFinanzasDb();

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getLocalTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Reconstruye localmente la vista `v_sales_ledger` a partir de las tablas espejo en Dexie.js
 * aplicando exactamente las mismas reglas de negocio de SQL.
 */
export async function buildLocalSalesLedger(): Promise<SalesLedgerRow[]> {
  const [sales, units, batches, customers, payments] = await Promise.all([
    finanzasDb.sales.toArray(),
    finanzasDb.inventory_units.toArray(),
    finanzasDb.batches.toArray(),
    finanzasDb.customers.toArray(),
    finanzasDb.payments.toArray(),
  ]);

  const unitMap = new Map(units.map((u) => [u.id, u]));
  const batchMap = new Map(batches.map((b) => [b.id, b]));
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  const payAgg = new Map<
    string,
    { totalPaid: number; count: number; lastDate: string | null }
  >();

  for (const p of payments) {
    const prev = payAgg.get(p.sale_id);
    const amount = Number(p.amount_bcv) || 0;
    if (!prev) {
      payAgg.set(p.sale_id, {
        totalPaid: amount,
        count: 1,
        lastDate: p.payment_date,
      });
    } else {
      prev.totalPaid += amount;
      prev.count += 1;
      if (!prev.lastDate || p.payment_date > prev.lastDate) {
        prev.lastDate = p.payment_date;
      }
    }
  }

  const todayIso = getLocalTodayIso();
  const ledger: SalesLedgerRow[] = [];

  for (const s of sales) {
    const unit = unitMap.get(s.unit_id);
    const customer = customerMap.get(s.customer_id);
    if (!unit || !customer) continue;

    const batch = batchMap.get(unit.batch_id);
    const agg = payAgg.get(s.id);
    const totalPaid = round2(agg?.totalPaid ?? 0);
    const totalPrice = Number(s.total_price_bcv) || 0;
    const unitCost = Number(unit.unit_cost_bcv) || 0;
    const pending = round2(totalPrice - totalPaid);
    const netProfit = round2(totalPrice - unitCost);

    let amountDueNext = 0;
    if (pending > 0) {
      if (s.payment_mode === 'contado' || s.payment_mode === 'pago_unico') {
        amountDueNext = pending;
      } else {
        const installment =
          s.installment_amount_bcv ??
          round2(totalPrice / Math.max(1, s.installment_count || 2));
        amountDueNext = round2(Math.min(pending, installment));
      }
    }

    const collectionStatus =
      pending <= 0
        ? 'pagado'
        : s.next_due_date && s.next_due_date < todayIso
          ? 'atrasado'
          : 'a_tiempo';

    ledger.push({
      sale_id: s.id,
      unit_id: s.unit_id,
      customer_id: s.customer_id,
      customer_name: customer.full_name,
      customer_phone: customer.phone_whatsapp,
      batch_id: unit.batch_id,
      batch_number: batch?.batch_number ?? 0,
      product_id: unit.product_id,
      model_name: unit.model_name,
      size: unit.size,
      color: unit.color,
      unit_status: unit.status,
      unit_cost_bcv: unitCost,
      list_price_bcv: Number(unit.list_price_bcv) || 0,
      total_price_bcv: totalPrice,
      payment_mode: s.payment_mode,
      installment_count: s.installment_count,
      installment_amount_bcv: s.installment_amount_bcv,
      next_due_date: s.next_due_date,
      total_paid_bcv: totalPaid,
      payments_count: agg?.count ?? 0,
      last_payment_date: agg?.lastDate ?? null,
      pending_bcv: pending,
      net_profit_bcv: netProfit,
      amount_due_next: amountDueNext,
      collection_status: collectionStatus,
      created_at: s.created_at,
      updated_at: s.updated_at,
    });
  }

  ledger.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return ledger;
}
