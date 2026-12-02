import { CheckCircle2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import type { Customer, UpdateCustomerInput } from '../domain/types';

interface EditCustomerModalProps {
  customer: Customer;
  onClose: () => void;
  onSave: (customerId: string, updates: UpdateCustomerInput) => Promise<void>;
}

export function EditCustomerModal({
  customer,
  onClose,
  onSave,
}: EditCustomerModalProps) {
  const [fullName, setFullName] = useState(customer.full_name);
  const [phoneWhatsapp, setPhoneWhatsapp] = useState(customer.phone_whatsapp);
  const [creditLimitBcv, setCreditLimitBcv] = useState(
    String(customer.credit_limit_bcv ?? 0)
  );
  const [notes, setNotes] = useState(customer.notes);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(true);
  useModalBackHandler(true, onClose);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg('El nombre del cliente es obligatorio.');
      return;
    }

    const parsedLimit = Number(creditLimitBcv);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
      setErrorMsg('El límite de crédito debe ser mayor o igual a 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave(customer.id, {
        full_name: fullName.trim(),
        phone_whatsapp: phoneWhatsapp.trim(),
        credit_limit_bcv: Number(parsedLimit.toFixed(2)),
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo actualizar el cliente.'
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
      aria-labelledby="edit-customer-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-bg-surface border border-border-subtle shadow-2xl">
        <div className="sticky top-0 z-10 px-5 py-4 bg-bg-surface border-b border-border-subtle flex items-center justify-between">
          <div>
            <h2
              id="edit-customer-title"
              className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary"
            >
              Editar Cliente
            </h2>
            <p className="text-[11px] text-text-secondary">
              Datos de contacto y límite de crédito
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

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Nombre Completo
            </span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                WhatsApp
              </span>
              <input
                type="tel"
                placeholder="04121234567"
                value={phoneWhatsapp}
                onChange={(e) => setPhoneWhatsapp(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Límite Crédito ($ BCV)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={creditLimitBcv}
                onChange={(e) => setCreditLimitBcv(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Notas
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferencias de cobro, dirección o referencia..."
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none resize-none"
            />
          </label>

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
              <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
