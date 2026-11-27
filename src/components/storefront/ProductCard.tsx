import { m } from 'framer-motion';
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

export function ProductCard({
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

  const coverImage = product.images[0] || '/assets/emblema-circular.png';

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
      onClick={() => onSelectProduct(product, soldOut)}
      className="group cursor-pointer flex flex-col gap-2.5 p-2 sm:p-2.5 rounded-2xl bg-[#141414]/88 backdrop-blur-md border border-[#262626]/90 hover:border-[#D8C7B2]/40 transition-colors duration-200 focus-within:ring-1 focus-within:ring-accent-sand"
    >
      {/* Contenedor aspect-[4/5] fijo para CLS = 0 */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-bg-primary border border-border-subtle/70">
        <img
          src={coverImage}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
            soldOut ? 'opacity-45 grayscale-[30%]' : ''
          }`}
        />

        {/* Badges esquina superior izquierda */}
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1 pointer-events-none max-w-[calc(100%-1rem)]">
          {soldOut ? (
            <span className="px-2 py-0.5 rounded-md bg-status-agotado-bg backdrop-blur-sm border border-status-agotado/50 text-status-agotado-text font-display font-bold uppercase tracking-wider text-[10px]">
              Agotado
            </span>
          ) : product.modality === 'bajo_pedido' ? (
            <span className="px-2 py-0.5 rounded-md bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-[10px]">
              Bajo Pedido
            </span>
          ) : null}

          {isFeaturedCampaign && !soldOut && (
            <span className="px-1.5 py-0.5 rounded-md bg-bg-primary/90 backdrop-blur-sm border border-accent-sand/30 text-accent-sand font-display font-bold uppercase tracking-wider text-[9px]">
              Campaña
            </span>
          )}

          {scarcityLabel === 'Última unidad' && !soldOut ? (
            <span className="bg-red-950/85 text-red-200 border border-red-500/40 backdrop-blur-sm text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full">
              ÚLTIMA UNIDAD
            </span>
          ) : (
            scarcityLabel &&
            !soldOut && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-status-pedido-bg backdrop-blur-sm border border-accent-sand/35 text-accent-sand font-display font-bold uppercase tracking-wider text-[9px]">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-sand shrink-0" />
                <span>{scarcityLabel}</span>
              </span>
            )
          )}
        </div>
      </div>

      {/* Información del producto */}
      <div className="flex flex-col gap-1 px-1 pb-0.5">
        <span className="text-[10px] tracking-wider uppercase text-text-secondary tabular-nums-data">
          {product.sku}
        </span>

        <h3 className="font-display font-bold text-xs sm:text-sm text-text-primary line-clamp-2 leading-snug">
          {product.name}
        </h3>

        {/* Fila compacta: Precio a la izquierda + Tallas disponibles a la derecha */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-sm sm:text-base font-semibold text-text-primary tabular-nums-data">
            {formatPriceBcv(product.price_bcv)}
          </span>

          <div
            className="flex items-center gap-1 text-[11px] text-text-secondary tabular-nums-data shrink-0"
            aria-label="Tallas disponibles"
          >
            {product.enabled_sizes.map((size, idx) => {
              const available = isSizeAvailable(product, size);
              return (
                <span key={size} className="inline-flex items-center gap-1">
                  {idx > 0 && (
                    <span className="text-border-subtle" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span
                    className={
                      available
                        ? 'text-text-secondary font-medium'
                        : 'line-through text-text-secondary/35'
                    }
                  >
                    {size}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Botón directo para prendas agotadas en Entrega Inmediata */}
        {soldOut && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectProduct(product, true);
            }}
            className="mt-1.5 w-full min-h-[36px] px-2 py-1.5 rounded-xl bg-bg-elevated border border-accent-sand/40 text-accent-sand hover:bg-accent-sand hover:text-accent-ink hover:border-accent-sand font-display font-bold uppercase tracking-wider text-[10px] sm:text-[11px] whitespace-nowrap transition-all duration-200 active:scale-[0.98]"
          >
            APARTAR CON 50%
          </button>
        )}
      </div>
    </m.article>
  );
}
