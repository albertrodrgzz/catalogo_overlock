import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCustomerRiskList,
  formatBs,
  formatShortDate,
  formatUsd,
} from '../domain/calculations';
import type { Customer, SalesLedgerRow } from '../domain/types';

type CustomerFilter = 'all' | 'overdue' | 'with_debt' | 'clear';

interface ClientesRiesgoViewProps {
  customers: Customer[];
  ledger: SalesLedgerRow[];
  dailyBcvRate: number;
  loading: boolean;
}

export function ClientesRiesgoView({
  customers,
  ledger,
  dailyBcvRate,
  loading,
}: ClientesRiesgoViewProps) {
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const customerRisks = useMemo(
    () => buildCustomerRiskList(customers, ledger),
    [customers, ledger]
  );

  const counts = useMemo(() => {
    let overdue = 0;
    let withDebt = 0;
    let clear = 0;
    for (const c of customerRisks) {
      if (c.hasOverdue) overdue += 1;
      if (c.totalDebtBcv > 0) withDebt += 1;
      else clear += 1;
    }
    return {
      all: customerRisks.length,
      overdue,
      withDebt,
      clear,
    };
  }, [customerRisks]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customerRisks.filter((c) => {
      if (filter === 'overdue' && !c.hasOverdue) return false;
      if (filter === 'with_debt' && c.totalDebtBcv <= 0) return false;
      if (filter === 'clear' && c.totalDebtBcv > 0) return false;
      if (q) {
        const matchName = c.customerName.toLowerCase().includes(q);
        const matchPhone = c.customerPhone.toLowerCase().includes(q);
        if (!matchName && !matchPhone) return false;
      }
      return true;
    });
  }, [customerRisks, filter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Filtros + Búsqueda */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'all'
                ? 'bg-accent-sand text-accent-ink border-accent-sand'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            Todos ({counts.all})
          </button>

          <button
            type="button"
            onClick={() => setFilter('overdue')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'overdue'
                ? 'bg-status-agotado-bg text-status-agotado-text border-status-agotado/60'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Con mora ({counts.overdue})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('with_debt')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'with_debt'
                ? 'bg-bg-elevated text-text-primary border-accent-sand/50'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            Con saldo ({counts.withDebt})
          </button>

          <button
            type="button"
            onClick={() => setFilter('clear')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'clear'
                ? 'bg-status-inmediata-bg text-status-inmediata-text border-status-inmediata/40'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            Solventes ({counts.clear})
          </button>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Buscar cliente o teléfono..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#141414]/92 border border-[#262626]/90 text-xs text-text-primary placeholder:text-text-secondary/60 focus:border-accent-sand/60 focus:outline-none"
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

      {/* Lista de clientes y riesgo */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-2xl bg-[#141414]/92 border border-[#262626]/90 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141414]/92 border border-[#262626]/90 p-8 text-center space-y-2">
          <UserCheck className="w-8 h-8 text-accent-sand mx-auto" />
          <p className="font-display font-bold text-sm text-text-primary">
            Sin clientes para mostrar
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((c) => {
            const isHighConcentration = c.sharePct > 30;
            return (
              <article
                key={c.customerId}
                className={`rounded-2xl p-4 border space-y-3 ${
                  c.hasOverdue
                    ? 'bg-status-agotado-bg/35 border-status-agotado/45'
                    : 'bg-[#141414]/92 border-[#262626]/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-display font-extrabold text-sm text-text-primary truncate">
                        {c.customerName}
                      </h3>

                      {c.hasOverdue ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-status-agotado-bg border border-status-agotado/50 text-[10px] font-display font-bold uppercase tracking-wider text-status-agotado-text">
                          <AlertTriangle className="w-3 h-3" />
                          Saldo atrasado
                        </span>
                      ) : c.totalDebtBcv > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-status-pedido-bg border border-accent-sand/30 text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand">
                          Al día
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-status-inmediata-bg border border-status-inmediata/35 text-[10px] font-display font-bold uppercase tracking-wider text-status-inmediata-text">
                          <CheckCircle2 className="w-3 h-3" />
                          Solvente
                        </span>
                      )}

                      {isHighConcentration && (
                        <span className="px-2 py-0.5 rounded-md bg-bg-primary border border-accent-sand/40 text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand tabular-nums-data">
                          {c.sharePct.toFixed(1)}% cartera
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-text-secondary tabular-nums-data">
                      {c.totalUnitsCount}{' '}
                      {c.totalUnitsCount === 1 ? 'prenda total' : 'prendas totales'}
                      {c.openUnitsCount > 0 &&
                        ` · Próx. cobro: ${formatShortDate(c.nearestDueDate)}`}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums-data">
                    <p className="font-display font-extrabold text-sm text-text-primary">
                      {formatUsd(c.totalDebtBcv)}
                    </p>
                    <p className="text-[10px] text-text-secondary">
                      {c.sharePct.toFixed(1)}% · {formatBs(c.totalDebtBcv * dailyBcvRate)}
                    </p>
                  </div>
                </div>

                {/* Desglose vencida vs por vencer */}
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-bg-primary/80 border border-border-subtle text-center tabular-nums-data">
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Vencida
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        c.overdueDebtBcv > 0
                          ? 'text-status-agotado-text'
                          : 'text-text-secondary'
                      }`}
                    >
                      ${c.overdueDebtBcv.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Por vencer
                    </span>
                    <span className="text-xs font-bold text-text-primary">
                      ${c.upcomingDebtBcv.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                      Pagadas
                    </span>
                    <span className="text-xs font-bold text-status-inmediata-text">
                      {c.paidUnitsCount} / {c.totalUnitsCount}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
