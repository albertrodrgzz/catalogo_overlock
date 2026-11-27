import { AnimatePresence, m } from 'framer-motion';
import { ArrowRight, ArrowUp, Ruler } from 'lucide-react';
import { formatPriceBcv } from '../../utils/formatters';
import { IOS_EASE, SPRING_PILL } from '../../utils/motion';

interface FloatingDockProps {
  totalItems: number;
  payToday: number;
  isHidden: boolean;
  onScrollTop: () => void;
  onOpenQualityModal: () => void;
  onOpenCart: () => void;
}

export function FloatingDock({
  totalItems,
  payToday,
  isHidden,
  onScrollTop,
  onOpenQualityModal,
  onOpenCart,
}: FloatingDockProps) {
  const hasItems = totalItems > 0;

  return (
    <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] pointer-events-none">
      <AnimatePresence mode="wait">
        {!isHidden && (
          <m.div
            key="floating-dock-shell"
            layout
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ duration: 0.22, ease: IOS_EASE }}
            className="pointer-events-auto"
          >
            <AnimatePresence mode="wait" initial={false}>
              {!hasItems ? (
                /* Estado 1 — Exploración (Carrito vacío) */
                <m.nav
                  key="dock-explore"
                  layout
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={SPRING_PILL}
                  aria-label="Navegación rápida"
                  className="inline-flex items-center gap-1 rounded-full bg-[#141414]/90 backdrop-blur-xl border border-[#262626] shadow-[0_8px_32px_rgba(0,0,0,0.65)] p-1.5"
                >
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={onScrollTop}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full text-xs font-display font-bold uppercase tracking-wider text-text-primary hover:bg-bg-elevated transition-colors duration-150"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-accent-sand shrink-0" />
                    <span>Inicio</span>
                  </m.button>

                  <span className="w-px h-5 bg-[#262626]" aria-hidden="true" />

                  <m.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={onOpenQualityModal}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors duration-150"
                  >
                    <Ruler className="w-3.5 h-3.5 text-accent-sand shrink-0" />
                    <span>Calidad y Tallas</span>
                  </m.button>
                </m.nav>
              ) : (
                /* Estado 2 — Intención de Compra (1+ prendas en carrito) */
                <m.div
                  key="dock-intent"
                  layout
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={SPRING_PILL}
                  className="flex items-center gap-2 max-w-full"
                >
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={onOpenQualityModal}
                    aria-label="Calidad y Guía de Tallas"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[#141414]/90 backdrop-blur-xl border border-[#262626] shadow-[0_8px_32px_rgba(0,0,0,0.65)] flex items-center justify-center text-accent-sand hover:border-[#D8C7B2]/40 transition-colors duration-150 shrink-0"
                  >
                    <Ruler className="w-4 h-4" />
                  </m.button>

                  <m.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={onOpenCart}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#D8C7B2] text-[#0A0A0A] shadow-[0_10px_35px_rgba(216,199,178,0.22)] font-display font-bold text-xs sm:text-sm tracking-wide inline-flex items-center gap-2 hover:opacity-95 transition-opacity duration-150"
                  >
                    <m.span
                      key={totalItems}
                      initial={{ scale: 1.15 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.2, ease: IOS_EASE }}
                      className="whitespace-nowrap"
                    >
                      Ver mi pedido ({totalItems})
                    </m.span>
                    <span aria-hidden="true" className="opacity-50">
                      •
                    </span>
                    <span className="tabular-nums-data whitespace-nowrap">
                      {formatPriceBcv(payToday)}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </m.button>
                </m.div>
              )}
            </AnimatePresence>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
