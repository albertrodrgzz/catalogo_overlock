import { useMemo } from 'react';
import { isProductSoldOut } from '../../services/catalogService';
import type { Product } from '../../types';
import { formatPriceBcv } from '../../utils/formatters';

interface RecentlyViewedStripProps {
  recentIds: string[];
  products: Product[];
  onSelectProduct: (product: Product, forcePreorder?: boolean) => void;
}

export function RecentlyViewedStrip({
  recentIds,
  products,
  onSelectProduct,
}: RecentlyViewedStripProps) {
  const recentProducts = useMemo(() => {
    const activeMap = new Map(
      products.filter((p) => p.is_active).map((p) => [p.id, p])
    );

    return recentIds
      .map((id) => activeMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [recentIds, products]);

  // Solo se renderiza cuando hay al menos 2 productos activos vistos
  if (recentProducts.length < 2) return null;

  return (
    <section
      aria-label="Vistos recientemente"
      className="space-y-3 pt-2"
    >
      <h2 className="font-display font-bold text-xs tracking-widest uppercase text-[#A1A1AA]">
        VISTOS RECIENTEMENTE
      </h2>

      <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
        {recentProducts.map((product) => {
          const soldOut = isProductSoldOut(product);
          const coverImage = product.images[0] || '/assets/emblema-circular.png';

          return (
            <button
              key={product.id}
              type="button"
              onClick={() => onSelectProduct(product, soldOut)}
              className="snap-start shrink-0 w-32 sm:w-36 text-left rounded-xl bg-[#141414]/90 backdrop-blur-sm border border-[#262626] hover:border-[#D8C7B2]/40 p-2 space-y-2 active:scale-[0.98] transition-all duration-200"
            >
              <div className="aspect-[4/5] w-full overflow-hidden rounded-lg bg-bg-primary border border-border-subtle/60">
                <img
                  src={coverImage}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className={`w-full h-full object-cover ${
                    soldOut ? 'opacity-45 grayscale-[30%]' : ''
                  }`}
                />
              </div>

              <div className="space-y-0.5 px-0.5">
                <p className="font-display font-bold text-[11px] text-text-primary truncate">
                  {product.name}
                </p>
                <p className="text-xs font-semibold text-accent-sand tabular-nums-data">
                  {formatPriceBcv(product.price_bcv)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
