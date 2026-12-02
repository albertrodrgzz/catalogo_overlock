import {
  AlertTriangle,
  CalendarClock,
  Pencil,
  Receipt,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatBs,
  formatShortDate,
  formatUsd,
} from '../domain/calculations';
import type {
  ExecutiveKpis,
  PaymentMethod,
  PaymentRecord,
  SalesLedgerRow,
} from '../domain/types';

interface FinanzasDashboardViewProps {
  kpis: ExecutiveKpis;
  ledger: SalesLedgerRow[];
  payments: PaymentRecord[];
  dailyBcvRate: number;
  onDailyBcvRateChange: (nextRate: number) => void;
  onSelectCustomer: (customerId: string) => void;
  onEditPayment: (payment: PaymentRecord, sale: SalesLedgerRow) => void;
  onDeletePayment: (payment: PaymentRecord, sale: SalesLedgerRow) => Promise<void>;
  loading: boolean;
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  pago_movil: 'Pago Móvil',
  binance: 'Binance',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
};

export function FinanzasDashboardView({
  kpis,
  ledger,
  payments,
  dailyBcvRate,
  onDailyBcvRateChange,
  onSelectCustomer,
  onEditPayment,
  onDeletePayment,
  loading,
}: FinanzasDashboardViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const ledgerBySaleId = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const row of ledger) {
      map.set(row.sale_id, row);
    }
    return map;
  }, [ledger]);

  const recentPayments = useMemo(() => payments.slice(0, 20), [payments]);

  const handleConfirmDelete = async (
    payment: PaymentRecord,
    sale: SalesLedgerRow
  ) => {
    setDeletingId(payment.id);
    try {
      await onDeletePayment(payment, sale);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra de tasa BCV editable del día */}
      <div className="rounded-2xl bg-[#141414] border border-[#262626] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">
            Referencia Cambiaria BCV del Día
          </p>
          <p className="text-[11px] text-text-secondary">
            Calcula automáticamente el equivalente en Bs. en KPIs y mensajes de WhatsApp.
          </p>
        </div>

        <label className="flex items-center gap-2 self-start sm:self-auto bg-bg-primary border border-border-subtle rounded-xl px-3 py-1.5 focus-within:border-accent-sand/60 transition-colors">
          <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
            Bs / $ BCV
          </span>
          <input
            type="number"
            min="1"
            step="0.01"
            value={dailyBcvRate || ''}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed) && parsed >= 0) {
                onDailyBcvRateChange(parsed);
              }
            }}
            className="w-24 bg-transparent text-right font-display font-extrabold text-sm text-accent-sand tabular-nums-data focus:outline-none"
            aria-label="Tasa BCV del día en bolívares"
          />
        </label>
      </div>

      {/* Alerta automática de concentración > 30% */}
      {!loading && kpis.concentrationAlerts.length > 0 && (
        <section
          role="alert"
          className="rounded-2xl bg-status-pedido-bg border border-accent-sand/40 p-4 flex items-start gap-3"
        >
          <div className="p-2 rounded-xl bg-bg-primary border border-accent-sand/30 text-accent-sand shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="font-display font-extrabold text-xs uppercase tracking-wider text-accent-sand">
              Alerta de Concentración de Cartera (&gt;30%)
            </h2>
            <div className="space-y-1">
              {kpis.concentrationAlerts.map((alert) => (
                <p
                  key={alert.customerId}
                  className="text-xs text-text-primary leading-relaxed"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(alert.customerId)}
                    className="font-semibold underline decoration-accent-sand/50 hover:text-accent-sand transition-colors"
                  >
                    {alert.customerName}
                  </button>{' '}
                  concentra el{' '}
                  <strong className="text-accent-sand tabular-nums-data">
                    {alert.sharePct.toFixed(1)}%
                  </strong>{' '}
                  de la cartera por cobrar ({formatUsd(alert.amountBcv)}).
                </p>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <article className="p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-2">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Cartera por Cobrar
            </span>
            <Wallet className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : formatUsd(kpis.receivablesTotalBcv)}
          </p>
          <div className="flex items-center justify-between gap-2 text-[11px] text-text-secondary tabular-nums-data">
            <span>{loading ? '—' : formatBs(kpis.receivablesTotalBs)}</span>
            <span>{loading ? '—' : `${kpis.openSalesCount} prendas`}</span>
          </div>
        </article>

        <article
          className={`p-4 rounded-2xl border space-y-2 ${
            !loading && kpis.overdueBcv > 0
              ? 'bg-status-agotado-bg border-status-agotado/40'
              : 'bg-[#141414] border-[#262626]'
          }`}
        >
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Saldo Vencido
            </span>
            <Users
              className={`w-4 h-4 ${
                !loading && kpis.overdueBcv > 0
                  ? 'text-status-agotado-text'
                  : 'text-accent-sand'
              }`}
            />
          </div>
          <p
            className={`font-display font-extrabold text-2xl tabular-nums-data ${
              !loading && kpis.overdueBcv > 0
                ? 'text-status-agotado-text'
                : 'text-text-primary'
            }`}
          >
            {loading ? '—' : formatUsd(kpis.overdueBcv)}
          </p>
          <p className="text-[11px] text-text-secondary tabular-nums-data">
            {loading
              ? '—'
              : `${kpis.overdueCustomersCount} ${
                  kpis.overdueCustomersCount === 1 ? 'cliente' : 'clientes'
                } · ${kpis.overdueUnitsCount} prendas`}
          </p>
        </article>

        <article className="p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-2">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Próxima Quincena
            </span>
            <CalendarClock className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : formatUsd(kpis.nextFortnightDueBcv)}
          </p>
          <p className="text-[11px] text-text-secondary tabular-nums-data">
            {loading
              ? '—'
              : `${kpis.nextFortnightUnitsCount} ${
                  kpis.nextFortnightUnitsCount === 1 ? 'cuota' : 'cuotas'
                } en próximos 15 días`}
          </p>
        </article>

        <article className="p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-2">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Ganancia Neta
            </span>
            <TrendingUp className="w-4 h-4 text-status-inmediata-text" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="font-display font-extrabold text-xl text-status-inmediata-text tabular-nums-data">
                {loading ? '—' : formatUsd(kpis.realizedProfitBcv)}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-text-secondary">
                Realizada ({kpis.paidSalesCount} pagadas)
              </p>
            </div>
            <div className="text-right">
              <p className="font-display font-bold text-sm text-accent-sand tabular-nums-data">
                {loading ? '—' : formatUsd(kpis.projectedStockProfitBcv)}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-text-secondary">
                En stock ({kpis.availableUnitsCount})
              </p>
            </div>
          </div>
        </article>
      </div>

      {/* Feed de últimos pagos con acción rápida de editar/eliminar */}
      <section className="rounded-2xl bg-[#141414] border border-[#262626] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border-subtle flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-sm uppercase tracking-wide text-text-primary">
              Últimos Pagos Recibidos
            </h2>
            <p className="text-[11px] text-text-secondary">
              Edición o corrección rápida de abonos registrados ({payments.length})
            </p>
          </div>
          <div className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-accent-sand">
            <Receipt className="w-4 h-4" />
          </div>
        </div>

        {loading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-bg-primary/60 border border-border-subtle animate-pulse"
              />
            ))}
          </div>
        ) : recentPayments.length === 0 ? (
          <p className="p-6 text-center text-xs text-text-secondary">
            Aún no hay pagos registrados.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle/70">
            {recentPayments.map((pay) => {
              const sale = ledgerBySaleId.get(pay.sale_id);
              const isConfirming = confirmDeleteId === pay.id;
              const projectedPending = sale
                ? Number((sale.pending_bcv + pay.amount_bcv).toFixed(2))
                : pay.amount_bcv;

              return (
                <div key={pay.id} className="p-3.5 sm:px-5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {sale ? (
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(sale.customer_id)}
                            className="font-display font-bold text-xs text-text-primary hover:text-accent-sand transition-colors truncate"
                          >
                            {sale.customer_name}
                          </button>
                        ) : (
                          <span className="font-display font-bold text-xs text-text-primary">
                            Cliente
                          </span>
                        )}
                        <span className="text-[11px] text-text-secondary truncate">
                          · {sale?.model_name ?? 'Venta registrada'}
                        </span>
                      </div>

                      <p className="text-[11px] text-text-secondary tabular-nums-data">
                        {formatShortDate(pay.payment_date)} ·{' '}
                        {METHOD_LABELS[pay.method] ?? pay.method}
                        {pay.notes ? ` · ${pay.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right tabular-nums-data">
                        <span className="font-display font-extrabold text-xs text-status-inmediata-text">
                          +${pay.amount_bcv.toFixed(2)} BCV
                        </span>
                        {pay.amount_bs > 0 && (
                          <p className="text-[10px] text-text-secondary">
                            {formatBs(pay.amount_bs)}
                          </p>
                        )}
                      </div>

                      {sale && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditPayment(pay, sale)}
                            aria-label="Editar abono"
                            title="Editar abono"
                            className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-text-secondary hover:text-accent-sand hover:border-accent-sand/40 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId(isConfirming ? null : pay.id)
                            }
                            aria-label="Eliminar abono"
                            title="Eliminar abono"
                            className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-text-secondary hover:text-status-agotado-text hover:border-status-agotado/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {isConfirming && sale && (
                    <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <span className="text-status-agotado-text tabular-nums-data">
                        ¿Eliminar abono de <strong>${pay.amount_bcv.toFixed(2)}</strong>?
                        El nuevo saldo pendiente será{' '}
                        <strong>${projectedPending.toFixed(2)} BCV</strong>.
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg border border-border-subtle text-[11px] font-display font-bold uppercase text-text-secondary"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === pay.id}
                          onClick={() => void handleConfirmDelete(pay, sale)}
                          className="px-2.5 py-1 rounded-lg bg-status-agotado text-white text-[11px] font-display font-bold uppercase disabled:opacity-50"
                        >
                          {deletingId === pay.id ? 'Borrando...' : 'Eliminar'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
