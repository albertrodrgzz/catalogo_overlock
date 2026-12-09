import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AdminModalShell } from '../../../components/ui/AdminModalShell';
import { formatBs, formatUsd } from '../domain/calculations';
import type {
  PaymentMethod,
  PaymentRecord,
  SalesLedgerRow,
  UpdatePaymentInput,
} from '../domain/types';

interface EditPaymentModalProps {
  payment: PaymentRecord;
  sale: SalesLedgerRow;
  dailyBcvRate: number;
  onClose: () => void;
  onSave: (
    paymentId: string,
    updates: UpdatePaymentInput,
    saleId: string,
    unitId: string
  ) => Promise<void>;
}

const METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'pago_movil', label: 'Pago Móvil' },
  { value: 'binance', label: 'Binance' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
];

export function EditPaymentModal({
  payment,
  sale,
  dailyBcvRate,
  onClose,
  onSave,
}: EditPaymentModalProps) {
  const initialRate =
    payment.bcv_rate_used > 1 ? payment.bcv_rate_used : dailyBcvRate;

  const [currencyMode, setCurrencyMode] = useState<'bcv' | 'bs'>('bcv');
  const [amountInput, setAmountInput] = useState(payment.amount_bcv.toFixed(2));
  const [rateInput, setRateInput] = useState(initialRate.toFixed(2));
  const [paymentDate, setPaymentDate] = useState(payment.payment_date);
  const [method, setMethod] = useState<PaymentMethod>(payment.method);
  const [notes, setNotes] = useState(payment.notes);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const numericRate = Number(rateInput) > 0 ? Number(rateInput) : initialRate;
  const rawAmount = Number(amountInput) || 0;

  const amountBcv =
    currencyMode === 'bcv'
      ? Math.round((rawAmount + Number.EPSILON) * 100) / 100
      : Math.round((rawAmount / numericRate + Number.EPSILON) * 100) / 100;

  const amountBs =
    currencyMode === 'bs'
      ? Math.round((rawAmount + Number.EPSILON) * 100) / 100
      : Math.round((rawAmount * numericRate + Number.EPSILON) * 100) / 100;

  const handleToggleCurrency = (nextMode: 'bcv' | 'bs') => {
    if (nextMode === currencyMode) return;
    if (nextMode === 'bs') {
      setAmountInput((amountBcv * numericRate).toFixed(2));
    } else {
      setAmountInput(amountBcv.toFixed(2));
    }
    setCurrencyMode(nextMode);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!Number.isFinite(amountBcv) || amountBcv <= 0) {
      setErrorMsg('El monto del abono debe ser mayor a 0.');
      return;
    }
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setErrorMsg('La tasa BCV debe ser mayor a 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        payment.id,
        {
          amount_bcv: amountBcv,
          amount_bs: amountBs,
          bcv_rate_used: Number(numericRate.toFixed(4)),
          payment_date: paymentDate,
          method,
          notes: notes.trim(),
        },
        sale.sale_id,
        sale.unit_id
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo actualizar el abono.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      isOpen
      onClose={onClose}
      title="Editar Abono"
      subtitle={`${sale.customer_name} · ${sale.model_name}`}
      titleId="edit-payment-title"
      maxWidthClassName="md:max-w-md"
      zIndexClassName="z-[60]"
      disableClose={saving}
      asForm
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Guardando...' : 'Guardar Abono'}</span>
          </button>
        </>
      }
    >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Monto del Abono
              </span>
              <div className="inline-flex p-0.5 rounded-lg bg-bg-primary border border-border-subtle">
                <button
                  type="button"
                  onClick={() => handleToggleCurrency('bcv')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-display font-bold uppercase tracking-wider transition-colors ${
                    currencyMode === 'bcv'
                      ? 'bg-accent-sand text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  USD BCV
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleCurrency('bs')}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-display font-bold uppercase tracking-wider transition-colors ${
                    currencyMode === 'bs'
                      ? 'bg-accent-sand text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Bolívares
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  {currencyMode === 'bcv' ? 'Monto ($ BCV)' : 'Monto (Bs.)'}
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm font-bold text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  Tasa BCV (Bs/$)
                </span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex items-center justify-between text-[11px] text-text-secondary px-1 tabular-nums-data">
              <span className="inline-flex items-center gap-1">
                <ArrowLeftRight className="w-3 h-3 text-accent-sand" />
                Conversión:
              </span>
              <span>
                <strong className="text-text-primary">
                  {formatUsd(amountBcv)}
                </strong>{' '}
                · {formatBs(amountBs)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Método de Pago
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {METHODS.map((m) => {
                const active = method === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMethod(m.value)}
                    className={`px-2 py-2 rounded-xl text-[11px] font-display font-bold uppercase tracking-wider border transition-colors ${
                      active
                        ? 'bg-accent-sand text-accent-ink border-accent-sand'
                        : 'bg-bg-primary text-text-secondary border-border-subtle hover:text-text-primary'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Fecha
              </span>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Nota / Ref.
              </span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>
    </AdminModalShell>
  );
}
