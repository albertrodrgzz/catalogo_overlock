import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCollectionWhatsappUrl,
  formatBs,
  formatShortDate,
  formatUsd,
} from '../domain/calculations';
import type { SalesLedgerRow } from '../domain/types';

type CollectionFilter = 'atrasado' | 'a_tiempo' | 'all_open';

interface CobrosMorososViewProps {
  ledger: SalesLedgerRow[];
  dailyBcvRate: number;
  loading: boolean;
  onOpenRegisterPayment: (sale: SalesLedgerRow) => void;
}

export function CobrosMorososView({
  ledger,
  dailyBcvRate,
  loading,
  onOpenRegisterPayment,
}: CobrosMorososViewProps) {
  const [filter, setFilter] = useState<CollectionFilter>('atrasado');
  const [searchQuery, setSearchQuery] = useState('');

  const openSales = useMemo(
    () =>
      ledger.filter(
        (row) => row.collection_status !== 'pagado' && row.pending_bcv > 0
      ),
    [ledger]
  );

  const overdueCount = useMemo(
    () => openSales.filter((r) => r.collection_status === 'atrasado').length,
    [openSales]
  );

  const upcomingCount = useMemo(
    () => openSales.filter((r) => r.collection_status === 'a_tiempo').length,
    [openSales]
  );

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return openSales
      .filter((row) => {
        if (filter === 'atrasado' && row.collection_status !== 'atrasado') {
          return false;
        }
        if (filter === 'a_tiempo' && row.collection_status !== 'a_tiempo') {
          return false;
        }
        if (q) {
          const matchCustomer = row.customer_name.toLowerCase().includes(q);
          const matchModel = row.model_name.toLowerCase().includes(q);
          const matchBatch = String(row.batch_number).includes(q);
          if (!matchCustomer && !matchModel && !matchBatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.collection_status !== b.collection_status) {
          return a.collection_status === 'atrasado' ? -1 : 1;
        }
        const dateA = a.next_due_date ?? '9999-12-31';
        const dateB = b.next_due_date ?? '9999-12-31';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return b.pending_bcv - a.pending_bcv;
      });
  }, [openSales, filter, searchQuery]);

  const filteredTotals = useMemo(() => {
    let pending = 0;
    let dueNext = 0;
    for (const r of filteredSales) {
      pending += r.pending_bcv;
      dueNext += r.amount_due_next;
    }
    return {
      pending: Math.round((pending + Number.EPSILON) * 100) / 100,
      dueNext: Math.round((dueNext + Number.EPSILON) * 100) / 100,
    };
  }, [filteredSales]);

  return (
    <div className="space-y-4">
      {/* Filtros rápidos + Buscador */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('atrasado')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'atrasado'
                ? 'bg-status-agotado-bg text-status-agotado-text border-status-agotado/60'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Vencidos hoy ({overdueCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('a_tiempo')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'a_tiempo'
                ? 'bg-accent-sand text-accent-ink border-accent-sand'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Próxima quincena ({upcomingCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('all_open')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-display font-bold uppercase tracking-wider border transition-colors tabular-nums-data ${
              filter === 'all_open'
                ? 'bg-bg-elevated text-text-primary border-accent-sand/50'
                : 'bg-[#141414]/92 text-text-secondary border-[#262626]/90 hover:text-text-primary'
            }`}
          >
            Todos ({openSales.length})
          </button>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Buscar cliente, prenda o lote..."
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

      {/* Resumen de la vista filtrada */}
      {!loading && filteredSales.length > 0 && (
        <div className="rounded-2xl bg-[#141414]/92 border border-[#262626]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums-data">
          <span className="text-text-secondary">
            Mostrando <strong className="text-text-primary">{filteredSales.length}</strong>{' '}
            {filteredSales.length === 1 ? 'cobro' : 'cobros'}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-text-secondary">
              Cuota a cobrar:{' '}
              <strong className="text-accent-sand">
                {formatUsd(filteredTotals.dueNext)}
              </strong>
            </span>
            <span className="text-text-secondary">
              Saldo total:{' '}
              <strong className="text-text-primary">
                {formatUsd(filteredTotals.pending)}
              </strong>{' '}
              <span className="text-[11px]">
                ({formatBs(filteredTotals.pending * dailyBcvRate)})
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Listado móvil (cards) + tabla desktop */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-[#141414]/92 border border-[#262626]/90 animate-pulse"
            />
          ))}
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="rounded-2xl bg-[#141414]/92 border border-[#262626]/90 p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-status-inmediata-text mx-auto" />
          <p className="font-display font-bold text-sm text-text-primary">
            Sin cobros pendientes en este filtro
          </p>
          <p className="text-xs text-text-secondary">
            Cambia de filtro o registra nuevas ventas a crédito en Lotes y Stock.
          </p>
        </div>
      ) : (
        <>
          {/* Vista Mobile-First (360px - 412px y tablets) */}
          <div className="space-y-3 lg:hidden">
            {filteredSales.map((row) => {
              const isOverdue = row.collection_status === 'atrasado';
              const waUrl = buildCollectionWhatsappUrl({
                customerName: row.customer_name,
                customerPhone: row.customer_phone,
                modelName: row.model_name,
                pendingBcv: row.pending_bcv,
                dailyBcvRate,
              });

              return (
                <article
                  key={row.sale_id}
                  className={`rounded-2xl p-4 border space-y-3 ${
                    isOverdue
                      ? 'bg-status-agotado-bg/40 border-status-agotado/40'
                      : 'bg-[#141414]/92 border-[#262626]/90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display font-extrabold text-sm text-text-primary truncate">
                          {row.customer_name}
                        </h3>
                        {row.payment_mode === 'pago_unico' && (
                          <span className="px-1.5 py-0.5 rounded bg-status-pedido-bg border border-accent-sand/30 text-[9px] font-display font-bold uppercase tracking-wider text-accent-sand">
                            Pago Único
                          </span>
                        )}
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
                      {formatShortDate(row.next_due_date)}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-bg-primary/80 border border-border-subtle text-center tabular-nums-data">
                    <div>
                      <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                        Total
                      </span>
                      <span className="text-xs font-bold text-text-primary">
                        ${row.total_price_bcv.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                        Abono
                      </span>
                      <span className="text-xs font-bold text-status-inmediata-text">
                        ${row.total_paid_bcv.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase tracking-wider text-text-secondary">
                        Pend.
                      </span>
                      <span className="text-xs font-bold text-text-primary">
                        ${row.pending_bcv.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase tracking-wider text-accent-sand">
                        Cuota
                      </span>
                      <span className="text-xs font-extrabold text-accent-sand">
                        ${row.amount_due_next.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRegisterPayment(row)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-accent-sand text-accent-ink text-[11px] font-display font-extrabold uppercase tracking-wider active:scale-[0.98] transition-transform"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>Registrar Abono</span>
                    </button>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-status-inmediata-bg border border-status-inmediata/40 text-[11px] font-display font-bold uppercase tracking-wider text-status-inmediata-text hover:bg-status-inmediata/25 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tabla Desktop */}
          <div className="hidden lg:block rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-3">Prenda</th>
                  <th className="py-3 px-2 text-center">Lote</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-right">Abonado</th>
                  <th className="py-3 px-3 text-right">Pendiente</th>
                  <th className="py-3 px-3 text-right">Cuota Real</th>
                  <th className="py-3 px-3">Próx. Cobro</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/70 text-xs">
                {filteredSales.map((row) => {
                  const isOverdue = row.collection_status === 'atrasado';
                  const waUrl = buildCollectionWhatsappUrl({
                    customerName: row.customer_name,
                    customerPhone: row.customer_phone,
                    modelName: row.model_name,
                    pendingBcv: row.pending_bcv,
                    dailyBcvRate,
                  });

                  return (
                    <tr
                      key={row.sale_id}
                      className="hover:bg-bg-elevated/35 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-display font-bold text-text-primary">
                          {row.customer_name}
                        </div>
                        {row.payment_mode === 'pago_unico' && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-status-pedido-bg border border-accent-sand/30 text-[9px] font-display font-bold uppercase tracking-wider text-accent-sand">
                            Pago Único
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 max-w-[220px]">
                        <p className="text-text-primary truncate">
                          {row.model_name}
                        </p>
                      </td>
                      <td className="py-3 px-2 text-center tabular-nums-data text-text-secondary">
                        #{row.batch_number}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums-data text-text-primary">
                        ${row.total_price_bcv.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums-data text-status-inmediata-text">
                        ${row.total_paid_bcv.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums-data font-bold text-text-primary">
                        ${row.pending_bcv.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums-data font-extrabold text-accent-sand">
                        ${row.amount_due_next.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 tabular-nums-data">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold uppercase tracking-wider ${
                            isOverdue
                              ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                              : 'bg-bg-primary border-border-subtle text-text-secondary'
                          }`}
                        >
                          {formatShortDate(row.next_due_date)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenRegisterPayment(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent-sand text-accent-ink text-[10px] font-display font-extrabold uppercase tracking-wider hover:opacity-90 transition-opacity"
                          >
                            <DollarSign className="w-3 h-3" />
                            <span>Abonar</span>
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Cobrar por WhatsApp a ${row.customer_name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-status-inmediata-bg border border-status-inmediata/40 text-[10px] font-display font-bold uppercase tracking-wider text-status-inmediata-text hover:bg-status-inmediata/25 transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>WA</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
