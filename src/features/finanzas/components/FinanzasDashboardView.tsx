import {
  AlertTriangle,
  CalendarClock,
  DollarSign,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatBs,
  formatShortDate,
  formatUsd,
} from '../domain/calculations';
import type { ExecutiveKpis } from '../domain/types';

interface FinanzasDashboardViewProps {
  kpis: ExecutiveKpis;
  dailyBcvRate: number;
  onDailyBcvRateChange: (nextRate: number) => void;
  loading: boolean;
}

export function FinanzasDashboardView({
  kpis,
  dailyBcvRate,
  onDailyBcvRateChange,
  loading,
}: FinanzasDashboardViewProps) {
  return (
    <div className="space-y-5">
      {/* Barra de tasa BCV editable del día */}
      <div className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-display font-bold text-xs uppercase tracking-wider text-text-primary">
            Referencia Cambiaria BCV del Día
          </p>
          <p className="text-[11px] text-text-secondary">
            Se usa para proyectar el equivalente en bolívares de la cartera por cobrar.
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
          <div className="p-2 rounded-xl bg-bg-primary/80 border border-accent-sand/30 text-accent-sand shrink-0">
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
                  <strong className="font-semibold">{alert.customerName}</strong>{' '}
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
        {/* 1. Cartera por Cobrar Total */}
        <article className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-2">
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

        {/* 2. Saldo Vencido / Morosos */}
        <article
          className={`p-4 rounded-2xl backdrop-blur-sm border space-y-2 ${
            !loading && kpis.overdueBcv > 0
              ? 'bg-status-agotado-bg border-status-agotado/40'
              : 'bg-[#141414]/92 border-[#262626]/90'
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

        {/* 3. Cobros Próxima Quincena */}
        <article className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-2">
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

        {/* 4. Ganancia Neta Realizada vs Proyectada */}
        <article className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-2">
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

      {/* Desglose de Deudores Activos */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-sm uppercase tracking-wide text-text-primary">
              Deudores Activos en Cartera
            </h2>
            <p className="text-[11px] text-text-secondary">
              Participación sobre el saldo pendiente total desde v_sales_ledger
            </p>
          </div>
          <div className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-accent-sand">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-bg-primary/60 border border-border-subtle animate-pulse"
              />
            ))}
          </div>
        ) : kpis.debtors.length === 0 ? (
          <p className="py-6 text-center text-xs text-text-secondary">
            No hay saldos pendientes por cobrar en este momento.
          </p>
        ) : (
          <div className="space-y-2">
            {kpis.debtors.map((debtor) => {
              const isHighShare = debtor.sharePct > 30;
              return (
                <div
                  key={debtor.customerId}
                  className="p-3 rounded-xl bg-bg-primary/70 border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-xs text-text-primary">
                        {debtor.customerName}
                      </span>
                      {debtor.overdueBcv > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-status-agotado-bg border border-status-agotado/40 text-[10px] font-display font-bold uppercase tracking-wider text-status-agotado-text">
                          Atrasado ({formatUsd(debtor.overdueBcv)})
                        </span>
                      )}
                      {isHighShare && (
                        <span className="px-2 py-0.5 rounded-md bg-status-pedido-bg border border-accent-sand/30 text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand tabular-nums-data">
                          {debtor.sharePct.toFixed(1)}% cartera
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-text-secondary tabular-nums-data">
                      {debtor.unitsCount}{' '}
                      {debtor.unitsCount === 1 ? 'prenda' : 'prendas'} · Próximo
                      cobro: {formatShortDate(debtor.nearestDueDate)}
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-display font-extrabold text-sm text-text-primary tabular-nums-data">
                      {formatUsd(debtor.pendingBcv)}
                    </p>
                    <p className="text-[11px] text-text-secondary tabular-nums-data">
                      {formatBs(debtor.pendingBcv * dailyBcvRate)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
