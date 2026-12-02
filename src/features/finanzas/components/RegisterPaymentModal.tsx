import { ArrowLeftRight, CheckCircle2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import { formatBs, formatUsd } from '../domain/calculations';
import type {
  PaymentMethod,
  RegisterPaymentInput,
  SalesLedgerRow,
} from '../domain/types';

interface RegisterPaymentModalProps {
  isOpen: boolean;
  sale: SalesLedgerRow;
  dailyBcvRate: number;
  onClose: () => void;
  onConfirm: (input: RegisterPaymentInput) => Promise<void>;
}

const METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'pago_movil', label: 'Pago Móvil' },
  { value: 'binance', label: 'Binance' },
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
];

export function RegisterPaymentModal({
  isOpen,
  sale,
  dailyBcvRate,
  onClose,
  onConfirm,
}: RegisterPaymentModalProps) {
  const safeRate = dailyBcvRate > 0 ? dailyBcvRate : 1;
  const defaultBcv =
    sale.amount_due_next > 0 ? sale.amount_due_next : sale.pending_bcv;

  const [currencyMode, setCurrencyMode] = useState<'bcv' | 'bs'>('bcv');
  const [amountInput, setAmountInput] = useState(() => defaultBcv.toFixed(2));
  const [rateInput, setRateInput] = useState(() => safeRate.toFixed(2));
  const [method, setMethod] = useState<PaymentMethod>('pago_movil');
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, onClose);

  const numericRate = Number(rateInput) > 0 ? Number(rateInput) : safeRate;
  const rawAmount = Number(amountInput) || 0;

  const amountBcv =
    currencyMode === 'bcv'
      ? Math.round((rawAmount + Number.EPSILON) * 100) / 100
      : Math.round(((rawAmount / numericRate) + Number.EPSILON) * 100) / 100;

  const amountBs =
    currencyMode === 'bs'
      ? Math.round((rawAmount + Number.EPSILON) * 100) / 100
      : Math.round(((rawAmount * numericRate) + Number.EPSILON) * 100) / 100;

  const remainingAfter = Math.max(
    0,
    Math.round(((sale.pending_bcv - amountBcv) + Number.EPSILON) * 100) / 100
  );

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
    if (amountBcv > Number((sale.pending_bcv + 0.05).toFixed(2))) {
      setErrorMsg(
        `El abono (${formatUsd(amountBcv)}) supera el saldo pendiente (${formatUsd(sale.pending_bcv)}).`
      );
      return;
    }

    setSaving(true);
    try {
      await onConfirm({
        sale,
        amountBcv,
        amountBs,
        bcvRateUsed: numericRate,
        paymentDate,
        method,
        notes,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo registrar el abono.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-payment-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-bg-surface border border-border-subtle shadow-2xl">
        <div className="sticky top-0 z-10 px-5 py-4 bg-bg-surface/95 backdrop-blur-md border-b border-border-subtle flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="register-payment-title"
              className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary truncate"
            >
              Registrar Abono
            </h2>
            <p className="text-[11px] text-text-secondary truncate">
              {sale.customer_name} · {sale.model_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text">
              {errorMsg}
            </div>
          )}

          {/* Resumen rápido de saldo */}
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-bg-primary border border-border-subtle text-xs tabular-nums-data">
            <div>
              <span className="text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Pendiente actual
              </span>
              <p className="font-display font-extrabold text-sm text-accent-sand">
                {formatUsd(sale.pending_bcv)}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Saldo tras abono
              </span>
              <p
                className={`font-display font-extrabold text-sm ${
                  remainingAfter <= 0
                    ? 'text-status-inmediata-text'
                    : 'text-text-primary'
                }`}
              >
                {remainingAfter <= 0 ? 'Pagado ($0.00)' : formatUsd(remainingAfter)}
              </p>
            </div>
          </div>

          {/* Moneda de entrada */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Ingresar Monto en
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
                Equivalente:
              </span>
              <span>
                <strong className="text-text-primary">
                  {formatUsd(amountBcv)}
                </strong>{' '}
                · {formatBs(amountBs)}
              </span>
            </div>
          </div>

          {/* Método de pago */}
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
                Fecha de Pago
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
                Nota / Ref. (opcional)
              </span>
              <input
                type="text"
                placeholder="Ref. #1234"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Guardando...' : 'Confirmar Abono'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
