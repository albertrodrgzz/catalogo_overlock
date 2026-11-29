import { AnimatePresence, m } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useState } from 'react';
import type { CatalogSortBy, Collection, SizeKey } from '../../types';
import { IOS_EASE } from '../../utils/motion';

interface FilterBarProps {
  collections: Collection[];
  selectedCollectionId: string | 'all';
  onSelectCollection: (id: string | 'all') => void;
  availableSizes: SizeKey[];
  selectedSize: SizeKey | 'all';
  onSelectSize: (size: SizeKey | 'all') => void;
  sortBy: CatalogSortBy;
  onSortChange: (sort: CatalogSortBy) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function FilterBar({
  collections,
  selectedCollectionId,
  onSelectCollection,
  availableSizes,
  selectedSize,
  onSelectSize,
  sortBy,
  onSortChange,
  searchQuery,
  onSearchChange,
}: FilterBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  const handleToggleSearch = () => {
    if (searchOpen) {
      onSearchChange('');
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
    }
  };

  return (
    <div className="w-full space-y-2.5">
      {/* Fila 1: Píldoras horizontales de colecciones con scroll táctil fluido */}
      <div
        role="group"
        aria-label="Filtrar por colección"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory py-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectCollection('all')}
          className={`snap-start shrink-0 min-h-[34px] px-3.5 py-1.5 rounded-full text-xs tracking-wide transition-transform duration-150 active:scale-95 ${
            selectedCollectionId === 'all'
              ? 'bg-accent-sand text-accent-ink font-display font-bold'
              : 'bg-[#141414]/95 border border-[#262626] text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 font-medium'
          }`}
        >
          Todas
        </button>

        {collections.map((collection) => {
          const isActive = selectedCollectionId === collection.id;
          return (
            <button
              key={collection.id}
              type="button"
              onClick={() => onSelectCollection(collection.id)}
              className={`snap-start shrink-0 min-h-[34px] px-3.5 py-1.5 rounded-full text-xs tracking-wide transition-transform duration-150 active:scale-95 whitespace-nowrap ${
                isActive
                  ? 'bg-accent-sand text-accent-ink font-display font-bold'
                  : 'bg-[#141414]/95 border border-[#262626] text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 font-medium'
              }`}
            >
              {collection.name}
            </button>
          );
        })}
      </div>

      {/* Fila 2: Tallas en su propia fila con scroll horizontal limpio */}
      <div
        role="group"
        aria-label="Filtrar por talla"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
      >
        <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium mr-0.5 shrink-0">
          Talla:
        </span>

        <button
          type="button"
          onClick={() => onSelectSize('all')}
          className={`shrink-0 min-h-[32px] px-3 py-1 rounded-xl text-xs transition-transform duration-150 active:scale-95 ${
            selectedSize === 'all'
              ? 'bg-accent-sand text-accent-ink font-display font-bold'
              : 'bg-[#141414]/95 border border-[#262626] text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 font-medium'
          }`}
        >
          Todas
        </button>

        {availableSizes.map((size) => {
          const isActive = selectedSize === size;
          return (
            <button
              key={size}
              type="button"
              onClick={() => onSelectSize(size)}
              className={`shrink-0 min-h-[32px] min-w-[36px] px-2.5 py-1 rounded-xl text-xs tabular-nums-data transition-transform duration-150 active:scale-95 ${
                isActive
                  ? 'bg-accent-sand text-accent-ink font-display font-bold'
                  : 'bg-[#141414]/95 border border-[#262626] text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 font-medium'
              }`}
            >
              {size}
            </button>
          );
        })}
      </div>

      {/* Fila 3: Acciones de catálogo (Ordenamiento + Limpiar + Buscar) */}
      <div className="flex items-center justify-between gap-2">
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as CatalogSortBy)}
          aria-label="Ordenar catálogo"
          className="appearance-none bg-[#141414] border border-[#262626] text-xs text-text-secondary rounded-xl px-3 min-h-[34px] hover:border-[#D8C7B2]/40 focus:outline-none focus:border-accent-sand/60"
        >
          <option value="newest">Más nuevos</option>
          <option value="price_asc">Menor precio</option>
          <option value="price_desc">Mayor precio</option>
        </select>

        <div className="flex items-center gap-1.5 shrink-0">
          {(selectedCollectionId !== 'all' ||
            selectedSize !== 'all' ||
            searchQuery.trim().length > 0) && (
            <button
              type="button"
              onClick={() => {
                onSelectCollection('all');
                onSelectSize('all');
                onSearchChange('');
                setSearchOpen(false);
              }}
              className="shrink-0 min-h-[34px] px-3 py-1 rounded-xl bg-[#141414] border border-[#262626] text-xs font-medium text-accent-sand hover:border-[#D8C7B2]/40 active:scale-95 transition-transform duration-150"
            >
              Limpiar
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSearch}
            aria-label={searchOpen ? 'Cerrar buscador' : 'Buscar por nombre o SKU'}
            aria-expanded={searchOpen}
            className={`shrink-0 inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl border text-xs active:scale-95 transition-transform duration-150 ${
              searchOpen || searchQuery.trim().length > 0
                ? 'bg-accent-sand/15 border-accent-sand/40 text-accent-sand'
                : 'bg-[#141414]/95 border-[#262626] text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40'
            }`}
          >
            {searchOpen ? (
              <X className="w-3.5 h-3.5" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Buscar</span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {searchOpen && (
          <m.div
            key="search-input-box"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: IOS_EASE }}
            className="relative"
          >
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar modelo o SKU (ej. Ferrari, F1-FER-01)..."
              autoFocus
              className="w-full min-h-[42px] pl-9 pr-10 py-2 rounded-xl appearance-none bg-[#141414] border border-[#262626] text-base sm:text-sm text-[#F5F5F5] caret-[#D8C7B2] placeholder:text-text-secondary/60 focus:outline-none focus:border-accent-sand/60"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary active:scale-95 transition-transform"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
