import { m } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, type FormEvent, type ReactNode } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { ADMIN_MODAL_EASE } from '../../utils/motion';

interface AdminModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  titleId?: string;
  maxWidthClassName?: string;
  zIndexClassName?: string;
  disableClose?: boolean;
  asForm?: boolean;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function AdminModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  titleId = 'admin-modal-title',
  maxWidthClassName = 'md:max-w-lg',
  zIndexClassName = 'z-50',
  disableClose = false,
  asForm = false,
  onSubmit,
  footer,
  children,
}: AdminModalShellProps) {
  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, () => {
    if (!disableClose) onClose();
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, disableClose, onClose]);

  if (!isOpen) return null;

  const headerNode = (
    <div className="shrink-0 bg-bg-surface border-b border-border-subtle">
      {/* Drag handle visual en móvil */}
      <div className="md:hidden flex justify-center pt-2.5 pb-1">
        <span className="w-10 h-1 rounded-full bg-white/20" />
      </div>
      <div className="px-5 py-3 md:py-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary truncate"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-text-secondary truncate">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={disableClose}
          onClick={onClose}
          aria-label="Cerrar modal"
          className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors disabled:opacity-40 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const bodyAndFooter = (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4">
        {children}
      </div>
      {footer && (
        <div className="shrink-0 px-5 py-3.5 bg-bg-surface border-t border-border-subtle flex items-center justify-end gap-2">
          {footer}
        </div>
      )}
    </>
  );

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: ADMIN_MODAL_EASE }}
      onClick={() => {
        if (!disableClose) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 ${zIndexClassName} flex items-end md:items-center justify-center bg-black/75 backdrop-blur-md p-0 md:p-4 overscroll-none`}
    >
      <m.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ duration: 0.26, ease: ADMIN_MODAL_EASE }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClassName} max-h-[92dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-bg-surface border border-white/10 shadow-2xl overflow-hidden`}
      >
        {headerNode}

        {asForm ? (
          <form
            onSubmit={onSubmit}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {bodyAndFooter}
          </form>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {bodyAndFooter}
          </div>
        )}
      </m.div>
    </m.div>
  );
}
