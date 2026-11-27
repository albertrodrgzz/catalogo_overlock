import { AnimatePresence, m } from 'framer-motion';
import { Ruler, X } from 'lucide-react';
import { useEffect } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { SIZE_KEYS, type SizeGuide } from '../../types';
import { IOS_EASE } from '../../utils/motion';
import { QualityEducationRow } from './QualityEducationRow';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeGuide?: SizeGuide | null;
}

const DEFAULT_SIZE_GUIDE: SizeGuide = {
  S: { width_cm: 48, length_cm: 68 },
  M: { width_cm: 51, length_cm: 71 },
  L: { width_cm: 54, length_cm: 74 },
  XL: { width_cm: 57, length_cm: 77 },
};

export function SizeGuideModal({
  isOpen,
  onClose,
  sizeGuide,
}: SizeGuideModalProps) {
  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, onClose]);

  const guide = sizeGuide ?? DEFAULT_SIZE_GUIDE;

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          key="size-guide-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Calidad y Guía de Tallas"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: IOS_EASE }}
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 overscroll-none touch-none"
          onClick={onClose}
        >
          <m.div
            key="size-guide-sheet"
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ duration: 0.26, ease: IOS_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-[#141414]/95 backdrop-blur-md border border-[#262626]/90 shadow-2xl touch-auto"
          >
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-accent-sand" />
            <h2 className="font-display font-extrabold text-base uppercase tracking-tight text-text-primary">
              Calidad y Guía de Tallas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de tallas"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 transition-transform duration-150 active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >

        <QualityEducationRow />

        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-accent-sand">
              Medidas en centímetros (Corte Clásico)
            </h3>
            <span className="text-[11px] text-text-secondary">± 1 cm</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-surface">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-bg-elevated text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                  <th className="py-2.5 px-4">Talla</th>
                  <th className="py-2.5 px-4">Ancho de pecho</th>
                  <th className="py-2.5 px-4">Largo total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm tabular-nums-data">
                {SIZE_KEYS.map((size) => (
                  <tr key={size} className="hover:bg-bg-elevated/40">
                    <td className="py-2.5 px-4 font-display font-bold text-accent-sand">
                      {size}
                    </td>
                    <td className="py-2.5 px-4 text-text-primary">
                      {guide[size]?.width_cm ?? DEFAULT_SIZE_GUIDE[size].width_cm}{' '}
                      cm
                    </td>
                    <td className="py-2.5 px-4 text-text-primary">
                      {guide[size]?.length_cm ??
                        DEFAULT_SIZE_GUIDE[size].length_cm}{' '}
                      cm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-bg-surface border border-border-subtle space-y-1.5 text-xs text-text-secondary leading-relaxed">
          <p className="font-display font-bold uppercase tracking-wider text-[11px] text-text-primary">
            ¿Cómo medir tu franela favorita?
          </p>
          <p>
            Extiende una franela tuya que te quede bien sobre una superficie
            plana. Mide el <strong className="text-text-primary">ancho</strong>{' '}
            de axila a axila (2 cm debajo de la manga) y el{' '}
            <strong className="text-text-primary">largo</strong> desde la costura
            del hombro junto al cuello hasta el ruedo inferior.
          </p>
        </div>
        </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
