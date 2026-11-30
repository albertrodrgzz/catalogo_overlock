import { AnimatePresence, m } from 'framer-motion';
import { ChevronDown, Search, X } from 'lucide-react';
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
      {/* Fila 1: Píldoras horizontales de colecciones con indicador visual de scroll */}
      <div className="relative">
        <div
          role="group"
          aria-label="Filtrar por colección"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory py-0.5 pr-8"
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

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0A0A0A] to-transparent"
        />
      </div>

      {/* Fila 2: Barra utilitaria única (Talla + Ordenar + Limpiar + Buscar) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex items-center">
            <select
              value={selectedSize}
              onChange={(e) => onSelectSize(e.target.value as SizeKey | 'all')}
              aria-label="Filtrar por talla"
              className={`appearance-none min-h-[36px] pl-3 pr-7 rounded-xl bg-[#141414] border text-xs focus:border-[#D8C7B2]/60 focus:outline-none truncate ${
                selectedSize !== 'all'
                  ? 'border-[#D8C7B2]/60 text-[#D8C7B2] font-medium'
                  : 'border-[#262626] text-[#A1A1AA]'
              }`}
            >
              <option value="all">Talla: Todas</option>
              {availableSizes.map((size) => (
                <option key={size} value={size}>
                  Talla: {size}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className={`w-3.5 h-3.5 pointer-events-none absolute right-2.5 ${
                selectedSize !== 'all' ? 'text-[#D8C7B2]' : 'text-[#A1A1AA]'
              }`}
            />
          </div>

          <div className="relative flex items-center">
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as CatalogSortBy)}
              aria-label="Ordenar catálogo"
              className="appearance-none min-h-[36px] pl-3 pr-7 rounded-xl bg-[#141414] border border-[#262626] text-xs text-[#A1A1AA] hover:border-[#D8C7B2]/40 focus:border-[#D8C7B2]/60 focus:outline-none truncate"
            >
              <option value="newest">Más nuevos</option>
              <option value="price_asc">Menor precio</option>
              <option value="price_desc">Mayor precio</option>
            </select>
            <ChevronDown
              aria-hidden="true"
              className="w-3.5 h-3.5 text-[#A1A1AA] pointer-events-none absolute right-2.5"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(selectedCollectionId !== 'all' ||
            selectedSize !== 'all' ||
            searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                onSelectCollection('all');
                onSelectSize('all');
                onSearchChange('');
                setSearchOpen(false);
              }}
              className="text-[11px] font-medium text-[#D8C7B2] hover:underline px-1.5 min-h-[36px] shrink-0 active:scale-95 transition-transform duration-150"
            >
              Limpiar
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSearch}
            aria-label={searchOpen ? 'Cerrar buscador' : 'Buscar por nombre o SKU'}
            aria-expanded={searchOpen}
            className={`min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center active:scale-95 transition-transform duration-150 ${
              searchOpen || searchQuery.trim().length > 0
                ? 'bg-accent-sand/15 border-accent-sand/40 text-accent-sand'
                : 'bg-[#141414] border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F5] hover:border-[#D8C7B2]/40'
            }`}
          >
            {searchOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Search className="w-4 h-4" />
            )}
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
