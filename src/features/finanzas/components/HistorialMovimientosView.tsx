import {
  CheckCircle2,
  Columns3,
  List,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBs, formatShortDate, formatUsd } from '../domain/calculations';
import type {
  InventoryUnit,
  PaymentMethod,
  PaymentRecord,
  SalesLedgerRow,
  UnitStatus,
} from '../domain/types';

interface HistorialMovimientosViewProps {
  units: InventoryUnit[];
  ledger: SalesLedgerRow[];
  payments: PaymentRecord[];
  loading: boolean;
}

type ViewMode = 'lista' | 'kanban';

const METHOD_LABELS: Record<PaymentMethod, string> = {
  pago_movil: 'Pago Móvil',
  binance: 'Binance',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
};

const KANBAN_COLUMNS: Array<{
  status: UnitStatus;
  title: string;
  accentClass: string;
}> = [
  {
    status: 'disponible',
    title: 'Disponible',
    accentClass: 'text-status-inmediata-text border-status-inmediata/40',
  },
  {
    status: 'apartada',
    title: 'Apartada',
    accentClass: 'text-accent-sand border-accent-sand/40',
  },
  {
    status: 'en_cuotas',
    title: 'En cuotas',
    accentClass: 'text-accent-sand border-accent-sand/40',
  },
  {
    status: 'pagada',
    title: 'Pagado',
    accentClass: 'text-text-primary border-border-subtle',
  },
];

export function HistorialMovimientosView({
  units,
  ledger,
  payments,
  loading,
}: HistorialMovimientosViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('lista');
  const [mobileKanbanCol, setMobileKanbanCol] =
    useState<UnitStatus>('en_cuotas');

  const ledgerBySaleId = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const row of ledger) {
      map.set(row.sale_id, row);
    }
    return map;
  }, [ledger]);

  const ledgerByUnitId = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const row of ledger) {
      map.set(row.unit_id, row);
    }
    return map;
  }, [ledger]);

  const paidSales = useMemo(
    () =>
      ledger.filter(
        (r) => r.collection_status === 'pagado' || r.pending_bcv <= 0
      ),
    [ledger]
  );

  const totalRealizedProfit = useMemo(
    () =>
      Math.round(
        (paidSales.reduce((acc, r) => acc + r.net_profit_bcv, 0) +
          Number.EPSILON) *
          100
      ) / 100,
    [paidSales]
  );

  const unitsByStatus = useMemo(() => {
    const grouped: Record<UnitStatus, InventoryUnit[]> = {
      disponible: [],
      apartada: [],
      en_cuotas: [],
      pagada: [],
    };
    for (const unit of units) {
      grouped[unit.status].push(unit);
    }
    return grouped;
  }, [units]);

  return (
    <div className="space-y-4">
      {/* Selector Lista / Kanban */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
            Historial Pagado y Movimientos
          </h2>
          <p className="text-[11px] text-text-secondary">
            Ventas liquidadas, libro de abonos y tablero visual por estado
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-[#141414]/92 border border-[#262626]/90 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('lista')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider transition-colors ${
              viewMode === 'lista'
                ? 'bg-accent-sand text-accent-ink'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Historial</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider transition-colors ${
              viewMode === 'kanban'
                ? 'bg-accent-sand text-accent-ink'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" />
            <span>Tablero</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-2xl bg-[#141414]/92 border border-[#262626]/90 animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="space-y-4">
          {/* Selector de columna compacto en móvil */}
          <div className="grid grid-cols-4 gap-1.5 lg:hidden">
            {KANBAN_COLUMNS.map((col) => {
              const active = mobileKanbanCol === col.status;
              const count = unitsByStatus[col.status].length;
              return (
                <button
                  key={col.status}
                  type="button"
                  onClick={() => setMobileKanbanCol(col.status)}
                  className={`px-2 py-2 rounded-xl text-[10px] font-display font-bold uppercase tracking-wider border text-center transition-colors tabular-nums-data ${
                    active
                      ? 'bg-accent-sand text-accent-ink border-accent-sand'
                      : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90'
                  }`}
                >
                  <span className="block truncate">{col.title}</span>
                  <span className="text-[11px] font-extrabold">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Tablero Kanban: 1 columna activa en móvil, 4 columnas en desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
            {KANBAN_COLUMNS.map((col) => {
              const colUnits = unitsByStatus[col.status];
              const isHiddenOnMobile = col.status !== mobileKanbanCol;

              return (
                <section
                  key={col.status}
                  className={`${
                    isHiddenOnMobile ? 'hidden lg:flex' : 'flex'
                  } flex-col rounded-2xl bg-[#141414]/92 border border-[#262626]/90 overflow-hidden max-h-[600px]`}
                >
                  <header
                    className={`px-3.5 py-3 border-b border-border-subtle flex items-center justify-between ${col.accentClass}`}
                  >
                    <h3 className="font-display font-extrabold text-xs uppercase tracking-wider">
                      {col.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-bg-primary border border-border-subtle text-[10px] font-bold tabular-nums-data">
                      {colUnits.length}
                    </span>
                  </header>

                  <div className="p-2.5 space-y-2 overflow-y-auto">
                    {colUnits.length === 0 ? (
                      <p className="py-6 text-center text-[11px] text-text-secondary">
                        Sin prendas
                      </p>
                    ) : (
                      colUnits.map((u) => {
                        const sale = ledgerByUnitId.get(u.id);
                        return (
                          <div
                            key={u.id}
                            className="p-2.5 rounded-xl bg-bg-primary/80 border border-border-subtle space-y-1"
                          >
                            <p className="font-display font-bold text-xs text-text-primary leading-snug">
                              {u.model_name}
                            </p>
                            <div className="flex items-center justify-between text-[10px] text-text-secondary tabular-nums-data">
                              <span>
                                Talla {u.size}
                                {u.color ? ` · ${u.color}` : ''}
                              </span>
                              <span className="font-bold text-text-primary">
                                ${u.list_price_bcv.toFixed(2)}
                              </span>
                            </div>
                            {sale && (
                              <div className="pt-1 border-t border-border-subtle/60 flex items-center justify-between text-[10px] tabular-nums-data">
                                <span className="text-text-secondary truncate max-w-[120px]">
                                  {sale.customer_name}
                                </span>
                                {sale.pending_bcv > 0 ? (
                                  <span className="font-bold text-accent-sand">
                                    Debe ${sale.pending_bcv.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="font-bold text-status-inmediata-text">
                                    +${sale.net_profit_bcv.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Ventas Cerradas (2/3 en desktop) */}
          <section className="xl:col-span-2 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-status-inmediata-text" />
                <div>
                  <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-text-primary">
                    Ventas Cerradas ({paidSales.length})
                  </h3>
                  <p className="text-[11px] text-text-secondary">
                    Prendas pagadas al 100% y ganancia neta real
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-status-inmediata-bg border border-status-inmediata/35 text-xs tabular-nums-data">
                <TrendingUp className="w-3.5 h-3.5 text-status-inmediata-text" />
                <span className="text-text-secondary">Ganancia:</span>
                <strong className="text-status-inmediata-text font-extrabold">
                  {formatUsd(totalRealizedProfit)}
                </strong>
              </div>
            </div>

            {paidSales.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-secondary">
                Aún no hay ventas pagadas al 100%.
              </p>
            ) : (
              <>
                {/* Cards móviles */}
                <div className="divide-y divide-border-subtle/70 md:hidden">
                  {paidSales.map((row) => (
                    <div key={row.sale_id} className="p-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-text-primary truncate">
                            {row.model_name}
                          </p>
                          <p className="text-[11px] text-text-secondary">
                            {row.customer_name} · Lote #{row.batch_number}
                          </p>
                        </div>
                        <span className="font-display font-extrabold text-xs text-status-inmediata-text shrink-0 tabular-nums-data">
                          +${row.net_profit_bcv.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-text-secondary tabular-nums-data">
                        <span>Costo: ${row.unit_cost_bcv.toFixed(2)}</span>
                        <span>Venta: ${row.total_price_bcv.toFixed(2)}</span>
                        <span>
                          Últ. abono: {formatShortDate(row.last_payment_date)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tabla desktop */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border-subtle text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                        <th className="py-2.5 px-4">Prenda</th>
                        <th className="py-2.5 px-3">Cliente</th>
                        <th className="py-2.5 px-2 text-center">Lote</th>
                        <th className="py-2.5 px-3 text-right">Costo</th>
                        <th className="py-2.5 px-3 text-right">Venta</th>
                        <th className="py-2.5 px-4 text-right">Ganancia Neta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle/70 text-xs">
                      {paidSales.map((row) => (
                        <tr
                          key={row.sale_id}
                          className="hover:bg-bg-elevated/30 transition-colors"
                        >
                          <td className="py-2.5 px-4 max-w-[220px]">
                            <p className="font-medium text-text-primary truncate">
                              {row.model_name}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-text-secondary">
                            {row.customer_name}
                          </td>
                          <td className="py-2.5 px-2 text-center tabular-nums-data text-text-secondary">
                            #{row.batch_number}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums-data text-text-secondary">
                            ${row.unit_cost_bcv.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums-data text-text-primary">
                            ${row.total_price_bcv.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums-data font-bold text-status-inmediata-text">
                            +${row.net_profit_bcv.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Feed cronológico de abonos recibidos (1/3 en desktop) */}
          <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 border-b border-border-subtle flex items-center gap-2">
              <Receipt className="w-4 h-4 text-accent-sand" />
              <div>
                <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-text-primary">
                  Últimos Pagos Recibidos
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Registro inmutable append-only ({payments.length})
                </p>
              </div>
            </div>

            {payments.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-secondary">
                No hay abonos registrados todavía.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle/70 max-h-[540px] overflow-y-auto">
                {payments.map((pay) => {
                  const sale = ledgerBySaleId.get(pay.sale_id);
                  return (
                    <div key={pay.id} className="p-3.5 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-text-primary truncate">
                            {sale?.customer_name ?? 'Cliente'}
                          </p>
                          <p className="text-[11px] text-text-secondary truncate">
                            {sale?.model_name ?? 'Venta registrada'}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums-data">
                          <span className="font-display font-extrabold text-xs text-status-inmediata-text">
                            +${pay.amount_bcv.toFixed(2)}
                          </span>
                          {pay.amount_bs > 0 && (
                            <p className="text-[10px] text-text-secondary">
                              {formatBs(pay.amount_bs)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-text-secondary tabular-nums-data">
                        <span>
                          {formatShortDate(pay.payment_date)} ·{' '}
                          {METHOD_LABELS[pay.method] ?? pay.method}
                        </span>
                        {pay.notes && (
                          <span className="truncate max-w-[160px] italic">
                            {pay.notes}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
