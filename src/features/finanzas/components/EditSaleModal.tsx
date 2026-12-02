import { CheckCircle2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import type {
  CreateCustomerInput,
  Customer,
  CustomerRiskSummary,
  PaymentMode,
  SalesLedgerRow,
  UpdateSaleInput,
} from '../domain/types';
import { buildCustomerComboboxOptions } from './comboboxOptions';
import { SearchableCombobox } from './SearchableCombobox';

interface EditSaleModalProps {
  sale: SalesLedgerRow;
  customers: Customer[];
  customerRisks?: CustomerRiskSummary[];
  onClose: () => void;
  onCreateCustomer?: (input: CreateCustomerInput) => Promise<Customer>;
  onSave: (
    saleId: string,
    updates: UpdateSaleInput,
    unitId: string
  ) => Promise<void>;
}

const PAYMENT_MODES: Array<{ value: PaymentMode; label: string }> = [
  { value: 'contado', label: 'Contado' },
  { value: 'cuotas', label: 'En Cuotas' },
  { value: 'pago_unico', label: 'Pago Único' },
];

export function EditSaleModal({
  sale,
  customers,
  customerRisks = [],
  onClose,
  onCreateCustomer,
  onSave,
}: EditSaleModalProps) {
  const [customerId, setCustomerId] = useState(sale.customer_id);
  const [totalPriceBcv, setTotalPriceBcv] = useState(
    sale.total_price_bcv.toFixed(2)
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(sale.payment_mode);
  const [installmentAmountBcv, setInstallmentAmountBcv] = useState(
    sale.installment_amount_bcv !== null
      ? sale.installment_amount_bcv.toFixed(2)
      : ''
  );
  const [nextDueDate, setNextDueDate] = useState(sale.next_due_date ?? '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(true);
  useModalBackHandler(true, onClose);

  const customerOptions = useMemo(
    () => buildCustomerComboboxOptions(customers, customerRisks),
    [customers, customerRisks]
  );

  const handleQuickCreateCustomer = async (typedName: string) => {
    if (!onCreateCustomer) return;
    setErrorMsg(null);
    try {
      const created = await onCreateCustomer({
        full_name: typedName,
        phone_whatsapp: '',
      });
      setCustomerId(created.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo crear el cliente.'
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerId) {
      setErrorMsg('Selecciona un cliente.');
      return;
    }

    const parsedPrice = Number(totalPriceBcv);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg('El precio total debe ser mayor a 0.');
      return;
    }

    const parsedInstallment = Number(installmentAmountBcv);
    if (
      paymentMode === 'cuotas' &&
      installmentAmountBcv.trim() !== '' &&
      (!Number.isFinite(parsedInstallment) || parsedInstallment <= 0)
    ) {
      setErrorMsg('La cuota sugerida debe ser mayor a 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        sale.sale_id,
        {
          customer_id: customerId,
          total_price_bcv: Number(parsedPrice.toFixed(2)),
          payment_mode: paymentMode,
          installment_amount_bcv:
            paymentMode === 'cuotas' && installmentAmountBcv.trim() !== ''
              ? Number(parsedInstallment.toFixed(2))
              : null,
          next_due_date: nextDueDate.trim() || null,
        },
        sale.unit_id
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo actualizar la venta.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-sale-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-bg-surface border border-border-subtle shadow-2xl">
        <div className="sticky top-0 z-10 px-5 py-4 bg-bg-surface border-b border-border-subtle flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="edit-sale-title"
              className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary"
            >
              Editar Venta
            </h2>
            <p className="text-[11px] text-text-secondary truncate">
              {sale.model_name} · Abonado ${sale.total_paid_bcv.toFixed(2)} BCV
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

          <div className="space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Cliente Asignado
            </span>
            <SearchableCombobox
              ariaLabel="Cliente asignado"
              options={customerOptions}
              value={customerId}
              onChange={setCustomerId}
              placeholder="Buscar cliente por nombre o teléfono..."
              onCreateNew={onCreateCustomer ? handleQuickCreateCustomer : undefined}
              formatCreateNewLabel={(name) => `Crear y asignar a "${name}"`}
              required
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Modalidad de Pago
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map((m) => {
                const active = paymentMode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setPaymentMode(m.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Precio Total ($ BCV)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={totalPriceBcv}
                onChange={(e) => setTotalPriceBcv(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Próximo Cobro
              </span>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          {paymentMode === 'cuotas' && (
            <label className="block space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Cuota Sugerida ($ BCV)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Dejar vacío para dividir en 2 cuotas"
                value={installmentAmountBcv}
                onChange={(e) => setInstallmentAmountBcv(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          )}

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
              <span>{saving ? 'Guardando...' : 'Guardar Venta'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
