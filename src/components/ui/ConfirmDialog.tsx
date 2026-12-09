import { AnimatePresence, m } from 'framer-motion';
import { AlertTriangle, Loader2, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { ADMIN_MODAL_EASE } from '../../utils/motion';

export type ConfirmDialogVariant = 'danger' | 'warning';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, () => {
    if (!loading) onCancel();
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onCancel]);

  const isDanger = variant === 'danger';

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          key="confirm-dialog-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: ADMIN_MODAL_EASE }}
          onClick={() => {
            if (!loading) onCancel();
          }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <m.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.22, ease: ADMIN_MODAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-bg-surface border border-white/10 shadow-2xl overflow-hidden"
          >
            <div className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`p-2.5 rounded-xl border shrink-0 ${
                    isDanger
                      ? 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text'
                      : 'bg-status-pedido-bg border-accent-sand/35 text-accent-sand'
                  }`}
                >
                  {isDanger ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={onCancel}
                  aria-label="Cerrar confirmación"
                  className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <h3
                  id="confirm-dialog-title"
                  className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary"
                >
                  {title}
                </h3>
                <p
                  id="confirm-dialog-desc"
                  className="text-xs text-text-secondary leading-relaxed"
                >
                  {description}
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-bg-primary/60 border-t border-border-subtle flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="min-h-[38px] px-4 rounded-xl border border-border-subtle text-xs font-display font-bold uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors disabled:opacity-40"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void onConfirm()}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-xs font-display font-extrabold uppercase tracking-wider transition-opacity disabled:opacity-60 ${
                  isDanger
                    ? 'bg-status-agotado text-white hover:opacity-90'
                    : 'bg-accent-sand text-accent-ink hover:opacity-90'
                }`}
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{confirmLabel}</span>
              </button>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
