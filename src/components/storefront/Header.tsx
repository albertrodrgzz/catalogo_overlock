import { Ruler, ShoppingBag } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  cartCount: number;
  onOpenQualityModal: () => void;
  onOpenCart: () => void;
  onLogoClick?: () => void;
}

export function Header({
  cartCount,
  onOpenQualityModal,
  onOpenCart,
  onLogoClick,
}: HeaderProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-bg-primary/90 backdrop-blur-md border-b border-border-subtle">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-center md:justify-between gap-3">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-sand rounded-xl py-1"
          aria-label="OVERLOCK Inicio"
        >
          {!logoError ? (
            <img
              src="/assets/logo-horizontal.webp"
              alt="OVERLOCK"
              onError={() => setLogoError(true)}
              className="h-7 sm:h-8 w-auto object-contain select-none"
            />
          ) : (
            <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight uppercase text-text-primary">
              OVERLOCK
            </span>
          )}
        </button>

        {/* Navegación rápida visible solo en escritorio; en móvil vive en FloatingDock */}
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQualityModal}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141414]/92 border border-[#262626]/90 text-xs font-medium text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 active:scale-[0.98] transition-all duration-200 whitespace-nowrap"
          >
            <Ruler className="w-3.5 h-3.5 text-accent-sand shrink-0" />
            <span>Calidad y Tallas</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir carrito (${cartCount} prendas)`}
            className="relative inline-flex items-center justify-center min-h-[38px] min-w-[40px] px-2.5 py-1.5 rounded-xl bg-[#141414]/92 border border-[#262626]/90 text-text-primary hover:border-[#D8C7B2]/40 active:scale-[0.98] transition-all duration-200"
          >
            <ShoppingBag className="w-4 h-4 text-text-primary" />
            {cartCount > 0 && (
              <span
                key={cartCount}
                className="animate-badge-pop absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold text-[10px] leading-[18px] text-center tabular-nums-data shadow-sm"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
