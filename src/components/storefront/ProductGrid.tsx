import { PackageX, RotateCcw } from 'lucide-react';
import { isProductSoldOut } from '../../services/catalogService';
import type { Modality, Product, StoreConfig } from '../../types';
import { ProductCard } from './ProductCard';
import { ProductCardSkeleton } from './ProductCardSkeleton';

interface ProductGridProps {
  products: Product[];
  loading: boolean;
  modality: Modality;
  storeConfig: StoreConfig | null;
  onSelectProduct: (product: Product, forcePreorder?: boolean) => void;
  onClearFilters: () => void;
}

export function ProductGrid({
  products,
  loading,
  modality,
  storeConfig,
  onSelectProduct,
  onClearFilters,
}: ProductGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
        {Array.from({ length: 8 }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="py-14 px-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 text-center space-y-3">
        <PackageX className="w-8 h-8 text-text-secondary mx-auto" />
        <div className="space-y-1">
          <p className="font-display font-bold text-sm uppercase tracking-wide text-text-primary">
            Sin prendas para esta selección
          </p>
          <p className="text-xs text-text-secondary max-w-xs mx-auto">
            Prueba otra talla, colección o limpia los filtros activos.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearFilters}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-full bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-xs active:scale-[0.98] transition-all duration-200"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Limpiar filtros</span>
        </button>
      </div>
    );
  }

  if (modality === 'inmediata') {
    const available = products.filter((p) => !isProductSoldOut(p));
    const soldOut = products.filter((p) => isProductSoldOut(p));

    return (
      <div className="space-y-8">
        {available.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {available.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                storeConfig={storeConfig}
                index={idx}
                onSelectProduct={onSelectProduct}
              />
            ))}
          </div>
        )}

        {soldOut.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border-subtle" />
              <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary text-center">
                Agotados en stock físico — Disponibles bajo pedido
              </span>
              <div className="h-px flex-1 bg-border-subtle" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {soldOut.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  storeConfig={storeConfig}
                  index={available.length + idx}
                  onSelectProduct={onSelectProduct}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
      {products.map((product, idx) => (
        <ProductCard
          key={product.id}
          product={product}
          storeConfig={storeConfig}
          index={idx}
          onSelectProduct={onSelectProduct}
        />
      ))}
    </div>
  );
}
