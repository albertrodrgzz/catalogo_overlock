import { isMockMode, mockStorage, supabase } from '../../../lib/supabase';
import type { SizeKey } from '../../../types';
import {
  calculateBatchCost,
  distributeInitialPayment,
  getLocalTodayIso,
} from '../domain/calculations';
import type {
  Batch,
  CatalogProductSummary,
  CreateBatchInput,
  CreateCustomerInput,
  CreateInventoryUnitInput,
  Customer,
  FinanzasSnapshot,
  InventoryUnit,
  PaymentMode,
  PaymentRecord,
  RegisterMultiSaleInput,
  RegisterPaymentInput,
  RegisterSaleInput,
  UnitStatus,
  UpdateCustomerInput,
  UpdateInventoryUnitInput,
  UpdatePaymentInput,
  UpdateSaleInput,
} from '../domain/types';
import {
  buildLocalSalesLedger,
  finanzasDb,
  type LocalSaleRecord,
} from '../offline/finanzasDb';
import {
  enqueueSyncItem,
  flushSyncQueue,
  refreshPendingStatus,
} from '../offline/syncEngine';

const BCV_RATE_STORAGE_KEY = 'overlock_finanzas_bcv_rate_v1';
const DEFAULT_DAILY_BCV_RATE = 930;

export function getSavedDailyBcvRate(): number {
  if (typeof window === 'undefined') return DEFAULT_DAILY_BCV_RATE;
  try {
    const raw = window.localStorage.getItem(BCV_RATE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : DEFAULT_DAILY_BCV_RATE;
  } catch {
    return DEFAULT_DAILY_BCV_RATE;
  }
}

export function saveDailyBcvRate(rate: number): void {
  if (typeof window === 'undefined') return;
  if (!Number.isFinite(rate) || rate <= 0) return;
  try {
    window.localStorage.setItem(BCV_RATE_STORAGE_KEY, String(rate));
  } catch {
    // Silencioso
  }
}

function toSizeKey(rawSize: string): SizeKey | null {
  const upper = rawSize.trim().toUpperCase();
  if (upper === 'S' || upper === 'M' || upper === 'L' || upper === 'XL') {
    return upper;
  }
  return null;
}

async function seedMockDexieIfEmpty(): Promise<void> {
  const existingBatches = await finanzasDb.batches.count();
  const existingUnits = await finanzasDb.inventory_units.count();
  if (existingBatches > 0 || existingUnits > 0) return;

  const now = new Date().toISOString();
  const batch3Id = 'mock-batch-3';
  const mockProducts = mockStorage.getProducts();
  const sampleProduct = mockProducts.find((p) => p.modality === 'inmediata');

  const batch3: Batch = {
    id: batch3Id,
    batch_number: 3,
    supplier_name: 'Proveedor Lote 3 (Preview)',
    purchase_date: '2026-11-25',
    total_usdt: 90,
    binance_rate: 1073,
    bcv_rate: 930,
    shipping_bs: 14381.59,
    total_units: 12,
    unit_cost_bcv: 9.94,
    notes: 'Lote de ejemplo en modo preview local.',
    created_at: now,
  };

  const units: InventoryUnit[] = [
    {
      id: 'mock-unit-1',
      batch_id: batch3Id,
      product_id: sampleProduct?.id ?? null,
      model_name: 'Giorgio Armani Bordado M Azul Marino',
      size: 'M',
      color: 'Azul Marino',
      unit_cost_bcv: 9.94,
      list_price_bcv: 18,
      status: 'disponible',
      created_at: now,
      updated_at: now,
    },
    {
      id: 'mock-unit-2',
      batch_id: batch3Id,
      product_id: null,
      model_name: 'Mercedes Benz L Negro',
      size: 'L',
      color: 'Negro',
      unit_cost_bcv: 9.94,
      list_price_bcv: 16,
      status: 'en_cuotas',
      created_at: now,
      updated_at: now,
    },
  ];

  const customer: Customer = {
    id: 'mock-cust-1',
    full_name: 'Cliente Demo',
    phone_whatsapp: '584120000000',
    credit_limit_bcv: 60,
    notes: '',
    created_at: now,
  };

  const sale: LocalSaleRecord = {
    id: 'mock-sale-1',
    unit_id: 'mock-unit-2',
    customer_id: 'mock-cust-1',
    total_price_bcv: 16,
    payment_mode: 'cuotas',
    installment_count: 2,
    installment_amount_bcv: 8,
    next_due_date: '2026-12-15',
    created_at: now,
    updated_at: now,
  };

  const payment: PaymentRecord = {
    id: 'mock-pay-1',
    sale_id: 'mock-sale-1',
    payment_date: '2026-11-28',
    amount_bcv: 8,
    amount_bs: 7440,
    bcv_rate_used: 930,
    method: 'pago_movil',
    notes: 'Abono inicial de ejemplo',
    created_at: now,
  };

  await finanzasDb.transaction(
    'rw',
    [
      finanzasDb.batches,
      finanzasDb.inventory_units,
      finanzasDb.customers,
      finanzasDb.sales,
      finanzasDb.payments,
    ],
    async () => {
      await finanzasDb.batches.put(batch3);
      await finanzasDb.inventory_units.bulkPut(units);
      await finanzasDb.customers.put(customer);
      await finanzasDb.sales.put(sale);
      await finanzasDb.payments.put(payment);
    }
  );
}

async function readSnapshotFromDexie(): Promise<FinanzasSnapshot> {
  const [batches, units, customers, payments, catalogProducts, ledger] =
    await Promise.all([
      finanzasDb.batches.toArray(),
      finanzasDb.inventory_units.toArray(),
      finanzasDb.customers.toArray(),
      finanzasDb.payments.toArray(),
      finanzasDb.catalog_products.toArray(),
      buildLocalSalesLedger(),
    ]);

  batches.sort((a, b) => b.batch_number - a.batch_number);
  units.sort((a, b) => b.created_at.localeCompare(a.created_at));
  customers.sort((a, b) => a.full_name.localeCompare(b.full_name));
  payments.sort((a, b) => {
    const byDate = b.payment_date.localeCompare(a.payment_date);
    return byDate !== 0 ? byDate : b.created_at.localeCompare(a.created_at);
  });

  const resolvedCatalog: CatalogProductSummary[] =
    catalogProducts.length > 0
      ? catalogProducts
      : isMockMode
        ? mockStorage.getProducts().map((p) => ({
            id: p.id,
            sku: p.sku,
            name: p.name,
            price_bcv: p.price_bcv,
            modality: p.modality,
            enabled_sizes: p.enabled_sizes,
            stock_by_size: p.stock_by_size,
            is_active: p.is_active,
          }))
        : [];

  return {
    batches,
    units,
    customers,
    ledger,
    payments,
    catalogProducts: resolvedCatalog,
  };
}

async function fetchAllPaymentsPaginated(): Promise<PaymentRecord[]> {
  if (!supabase) return [];
  const PAGE_SIZE = 1000;
  const allPayments: PaymentRecord[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    const rows = (data ?? []) as PaymentRecord[];
    allPayments.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allPayments;
}

async function pullRemoteIntoDexie(): Promise<void> {
  if (!supabase) return;

  const [batchesRes, unitsRes, customersRes, salesRes, allPayments, productsRes] =
    await Promise.all([
      supabase
        .from('batches')
        .select('*')
        .order('batch_number', { ascending: false }),
      supabase
        .from('inventory_units')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('customers')
        .select('*')
        .order('full_name', { ascending: true }),
      supabase
        .from('sales')
        .select('*')
        .order('created_at', { ascending: false }),
      fetchAllPaymentsPaginated(),
      supabase
        .from('products')
        .select(
          'id, sku, name, price_bcv, modality, enabled_sizes, stock_by_size, is_active'
        )
        .order('name', { ascending: true }),
    ]);

  if (batchesRes.error) throw batchesRes.error;
  if (unitsRes.error) throw unitsRes.error;
  if (customersRes.error) throw customersRes.error;
  if (salesRes.error) throw salesRes.error;
  if (productsRes.error) throw productsRes.error;

  // Ignora ítems 'failed' para permitir refrescar datos del servidor; solo bloquea si hay 'pending' o 'syncing'
  const pendingCount = await finanzasDb.sync_queue
    .where('status')
    .anyOf('pending', 'syncing')
    .count();
  if (pendingCount > 0) return;

  await finanzasDb.transaction(
    'rw',
    [
      finanzasDb.batches,
      finanzasDb.inventory_units,
      finanzasDb.customers,
      finanzasDb.sales,
      finanzasDb.payments,
      finanzasDb.catalog_products,
    ],
    async () => {
      await finanzasDb.batches.clear();
      await finanzasDb.inventory_units.clear();
      await finanzasDb.customers.clear();
      await finanzasDb.sales.clear();
      await finanzasDb.payments.clear();
      await finanzasDb.catalog_products.clear();

      if (batchesRes.data?.length) {
        await finanzasDb.batches.bulkPut(batchesRes.data as Batch[]);
      }
      if (unitsRes.data?.length) {
        await finanzasDb.inventory_units.bulkPut(
          unitsRes.data as InventoryUnit[]
        );
      }
      if (customersRes.data?.length) {
        await finanzasDb.customers.bulkPut(customersRes.data as Customer[]);
      }
      if (salesRes.data?.length) {
        await finanzasDb.sales.bulkPut(salesRes.data as LocalSaleRecord[]);
      }
      if (allPayments.length > 0) {
        await finanzasDb.payments.bulkPut(allPayments);
      }
      if (productsRes.data?.length) {
        await finanzasDb.catalog_products.bulkPut(
          productsRes.data as CatalogProductSummary[]
        );
      }
    }
  );
}

async function decrementLocalCatalogMirror(
  productId: string,
  sizeKey: SizeKey
): Promise<boolean> {
  const prod = await finanzasDb.catalog_products.get(productId);
  if (!prod || prod.modality !== 'inmediata') {
    if (isMockMode) {
      const mockProd = mockStorage.getProducts().find((p) => p.id === productId);
      return Boolean(
        mockProd &&
          mockProd.modality === 'inmediata' &&
          Number(mockProd.stock_by_size?.[sizeKey] ?? 0) > 0
      );
    }
    return false;
  }

  const currentQty = Number(prod.stock_by_size?.[sizeKey] ?? 0);
  if (!Number.isFinite(currentQty) || currentQty <= 0) return false;

  await finanzasDb.catalog_products.update(productId, {
    stock_by_size: {
      ...prod.stock_by_size,
      [sizeKey]: Math.max(0, currentQty - 1),
    },
  });
  return true;
}

async function recomputeUnitStatusInsideTx(
  saleId: string,
  unitId: string,
  now: string
): Promise<{ unitStatus: UnitStatus; statusChanged: boolean }> {
  const [sale, unit, salePayments] = await Promise.all([
    finanzasDb.sales.get(saleId),
    finanzasDb.inventory_units.get(unitId),
    finanzasDb.payments.where('sale_id').equals(saleId).toArray(),
  ]);

  if (!sale || !unit) {
    return { unitStatus: unit?.status ?? 'en_cuotas', statusChanged: false };
  }

  const totalPaid = salePayments.reduce(
    (sum, p) => sum + (Number(p.amount_bcv) || 0),
    0
  );
  const pending = Number((sale.total_price_bcv - totalPaid).toFixed(2));
  const nextStatus: UnitStatus =
    pending <= 0
      ? 'pagada'
      : unit.status === 'apartada'
        ? 'apartada'
        : 'en_cuotas';

  if (nextStatus !== unit.status) {
    await finanzasDb.inventory_units.update(unitId, {
      status: nextStatus,
      updated_at: now,
    });
    return { unitStatus: nextStatus, statusChanged: true };
  }

  return { unitStatus: nextStatus, statusChanged: false };
}

export const finanzasRepository = {
  async getLocalSnapshot(): Promise<FinanzasSnapshot> {
    if (isMockMode || !supabase) {
      await seedMockDexieIfEmpty();
    }
    await refreshPendingStatus();
    return readSnapshotFromDexie();
  },

  async getSnapshot(): Promise<FinanzasSnapshot> {
    if (isMockMode || !supabase) {
      await seedMockDexieIfEmpty();
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await flushSyncQueue();
      } else {
        await refreshPendingStatus();
      }
      return readSnapshotFromDexie();
    }

    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (isOnline) {
      try {
        await flushSyncQueue();
        await pullRemoteIntoDexie();
        await refreshPendingStatus(null, new Date().toISOString());
      } catch {
        // Fallback silencioso a espejo local Dexie si hay corte intermitente
        await refreshPendingStatus();
      }
    } else {
      await refreshPendingStatus();
    }

    return readSnapshotFromDexie();
  },

  async createBatch(input: CreateBatchInput): Promise<Batch> {
    const existing = await finanzasDb.batches
      .where('batch_number')
      .equals(input.batch_number)
      .first();
    if (existing) {
      throw new Error(`El Lote #${input.batch_number} ya existe.`);
    }

    const calc = calculateBatchCost({
      totalUsdt: input.total_usdt,
      binanceRate: input.binance_rate,
      bcvRate: input.bcv_rate,
      shippingBs: input.shipping_bs,
      totalUnits: input.total_units,
    });

    const created: Batch = {
      ...input,
      id: crypto.randomUUID(),
      unit_cost_bcv: calc.unitCostBcv,
      created_at: new Date().toISOString(),
    };

    // Optimistic UI en IndexedDB + Outbox
    await finanzasDb.batches.put(created);
    await enqueueSyncItem(
      'batches',
      'upsert',
      created as unknown as Record<string, unknown>
    );
    await flushSyncQueue();
    return created;
  },

  async createInventoryUnit(
    input: CreateInventoryUnitInput
  ): Promise<InventoryUnit> {
    const now = new Date().toISOString();
    const created: InventoryUnit = {
      ...input,
      id: crypto.randomUUID(),
      status: 'disponible',
      created_at: now,
      updated_at: now,
    };

    await finanzasDb.inventory_units.put(created);
    await enqueueSyncItem(
      'inventory_units',
      'upsert',
      created as unknown as Record<string, unknown>
    );
    await flushSyncQueue();
    return created;
  },

  async createCustomer(input: CreateCustomerInput): Promise<Customer> {
    const cleanName = input.full_name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      throw new Error('El nombre del cliente es obligatorio.');
    }

    const allCustomers = await finanzasDb.customers.toArray();
    const existing = allCustomers.find(
      (c) => c.full_name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      throw new Error(`Ya existe un cliente llamado "${existing.full_name}".`);
    }

    const created: Customer = {
      id: crypto.randomUUID(),
      full_name: cleanName,
      phone_whatsapp: input.phone_whatsapp.trim(),
      credit_limit_bcv: input.credit_limit_bcv ?? 0,
      notes: input.notes?.trim() ?? '',
      created_at: new Date().toISOString(),
    };

    await finanzasDb.customers.put(created);
    await enqueueSyncItem(
      'customers',
      'upsert',
      created as unknown as Record<string, unknown>
    );
    await flushSyncQueue();
    return created;
  },

  async registerUnitSale(
    input: RegisterSaleInput
  ): Promise<{ catalogStockDecremented: boolean }> {
    const {
      unit,
      customerId,
      linkedProductId,
      intent,
      totalPriceBcv,
      initialPaymentBcv,
      bcvRateUsed,
      paymentMethod,
      installmentAmountBcv,
      nextDueDate,
      notes,
    } = input;

    const paymentMode: PaymentMode =
      intent === 'apartada' ? 'cuotas' : intent;
    const effectivePaid =
      intent === 'contado' ? totalPriceBcv : Math.max(0, initialPaymentBcv);
    const isSettled = effectivePaid >= totalPriceBcv;

    const nextUnitStatus: UnitStatus = isSettled
      ? 'pagada'
      : intent === 'apartada'
        ? 'apartada'
        : 'en_cuotas';

    const effectiveProductId = linkedProductId;
    const now = new Date().toISOString();
    const today = getLocalTodayIso();

    const saleRecord: LocalSaleRecord = {
      id: crypto.randomUUID(),
      unit_id: unit.id,
      customer_id: customerId,
      total_price_bcv: totalPriceBcv,
      payment_mode: paymentMode,
      installment_count: paymentMode === 'cuotas' ? 2 : 1,
      installment_amount_bcv:
        paymentMode === 'cuotas' ? installmentAmountBcv : null,
      next_due_date: isSettled ? null : nextDueDate,
      created_at: now,
      updated_at: now,
    };

    const paymentRecord: PaymentRecord | null =
      effectivePaid > 0
        ? {
            id: crypto.randomUUID(),
            sale_id: saleRecord.id,
            payment_date: today,
            amount_bcv: effectivePaid,
            amount_bs: Number((effectivePaid * bcvRateUsed).toFixed(2)),
            bcv_rate_used: bcvRateUsed,
            method: paymentMethod,
            notes: notes.trim() || 'Registro inicial desde /admin/finanzas',
            created_at: now,
          }
        : null;

    await finanzasDb.transaction(
      'rw',
      [
        finanzasDb.sales,
        finanzasDb.payments,
        finanzasDb.inventory_units,
      ],
      async () => {
        await finanzasDb.sales.put(saleRecord);
        if (paymentRecord) {
          await finanzasDb.payments.put(paymentRecord);
        }
        await finanzasDb.inventory_units.update(unit.id, {
          status: nextUnitStatus,
          product_id: effectiveProductId,
          updated_at: now,
        });
      }
    );

    await enqueueSyncItem(
      'sales',
      'upsert',
      saleRecord as unknown as Record<string, unknown>
    );
    if (paymentRecord) {
      await enqueueSyncItem(
        'payments',
        'upsert',
        paymentRecord as unknown as Record<string, unknown>
      );
    }
    await enqueueSyncItem('inventory_units', 'update', {
      id: unit.id,
      updates: { status: nextUnitStatus, product_id: effectiveProductId },
    });

    let catalogStockDecremented = false;
    const sizeKey = toSizeKey(unit.size);
    if (effectiveProductId && sizeKey) {
      catalogStockDecremented = await decrementLocalCatalogMirror(
        effectiveProductId,
        sizeKey
      );
      if (catalogStockDecremented) {
        await enqueueSyncItem('products_stock', 'decrement_stock', {
          productId: effectiveProductId,
          sizeKey,
        });
      }
    }

    await flushSyncQueue();
    return { catalogStockDecremented };
  },

  async registerMultiSale(input: RegisterMultiSaleInput): Promise<{
    saleGroupId: string;
    itemsCount: number;
    totalUsd: number;
    catalogStockDecrementedCount: number;
  }> {
    const {
      customerId,
      intent,
      totalInitialPaymentUsd,
      distributionMode,
      bcvRateUsed,
      paymentMethod,
      installmentAmountBcv,
      nextDueDate,
      notes,
      items,
    } = input;

    if (items.length === 0) {
      throw new Error('Selecciona al menos una prenda para registrar.');
    }

    const totalUsd = Number(
      items
        .reduce((sum, item) => sum + (Number(item.salePriceUsd) || 0), 0)
        .toFixed(2)
    );
    const effectiveTotalPaid =
      intent === 'contado'
        ? totalUsd
        : Math.max(0, Number(totalInitialPaymentUsd) || 0);

    const distributed = distributeInitialPayment(
      items.map((item) => ({
        unitId: item.unit.id,
        salePriceUsd: item.salePriceUsd,
      })),
      effectiveTotalPaid,
      distributionMode
    );

    const paymentMode: PaymentMode =
      intent === 'apartada' ? 'cuotas' : intent;
    const saleGroupId = crypto.randomUUID();
    const now = new Date().toISOString();
    const today = getLocalTodayIso();
    const cleanNote =
      notes.trim() ||
      (items.length > 1
        ? 'Registro multi-prenda desde /admin/finanzas'
        : 'Registro inicial desde /admin/finanzas');

    const localSales: LocalSaleRecord[] = [];
    const localPayments: PaymentRecord[] = [];
    const unitUpdates: Array<{
      id: string;
      status: UnitStatus;
      product_id: string | null;
    }> = [];
    const rpcItems: Array<Record<string, unknown>> = [];
    const fallbackSales: Array<Record<string, unknown>> = [];
    const fallbackUnitUpdates: Array<{
      id: string;
      updates: Record<string, unknown>;
    }> = [];
    const fallbackPayments: Array<Record<string, unknown>> = [];
    const stockDecrements: Array<{ productId: string; sizeKey: SizeKey }> = [];

    items.forEach((item, idx) => {
      const dist = distributed[idx];
      const salePrice = dist.salePriceUsd;
      const initialPaid = dist.initialPaymentUsd;
      const isSettled = initialPaid >= salePrice;

      const nextUnitStatus: UnitStatus = isSettled
        ? 'pagada'
        : intent === 'apartada'
          ? 'apartada'
          : 'en_cuotas';

      const effectiveProductId = item.linkedProductId;
      const saleId = crypto.randomUUID();
      const paymentId = crypto.randomUUID();

      const saleRecord: LocalSaleRecord = {
        id: saleId,
        unit_id: item.unit.id,
        customer_id: customerId,
        sale_group_id: saleGroupId,
        total_price_bcv: salePrice,
        payment_mode: paymentMode,
        installment_count: paymentMode === 'cuotas' ? 2 : 1,
        installment_amount_bcv:
          paymentMode === 'cuotas' ? installmentAmountBcv : null,
        next_due_date: isSettled ? null : nextDueDate,
        created_at: now,
        updated_at: now,
      };
      localSales.push(saleRecord);

      const { sale_group_id: _omittedForFallback, ...fallbackSale } =
        saleRecord;
      fallbackSales.push(fallbackSale);

      unitUpdates.push({
        id: item.unit.id,
        status: nextUnitStatus,
        product_id: effectiveProductId,
      });
      fallbackUnitUpdates.push({
        id: item.unit.id,
        updates: {
          status: nextUnitStatus,
          product_id: effectiveProductId,
        },
      });

      if (initialPaid > 0) {
        const payRecord: PaymentRecord = {
          id: paymentId,
          sale_id: saleId,
          payment_date: today,
          amount_bcv: initialPaid,
          amount_bs: Number((initialPaid * bcvRateUsed).toFixed(2)),
          bcv_rate_used: bcvRateUsed,
          method: paymentMethod,
          notes: cleanNote,
          created_at: now,
        };
        localPayments.push(payRecord);
        fallbackPayments.push(payRecord as unknown as Record<string, unknown>);
      }

      rpcItems.push({
        unit_id: item.unit.id,
        sale_id: saleId,
        payment_id: paymentId,
        linked_product_id: effectiveProductId,
        sale_price_usd: salePrice,
        initial_payment_usd: initialPaid,
      });
    });

    await finanzasDb.transaction(
      'rw',
      [
        finanzasDb.sales,
        finanzasDb.payments,
        finanzasDb.inventory_units,
      ],
      async () => {
        await finanzasDb.sales.bulkPut(localSales);
        if (localPayments.length > 0) {
          await finanzasDb.payments.bulkPut(localPayments);
        }
        for (const u of unitUpdates) {
          await finanzasDb.inventory_units.update(u.id, {
            status: u.status,
            product_id: u.product_id,
            updated_at: now,
          });
        }
      }
    );

    let catalogStockDecrementedCount = 0;
    for (const item of items) {
      const sizeKey = toSizeKey(item.unit.size);
      if (item.linkedProductId && sizeKey) {
        const decremented = await decrementLocalCatalogMirror(
          item.linkedProductId,
          sizeKey
        );
        if (decremented) {
          catalogStockDecrementedCount += 1;
          stockDecrements.push({
            productId: item.linkedProductId,
            sizeKey,
          });
        }
      }
    }

    await enqueueSyncItem('multi_sale', 'register_multi_sale', {
      rpcArgs: {
        p_customer_id: customerId,
        p_payment_mode: paymentMode,
        p_next_due_date:
          intent === 'contado' || effectiveTotalPaid >= totalUsd
            ? null
            : nextDueDate || null,
        p_payment_method: paymentMethod,
        p_bcv_rate_used: Number(bcvRateUsed.toFixed(4)),
        p_notes: cleanNote,
        p_distribution_mode: distributionMode,
        p_intent: intent,
        p_installment_amount_bcv:
          paymentMode === 'cuotas' ? installmentAmountBcv : null,
        p_items: rpcItems,
      },
      fallback: {
        sales: fallbackSales,
        unitUpdates: fallbackUnitUpdates,
        payments: fallbackPayments,
      },
      stockDecrements,
    });

    await flushSyncQueue();

    return {
      saleGroupId,
      itemsCount: items.length,
      totalUsd,
      catalogStockDecrementedCount,
    };
  },

  async registerPayment(
    input: RegisterPaymentInput
  ): Promise<{ isSettled: boolean }> {
    const {
      sale,
      amountBcv,
      amountBs,
      bcvRateUsed,
      paymentDate,
      method,
      notes,
    } = input;

    const nextPending = Number((sale.pending_bcv - amountBcv).toFixed(2));
    const isSettled = nextPending <= 0;
    const now = new Date().toISOString();

    // UUID generado en cliente para idempotencia estricta (ON CONFLICT DO NOTHING)
    const paymentRecord: PaymentRecord = {
      id: crypto.randomUUID(),
      sale_id: sale.sale_id,
      payment_date: paymentDate,
      amount_bcv: amountBcv,
      amount_bs: amountBs,
      bcv_rate_used: bcvRateUsed,
      method,
      notes: notes.trim(),
      created_at: now,
    };

    await finanzasDb.transaction(
      'rw',
      [finanzasDb.payments, finanzasDb.inventory_units],
      async () => {
        await finanzasDb.payments.put(paymentRecord);
        if (isSettled) {
          await finanzasDb.inventory_units.update(sale.unit_id, {
            status: 'pagada',
            updated_at: now,
          });
        }
      }
    );

    await enqueueSyncItem(
      'payments',
      'upsert',
      paymentRecord as unknown as Record<string, unknown>
    );
    if (isSettled) {
      await enqueueSyncItem('inventory_units', 'update', {
        id: sale.unit_id,
        updates: { status: 'pagada' },
      });
    }

    await flushSyncQueue();
    return { isSettled };
  },

  async updatePayment(
    paymentId: string,
    updates: UpdatePaymentInput,
    saleId: string,
    unitId: string
  ): Promise<{ unitStatus: UnitStatus }> {
    if (updates.amount_bcv !== undefined && updates.amount_bcv <= 0) {
      throw new Error('El monto del abono debe ser mayor a 0.');
    }
    if (updates.bcv_rate_used !== undefined && updates.bcv_rate_used <= 0) {
      throw new Error('La tasa BCV debe ser mayor a 0.');
    }

    const now = new Date().toISOString();
    let result = { unitStatus: 'en_cuotas' as UnitStatus, statusChanged: false };

    await finanzasDb.transaction(
      'rw',
      [finanzasDb.payments, finanzasDb.sales, finanzasDb.inventory_units],
      async () => {
        await finanzasDb.payments.update(paymentId, updates);
        result = await recomputeUnitStatusInsideTx(saleId, unitId, now);
      }
    );

    await enqueueSyncItem('payments', 'update', {
      id: paymentId,
      updates,
    });
    if (result.statusChanged) {
      await enqueueSyncItem('inventory_units', 'update', {
        id: unitId,
        updates: { status: result.unitStatus },
      });
    }

    await flushSyncQueue();
    return { unitStatus: result.unitStatus };
  },

  async deletePayment(
    paymentId: string,
    saleId: string,
    unitId: string
  ): Promise<{ unitStatus: UnitStatus }> {
    const now = new Date().toISOString();
    let result = { unitStatus: 'en_cuotas' as UnitStatus, statusChanged: false };

    await finanzasDb.transaction(
      'rw',
      [finanzasDb.payments, finanzasDb.sales, finanzasDb.inventory_units],
      async () => {
        await finanzasDb.payments.delete(paymentId);
        result = await recomputeUnitStatusInsideTx(saleId, unitId, now);
      }
    );

    await enqueueSyncItem('payments', 'delete', { id: paymentId });
    if (result.statusChanged) {
      await enqueueSyncItem('inventory_units', 'update', {
        id: unitId,
        updates: { status: result.unitStatus },
      });
    }

    await flushSyncQueue();
    return { unitStatus: result.unitStatus };
  },

  async updateSale(
    saleId: string,
    updates: UpdateSaleInput,
    unitId: string
  ): Promise<{ unitStatus: UnitStatus }> {
    if (updates.total_price_bcv !== undefined && updates.total_price_bcv <= 0) {
      throw new Error('El precio total de venta debe ser mayor a 0.');
    }

    const now = new Date().toISOString();
    let result = { unitStatus: 'en_cuotas' as UnitStatus, statusChanged: false };

    await finanzasDb.transaction(
      'rw',
      [finanzasDb.sales, finanzasDb.payments, finanzasDb.inventory_units],
      async () => {
        await finanzasDb.sales.update(saleId, {
          ...updates,
          updated_at: now,
        });
        result = await recomputeUnitStatusInsideTx(saleId, unitId, now);
      }
    );

    await enqueueSyncItem('sales', 'update', {
      id: saleId,
      updates,
    });
    if (result.statusChanged) {
      await enqueueSyncItem('inventory_units', 'update', {
        id: unitId,
        updates: { status: result.unitStatus },
      });
    }

    await flushSyncQueue();
    return { unitStatus: result.unitStatus };
  },

  async cancelSale(saleId: string, unitId: string): Promise<void> {
    const now = new Date().toISOString();
    const salePayments = await finanzasDb.payments
      .where('sale_id')
      .equals(saleId)
      .toArray();

    await finanzasDb.transaction(
      'rw',
      [finanzasDb.payments, finanzasDb.sales, finanzasDb.inventory_units],
      async () => {
        if (salePayments.length > 0) {
          await finanzasDb.payments.bulkDelete(salePayments.map((p) => p.id));
        }
        await finanzasDb.sales.delete(saleId);
        await finanzasDb.inventory_units.update(unitId, {
          status: 'disponible',
          updated_at: now,
        });
      }
    );

    // Orden causal estricto para respetar FKs (payments -> sales -> inventory_units)
    for (const payment of salePayments) {
      await enqueueSyncItem('payments', 'delete', { id: payment.id });
    }
    await enqueueSyncItem('sales', 'delete', { id: saleId });
    await enqueueSyncItem('inventory_units', 'update', {
      id: unitId,
      updates: { status: 'disponible' },
    });

    await flushSyncQueue();
  },

  async updateCustomer(
    customerId: string,
    updates: UpdateCustomerInput
  ): Promise<void> {
    const cleanUpdates: UpdateCustomerInput = { ...updates };

    if (cleanUpdates.full_name !== undefined) {
      const normalized = cleanUpdates.full_name.trim().replace(/\s+/g, ' ');
      if (!normalized) {
        throw new Error('El nombre del cliente no puede estar vacío.');
      }
      const allCustomers = await finanzasDb.customers.toArray();
      const duplicate = allCustomers.find(
        (c) =>
          c.id !== customerId &&
          c.full_name.toLowerCase() === normalized.toLowerCase()
      );
      if (duplicate) {
        throw new Error(
          `Ya existe otro cliente llamado "${duplicate.full_name}".`
        );
      }
      cleanUpdates.full_name = normalized;
    }

    if (cleanUpdates.phone_whatsapp !== undefined) {
      cleanUpdates.phone_whatsapp = cleanUpdates.phone_whatsapp.trim();
    }
    if (cleanUpdates.notes !== undefined) {
      cleanUpdates.notes = cleanUpdates.notes.trim();
    }

    await finanzasDb.customers.update(customerId, cleanUpdates);
    await enqueueSyncItem('customers', 'update', {
      id: customerId,
      updates: cleanUpdates,
    });
    await flushSyncQueue();
  },

  async updateInventoryUnit(
    unitId: string,
    updates: UpdateInventoryUnitInput
  ): Promise<void> {
    const cleanUpdates: UpdateInventoryUnitInput = { ...updates };

    if (cleanUpdates.model_name !== undefined) {
      const trimmed = cleanUpdates.model_name.trim();
      if (!trimmed) {
        throw new Error('El modelo de la prenda no puede estar vacío.');
      }
      cleanUpdates.model_name = trimmed;
    }
    if (cleanUpdates.size !== undefined) {
      cleanUpdates.size = cleanUpdates.size.trim().toUpperCase();
    }
    if (cleanUpdates.color !== undefined) {
      cleanUpdates.color = cleanUpdates.color.trim();
    }
    if (
      cleanUpdates.unit_cost_bcv !== undefined &&
      cleanUpdates.unit_cost_bcv < 0
    ) {
      throw new Error('El costo unitario no puede ser negativo.');
    }
    if (
      cleanUpdates.list_price_bcv !== undefined &&
      cleanUpdates.list_price_bcv < 0
    ) {
      throw new Error('El precio de lista no puede ser negativo.');
    }

    const now = new Date().toISOString();
    await finanzasDb.inventory_units.update(unitId, {
      ...cleanUpdates,
      updated_at: now,
    });
    await enqueueSyncItem('inventory_units', 'update', {
      id: unitId,
      updates: cleanUpdates,
    });
    await flushSyncQueue();
  },

  async deleteInventoryUnit(unitId: string): Promise<void> {
    const activeSale = await finanzasDb.sales
      .where('unit_id')
      .equals(unitId)
      .first();
    if (activeSale) {
      throw new Error(
        'No se puede eliminar una prenda con venta registrada. Anula la venta primero.'
      );
    }

    await finanzasDb.inventory_units.delete(unitId);
    await enqueueSyncItem('inventory_units', 'delete', { id: unitId });
    await flushSyncQueue();
  },

  async syncNow(): Promise<{
    processed: number;
    remaining: number;
    error: string | null;
  }> {
    return flushSyncQueue();
  },
};
