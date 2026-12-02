import {
  ChevronDown,
  ChevronUp,
  Layers,
  Link2,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBs, formatShortDate, formatUsd } from '../domain/calculations';
import type {
  Batch,
  CatalogProductSummary,
  InventoryUnit,
  SalesLedgerRow,
  UnitStatus,
} from '../domain/types';

type UnitStatusFilter = 'all' | UnitStatus;

interface LotesStockViewProps {
  batches: Batch[];
  units: InventoryUnit[];
  ledger: SalesLedgerRow[];
  catalogProducts: CatalogProductSummary[];
  loading: boolean;
  onOpenNewBatch: () => void;
  onOpenNewUnit: (batch: Batch) => void;
  onOpenRegisterSale: (unit: InventoryUnit) => void;
  onEditUnit: (unit: InventoryUnit) => void;
  onDeleteUnit: (unitId: string) => Promise<void>;
  onSelectCustomer: (customerId: string) => void;
}

const STATUS_FILTERS: Array<{ value: UnitStatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'disponible', label: 'Disponibles' },
  { value: 'apartada', label: 'Apartadas' },
  { value: 'en_cuotas', label: 'En cuotas' },
  { value: 'pagada', label: 'Pagadas' },
];

const STATUS_BADGE_MAP: Record<
  UnitStatus,
  { label: string; className: string }
> = {
  disponible: {
    label: 'Disponible',
    className:
      'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text',
  },
  apartada: {
    label: 'Apartada',
    className:
      'bg-status-pedido-bg border-accent-sand/35 text-accent-sand',
  },
  en_cuotas: {
    label: 'En cuotas',
    className:
      'bg-status-pedido-bg border-accent-sand/35 text-accent-sand',
  },
  pagada: {
    label: 'Pagado',
    className:
      'bg-bg-elevated border-border-subtle text-text-secondary',
  },
};

export function LotesStockView({
  batches,
  units,
  ledger,
  catalogProducts,
  loading,
  onOpenNewBatch,
  onOpenNewUnit,
  onOpenRegisterSale,
  onEditUnit,
  onDeleteUnit,
  onSelectCustomer,
}: LotesStockViewProps) {
  const [statusFilter, setStatusFilter] = useState<UnitStatusFilter>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedBatches, setCollapsedBatches] = useState<
    Record<string, boolean>
  >({});
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(
    null
  );
  const [deletingUnitId, setDeletingUnitId] = useState<string | null>(null);

  const ledgerByUnitId = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const row of ledger) {
      map.set(row.unit_id, row);
    }
    return map;
  }, [ledger]);

  const productById = useMemo(() => {
    const map = new Map<string, CatalogProductSummary>();
    for (const prod of catalogProducts) {
      map.set(prod.id, prod);
    }
    return map;
  }, [catalogProducts]);

  const statusCounts = useMemo(() => {
    const counts: Record<UnitStatusFilter, number> = {
      all: units.length,
      disponible: 0,
      apartada: 0,
      en_cuotas: 0,
      pagada: 0,
    };
    for (const unit of units) {
      counts[unit.status] += 1;
    }
    return counts;
  }, [units]);

  const availableCountByBatch = useMemo(() => {
    const counts = new Map<string, { available: number; total: number }>();
    for (const unit of units) {
      const prev = counts.get(unit.batch_id) ?? { available: 0, total: 0 };
      prev.total += 1;
      if (unit.status === 'disponible') prev.available += 1;
      counts.set(unit.batch_id, prev);
    }
    return counts;
  }, [units]);

  const filteredUnitsByBatch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<string, InventoryUnit[]>();

    for (const unit of units) {
      if (batchFilter !== 'all' && unit.batch_id !== batchFilter) {
        continue;
      }
      if (statusFilter !== 'all' && unit.status !== statusFilter) {
        continue;
      }
      if (q) {
        const sale = ledgerByUnitId.get(unit.id);
        const matchesModel = unit.model_name.toLowerCase().includes(q);
        const matchesColor = unit.color.toLowerCase().includes(q);
        const matchesSize = unit.size.toLowerCase().includes(q);
        const matchesCustomer = sale?.customer_name.toLowerCase().includes(q);
        if (!matchesModel && !matchesColor && !matchesSize && !matchesCustomer) {
          continue;
        }
      }
      const list = map.get(unit.batch_id) ?? [];
      list.push(unit);
      map.set(unit.batch_id, list);
    }
    return map;
  }, [units, batchFilter, statusFilter, searchQuery, ledgerByUnitId]);

  const toggleBatch = (batchId: string) => {
    setCollapsedBatches((prev) => ({ ...prev, [batchId]: !prev[batchId] }));
  };

  return (
    <div className="space-y-4">
      {/* Barra superior compacta: filtro de estado, filtro por lote, buscador y Nuevo Lote */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-2.5 py-1.5 rounded-full text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
                  active
                    ? 'bg-accent-sand text-accent-ink border-accent-sand'
                    : 'bg-[#141414] text-text-secondary border-[#262626] hover:text-text-primary'
                }`}
              >
                {opt.label} ({statusCounts[opt.value]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1">
            <select
              aria-label="Filtrar por lote"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-[#141414] border border-[#262626] text-xs font-display font-bold text-text-primary focus:border-accent-sand/60 focus:outline-none shrink-0"
            >
              <option value="all">Todos los lotes</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  Lote #{b.batch_number}
                </option>
              ))}
            </select>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                placeholder="Buscar prenda, talla o cliente..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#141414] border border-[#262626] text-xs text-text-primary placeholder:text-text-secondary/60 focus:border-accent-sand/60 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenNewBatch}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 transition-opacity shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Lote</span>
          </button>
        </div>
      </div>

      {/* Listado agrupado por Lote */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 rounded-2xl bg-[#141414]/92 border border-[#262626]/90 animate-pulse"
            />
          ))}
        </div>
      ) : batches.length === 0 ? (
        <div className="rounded-2xl bg-[#141414]/92 border border-[#262626]/90 p-8 text-center space-y-3">
          <Layers className="w-8 h-8 text-accent-sand mx-auto" />
          <p className="text-sm font-display font-bold text-text-primary">
            Aún no hay lotes registrados
          </p>
          <p className="text-xs text-text-secondary max-w-md mx-auto">
            Crea tu primer lote con la calculadora de arbitraje o ejecuta la
            migración desde Notion para ver todo tu inventario aquí.
          </p>
          <button
            type="button"
            onClick={onOpenNewBatch}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Primer Lote</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {batches.map((batch) => {
            if (batchFilter !== 'all' && batch.id !== batchFilter) {
              return null;
            }
            const batchCounts = availableCountByBatch.get(batch.id) ?? {
              available: 0,
              total: 0,
            };
            const batchFilteredUnits = filteredUnitsByBatch.get(batch.id) ?? [];
            const availableInBatch = batchCounts.available;
            const totalInBatch = batchCounts.total;
            const isCollapsed = Boolean(collapsedBatches[batch.id]);

            // Si hay filtro activo y este lote no tiene coincidencias, se oculta para mantener limpio el listado
            if (
              (statusFilter !== 'all' || searchQuery.trim()) &&
              batchFilteredUnits.length === 0
            ) {
              return null;
            }

            return (
              <section
                key={batch.id}
                className="rounded-2xl bg-[#141414] border border-[#262626] overflow-hidden"
              >
                {/* Cabecera del Lote */}
                <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-accent-sand text-accent-ink font-display font-extrabold text-xs uppercase tracking-wider">
                        Lote #{batch.batch_number}
                      </span>
                      <h3 className="font-display font-bold text-sm text-text-primary truncate">
                        {batch.supplier_name}
                      </h3>
                      <span className="text-[11px] text-text-secondary tabular-nums-data">
                        {formatShortDate(batch.purchase_date)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-secondary tabular-nums-data">
                      <span>
                        Costo unitario:{' '}
                        <strong className="text-accent-sand">
                          {formatUsd(batch.unit_cost_bcv)}
                        </strong>
                      </span>
                      <span>
                        Invertido: <strong>${batch.total_usdt.toFixed(2)} USDT</strong>
                      </span>
                      {batch.binance_rate > 1 && (
                        <span>
                          Binance {batch.binance_rate.toFixed(2)} / BCV{' '}
                          {batch.bcv_rate.toFixed(2)}
                        </span>
                      )}
                      {batch.shipping_bs > 0 && (
                        <span>Envío: {formatBs(batch.shipping_bs)}</span>
                      )}
                      <span>
                        Stock:{' '}
                        <strong className="text-status-inmediata-text">
                          {availableInBatch}
                        </strong>{' '}
                        / {totalInBatch || batch.total_units} disp.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenNewUnit(batch)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-bg-primary border border-border-subtle text-[11px] font-display font-bold uppercase tracking-wider text-text-primary hover:border-accent-sand/50 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-accent-sand" />
                      <span>Agregar Prenda</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleBatch(batch.id)}
                      aria-label={
                        isCollapsed ? 'Expandir lote' : 'Colapsar lote'
                      }
                      className="p-2 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary transition-colors"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Lista de prendas del Lote */}
                {!isCollapsed && (
                  <div className="divide-y divide-border-subtle/70">
                    {batchFilteredUnits.length === 0 ? (
                      <p className="p-5 text-center text-xs text-text-secondary">
                        Este lote aún no tiene prendas individuales cargadas.
                      </p>
                    ) : (
                      batchFilteredUnits.map((unit) => {
                        const badge = STATUS_BADGE_MAP[unit.status];
                        const sale = ledgerByUnitId.get(unit.id);
                        const linkedProd = unit.product_id
                          ? productById.get(unit.product_id)
                          : undefined;

                        return (
                          <div
                            key={unit.id}
                            className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-bg-elevated/35 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold uppercase tracking-wider ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                                <p className="font-display font-bold text-xs sm:text-sm text-text-primary truncate">
                                  {unit.model_name}
                                </p>
                                <span className="px-1.5 py-0.5 rounded bg-bg-primary border border-border-subtle text-[10px] font-display font-bold text-text-secondary">
                                  {unit.size}
                                </span>
                                {unit.color && (
                                  <span className="text-[11px] text-text-secondary">
                                    {unit.color}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-secondary tabular-nums-data">
                                <span>
                                  Costo: <strong>${unit.unit_cost_bcv.toFixed(2)}</strong>
                                </span>
                                <span>
                                  Lista:{' '}
                                  <strong className="text-text-primary">
                                    ${unit.list_price_bcv.toFixed(2)}
                                  </strong>
                                </span>

                                {sale && (
                                  <span>
                                    Cliente:{' '}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onSelectCustomer(sale.customer_id)
                                      }
                                      className="font-semibold text-text-primary hover:text-accent-sand underline decoration-border-subtle"
                                    >
                                      {sale.customer_name}
                                    </button>
                                    {sale.pending_bcv > 0 && (
                                      <span className="text-accent-sand">
                                        {' '}
                                        (Debe ${sale.pending_bcv.toFixed(2)})
                                      </span>
                                    )}
                                  </span>
                                )}

                                {linkedProd && (
                                  <span className="inline-flex items-center gap-1 text-status-inmediata-text">
                                    <Link2 className="w-3 h-3" />
                                    {linkedProd.sku}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {unit.status === 'disponible' ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenRegisterSale(unit)}
                                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-accent-sand/15 border border-accent-sand/40 text-[11px] font-display font-bold uppercase tracking-wider text-accent-sand hover:bg-accent-sand hover:text-accent-ink transition-colors"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>Vender / Apartar</span>
                                </button>
                              ) : sale ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectCustomer(sale.customer_id)
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-display font-bold uppercase tracking-wider tabular-nums-data ${
                                    sale.collection_status === 'atrasado'
                                      ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                                      : sale.collection_status === 'pagado'
                                        ? 'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text'
                                        : 'bg-bg-primary border-border-subtle text-text-secondary'
                                  }`}
                                >
                                  {sale.collection_status === 'pagado'
                                    ? 'Pagado 100%'
                                    : sale.collection_status === 'atrasado'
                                      ? `Atrasado · ${formatShortDate(sale.next_due_date)}`
                                      : `Cobro · ${formatShortDate(sale.next_due_date)}`}
                                </button>
                              ) : null}

                              <button
                                type="button"
                                onClick={() => onEditUnit(unit)}
                                aria-label="Editar prenda"
                                title="Editar prenda"
                                className="p-2 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-accent-sand hover:border-accent-sand/40 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {unit.status === 'disponible' && (
                                confirmDeleteUnitId === unit.id ? (
                                  <button
                                    type="button"
                                    disabled={deletingUnitId === unit.id}
                                    onClick={async () => {
                                      setDeletingUnitId(unit.id);
                                      try {
                                        await onDeleteUnit(unit.id);
                                        setConfirmDeleteUnitId(null);
                                      } finally {
                                        setDeletingUnitId(null);
                                      }
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-status-agotado text-white text-[10px] font-display font-bold uppercase disabled:opacity-50"
                                  >
                                    {deletingUnitId === unit.id
                                      ? '...'
                                      : 'Confirmar'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteUnitId(unit.id)
                                    }
                                    aria-label="Eliminar prenda"
                                    title="Eliminar prenda"
                                    className="p-2 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-status-agotado-text hover:border-status-agotado/40 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
