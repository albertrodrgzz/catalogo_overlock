import {
  ChevronDown,
  ChevronUp,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatBs,
  formatShortDate,
  formatUnitSubtitleParts,
  formatUsd,
  normalizeSearchText,
} from '../domain/calculations';
import type {
  Batch,
  CatalogProductSummary,
  InventoryUnit,
  SalesLedgerRow,
  UnitStatus,
} from '../domain/types';

type UnitStatusFilter = 'disponible' | 'en_calle' | 'pagada' | 'all';

interface LotesStockViewProps {
  batches: Batch[];
  units: InventoryUnit[];
  ledger: SalesLedgerRow[];
  catalogProducts: CatalogProductSummary[];
  loading: boolean;
  onOpenNewBatch: () => void;
  onOpenQuickSale: () => void;
  onOpenNewUnit: (batch: Batch) => void;
  onOpenRegisterSale: (unit: InventoryUnit) => void;
  onEditUnit: (unit: InventoryUnit) => void;
  onDeleteUnit: (unitId: string) => Promise<void>;
  onSelectCustomer: (customerId: string) => void;
}

const STATUS_FILTERS: Array<{ value: UnitStatusFilter; label: string }> = [
  { value: 'disponible', label: 'Disp.' },
  { value: 'en_calle', label: 'En calle' },
  { value: 'pagada', label: 'Pagadas' },
  { value: 'all', label: 'Todas' },
];

const STATUS_INDICATOR: Record<
  UnitStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  disponible: {
    label: 'Disp.',
    dotClass: 'bg-status-inmediata-text',
    badgeClass:
      'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text',
  },
  apartada: {
    label: 'Apart.',
    dotClass: 'bg-accent-sand',
    badgeClass:
      'bg-status-pedido-bg border-accent-sand/35 text-accent-sand',
  },
  en_cuotas: {
    label: 'Cuotas',
    dotClass: 'bg-accent-sand',
    badgeClass:
      'bg-status-pedido-bg border-accent-sand/35 text-accent-sand',
  },
  pagada: {
    label: 'Pagada',
    dotClass: 'bg-text-secondary/60',
    badgeClass: 'bg-bg-elevated border-border-subtle text-text-secondary',
  },
};

export function LotesStockView({
  batches,
  units,
  ledger,
  catalogProducts,
  loading,
  onOpenNewBatch,
  onOpenQuickSale,
  onOpenNewUnit,
  onOpenRegisterSale,
  onEditUnit,
  onDeleteUnit,
  onSelectCustomer,
}: LotesStockViewProps) {
  const [statusFilter, setStatusFilter] =
    useState<UnitStatusFilter>('disponible');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedBatches, setCollapsedBatches] = useState<
    Record<string, boolean>
  >({});
  const [expandedCostsByBatch, setExpandedCostsByBatch] = useState<
    Record<string, boolean>
  >({});
  const [openMenuUnitId, setOpenMenuUnitId] = useState<string | null>(null);
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(
    null
  );
  const [deletingUnitId, setDeletingUnitId] = useState<string | null>(null);
  const activeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuUnitId) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        activeMenuRef.current &&
        !activeMenuRef.current.contains(event.target as Node)
      ) {
        setOpenMenuUnitId(null);
        setConfirmDeleteUnitId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuUnitId(null);
        setConfirmDeleteUnitId(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuUnitId]);

  const ledgerByUnitId = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const row of ledger) {
      map.set(row.unit_id, row);
    }
    return map;
  }, [ledger]);

  const batchById = useMemo(() => {
    const map = new Map<string, Batch>();
    for (const batch of batches) {
      map.set(batch.id, batch);
    }
    return map;
  }, [batches]);

  const productById = useMemo(() => {
    const map = new Map<string, CatalogProductSummary>();
    for (const prod of catalogProducts) {
      map.set(prod.id, prod);
    }
    return map;
  }, [catalogProducts]);

  const statusCounts = useMemo(() => {
    const counts: Record<UnitStatusFilter, number> = {
      disponible: 0,
      en_calle: 0,
      pagada: 0,
      all: units.length,
    };
    for (const unit of units) {
      if (unit.status === 'disponible') {
        counts.disponible += 1;
      } else if (unit.status === 'apartada' || unit.status === 'en_cuotas') {
        counts.en_calle += 1;
      } else if (unit.status === 'pagada') {
        counts.pagada += 1;
      }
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
    const q = normalizeSearchText(searchQuery);
    const map = new Map<string, InventoryUnit[]>();

    for (const unit of units) {
      if (batchFilter !== 'all' && unit.batch_id !== batchFilter) {
        continue;
      }
      if (statusFilter === 'disponible' && unit.status !== 'disponible') {
        continue;
      }
      if (
        statusFilter === 'en_calle' &&
        unit.status !== 'apartada' &&
        unit.status !== 'en_cuotas'
      ) {
        continue;
      }
      if (statusFilter === 'pagada' && unit.status !== 'pagada') {
        continue;
      }
      if (q) {
        const sale = ledgerByUnitId.get(unit.id);
        const batch = batchById.get(unit.batch_id);
        const prod = unit.product_id
          ? productById.get(unit.product_id)
          : undefined;
        const searchable = normalizeSearchText(
          `${unit.model_name} ${unit.color} ${unit.size} ${sale?.customer_name ?? ''} ${
            batch ? `lote #${batch.batch_number} ${batch.batch_number} ${batch.supplier_name}` : ''
          } ${prod?.sku ?? ''}`
        );
        if (!searchable.includes(q)) {
          continue;
        }
      }
      const list = map.get(unit.batch_id) ?? [];
      list.push(unit);
      map.set(unit.batch_id, list);
    }
    return map;
  }, [
    units,
    batchFilter,
    statusFilter,
    searchQuery,
    ledgerByUnitId,
    batchById,
    productById,
  ]);

  const visibleBatches = useMemo(() => {
    const hasSearch = searchQuery.trim().length > 0;
    return batches.filter((batch) => {
      if (batchFilter !== 'all' && batch.id !== batchFilter) {
        return false;
      }
      const batchCounts = availableCountByBatch.get(batch.id) ?? {
        available: 0,
        total: 0,
      };
      const batchFilteredUnits = filteredUnitsByBatch.get(batch.id) ?? [];
      // Permite ver lotes recién creados sin prendas cuando no hay búsqueda de texto
      if (batchCounts.total === 0 && !hasSearch) {
        return true;
      }
      if ((statusFilter !== 'all' || hasSearch) && batchFilteredUnits.length === 0) {
        return false;
      }
      return true;
    });
  }, [
    batches,
    batchFilter,
    availableCountByBatch,
    filteredUnitsByBatch,
    statusFilter,
    searchQuery,
  ]);

  const toggleBatch = (batchId: string) => {
    setCollapsedBatches((prev) => ({ ...prev, [batchId]: !prev[batchId] }));
  };

  const toggleBatchCosts = (batchId: string) => {
    setExpandedCostsByBatch((prev) => ({ ...prev, [batchId]: !prev[batchId] }));
  };

  return (
    <div className="space-y-4">
      {/* Controles superiores compactos (máx. 2 filas) */}
      <div className="space-y-2">
        {/* Fila 1: Barra segmentada limpia de 1 sola línea */}
        <div
          role="group"
          aria-label="Filtrar inventario por estado"
          className="grid grid-cols-4 w-full gap-1 p-1 rounded-2xl bg-[#141414] border border-[#262626]"
        >
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`inline-flex items-center justify-center gap-1 px-1 py-2 rounded-xl text-[11px] font-display font-bold tracking-tight whitespace-nowrap min-w-0 transition-colors ${
                  active
                    ? 'bg-accent-sand text-accent-ink'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`text-[10px] tabular-nums-data ${
                    active ? 'opacity-80' : 'opacity-65'
                  }`}
                >
                  {statusCounts[opt.value]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Fila 2: Buscador + selector de Lote + acciones (+ Lote / + Venta) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Buscar prenda, talla o lote..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-8 pr-7 rounded-xl bg-[#141414] border border-[#262626] text-xs text-text-primary placeholder:text-text-secondary/60 focus:border-accent-sand/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrar por lote"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="h-9 px-2 rounded-xl bg-[#141414] border border-[#262626] text-[11px] font-display font-bold text-text-primary focus:border-accent-sand/60 focus:outline-none shrink-0 max-w-[100px] sm:max-w-[140px]"
          >
            <option value="all">Lotes</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                Lote #{b.batch_number}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0">
            <button
              type="button"
              onClick={onOpenNewBatch}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 h-9 px-3 rounded-xl bg-[#141414] border border-[#262626] text-text-primary text-[11px] font-display font-extrabold uppercase tracking-wider hover:border-accent-sand/50 transition-colors shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-accent-sand" />
              <span>Lote</span>
            </button>

            <button
              type="button"
              onClick={onOpenQuickSale}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 h-9 px-3 rounded-xl bg-accent-sand text-accent-ink text-[11px] font-display font-extrabold uppercase tracking-wider hover:opacity-90 transition-opacity shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Venta</span>
            </button>
          </div>
        </div>
      </div>

      {/* Listado agrupado por Lote */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 rounded-2xl bg-[#141414] border border-[#262626] animate-pulse"
            />
          ))}
        </div>
      ) : batches.length === 0 ? (
        <div className="rounded-2xl bg-[#141414] border border-[#262626] p-8 text-center space-y-3">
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
      ) : visibleBatches.length === 0 ? (
        <div className="rounded-2xl bg-[#141414] border border-[#262626] p-6 text-center space-y-2.5">
          <p className="text-xs text-text-secondary">
            No hay prendas que coincidan con los filtros actuales.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setBatchFilter('all');
              setSearchQuery('');
            }}
            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-bg-primary border border-border-subtle text-[11px] font-display font-bold uppercase tracking-wider text-accent-sand hover:border-accent-sand/50 transition-colors"
          >
            Ver todas las prendas
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleBatches.map((batch) => {
            const batchCounts = availableCountByBatch.get(batch.id) ?? {
              available: 0,
              total: 0,
            };
            const batchFilteredUnits = filteredUnitsByBatch.get(batch.id) ?? [];
            const availableInBatch = batchCounts.available;
            const totalInBatch = batchCounts.total || batch.total_units;
            const isCollapsed = Boolean(collapsedBatches[batch.id]);
            const showCosts = Boolean(expandedCostsByBatch[batch.id]);

            return (
              <section
                key={batch.id}
                className="rounded-2xl bg-[#141414] border border-[#262626] overflow-visible"
              >
                {/* Cabecera de 2 niveles del Lote */}
                <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-border-subtle space-y-2">
                  {/* Nivel 1: Lote #X + nombre completo + chevron */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-accent-sand text-accent-ink font-display font-extrabold text-[11px] uppercase tracking-wider shrink-0">
                        Lote #{batch.batch_number}
                      </span>
                      <h3 className="font-display font-bold text-xs sm:text-sm text-text-primary leading-snug">
                        {batch.supplier_name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleBatch(batch.id)}
                      aria-label={
                        isCollapsed ? 'Expandir lote' : 'Colapsar lote'
                      }
                      className="p-1.5 rounded-lg bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary transition-colors shrink-0"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Nivel 2: Fecha + resumen stock/costo + Ver costos + botón + Prenda */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-secondary tabular-nums tabular-nums-data min-w-0">
                      <span>{formatShortDate(batch.purchase_date)}</span>
                      <span>·</span>
                      <span>
                        <strong className="text-status-inmediata-text">
                          {availableInBatch}
                        </strong>
                        /{totalInBatch} disp.
                      </span>
                      <span>·</span>
                      <span>
                        Costo{' '}
                        <strong className="text-accent-sand">
                          {formatUsd(batch.unit_cost_bcv)}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleBatchCosts(batch.id)}
                        className="text-[11px] font-medium text-text-secondary hover:text-accent-sand underline decoration-border-subtle underline-offset-2 transition-colors"
                      >
                        {showCosts ? 'Ocultar' : 'Ver costos'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenNewUnit(batch)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-bg-primary border border-border-subtle text-[11px] font-display font-bold text-text-primary hover:border-accent-sand/50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3 h-3 text-accent-sand" />
                      <span>Prenda</span>
                    </button>
                  </div>

                  {showCosts && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-text-secondary tabular-nums-data">
                      <span>
                        Invertido:{' '}
                        <strong className="text-text-primary">
                          ${batch.total_usdt.toFixed(2)} USDT
                        </strong>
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
                    </div>
                  )}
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
                        const statusInfo = STATUS_INDICATOR[unit.status];
                        const sale = ledgerByUnitId.get(unit.id);
                        const { subtitleExtra } = formatUnitSubtitleParts(
                          unit.model_name,
                          unit.size,
                          unit.color
                        );
                        const isMenuOpen = openMenuUnitId === unit.id;

                        return (
                          <div
                            key={unit.id}
                            className="px-3.5 py-3 sm:px-5 hover:bg-bg-elevated/35 transition-colors"
                          >
                            {/* Línea 1: Estado + Nombre de prenda + Precio Lista */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    title={statusInfo.label}
                                    className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotClass}`}
                                  />
                                  <p className="font-display font-bold text-xs sm:text-sm text-text-primary truncate">
                                    {unit.model_name}
                                  </p>
                                  {statusFilter !== 'disponible' && (
                                    <span
                                      className={`px-1.5 py-0.2 rounded border text-[9px] font-display font-bold uppercase tracking-wider shrink-0 ${statusInfo.badgeClass}`}
                                    >
                                      {statusInfo.label}
                                    </span>
                                  )}
                                </div>
                                {subtitleExtra && (
                                  <p className="mt-0.5 pl-4 text-[11px] text-text-secondary truncate">
                                    {subtitleExtra}
                                  </p>
                                )}
                              </div>

                              <span className="font-display font-bold text-xs sm:text-sm text-text-primary tabular-nums-data shrink-0">
                                ${unit.list_price_bcv.toFixed(2)}
                              </span>
                            </div>

                            {/* Línea 2: Costo a la izquierda + acciones compactas a la derecha */}
                            <div className="mt-2 pl-4 flex items-center justify-between gap-2">
                              <div className="min-w-0 flex items-center gap-1.5 text-[11px] text-text-secondary tabular-nums-data truncate">
                                <span>Costo ${unit.unit_cost_bcv.toFixed(2)}</span>
                                {sale && (
                                  <span className="truncate">
                                    · {sale.customer_name}
                                    {sale.pending_bcv > 0 && (
                                      <span
                                        className={
                                          sale.collection_status === 'atrasado'
                                            ? ' text-status-agotado-text font-semibold'
                                            : ' text-accent-sand'
                                        }
                                      >
                                        {' '}
                                        (Debe ${sale.pending_bcv.toFixed(2)})
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {unit.status === 'disponible' ? (
                                  <button
                                    type="button"
                                    onClick={() => onOpenRegisterSale(unit)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-sand/15 border border-accent-sand/40 text-[11px] font-display font-bold text-accent-sand hover:bg-accent-sand hover:text-accent-ink transition-colors"
                                  >
                                    <ShoppingBag className="w-3 h-3" />
                                    <span>Vender</span>
                                  </button>
                                ) : sale ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectCustomer(sale.customer_id)
                                    }
                                    className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-display font-bold transition-colors ${
                                      sale.collection_status === 'atrasado'
                                        ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                                        : sale.collection_status === 'pagado'
                                          ? 'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text'
                                          : 'bg-bg-primary border-border-subtle text-text-secondary hover:text-text-primary hover:border-accent-sand/40'
                                    }`}
                                  >
                                    <span>Ver cliente</span>
                                  </button>
                                ) : null}

                                <div
                                  ref={isMenuOpen ? activeMenuRef : undefined}
                                  className="relative"
                                >
                                  <button
                                    type="button"
                                    aria-label="Más acciones de prenda"
                                    aria-expanded={isMenuOpen}
                                    onClick={() => {
                                      setConfirmDeleteUnitId(null);
                                      setOpenMenuUnitId((prev) =>
                                        prev === unit.id ? null : unit.id
                                      );
                                    }}
                                    className="p-1.5 rounded-full bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary hover:border-accent-sand/40 transition-colors"
                                  >
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </button>

                                  {isMenuOpen && (
                                    <div className="absolute right-0 bottom-full mb-1.5 w-40 z-30 rounded-xl bg-bg-elevated border border-border-subtle shadow-2xl overflow-hidden divide-y divide-border-subtle/60">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenMenuUnitId(null);
                                          onEditUnit(unit);
                                        }}
                                        className="w-full min-h-[40px] px-3 py-2 flex items-center gap-2 text-left text-xs text-text-primary hover:bg-bg-surface transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5 text-accent-sand" />
                                        <span>Editar</span>
                                      </button>

                                      {unit.status === 'disponible' &&
                                        (confirmDeleteUnitId === unit.id ? (
                                          <button
                                            type="button"
                                            disabled={deletingUnitId === unit.id}
                                            onClick={async () => {
                                              setDeletingUnitId(unit.id);
                                              try {
                                                await onDeleteUnit(unit.id);
                                                setConfirmDeleteUnitId(null);
                                                setOpenMenuUnitId(null);
                                              } finally {
                                                setDeletingUnitId(null);
                                              }
                                            }}
                                            className="w-full min-h-[40px] px-3 py-2 flex items-center gap-2 text-left text-xs font-bold bg-status-agotado text-white disabled:opacity-50"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>
                                              {deletingUnitId === unit.id
                                                ? 'Eliminando...'
                                                : 'Confirmar'}
                                            </span>
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setConfirmDeleteUnitId(unit.id)
                                            }
                                            className="w-full min-h-[40px] px-3 py-2 flex items-center gap-2 text-left text-xs text-status-agotado-text hover:bg-status-agotado-bg transition-colors"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Eliminar</span>
                                          </button>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              </div>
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
