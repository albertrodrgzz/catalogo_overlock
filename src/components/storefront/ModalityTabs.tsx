import { AnimatePresence, m } from 'framer-motion';
import type { Modality } from '../../types';
import { IOS_EASE, SPRING_PILL } from '../../utils/motion';

interface ModalityTabsProps {
  activeModality: Modality;
  onChange: (modality: Modality) => void;
  inmediataCount: number;
  bajoPedidoCount?: number;
}

export function ModalityTabs({
  activeModality,
  onChange,
  inmediataCount,
  bajoPedidoCount,
}: ModalityTabsProps) {
  const isInmediata = activeModality === 'inmediata';

  return (
    <div className="w-full space-y-2">
      <div
        role="tablist"
        aria-label="Modalidad de compra"
        className="relative grid grid-cols-2 p-1 rounded-full bg-[#141414]/88 backdrop-blur-md border border-[#262626]/90"
      >
        <button
          type="button"
          role="tab"
          aria-selected={isInmediata}
          onClick={() => onChange('inmediata')}
          className={`relative z-10 flex items-center justify-center gap-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-full font-display font-bold text-[11px] sm:text-xs uppercase tracking-wide whitespace-nowrap transition-colors duration-150 ${
            isInmediata
              ? 'text-accent-ink'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {isInmediata && (
            <m.span
              layoutId="modality-active-pill"
              transition={SPRING_PILL}
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-accent-sand -z-10"
            />
          )}
          <span>Entrega Inmediata</span>
          <span
            className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums-data ${
              isInmediata
                ? 'bg-accent-ink/15 text-accent-ink'
                : 'bg-bg-elevated text-text-secondary'
            }`}
          >
            {inmediataCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={!isInmediata}
          onClick={() => onChange('bajo_pedido')}
          className={`relative z-10 flex items-center justify-center gap-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-full font-display font-bold text-[11px] sm:text-xs uppercase tracking-wide whitespace-nowrap transition-colors duration-150 ${
            !isInmediata
              ? 'text-accent-ink'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {!isInmediata && (
            <m.span
              layoutId="modality-active-pill"
              transition={SPRING_PILL}
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-accent-sand -z-10"
            />
          )}
          <span>Bajo Pedido</span>
          {typeof bajoPedidoCount === 'number' && (
            <span
              className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums-data ${
                !isInmediata
                  ? 'bg-accent-ink/15 text-accent-ink'
                  : 'bg-bg-elevated text-text-secondary'
              }`}
            >
              {bajoPedidoCount}
            </span>
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {!isInmediata && (
          <m.div
            key="preorder-note"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: IOS_EASE }}
            className="px-3 py-1.5 rounded-xl bg-status-pedido-bg border border-accent-sand/25 text-center"
          >
            <p className="text-[11px] sm:text-xs font-medium text-accent-sand">
              Modalidad por encargo • Se aparta con el 50% de abono
            </p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
