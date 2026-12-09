import { AnimatePresence, m } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { ADMIN_MODAL_EASE } from '../../utils/motion';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: ToastAction;
}

interface ToastStackProps {
  items: ToastItem[];
  onDismiss: (id: string) => void;
  position?: 'top' | 'bottom';
}

const VARIANT_META: Record<
  ToastVariant,
  {
    icon: typeof CheckCircle2;
    iconClass: string;
    barClass: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-status-inmediata-text',
    barClass: 'bg-status-inmediata-text',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-status-agotado-text',
    barClass: 'bg-status-agotado-text',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-accent-sand',
    barClass: 'bg-accent-sand',
  },
  info: {
    icon: Info,
    iconClass: 'text-accent-sand',
    barClass: 'bg-accent-sand',
  },
};

function ToastRow({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const durationMs = item.durationMs ?? 3600;
  const variant = item.variant ?? 'success';
  const meta = VARIANT_META[variant];
  const Icon = meta.icon;

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(item.id), durationMs);
    return () => window.clearTimeout(timer);
  }, [item.id, durationMs, onDismiss]);

  return (
    <m.div
      layout
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={{ duration: 0.22, ease: ADMIN_MODAL_EASE }}
      className="relative overflow-hidden rounded-2xl bg-[#141414]/90 backdrop-blur-xl border border-white/10 shadow-2xl pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2.5 px-3.5 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${meta.iconClass}`} />
          <span className="text-xs font-medium text-text-primary leading-snug">
            {item.message}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                onDismiss(item.id);
              }}
              className="px-2.5 py-1 rounded-full bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-[10px] hover:opacity-90 active:scale-95 transition-transform"
            >
              {item.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Cerrar notificación"
            className="p-1 rounded-lg text-text-secondary hover:text-text-primary hover:bg-white/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Barra de progreso delgada en la base */}
      <m.div
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: durationMs / 1000, ease: 'linear' }}
        style={{ transformOrigin: 'left' }}
        className={`h-0.5 w-full ${meta.barClass} opacity-80`}
      />
    </m.div>
  );
}

export function ToastStack({
  items,
  onDismiss,
  position = 'bottom',
}: ToastStackProps) {
  const visibleItems = useMemo(() => items.slice(-3), [items]);

  return (
    <div
      className={`fixed inset-x-4 sm:left-auto sm:right-6 sm:w-full sm:max-w-sm z-[80] flex flex-col gap-2 pointer-events-none ${
        position === 'top' ? 'top-4' : 'bottom-24 sm:bottom-6'
      }`}
    >
      <AnimatePresence initial={false}>
        {visibleItems.map((item) => (
          <ToastRow key={item.id} item={item} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
}

interface ToastProps {
  message: string | null;
  variant?: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  action?: ToastAction;
  onDismiss: () => void;
}

export function Toast({
  message,
  variant = 'success',
  actionLabel,
  onAction,
  action,
  onDismiss,
}: ToastProps) {
  const items = useMemo<ToastItem[]>(() => {
    if (!message) return [];
    const resolvedAction =
      action ??
      (actionLabel && onAction
        ? { label: actionLabel, onClick: onAction }
        : undefined);
    return [
      {
        id: `single-toast-${message}`,
        message,
        variant,
        action: resolvedAction,
      },
    ];
  }, [message, variant, action, actionLabel, onAction]);

  return <ToastStack items={items} onDismiss={() => onDismiss()} />;
}
