import { Images } from 'lucide-react';
import { m } from 'framer-motion';
import { memo } from 'react';
import { isProductSoldOut } from '../../services/catalogService';
import type { Product, SizeKey, StoreConfig } from '../../types';
import { formatPriceBcv } from '../../utils/formatters';
import { IOS_EASE } from '../../utils/motion';
import { getScarcityLabel } from '../../utils/stock';

interface ProductCardProps {
  product: Product;
  storeConfig: StoreConfig | null;
  index?: number;
  onSelectProduct: (product: Product, forcePreorder?: boolean) => void;
}

function isSizeAvailable(product: Product, size: SizeKey): boolean {
  if (product.modality === 'inmediata') {
    return Number(product.stock_by_size?.[size] ?? 0) > 0;
  }
  return product.preorder_sizes?.[size] !== false;
}

export const ProductCard = memo(function ProductCard({
  product,
  storeConfig,
  index = 0,
  onSelectProduct,
}: ProductCardProps) {
  const soldOut = isProductSoldOut(product);
  const scarcityLabel = getScarcityLabel(product);
  const isFeaturedCampaign =
    Boolean(storeConfig?.campaign_mode) &&
    Boolean(storeConfig?.featured_collection_id) &&
    storeConfig?.featured_collection_id === product.collection_id;

  const coverImage = product.images[0] || '/assets/emblema-circular.webp';
  const isAboveFold = index < 4;

  const availableSizesText = product.enabled_sizes
    .filter((size) => isSizeAvailable(product, size))
    .join(' · ');

  const showCampaignBadge = isFeaturedCampaign && !soldOut;
  const showLastUnitBadge = scarcityLabel === 'Última unidad' && !soldOut;

  return (
    <m.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        ease: IOS_EASE,
        delay: Math.min(index * 0.03, 0.24),
      }}
      whileTap={{ scale: 0.975 }}
      role="button"
      tabIndex={0}
      onClick={() => onSelectProduct(product, soldOut)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectProduct(product, soldOut);
        }
      }}
      className="group cursor-pointer h-full flex flex-col gap-2.5 p-2 sm:p-2.5 rounded-2xl bg-[#141414]/95 border border-[#262626]/90 hover:border-[#D8C7B2]/40 transition-colors duration-200 focus-within:ring-1 focus-within:ring-accent-sand focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-sand [content-visibility:auto] [contain-intrinsic-size:auto_360px]"
    >
      {/* Contenedor aspect-[4/5] fijo para CLS = 0 */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#141414] border border-border-subtle/70">
        <img
          src={coverImage}
          alt={product.name}
          loading={isAboveFold ? 'eager' : 'lazy'}
          fetchPriority={isAboveFold ? 'high' : 'auto'}
          decoding="async"
          className={`w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] will-change-transform ${
            soldOut ? 'opacity-45 grayscale-[30%]' : ''
          }`}
        />

        {/* Solo etiquetas estrictamente necesarias (sin BAJO PEDIDO ni ENTREGA INMEDIATA) */}
        {(soldOut || showCampaignBadge || showLastUnitBadge) && (
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1 pointer-events-none max-w-[calc(100%-1rem)]">
            {soldOut && (
              <span className="px-2 py-0.5 rounded-full bg-[#2A1414]/95 border border-status-agotado/50 text-status-agotado-text font-display font-semibold uppercase tracking-wider text-[10px]">
                Agotado
              </span>
            )}

            {showCampaignBadge && (
              <span className="px-2 py-0.5 rounded-full bg-[#0A0A0A]/90 border border-accent-sand/35 text-accent-sand font-display font-semibold uppercase tracking-wider text-[10px] text-center">
                CAMPAÑA
              </span>
            )}

            {showLastUnitBadge && (
              <span className="px-2 py-0.5 rounded-full bg-red-950/85 text-red-200 border border-red-500/40 font-display font-semibold uppercase tracking-wider text-[10px]">
                ÚLTIMA UNIDAD
              </span>
            )}
          </div>
        )}

        {product.images.length > 1 && (
          <span
            aria-label={`${product.images.length} fotos`}
            className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-sm border border-white/10 text-[10px] font-medium text-text-primary inline-flex items-center gap-1 pointer-events-none tabular-nums-data"
          >
            <Images className="w-3 h-3 text-accent-sand shrink-0" />
            <span>{product.images.length}</span>
          </span>
        )}
      </div>

      {/* Información del producto con simetría vertical */}
      <div className="flex-1 flex flex-col justify-between gap-1.5 px-1 pb-0.5">
        <div className="space-y-1">
          <span className="block text-[10px] tracking-wider uppercase text-text-secondary tabular-nums-data">
            {product.sku}
          </span>

          <h3 className="font-display font-bold text-xs sm:text-sm text-text-primary line-clamp-2 leading-snug min-h-[2.2rem] sm:min-h-[2.5rem]">
            {product.name}
          </h3>
        </div>

        <div className="space-y-1.5">
          {/* Fila alineada: Precio a la izquierda + Tallas disponibles a la derecha */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-sm sm:text-base font-semibold text-text-primary tabular-nums-data">
              {formatPriceBcv(product.price_bcv)}
            </span>

            {availableSizesText && (
              <span
                className="text-xs text-[#A3A3A3] tabular-nums-data shrink-0"
                aria-label="Tallas disponibles"
              >
                {availableSizesText}
              </span>
            )}
          </div>

          {/* Botón directo para prendas agotadas en Entrega Inmediata */}
          {soldOut && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectProduct(product, true);
              }}
              className="w-full min-h-[36px] px-2 py-1.5 rounded-xl bg-bg-elevated border border-accent-sand/40 text-accent-sand hover:bg-accent-sand hover:text-accent-ink hover:border-accent-sand font-display font-bold uppercase tracking-wider text-[10px] sm:text-[11px] whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
            >
              APARTAR CON 50%
            </button>
          )}
        </div>
      </div>
    </m.article>
  );
});
