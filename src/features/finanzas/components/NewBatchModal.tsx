import { Calculator } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AdminModalShell } from '../../../components/ui/AdminModalShell';
import {
  calculateBatchCost,
  formatBs,
  formatUsd,
  getLocalTodayIso,
} from '../domain/calculations';
import type { CreateBatchInput } from '../domain/types';

interface NewBatchModalProps {
  isOpen: boolean;
  suggestedBatchNumber: number;
  onClose: () => void;
  onSave: (input: CreateBatchInput) => Promise<void>;
}

export function NewBatchModal({
  isOpen,
  suggestedBatchNumber,
  onClose,
  onSave,
}: NewBatchModalProps) {
  const [batchNumber, setBatchNumber] = useState(String(suggestedBatchNumber));
  const [supplierName, setSupplierName] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => getLocalTodayIso());
  const [totalUsdt, setTotalUsdt] = useState('');
  const [binanceRate, setBinanceRate] = useState('');
  const [bcvRate, setBcvRate] = useState('');
  const [shippingBs, setShippingBs] = useState('0');
  const [totalUnits, setTotalUnits] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const costPreview = useMemo(
    () =>
      calculateBatchCost({
        totalUsdt: Number(totalUsdt),
        binanceRate: Number(binanceRate),
        bcvRate: Number(bcvRate),
        shippingBs: Number(shippingBs || 0),
        totalUnits: Number(totalUnits),
      }),
    [totalUsdt, binanceRate, bcvRate, shippingBs, totalUnits]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedBatchNum = Math.trunc(Number(batchNumber));
    const parsedUnits = Math.trunc(Number(totalUnits));

    if (!Number.isFinite(parsedBatchNum) || parsedBatchNum <= 0) {
      setErrorMsg('El número de lote debe ser mayor a 0.');
      return;
    }
    if (!supplierName.trim()) {
      setErrorMsg('Ingresa el nombre del proveedor.');
      return;
    }
    if (!costPreview.isValid || parsedUnits <= 0) {
      setErrorMsg(
        'Completa USDT, tasas Binance/BCV (> 0) y cantidad de prendas (> 0).'
      );
      return;
    }

    setSaving(true);
    try {
      await onSave({
        batch_number: parsedBatchNum,
        supplier_name: supplierName.trim(),
        purchase_date: purchaseDate,
        total_usdt: Number(Number(totalUsdt).toFixed(2)),
        binance_rate: Number(Number(binanceRate).toFixed(4)),
        bcv_rate: Number(Number(bcvRate).toFixed(4)),
        shipping_bs: Number(Number(shippingBs || 0).toFixed(2)),
        total_units: parsedUnits,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo guardar el lote.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Nuevo Lote de Compra"
      subtitle="Calculadora de costo real en USD BCV por arbitraje"
      titleId="new-batch-title"
      maxWidthClassName="md:max-w-lg"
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
            className="min-h-[40px] px-4 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Guardando...' : 'Guardar Lote'}
          </button>
        </>
      }
    >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Lote #
              </span>
              <input
                type="number"
                min="1"
                required
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Fecha de Compra
              </span>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Proveedor
            </span>
            <input
              type="text"
              required
              placeholder="Ej. Mayorista Caracas / Importadora"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Total USDT
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="90.00"
                value={totalUsdt}
                onChange={(e) => setTotalUsdt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Cantidad Prendas
              </span>
              <input
                type="number"
                min="1"
                step="1"
                required
                placeholder="12"
                value={totalUnits}
                onChange={(e) => setTotalUnits(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Tasa Binance (Bs)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="1073.00"
                value={binanceRate}
                onChange={(e) => setBinanceRate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Tasa BCV (Bs)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="930.00"
                value={bcvRate}
                onChange={(e) => setBcvRate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Envío / Flete (Bs.)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={shippingBs}
              onChange={(e) => setShippingBs(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          {/* Calculadora en tiempo real */}
          <div className="rounded-xl bg-bg-primary border border-accent-sand/30 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-accent-sand">
              <Calculator className="w-4 h-4" />
              <span className="font-display font-bold text-[11px] uppercase tracking-wider">
                Cálculo Real en Tiempo Real
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums-data">
              <div className="text-text-secondary">
                Capital + Envío (Bs):
                <p className="font-semibold text-text-primary">
                  {costPreview.isValid
                    ? formatBs(costPreview.totalInvestedBs)
                    : '—'}
                </p>
              </div>
              <div className="text-text-secondary">
                Total Lote ($ BCV):
                <p className="font-semibold text-text-primary">
                  {costPreview.isValid
                    ? formatUsd(costPreview.totalEquivalentBcv)
                    : '—'}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-border-subtle flex items-center justify-between">
              <span className="text-xs font-medium text-text-secondary">
                Costo Unitario Real ($ BCV):
              </span>
              <span className="font-display font-extrabold text-lg text-accent-sand tabular-nums-data">
                {costPreview.isValid ? formatUsd(costPreview.unitCostBcv) : '—'}
              </span>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Notas (opcional)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles de compra, proveedor o guía de envío..."
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none resize-none"
            />
          </label>
    </AdminModalShell>
  );
}
