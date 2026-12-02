import { X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../../hooks/useModalBackHandler';
import type {
  Batch,
  CatalogProductSummary,
  CreateInventoryUnitInput,
} from '../domain/types';
import { buildCatalogProductComboboxOptions } from './comboboxOptions';
import { SearchableCombobox } from './SearchableCombobox';

interface NewUnitModalProps {
  isOpen: boolean;
  batch: Batch | null;
  catalogProducts: CatalogProductSummary[];
  onClose: () => void;
  onSave: (input: CreateInventoryUnitInput) => Promise<void>;
}

const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', '2XL', 'UNICA'] as const;

export function NewUnitModal({
  isOpen,
  batch,
  catalogProducts,
  onClose,
  onSave,
}: NewUnitModalProps) {
  const [productId, setProductId] = useState<string>('');
  const [modelName, setModelName] = useState('');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('');
  const [unitCostBcv, setUnitCostBcv] = useState(() =>
    batch ? batch.unit_cost_bcv.toFixed(2) : ''
  );
  const [listPriceBcv, setListPriceBcv] = useState('16.00');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, onClose);

  const catalogProductOptions = useMemo(
    () =>
      buildCatalogProductComboboxOptions(catalogProducts, size, modelName),
    [catalogProducts, size, modelName]
  );

  if (!isOpen || !batch) return null;

  const handleSelectProduct = (selectedId: string) => {
    setProductId(selectedId);
    const prod = catalogProducts.find((p) => p.id === selectedId);
    if (prod) {
      if (!modelName.trim()) {
        setModelName(prod.name);
      }
      setListPriceBcv(prod.price_bcv.toFixed(2));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedCost = Number(unitCostBcv);
    const parsedPrice = Number(listPriceBcv);

    if (!modelName.trim()) {
      setErrorMsg('Ingresa el nombre o modelo de la prenda.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setErrorMsg('El costo unitario debe ser válido.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg('El precio de lista debe ser mayor a 0.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        batch_id: batch.id,
        product_id: productId || null,
        model_name: modelName.trim(),
        size: size.trim().toUpperCase(),
        color: color.trim(),
        unit_cost_bcv: Number(parsedCost.toFixed(2)),
        list_price_bcv: Number(parsedPrice.toFixed(2)),
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo registrar la prenda.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-unit-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-bg-surface border border-border-subtle shadow-2xl">
        <div className="sticky top-0 z-10 px-5 py-4 bg-bg-surface border-b border-border-subtle flex items-center justify-between">
          <div>
            <h2
              id="new-unit-title"
              className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary"
            >
              Agregar Prenda · Lote #{batch.batch_number}
            </h2>
            <p className="text-[11px] text-text-secondary">
              Costo base del lote: ${batch.unit_cost_bcv.toFixed(2)} BCV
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
              Vincular a Producto del Catálogo (Opcional)
            </span>
            <SearchableCombobox
              ariaLabel="Vincular a producto del catálogo"
              options={catalogProductOptions}
              value={productId}
              onChange={handleSelectProduct}
              allowEmpty
              emptyOptionLabel="Sin vínculo al catálogo público"
              placeholder="Sin vínculo (buscar por nombre o SKU)..."
              noResultsText="Sin productos coincidentes"
            />
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
              Modelo / Descripción
            </span>
            <input
              type="text"
              required
              placeholder="Ej. Giorgio Armani Bordado"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Talla
              </span>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary focus:border-accent-sand/60 focus:outline-none"
              >
                {SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Color
              </span>
              <input
                type="text"
                placeholder="Negro / Azul Marino"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Costo ($ BCV)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={unitCostBcv}
                onChange={(e) => setUnitCostBcv(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Precio Lista ($ BCV)
              </span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={listPriceBcv}
                onChange={(e) => setListPriceBcv(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary tabular-nums-data focus:border-accent-sand/60 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-accent-sand text-accent-ink text-xs font-display font-extrabold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? 'Agregando...' : 'Agregar Prenda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
