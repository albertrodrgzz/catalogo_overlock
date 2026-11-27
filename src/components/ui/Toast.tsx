import { AnimatePresence, m } from 'framer-motion';
import { Check, ShoppingBag } from 'lucide-react';
import { useEffect } from 'react';
import { IOS_EASE } from '../../utils/motion';

interface ToastProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

export function Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <AnimatePresence>
      {message && (
        <m.div
          key="global-toast"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.22, ease: IOS_EASE }}
          className="fixed bottom-24 inset-x-4 mx-auto max-w-sm z-[60] pointer-events-auto"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#1C1C1C]/95 backdrop-blur-md border border-accent-sand/40 shadow-2xl">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-5 h-5 rounded-full bg-accent-sand text-accent-ink flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 stroke-[2.5]" />
              </span>
              <span className="text-xs font-medium text-text-primary truncate">
                {message}
              </span>
            </div>

            {actionLabel && onAction && (
              <m.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  onAction();
                  onDismiss();
                }}
                className="inline-flex items-center gap-1 shrink-0 px-3 py-1.5 rounded-full bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-[10px] hover:opacity-90 transition-opacity duration-150"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>{actionLabel}</span>
              </m.button>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
