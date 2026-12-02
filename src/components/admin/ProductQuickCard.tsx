import { m } from 'framer-motion';
import { ArrowLeftRight, Edit3, Minus, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { isProductSoldOut } from '../../services/catalogService';
import type { Collection, Product, SizeKey } from '../../types';
import { formatPriceBcv } from '../../utils/formatters';

export type ProductCardStatus = 'visible' | 'agotado' | 'oculto';

interface ProductQuickCardProps {
  product: Product;
  collectionName: string;
  onSetStatus: (product: Product, status: ProductCardStatus) => void;
  onToggleModality: (product: Product) => void;
  onAdjustStock: (product: Product, size: SizeKey, delta: number) => void;
  onTogglePreorderSize: (product: Product, size: SizeKey) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function ProductQuickCard({
  product,
  collectionName,
  onSetStatus,
  onToggleModality,
  onAdjustStock,
  onTogglePreorderSize,
  onEdit,
  onDelete,
}: ProductQuickCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const soldOut = isProductSoldOut(product);
  const coverImage = product.images[0] || '/assets/emblema-circular.webp';

  const currentStatus: ProductCardStatus = !product.is_active
    ? 'oculto'
    : soldOut
      ? 'agotado'
      : 'visible';

  return (
    <article
      className={`rounded-2xl bg-[#141414] border p-3.5 sm:p-4 space-y-3 transition-[border-color,opacity] duration-150 ${
        product.is_active
          ? 'border-[#262626] hover:border-[#D8C7B2]/40'
          : 'border-[#262626]/70 opacity-70'
      }`}
    >
      {/* Fila superior: miniatura 4:5 (con overlay AGOTADO) + SKU/Colección + Nombre + Precio */}
      <div className="flex gap-3 items-start">
        <div className="relative w-16 aspect-[4/5] rounded-xl overflow-hidden bg-bg-primary border border-border-subtle shrink-0">
          <img
            src={coverImage}
            alt={product.name}
            loading="lazy"
            className={`w-full h-full object-cover ${
              soldOut || !product.is_active ? 'opacity-55 grayscale-[35%]' : ''
            }`}
          />
          {soldOut && (
            <span className="absolute inset-x-0 bottom-0 py-0.5 bg-black/85 text-center font-display font-extrabold text-[8.5px] uppercase tracking-widest text-status-agotado-text border-t border-status-agotado/40">
              AGOTADO
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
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
              <h3 className="font-display font-bold text-sm text-text-primary leading-snug line-clamp-2 mt-0.5">
                {product.name}
              </h3>
            </div>

            <span className="text-sm font-bold text-text-primary tabular-nums-data shrink-0 pt-0.5">
              {formatPriceBcv(product.price_bcv)}
            </span>
          </div>
        </div>
      </div>

      {/* Fila media: Control segmentado de estado (Visible / Agotado / Oculto) + Pill de modalidad */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div
          role="group"
          aria-label={`Estado de ${product.name}`}
          className="grid grid-cols-3 w-full sm:flex-1 rounded-xl bg-bg-primary border border-border-subtle p-0.5 gap-0.5"
        >
          {(
            [
              { value: 'visible', label: 'Visible' },
              { value: 'agotado', label: 'Agotado' },
              { value: 'oculto', label: 'Oculto' },
            ] as const
          ).map((opt) => {
            const isActive = currentStatus === opt.value;
            let activeStyle = 'text-text-secondary hover:text-text-primary';
            if (isActive && opt.value === 'visible') {
              activeStyle =
                'bg-status-inmediata-bg text-status-inmediata-text border border-status-inmediata/40';
            } else if (isActive && opt.value === 'agotado') {
              activeStyle =
                'bg-status-agotado-bg text-status-agotado-text border border-status-agotado/45';
            } else if (isActive && opt.value === 'oculto') {
              activeStyle =
                'bg-[#222222] text-text-primary border border-[#383838]';
            }

            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSetStatus(product, opt.value)}
                className={`min-h-[38px] px-2 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-colors duration-150 ${activeStyle}`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onToggleModality(product)}
          title="Cambiar modalidad"
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border text-[11px] font-display font-bold uppercase tracking-wider shrink-0 w-full sm:w-auto transition-[transform,opacity] duration-150 active:scale-[0.98] ${
            product.modality === 'inmediata'
              ? 'bg-bg-primary border-border-subtle text-text-primary hover:border-accent-sand/40'
              : 'bg-accent-sand/12 border-accent-sand/35 text-accent-sand'
          }`}
        >
          <ArrowLeftRight className="w-3 h-3 shrink-0" />
          <span>
            {product.modality === 'inmediata' ? 'Inmediata' : 'Bajo Pedido'}
          </span>
        </button>
      </div>

      {/* Fila inferior compacta: Stock/Tallas rápidas + Editar / Eliminar */}
      <div className="pt-2.5 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary mr-0.5">
            {product.modality === 'inmediata' ? 'Stock:' : 'Tallas:'}
          </span>

          {product.enabled_sizes.map((size) => {
            if (product.modality === 'inmediata') {
              const qty = Math.max(
                0,
                Number(product.stock_by_size?.[size] ?? 0)
              );
              return (
                <div
                  key={size}
                  className={`inline-flex items-center rounded-xl border h-10 overflow-hidden ${
                    qty === 0
                      ? 'border-status-agotado/40 bg-status-agotado-bg/35'
                      : 'border-border-subtle bg-bg-primary'
                  }`}
                >
                  <span className="px-2 font-display font-bold text-[11px] text-accent-sand border-r border-border-subtle h-full flex items-center">
                    {size}
                  </span>
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    disabled={qty <= 0}
                    onClick={() => onAdjustStock(product, size, -1)}
                    aria-label={`Restar stock ${size}`}
                    className="w-9 h-full flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-30 active:bg-bg-elevated"
                  >
                    <Minus className="w-3 h-3" />
                  </m.button>
                  <span
                    className={`w-6 text-center text-xs font-bold tabular-nums-data ${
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
                    className="w-9 h-full flex items-center justify-center text-text-secondary hover:text-text-primary active:bg-bg-elevated"
                  >
                    <Plus className="w-3 h-3" />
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
                className={`min-w-[40px] min-h-[40px] px-2.5 rounded-xl border font-display font-bold text-xs transition-[transform,opacity] duration-150 active:scale-95 ${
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

        {/* Acciones discretas Editar y Eliminar con confirmación inline */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => onEdit(product)}
            aria-label={`Editar ${product.name}`}
            className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-xl bg-bg-primary border border-border-subtle text-[11px] font-medium text-text-secondary hover:text-text-primary hover:border-accent-sand/40 transition-colors duration-150"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Editar</span>
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label={`Eliminar ${product.name}`}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-status-agotado-text transition-colors duration-150"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDelete(product)}
                className="min-h-[40px] px-2.5 rounded-xl bg-status-agotado text-text-primary font-display font-bold text-[10px] uppercase"
              >
                Eliminar
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[40px] px-2.5 rounded-xl bg-bg-primary border border-border-subtle text-[10px] text-text-secondary"
              >
                No
              </button>
            </div>
          )}
        </div>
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
