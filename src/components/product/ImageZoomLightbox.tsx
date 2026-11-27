import { AnimatePresence, m } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { IOS_EASE } from '../../utils/motion';

interface ImageZoomLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex: number;
  productName: string;
  onClose: () => void;
}

function getTouchDistance(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number }
): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

export function ImageZoomLightbox({
  isOpen,
  images,
  initialIndex,
  productName,
  onClose,
}: ImageZoomLightboxProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [showHint, setShowHint] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  useBodyScrollLock(isOpen && images.length > 0);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragStartRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
  const wasMouseDragRef = useRef<boolean>(false);

  const resetZoom = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(initialIndex);
    resetZoom();
    setShowHint(true);

    const timer = window.setTimeout(() => setShowHint(false), 2600);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialIndex, resetZoom]);

  // Cierre con Escape (detiene propagación para no cerrar el modal subyacente)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        resetZoom();
        setActiveIndex((prev) => (prev + 1) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        resetZoom();
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, images.length, onClose, resetZoom]);

  const clampTranslate = useCallback(
    (x: number, y: number, targetScale: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect || targetScale <= 1) return { x: 0, y: 0 };
      const maxX = (rect.width * (targetScale - 1)) / 2;
      const maxY = (rect.height * (targetScale - 1)) / 2;
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    []
  );

  const toggleZoomAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      setShowHint(false);
      if (scale > 1) {
        resetZoom();
        return;
      }

      const targetScale = 2.2;
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        setScale(targetScale);
        return;
      }

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const nextX = (centerX - clientX) * (targetScale - 1);
      const nextY = (centerY - clientY) * (targetScale - 1);
      setScale(targetScale);
      setTranslate(clampTranslate(nextX, nextY, targetScale));
    },
    [scale, resetZoom, clampTranslate]
  );

  // Eventos Touch (Pinch-to-zoom, doble toque, pan y swipe)
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = Date.now();
    if (e.touches.length === 2) {
      pinchStartRef.current = {
        dist: getTouchDistance(e.touches[0], e.touches[1]),
        scale,
      };
      dragStartRef.current = null;
      swipeStartXRef.current = null;
      setShowHint(false);
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (scale > 1) {
        dragStartRef.current = {
          startX: t.clientX,
          startY: t.clientY,
          originX: translate.x,
          originY: translate.y,
          moved: false,
        };
      } else {
        swipeStartXRef.current = t.clientX;
      }
    }
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      const nextScale = Math.min(3, Math.max(1, pinchStartRef.current.scale * ratio));
      setScale(nextScale);
      setTranslate((prev) => clampTranslate(prev.x, prev.y, nextScale));
      return;
    }

    if (e.touches.length === 1 && dragStartRef.current && scale > 1) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartRef.current.startX;
      const dy = t.clientY - dragStartRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragStartRef.current.moved = true;
      }
      setTranslate(
        clampTranslate(
          dragStartRef.current.originX + dx,
          dragStartRef.current.originY + dy,
          scale
        )
      );
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    lastTouchTimeRef.current = Date.now();
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }

    if (e.changedTouches.length === 1 && e.touches.length === 0) {
      const t = e.changedTouches[0];

      // Swipe entre fotos cuando scale === 1
      if (scale === 1 && swipeStartXRef.current !== null && images.length > 1) {
        const delta = t.clientX - swipeStartXRef.current;
        swipeStartXRef.current = null;
        if (Math.abs(delta) > 48) {
          if (delta < 0) {
            setActiveIndex((prev) => (prev + 1) % images.length);
          } else {
            setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
          }
          lastTapRef.current = null;
          return;
        }
      }
      swipeStartXRef.current = null;

      // Detectar doble toque si no hubo arrastre
      const wasDrag = dragStartRef.current?.moved ?? false;
      dragStartRef.current = null;

      if (!wasDrag) {
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (
          prevTap &&
          now - prevTap.time < 300 &&
          Math.hypot(t.clientX - prevTap.x, t.clientY - prevTap.y) < 28
        ) {
          lastTapRef.current = null;
          toggleZoomAtPoint(t.clientX, t.clientY);
        } else {
          lastTapRef.current = { time: now, x: t.clientX, y: t.clientY };
        }
      }
    }
  };

  // Eventos Mouse para escritorio (clic zoom + arrastre pan)
  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (Date.now() - lastTouchTimeRef.current < 500) return;
    wasMouseDragRef.current = false;
    if (scale <= 1) return;
    setIsDragging(true);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: translate.x,
      originY: translate.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStartRef.current.moved = true;
    }
    setTranslate(
      clampTranslate(
        dragStartRef.current.originX + dx,
        dragStartRef.current.originY + dy,
        scale
      )
    );
  };

  const handleMouseUp = () => {
    wasMouseDragRef.current = dragStartRef.current?.moved ?? false;
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const currentUrl = images[activeIndex] ?? images[0] ?? '';

  return (
    <AnimatePresence>
      {isOpen && images.length > 0 && (
        <m.div
          key="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoom de ${productName}`}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2, ease: IOS_EASE }}
          className="fixed inset-0 z-[60] bg-[#0A0A0A]/98 backdrop-blur-xl flex flex-col select-none overscroll-none touch-none"
        >
      {/* Barra superior */}
      <div className="shrink-0 h-14 px-4 flex items-center justify-between gap-3 z-10">
        <span className="px-2.5 py-1 rounded-md bg-bg-surface/90 border border-border-subtle text-xs font-display font-bold text-text-secondary tabular-nums-data">
          {activeIndex + 1} / {images.length}
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar visor de zoom"
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-bg-surface/90 border border-border-subtle text-text-primary hover:border-[#D8C7B2]/40 flex items-center justify-center active:scale-[0.95] transition-all duration-200"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Visor principal táctil */}
      <div
        ref={viewportRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={(e) => {
          if (Date.now() - lastTouchTimeRef.current < 500) return;
          if (wasMouseDragRef.current) {
            wasMouseDragRef.current = false;
            return;
          }
          toggleZoomAtPoint(e.clientX, e.clientY);
        }}
        className={`relative flex-1 overflow-hidden flex items-center justify-center touch-none ${
          scale > 1
            ? isDragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : 'cursor-zoom-in'
        }`}
      >
        <img
          src={currentUrl}
          alt={`${productName} — detalle ${activeIndex + 1}`}
          draggable={false}
          className="max-w-full max-h-full object-contain transition-transform duration-150 ease-out will-change-transform"
          style={{
            transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
          }}
        />

        {/* Flechas de navegación cuando hay múltiples fotos */}
        {images.length > 1 && scale === 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetZoom();
                setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
              }}
              aria-label="Imagen anterior"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-bg-surface/85 border border-border-subtle text-text-primary hover:border-[#D8C7B2]/40 items-center justify-center active:scale-[0.95] transition-all duration-200"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetZoom();
                setActiveIndex((prev) => (prev + 1) % images.length);
              }}
              aria-label="Imagen siguiente"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-bg-surface/85 border border-border-subtle text-text-primary hover:border-[#D8C7B2]/40 items-center justify-center active:scale-[0.95] transition-all duration-200"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Micro-indicación que se desvanece sola */}
        <div
          className={`pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-bg-surface/90 border border-border-subtle text-[11px] text-text-secondary whitespace-nowrap transition-opacity duration-500 ${
            showHint && scale === 1 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Pellizca o toca dos veces para hacer zoom
        </div>
      </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
