import { useMemo, useState, type FormEvent } from 'react';
import { AdminModalShell } from '../../../components/ui/AdminModalShell';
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
    <AdminModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={`Agregar Prenda · Lote #${batch.batch_number}`}
      subtitle={`Costo base del lote: $${batch.unit_cost_bcv.toFixed(2)} BCV`}
      titleId="new-unit-title"
      maxWidthClassName="md:max-w-md"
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
            {saving ? 'Agregando...' : 'Agregar Prenda'}
          </button>
        </>
      }
    >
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
    </AdminModalShell>
  );
}
