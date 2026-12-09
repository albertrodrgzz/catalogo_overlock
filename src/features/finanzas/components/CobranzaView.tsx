import {
  ChevronRight,
  DollarSign,
  Layers,
  MessageCircle,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCollectionWhatsappUrl,
  buildCustomerConsolidatedWhatsappUrl,
  formatBs,
  formatShortDate,
  formatUsd,
  normalizeSearchText,
} from '../domain/calculations';
import type {
  Customer,
  CustomerRiskSummary,
  SalesLedgerRow,
} from '../domain/types';

export type CobranzaFilter = 'all' | 'vencidos' | 'quincena' | 'pagados';
type CobranzaViewMode = 'por_cliente' | 'por_prenda';

interface CobranzaViewProps {
  customers: Customer[];
  customerRisks: CustomerRiskSummary[];
  ledger: SalesLedgerRow[];
  dailyBcvRate: number;
  loading: boolean;
  filter: CobranzaFilter;
  onFilterChange: (next: CobranzaFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (next: string) => void;
  onlyActiveDebt: boolean;
  onOnlyActiveDebtChange: (next: boolean) => void;
  onSelectCustomer: (customerId: string) => void;
  onQuickPayment: (sale: SalesLedgerRow) => void;
}

interface GroupedCustomerCardData {
  customerId: string;
  customerName: string;
  customerPhone: string;
  unitsCount: number;
  openUnitsCount: number;
  overdueUnitsCount: number;
  totalDebtBcv: number;
  sharePct: number;
  hasOverdue: boolean;
  nearestDueDate: string | null;
  urgentOpenSale: SalesLedgerRow | null;
  openSales: SalesLedgerRow[];
}

export function CobranzaView({
  customers,
  customerRisks,
  ledger,
  dailyBcvRate,
  loading,
  filter,
  onFilterChange,
  searchQuery,
  onSearchQueryChange,
  onlyActiveDebt,
  onOnlyActiveDebtChange,
  onSelectCustomer,
  onQuickPayment,
}: CobranzaViewProps) {
  const [viewMode, setViewMode] = useState<CobranzaViewMode>('por_cliente');

  const riskByCustomerId = useMemo(() => {
    const map = new Map<string, CustomerRiskSummary>();
    for (const r of customerRisks) {
      map.set(r.customerId, r);
    }
    return map;
  }, [customerRisks]);

  const filterCounts = useMemo(() => {
    let vencidos = 0;
    let quincena = 0;
    let pagados = 0;
    for (const row of ledger) {
      if (row.collection_status === 'pagado' || row.pending_bcv <= 0) {
        pagados += 1;
      } else if (row.collection_status === 'atrasado') {
        vencidos += 1;
      } else {
        quincena += 1;
      }
    }
    return {
      all: ledger.length,
      vencidos,
      quincena,
      pagados,
    };
  }, [ledger]);

  const filteredLedger = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return ledger
      .filter((row) => {
        const isPaid =
          row.collection_status === 'pagado' || row.pending_bcv <= 0;
        if (onlyActiveDebt && isPaid) {
          return false;
        }
        if (filter === 'vencidos' && (isPaid || row.collection_status !== 'atrasado')) {
          return false;
        }
        if (filter === 'quincena' && (isPaid || row.collection_status !== 'a_tiempo')) {
          return false;
        }
        if (filter === 'pagados' && !isPaid) {
          return false;
        }

        if (q) {
          const target = normalizeSearchText(
            `${row.customer_name} ${row.model_name} ${row.batch_number}`
          );
          if (!target.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rank = (r: SalesLedgerRow) =>
          r.collection_status === 'atrasado' && r.pending_bcv > 0
            ? 0
            : r.pending_bcv > 0
              ? 1
              : 2;
        const rA = rank(a);
        const rB = rank(b);
        if (rA !== rB) return rA - rB;
        const dA = a.next_due_date ?? '9999-12-31';
        const dB = b.next_due_date ?? '9999-12-31';
        if (dA !== dB) return dA.localeCompare(dB);
        return b.pending_bcv - a.pending_bcv;
      });
  }, [ledger, filter, onlyActiveDebt, searchQuery]);

  const groupedCustomers = useMemo<GroupedCustomerCardData[]>(() => {
    const q = normalizeSearchText(searchQuery);
    const map = new Map<string, GroupedCustomerCardData>();

    // Si estamos en "Todos" sin filtro de deuda activa, también incluimos clientes sin ventas aún
    if (filter === 'all' && !onlyActiveDebt) {
      for (const c of customers) {
        if (q && !normalizeSearchText(c.full_name).includes(q)) continue;
        const risk = riskByCustomerId.get(c.id);
        map.set(c.id, {
          customerId: c.id,
          customerName: c.full_name,
          customerPhone: c.phone_whatsapp,
          unitsCount: 0,
          openUnitsCount: 0,
          overdueUnitsCount: 0,
          totalDebtBcv: 0,
          sharePct: risk?.sharePct ?? 0,
          hasOverdue: false,
          nearestDueDate: null,
          urgentOpenSale: null,
          openSales: [],
        });
      }
    }

    for (const row of filteredLedger) {
      let entry = map.get(row.customer_id);
      if (!entry) {
        const risk = riskByCustomerId.get(row.customer_id);
        entry = {
          customerId: row.customer_id,
          customerName: row.customer_name,
          customerPhone: row.customer_phone,
          unitsCount: 0,
          openUnitsCount: 0,
          overdueUnitsCount: 0,
          totalDebtBcv: 0,
          sharePct: risk?.sharePct ?? 0,
          hasOverdue: false,
          nearestDueDate: null,
          urgentOpenSale: null,
          openSales: [],
        };
        map.set(row.customer_id, entry);
      }

      entry.unitsCount += 1;
      const isOpen =
        row.collection_status !== 'pagado' && row.pending_bcv > 0;
      if (isOpen) {
        entry.openUnitsCount += 1;
        entry.totalDebtBcv =
          Math.round(((entry.totalDebtBcv + row.pending_bcv) + Number.EPSILON) * 100) /
          100;
        entry.openSales.push(row);
        if (row.collection_status === 'atrasado') {
          entry.hasOverdue = true;
          entry.overdueUnitsCount += 1;
        }
        if (
          row.next_due_date &&
          (!entry.nearestDueDate || row.next_due_date < entry.nearestDueDate)
        ) {
          entry.nearestDueDate = row.next_due_date;
        }
        if (!entry.urgentOpenSale) {
          entry.urgentOpenSale = row;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.hasOverdue !== b.hasOverdue) return a.hasOverdue ? -1 : 1;
      if (b.totalDebtBcv !== a.totalDebtBcv) {
        return b.totalDebtBcv - a.totalDebtBcv;
      }
      if (b.unitsCount !== a.unitsCount) return b.unitsCount - a.unitsCount;
      return a.customerName.localeCompare(b.customerName);
    });
  }, [customers, filteredLedger, filter, onlyActiveDebt, searchQuery, riskByCustomerId]);

  const summaryLine = useMemo(() => {
    const count = filteredLedger.length;
    const totalAmount =
      filter === 'pagados'
        ? filteredLedger.reduce((acc, r) => acc + r.total_price_bcv, 0)
        : filteredLedger.reduce(
            (acc, r) => acc + Math.max(0, r.pending_bcv),
            0
          );
    const rounded = Math.round((totalAmount + Number.EPSILON) * 100) / 100;
    const labelMap: Record<CobranzaFilter, string> = {
      all: count === 1 ? 'registro' : 'registros',
      vencidos: count === 1 ? 'vencido' : 'vencidos',
      quincena: count === 1 ? 'por vencer' : 'por vencer',
      pagados: count === 1 ? 'pagado' : 'pagados',
    };
    return `${count} ${labelMap[filter]} • ${formatUsd(rounded)} • ${formatBs(
      rounded * dailyBcvRate
    )}`;
  }, [filteredLedger, filter, dailyBcvRate]);

  return (
    <div className="space-y-3.5">
      {/* Cabecera compacta: buscador + toggle vista + 1 fila filtros + mini-resumen */}
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Buscar por cliente, prenda o lote..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#141414] border border-[#262626] text-xs text-text-primary placeholder:text-text-secondary/60 focus:border-accent-sand/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Modo de vista en cobranza"
            className="grid grid-cols-2 p-1 rounded-xl bg-[#141414] border border-[#262626] shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('por_cliente')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors ${
                viewMode === 'por_cliente'
                  ? 'bg-accent-sand text-accent-ink'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Por Cliente</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('por_prenda')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors ${
                viewMode === 'por_prenda'
                  ? 'bg-accent-sand text-accent-ink'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por Prenda</span>
            </button>
          </div>
        </div>

        {/* 1 sola fila horizontal desplazable de filtros rápidos */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
          {(
            [
              { id: 'all', label: 'Todos', count: filterCounts.all },
              { id: 'vencidos', label: 'Vencidos', count: filterCounts.vencidos },
              { id: 'quincena', label: 'Quincena', count: filterCounts.quincena },
              { id: 'pagados', label: 'Pagados', count: filterCounts.pagados },
            ] as const
          ).map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onFilterChange(opt.id);
                  if (onlyActiveDebt) onOnlyActiveDebtChange(false);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors ${
                  active
                    ? opt.id === 'vencidos'
                      ? 'bg-status-agotado-bg text-status-agotado-text border-status-agotado/60'
                      : 'bg-accent-sand text-accent-ink border-accent-sand'
                    : 'bg-[#141414] text-text-secondary border-[#262626] hover:text-text-primary'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tabular-nums tabular-nums-data ${
                    active
                      ? opt.id === 'vencidos'
                        ? 'bg-status-agotado/25 text-status-agotado-text'
                        : 'bg-accent-ink/15 text-accent-ink'
                      : 'bg-bg-primary text-text-secondary'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        {onlyActiveDebt && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-accent-sand/10 border border-accent-sand/30 text-[11px] text-accent-sand">
            <span>Mostrando únicamente clientes con deuda activa</span>
            <button
              type="button"
              onClick={() => onOnlyActiveDebtChange(false)}
              className="inline-flex items-center gap-1 font-display font-bold uppercase text-[10px] hover:underline shrink-0"
            >
              <span>Ver todos</span>
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Mini-resumen de 1 línea */}
        <p className="px-1 text-[11px] font-medium text-text-secondary tabular-nums-data truncate">
          {summaryLine}
        </p>
      </div>

      {/* Listado */}
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl bg-[#141414] border border-[#262626] animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === 'por_cliente' ? (
        groupedCustomers.length === 0 ? (
          <div className="rounded-2xl bg-[#141414] border border-[#262626] p-8 text-center">
            <p className="font-display font-bold text-sm text-text-primary">
              Sin clientes en este filtro
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {groupedCustomers.map((card) => {
              const waUrl = buildCustomerConsolidatedWhatsappUrl({
                customerName: card.customerName,
                customerPhone: card.customerPhone,
                openSales: card.openSales,
                dailyBcvRate,
              });

              const statusBadge = card.hasOverdue
                ? {
                    label: 'Vencido',
                    cls: 'bg-status-agotado-bg border-status-agotado/50 text-status-agotado-text',
                  }
                : card.totalDebtBcv > 0
                  ? {
                      label: 'Al día',
                      cls: 'bg-status-inmediata-bg border-status-inmediata/40 text-status-inmediata-text',
                    }
                  : {
                      label: 'Sin deuda',
                      cls: 'bg-bg-elevated border-border-subtle text-text-secondary',
                    };

              return (
                <article
                  key={card.customerId}
                  onClick={() => onSelectCustomer(card.customerId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCustomer(card.customerId);
                    }
                  }}
                  className={`rounded-2xl p-4 border space-y-3 cursor-pointer active:scale-[0.99] transition-transform ${
                    card.hasOverdue
                      ? 'bg-[#1a1212] border-status-agotado/45'
                      : 'bg-[#141414] border-[#262626] hover:border-accent-sand/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display font-extrabold text-sm text-text-primary truncate">
                          {card.customerName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold uppercase tracking-wider ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                        {card.sharePct > 25 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-status-pedido-bg border border-accent-sand/30 text-[10px] font-display font-bold text-accent-sand tabular-nums-data">
                            {card.sharePct.toFixed(0)}% cartera
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-text-secondary tabular-nums-data">
                        {card.unitsCount}{' '}
                        {card.unitsCount === 1 ? 'prenda' : 'prendas'}
                        {card.nearestDueDate && card.totalDebtBcv > 0
                          ? ` · Próx. ${formatShortDate(card.nearestDueDate)}`
                          : ''}
                      </p>
                    </div>

                    <div className="text-right shrink-0 tabular-nums-data flex items-start gap-1">
                      <div>
                        <p className="font-display font-extrabold text-sm text-text-primary">
                          {formatUsd(card.totalDebtBcv)}
                        </p>
                        <p className="text-[10px] text-text-secondary">
                          {formatBs(card.totalDebtBcv * dailyBcvRate)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-text-secondary mt-0.5" />
                    </div>
                  </div>

                  {/* Dos botones rápidos */}
                  <div
                    className="grid grid-cols-2 gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (card.urgentOpenSale) {
                          onQuickPayment(card.urgentOpenSale);
                        } else {
                          onSelectCustomer(card.customerId);
                        }
                      }}
                      disabled={!card.urgentOpenSale}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-accent-sand text-accent-ink text-[11px] font-display font-extrabold uppercase tracking-wider disabled:opacity-35 transition-opacity"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>+ Abono</span>
                    </button>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-status-inmediata-bg border border-status-inmediata/40 text-[11px] font-display font-bold uppercase tracking-wider text-status-inmediata-text hover:opacity-90 transition-opacity"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredLedger.length === 0 ? (
        <div className="rounded-2xl bg-[#141414] border border-[#262626] p-8 text-center">
          <p className="font-display font-bold text-sm text-text-primary">
            Sin prendas en este filtro
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredLedger.map((row) => {
            const isPaid =
              row.collection_status === 'pagado' || row.pending_bcv <= 0;
            const isOverdue =
              !isPaid && row.collection_status === 'atrasado';
            const isSinglePayment =
              row.payment_mode === 'pago_unico' ||
              row.payment_mode === 'contado';

            const waUrl = buildCollectionWhatsappUrl({
              customerName: row.customer_name,
              customerPhone: row.customer_phone,
              modelName: row.model_name,
              pendingBcv: Math.max(0, row.pending_bcv),
              dailyBcvRate,
            });

            return (
              <article
                key={row.sale_id}
                onClick={() => onSelectCustomer(row.customer_id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCustomer(row.customer_id);
                  }
                }}
                className={`rounded-2xl p-4 border space-y-3 cursor-pointer active:scale-[0.99] transition-transform ${
                  isOverdue
                    ? 'bg-[#1a1212] border-status-agotado/45'
                    : 'bg-[#141414] border-[#262626] hover:border-accent-sand/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display font-extrabold text-sm text-text-primary truncate">
                        {row.customer_name}
                      </h3>
                      {isPaid ? (
                        <span className="px-1.5 py-0.5 rounded bg-status-inmediata-bg border border-status-inmediata/35 text-[9px] font-display font-bold uppercase text-status-inmediata-text">
                          Pagado
                        </span>
                      ) : row.payment_mode === 'pago_unico' ? (
                        <span className="px-1.5 py-0.5 rounded bg-status-pedido-bg border border-accent-sand/30 text-[9px] font-display font-bold uppercase text-accent-sand">
                          Pago Único
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-text-secondary truncate">
                      {row.model_name} · Lote #{row.batch_number}
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold uppercase tracking-wider shrink-0 tabular-nums-data ${
                      isOverdue
                        ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                        : 'bg-bg-primary border-border-subtle text-text-secondary'
                    }`}
                  >
                    {isPaid ? 'Liquidado' : formatShortDate(row.next_due_date)}
                  </span>
                </div>

                {/* Sin redundancia: Pago único muestra solo Pendiente; Cuotas muestra Pendiente + Próx. Cuota */}
                <div
                  className={`grid gap-2 p-2.5 rounded-xl bg-bg-primary border border-border-subtle text-center tabular-nums-data ${
                    isPaid || isSinglePayment ? 'grid-cols-3' : 'grid-cols-4'
                  }`}
                >
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Precio
                    </span>
                    <span className="text-xs font-bold text-text-primary">
                      ${row.total_price_bcv.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Abonado
                    </span>
                    <span className="text-xs font-bold text-status-inmediata-text">
                      ${row.total_paid_bcv.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Pendiente
                    </span>
                    <span className="text-xs font-extrabold text-text-primary">
                      ${Math.max(0, row.pending_bcv).toFixed(2)}
                    </span>
                  </div>
                  {!isPaid && !isSinglePayment && (
                    <div>
                      <span className="block text-[9px] uppercase tracking-wider text-accent-sand">
                        Próx. Cuota
                      </span>
                      <span className="text-xs font-extrabold text-accent-sand">
                        ${row.amount_due_next.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                {!isPaid && (
                  <div
                    className="grid grid-cols-2 gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onQuickPayment(row)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-accent-sand text-accent-ink text-[11px] font-display font-extrabold uppercase tracking-wider"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>+ Abono</span>
                    </button>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-status-inmediata-bg border border-status-inmediata/40 text-[11px] font-display font-bold uppercase tracking-wider text-status-inmediata-text"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
