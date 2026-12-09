import {
  Ban,
  DollarSign,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Receipt,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import {
  buildCustomerConsolidatedWhatsappUrl,
  formatBs,
  formatShortDate,
  formatUsd,
} from '../domain/calculations';
import type {
  Customer,
  PaymentMethod,
  PaymentRecord,
  SalesLedgerRow,
} from '../domain/types';

interface CustomerDetailDrawerProps {
  customer: Customer;
  ledger: SalesLedgerRow[];
  payments: PaymentRecord[];
  dailyBcvRate: number;
  onClose: () => void;
  onEditCustomer: (customer: Customer) => void;
  onRegisterPayment: (sale: SalesLedgerRow) => void;
  onEditSale: (sale: SalesLedgerRow) => void;
  onCancelSale: (saleId: string, unitId: string) => Promise<void>;
  onEditPayment: (payment: PaymentRecord, sale: SalesLedgerRow) => void;
  onDeletePayment: (payment: PaymentRecord, sale: SalesLedgerRow) => Promise<void>;
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  pago_movil: 'Pago Móvil',
  binance: 'Binance',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
};

export function CustomerDetailDrawer({
  customer,
  ledger,
  payments,
  dailyBcvRate,
  onClose,
  onEditCustomer,
  onRegisterPayment,
  onEditSale,
  onCancelSale,
  onEditPayment,
  onDeletePayment,
}: CustomerDetailDrawerProps) {
  const [openSaleMenuId, setOpenSaleMenuId] = useState<string | null>(null);
  const [confirmCancelSaleId, setConfirmCancelSaleId] = useState<string | null>(
    null
  );
  const [cancellingSaleId, setCancellingSaleId] = useState<string | null>(null);
  const [confirmDeletePayId, setConfirmDeletePayId] = useState<string | null>(
    null
  );
  const activeSaleMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openSaleMenuId) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        activeSaleMenuRef.current &&
        !activeSaleMenuRef.current.contains(event.target as Node)
      ) {
        setOpenSaleMenuId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenSaleMenuId(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openSaleMenuId]);
  const [deletingPayId, setDeletingPayId] = useState<string | null>(null);

  useBodyScrollLock(true);
  useModalBackHandler(true, onClose);

  const customerSales = useMemo(
    () => ledger.filter((r) => r.customer_id === customer.id),
    [ledger, customer.id]
  );

  const openSales = useMemo(
    () =>
      customerSales.filter(
        (r) => r.collection_status !== 'pagado' && r.pending_bcv > 0
      ),
    [customerSales]
  );

  const totalDebtBcv = useMemo(
    () =>
      Math.round(
        (openSales.reduce((sum, r) => sum + r.pending_bcv, 0) +
          Number.EPSILON) *
          100
      ) / 100,
    [openSales]
  );

  const saleById = useMemo(() => {
    const map = new Map<string, SalesLedgerRow>();
    for (const s of customerSales) {
      map.set(s.sale_id, s);
    }
    return map;
  }, [customerSales]);

  const customerPayments = useMemo(
    () => payments.filter((p) => saleById.has(p.sale_id)),
    [payments, saleById]
  );

  const consolidatedWaUrl = useMemo(
    () =>
      buildCustomerConsolidatedWhatsappUrl({
        customerName: customer.full_name,
        customerPhone: customer.phone_whatsapp,
        openSales,
        dailyBcvRate,
      }),
    [customer.full_name, customer.phone_whatsapp, openSales, dailyBcvRate]
  );

  const handleConfirmCancelSale = async (sale: SalesLedgerRow) => {
    setCancellingSaleId(sale.sale_id);
    try {
      await onCancelSale(sale.sale_id, sale.unit_id);
      setConfirmCancelSaleId(null);
    } finally {
      setCancellingSaleId(null);
    }
  };

  const handleConfirmDeletePayment = async (
    payment: PaymentRecord,
    sale: SalesLedgerRow
  ) => {
    setDeletingPayId(payment.id);
    try {
      await onDeletePayment(payment, sale);
      setConfirmDeletePayId(null);
    } finally {
      setDeletingPayId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-drawer-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92vh] sm:max-h-full sm:h-full flex flex-col rounded-t-2xl sm:rounded-none sm:rounded-l-2xl bg-bg-surface border-t sm:border-t-0 sm:border-l border-border-subtle shadow-2xl"
      >
        {/* Header fijo */}
        <header className="px-5 py-4 border-b border-border-subtle flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="customer-drawer-title"
              className="font-display font-extrabold text-base uppercase tracking-tight text-text-primary truncate"
            >
              {customer.full_name}
            </h2>
            <p className="text-xs text-text-secondary tabular-nums-data">
              Deuda total:{' '}
              <strong className="text-accent-sand">
                {formatUsd(totalDebtBcv)}
              </strong>{' '}
              · {formatBs(totalDebtBcv * dailyBcvRate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha del cliente"
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Contenido scrolleable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* A) Perfil editable */}
          <section className="rounded-2xl bg-bg-primary border border-border-subtle p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-text-secondary">
                Perfil del Cliente
              </h3>
              <button
                type="button"
                onClick={() => onEditCustomer(customer)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-bg-surface border border-border-subtle text-[11px] font-display font-bold uppercase tracking-wider text-text-primary hover:border-accent-sand/50 transition-colors whitespace-nowrap shrink-0"
              >
                <UserCog className="w-3.5 h-3.5 text-accent-sand shrink-0" />
                <span>Editar cliente</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums-data">
              <div>
                <span className="block text-[10px] uppercase text-text-secondary">
                  WhatsApp
                </span>
                <span className="text-text-primary">
                  {customer.phone_whatsapp || 'No registrado'}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-text-secondary">
                  Límite Crédito
                </span>
                <span className="text-text-primary">
                  {customer.credit_limit_bcv > 0
                    ? formatUsd(customer.credit_limit_bcv)
                    : 'Sin límite'}
                </span>
              </div>
            </div>

            {customer.notes && (
              <p className="text-xs text-text-secondary border-t border-border-subtle pt-2">
                {customer.notes}
              </p>
            )}

            <a
              href={consolidatedWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-xl bg-status-inmediata-bg border border-status-inmediata/40 text-xs font-display font-bold uppercase tracking-wider text-status-inmediata-text hover:opacity-90 transition-opacity"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {openSales.length > 1
                  ? `WhatsApp Consolidado (${openSales.length} prendas)`
                  : 'Enviar Recordatorio WhatsApp'}
              </span>
            </a>
          </section>

          {/* B) Prendas / Ventas del cliente */}
          <section className="space-y-3">
            <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-text-secondary">
              Prendas y Ventas ({customerSales.length})
            </h3>

            {customerSales.length === 0 ? (
              <p className="p-4 rounded-xl bg-bg-primary border border-border-subtle text-xs text-text-secondary text-center">
                Este cliente aún no tiene ventas registradas.
              </p>
            ) : (
              <div className="space-y-3">
                {customerSales.map((sale) => {
                  const isPaid =
                    sale.collection_status === 'pagado' || sale.pending_bcv <= 0;
                  const isOverdue =
                    !isPaid && sale.collection_status === 'atrasado';
                  const paidPct = Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(
                        (sale.total_paid_bcv /
                          Math.max(0.01, sale.total_price_bcv)) *
                          100
                      )
                    )
                  );
                  const isConfirmingCancel =
                    confirmCancelSaleId === sale.sale_id;

                  return (
                    <article
                      key={sale.sale_id}
                      className="rounded-2xl bg-bg-primary border border-border-subtle p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-text-primary">
                            {sale.model_name}
                          </p>
                          <p className="text-[11px] text-text-secondary tabular-nums-data">
                            Lote #{sale.batch_number} · Talla {sale.size}
                            {!isPaid &&
                              ` · Cobro: ${formatShortDate(sale.next_due_date)}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-display font-bold uppercase tracking-wider shrink-0 ${
                              isPaid
                                ? 'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text'
                                : isOverdue
                                  ? 'bg-status-agotado-bg border-status-agotado/45 text-status-agotado-text'
                                  : 'bg-status-pedido-bg border-accent-sand/30 text-accent-sand'
                            }`}
                          >
                            {isPaid
                              ? 'Pagado'
                              : isOverdue
                                ? 'Vencido'
                                : sale.payment_mode === 'pago_unico'
                                  ? 'Pago Único'
                                  : 'Al día'}
                          </span>

                          <div
                            ref={
                              openSaleMenuId === sale.sale_id
                                ? activeSaleMenuRef
                                : undefined
                            }
                            className="relative"
                          >
                            <button
                              type="button"
                              aria-label="Opciones de venta"
                              aria-expanded={openSaleMenuId === sale.sale_id}
                              onClick={() =>
                                setOpenSaleMenuId((prev) =>
                                  prev === sale.sale_id ? null : sale.sale_id
                                )
                              }
                              className="p-1.5 rounded-lg bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary hover:border-accent-sand/40 transition-colors"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>

                            {openSaleMenuId === sale.sale_id && (
                              <div className="absolute right-0 top-full mt-1 w-40 z-30 rounded-xl bg-bg-elevated border border-border-subtle shadow-2xl overflow-hidden divide-y divide-border-subtle/60">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenSaleMenuId(null);
                                    onEditSale(sale);
                                  }}
                                  className="w-full min-h-[38px] px-3 py-2 flex items-center gap-2 text-left text-xs text-text-primary hover:bg-bg-surface transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-accent-sand" />
                                  <span>Editar venta</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenSaleMenuId(null);
                                    setConfirmCancelSaleId(
                                      isConfirmingCancel ? null : sale.sale_id
                                    );
                                  }}
                                  className="w-full min-h-[38px] px-3 py-2 flex items-center gap-2 text-left text-xs text-status-agotado-text hover:bg-status-agotado-bg transition-colors"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Anular venta</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Barra visual de % pagado */}
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-bg-elevated overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-transform ${
                              isPaid
                                ? 'bg-status-inmediata-text'
                                : 'bg-accent-sand'
                            }`}
                            style={{ width: `${paidPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-text-secondary tabular-nums-data">
                          <span>
                            Abonado:{' '}
                            <strong className="text-status-inmediata-text">
                              ${sale.total_paid_bcv.toFixed(2)}
                            </strong>{' '}
                            / ${sale.total_price_bcv.toFixed(2)}
                          </span>
                          <span>
                            Pendiente:{' '}
                            <strong className="text-text-primary">
                              ${Math.max(0, sale.pending_bcv).toFixed(2)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* CTA principal a ancho completo */}
                      {!isPaid && (
                        <button
                          type="button"
                          onClick={() => onRegisterPayment(sale)}
                          className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 active:scale-[0.99] transition-[transform,opacity] duration-150"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>Registrar Abono</span>
                        </button>
                      )}

                      {isConfirmingCancel && (
                        <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/50 space-y-2 text-xs">
                          <p className="text-status-agotado-text">
                            ¿Anular esta venta? Se eliminarán{' '}
                            <strong>{sale.payments_count}</strong> abonos
                            asociados y la prenda volverá a{' '}
                            <strong>Disponible</strong>.
                          </p>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelSaleId(null)}
                              className="px-2.5 py-1 rounded-lg border border-border-subtle text-[11px] font-display font-bold uppercase text-text-secondary"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={cancellingSaleId === sale.sale_id}
                              onClick={() => void handleConfirmCancelSale(sale)}
                              className="px-2.5 py-1 rounded-lg bg-status-agotado text-white text-[11px] font-display font-bold uppercase disabled:opacity-50"
                            >
                              {cancellingSaleId === sale.sale_id
                                ? 'Anulando...'
                                : 'Confirmar Anulación'}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* C) Historial de Abonos del cliente */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-accent-sand" />
              <h3 className="font-display font-extrabold text-xs uppercase tracking-wider text-text-secondary">
                Historial de Abonos ({customerPayments.length})
              </h3>
            </div>

            {customerPayments.length === 0 ? (
              <p className="p-4 rounded-xl bg-bg-primary border border-border-subtle text-xs text-text-secondary text-center">
                No hay abonos registrados para este cliente.
              </p>
            ) : (
              <div className="space-y-2">
                {customerPayments.map((pay) => {
                  const sale = saleById.get(pay.sale_id);
                  if (!sale) return null;
                  const isConfirmingDel = confirmDeletePayId === pay.id;
                  const newPendingAfterDelete = Number(
                    (sale.pending_bcv + pay.amount_bcv).toFixed(2)
                  );

                  return (
                    <div
                      key={pay.id}
                      className="p-3 rounded-xl bg-bg-primary border border-border-subtle space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-text-primary truncate">
                            {sale.model_name}
                          </p>
                          <p className="text-[11px] text-text-secondary tabular-nums-data">
                            {formatShortDate(pay.payment_date)} ·{' '}
                            {METHOD_LABELS[pay.method] ?? pay.method}
                            {pay.notes ? ` · ${pay.notes}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right tabular-nums-data">
                            <span className="font-display font-extrabold text-xs text-status-inmediata-text">
                              +${pay.amount_bcv.toFixed(2)}
                            </span>
                            {pay.amount_bs > 0 && (
                              <p className="text-[10px] text-text-secondary">
                                {formatBs(pay.amount_bs)}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onEditPayment(pay, sale)}
                            aria-label="Editar abono"
                            className="p-1.5 rounded-lg bg-bg-surface border border-border-subtle text-text-secondary hover:text-accent-sand"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeletePayId(
                                isConfirmingDel ? null : pay.id
                              )
                            }
                            aria-label="Eliminar abono"
                            className="p-1.5 rounded-lg bg-bg-surface border border-border-subtle text-text-secondary hover:text-status-agotado-text"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isConfirmingDel && (
                        <div className="p-2.5 rounded-xl bg-status-agotado-bg border border-status-agotado/50 space-y-2 text-xs">
                          <p className="text-status-agotado-text tabular-nums-data">
                            Al eliminar este abono de{' '}
                            <strong>${pay.amount_bcv.toFixed(2)}</strong>, el
                            nuevo saldo pendiente de esta prenda será{' '}
                            <strong>${newPendingAfterDelete.toFixed(2)} BCV</strong>
                            {sale.pending_bcv <= 0 && newPendingAfterDelete > 0
                              ? ' (volverá a En cuotas).'
                              : '.'}
                          </p>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePayId(null)}
                              className="px-2.5 py-1 rounded-lg border border-border-subtle text-[11px] font-display font-bold uppercase text-text-secondary"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={deletingPayId === pay.id}
                              onClick={() =>
                                void handleConfirmDeletePayment(pay, sale)
                              }
                              className="px-2.5 py-1 rounded-lg bg-status-agotado text-white text-[11px] font-display font-bold uppercase disabled:opacity-50"
                            >
                              {deletingPayId === pay.id
                                ? 'Borrando...'
                                : 'Confirmar Eliminación'}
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
      </div>
    </div>
  );
}
