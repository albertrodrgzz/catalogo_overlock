import { m } from 'framer-motion';
import { ArrowLeftRight, Edit3, Minus, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { isProductSoldOut } from '../../services/catalogService';
import type { Collection, Product, SizeKey } from '../../types';
import { formatPriceBcv } from '../../utils/formatters';

interface ProductQuickCardProps {
  product: Product;
  collectionName: string;
  onToggleActive: (product: Product) => void;
  onToggleModality: (product: Product) => void;
  onAdjustStock: (product: Product, size: SizeKey, delta: number) => void;
  onTogglePreorderSize: (product: Product, size: SizeKey) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function ProductQuickCard({
  product,
  collectionName,
  onToggleActive,
  onToggleModality,
  onAdjustStock,
  onTogglePreorderSize,
  onEdit,
  onDelete,
}: ProductQuickCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const soldOut = isProductSoldOut(product);
  const coverImage = product.images[0] || '/assets/emblema-circular.webp';

  return (
    <article
      className={`rounded-2xl bg-[#141414]/88 backdrop-blur-md border p-3.5 sm:p-4 space-y-3 hover:border-[#D8C7B2]/40 transition-all duration-200 ${
        product.is_active
          ? 'border-[#262626]/90'
          : 'border-[#262626]/60 opacity-65'
      }`}
    >
      {/* Cabecera: miniatura + info + acciones */}
      <div className="flex gap-3">
        <div className="w-16 aspect-[4/5] rounded-xl overflow-hidden bg-bg-primary border border-border-subtle shrink-0">
          <img
            src={coverImage}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wider text-text-secondary tabular-nums-data">
                  {product.sku}
                </span>
                <span className="text-[10px] text-border-subtle">•</span>
                <span className="text-[10px] uppercase tracking-wider text-accent-sand truncate">
                  {collectionName}
                </span>
              </div>
              <h3 className="font-display font-bold text-sm text-text-primary leading-snug truncate">
                {product.name}
              </h3>
            </div>

            <span className="text-sm font-bold text-text-primary tabular-nums-data shrink-0">
              {formatPriceBcv(product.price_bcv)}
            </span>
          </div>

          {/* Controles rápidos: Visibilidad + Modalidad + Editar/Eliminar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Switch Activo / Oculto */}
              <button
                type="button"
                role="switch"
                aria-checked={product.is_active}
                onClick={() => onToggleActive(product)}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl border text-[11px] font-medium transition-colors ${
                  product.is_active
                    ? 'bg-status-inmediata-bg border-status-inmediata/40 text-status-inmediata-text'
                    : 'bg-bg-primary border-border-subtle text-text-secondary'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    product.is_active
                      ? 'bg-status-inmediata-text'
                      : 'bg-text-secondary/50'
                  }`}
                />
                <span>{product.is_active ? 'Activo' : 'Oculto'}</span>
              </button>

              {/* Alternar modalidad */}
              <button
                type="button"
                onClick={() => onToggleModality(product)}
                title="Cambiar modalidad"
                className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl border text-[11px] font-medium transition-colors ${
                  product.modality === 'inmediata'
                    ? soldOut
                      ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                      : 'bg-bg-primary border-border-subtle text-text-primary hover:border-accent-sand/40'
                    : 'bg-accent-sand/15 border-accent-sand/40 text-accent-sand'
                }`}
              >
                <ArrowLeftRight className="w-3 h-3" />
                <span>
                  {product.modality === 'inmediata'
                    ? soldOut
                      ? 'Inmediata (Agotado)'
                      : 'Inmediata'
                    : 'Bajo Pedido'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(product)}
                aria-label={`Editar ${product.name}`}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl bg-bg-primary border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-sand/40 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Editar</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label={`Eliminar ${product.name}`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-status-agotado-text transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDelete(product)}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-status-agotado text-text-primary font-display font-bold text-[10px] uppercase"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] min-w-[44px] px-2 py-1.5 rounded-xl bg-bg-primary border border-border-subtle text-[10px] text-text-secondary"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Control rápido de tallas inline */}
      <div className="pt-2.5 border-t border-border-subtle flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary mr-1">
          {product.modality === 'inmediata'
            ? 'Stock físico:'
            : 'Tallas encargo:'}
        </span>

        {product.enabled_sizes.map((size) => {
          if (product.modality === 'inmediata') {
            const qty = Math.max(0, Number(product.stock_by_size?.[size] ?? 0));
            return (
              <div
                key={size}
                className={`inline-flex items-center rounded-xl border h-11 overflow-hidden ${
                  qty === 0
                    ? 'border-status-agotado/40 bg-status-agotado-bg/40'
                    : 'border-border-subtle bg-bg-primary'
                }`}
              >
                <span className="px-2.5 font-display font-bold text-xs text-accent-sand border-r border-border-subtle h-full flex items-center">
                  {size}
                </span>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  disabled={qty <= 0}
                  onClick={() => onAdjustStock(product, size, -1)}
                  aria-label={`Restar stock ${size}`}
                  className="w-11 h-full flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-30 active:bg-bg-elevated"
                >
                  <Minus className="w-3.5 h-3.5" />
                </m.button>
                <span
                  className={`w-7 text-center text-xs font-bold tabular-nums-data ${
                    qty === 0 ? 'text-status-agotado-text' : 'text-text-primary'
                  }`}
                >
                  {qty}
                </span>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onAdjustStock(product, size, 1)}
                  aria-label={`Sumar stock ${size}`}
                  className="w-11 h-full flex items-center justify-center text-text-secondary hover:text-text-primary active:bg-bg-elevated"
                >
                  <Plus className="w-3.5 h-3.5" />
                </m.button>
              </div>
            );
          }

          const available = product.preorder_sizes?.[size] !== false;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onTogglePreorderSize(product, size)}
              className={`min-w-[44px] min-h-[44px] px-3 rounded-xl border font-display font-bold text-xs transition-colors ${
                available
                  ? 'bg-accent-sand border-accent-sand text-accent-ink'
                  : 'bg-bg-primary border-border-subtle text-text-secondary/50 line-through'
              }`}
            >
              {size}
            </button>
          );
        })}
      </div>
    </article>
  );
}

export function getCollectionLabel(
  collectionId: string,
  collections: Collection[]
): string {
  return collections.find((c) => c.id === collectionId)?.name ?? 'Sin colección';
}
