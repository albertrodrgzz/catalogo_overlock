import { AnimatePresence, m } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Info,
  Maximize2,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { useCart, MAX_RETAIL_ON_DEMAND } from '../../context/CartContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { trackAddToCart, trackProductView } from '../../services/analyticsService';
import { isProductSoldOut } from '../../services/catalogService';
import {
  SIZE_KEYS,
  type Collection,
  type Modality,
  type Product,
  type SizeKey,
} from '../../types';
import { formatPriceBcv } from '../../utils/formatters';
import { IOS_EASE } from '../../utils/motion';
import { getScarcityLabel } from '../../utils/stock';
import { buildRestockWhatsappUrl } from '../../utils/whatsapp';
import { ImageZoomLightbox } from './ImageZoomLightbox';
import { QualityEducationRow } from './QualityEducationRow';

interface ProductDetailModalProps {
  product: Product | null;
  forcePreorder?: boolean;
  whatsappNumber?: string;
  collections: Collection[];
  onClose: () => void;
  onOpenSizeGuide: () => void;
  onAddedToCart: (message: string) => void;
  onShareCopied?: (message: string) => void;
  onRecordView?: (productId: string) => void;
}

export function ProductDetailModal({
  product,
  forcePreorder = false,
  whatsappNumber = '',
  collections,
  onClose,
  onOpenSizeGuide,
  onAddedToCart,
  onShareCopied,
  onRecordView,
}: ProductDetailModalProps) {
  const {
    items,
    addItem,
    getItemQuantity,
    bajoPedidoUnits,
    totalUnits,
    openCart,
  } = useCart();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<SizeKey | null>(null);
  const [draftQuantities, setDraftQuantities] = useState<
    Partial<Record<SizeKey, number>>
  >({});
  const [preorderOverrides, setPreorderOverrides] = useState<
    Partial<Record<SizeKey, boolean>>
  >({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [justAddedBanner, setJustAddedBanner] = useState(false);
  const addedTimerRef = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  useBodyScrollLock(Boolean(product));
  useModalBackHandler(Boolean(product), onClose);

  const soldOut = product ? isProductSoldOut(product) : false;
  const scarcityLabel = product ? getScarcityLabel(product) : null;
  const isBasePreorder = Boolean(
    product && (product.modality === 'bajo_pedido' || soldOut || forcePreorder)
  );

  const getSizeStock = (size: SizeKey): number => {
    if (!product || product.modality !== 'inmediata') return 0;
    return Math.max(0, Number(product.stock_by_size?.[size] ?? 0));
  };

  const isSizePreorderAllowed = (size: SizeKey): boolean => {
    if (!product) return false;
    return product.preorder_sizes?.[size] !== false;
  };

  const isSizeEnabled = (size: SizeKey): boolean => {
    if (!product || soldOut) return false;
    if (isBasePreorder) {
      return isSizePreorderAllowed(size);
    }
    return getSizeStock(size) > 0 || isSizePreorderAllowed(size);
  };

  const getEffectiveModalityForSize = (
    size: SizeKey,
    overridesMap: Partial<Record<SizeKey, boolean>> = preorderOverrides
  ): Modality => {
    if (!product) return 'inmediata';
    if (isBasePreorder) return 'bajo_pedido';
    const sizeStock = getSizeStock(size);
    const preorderAllowed = isSizePreorderAllowed(size);
    const inCartInmediata = getItemQuantity(product.id, size, 'inmediata');
    const remainingInmediata = Math.max(0, sizeStock - inCartInmediata);
    if (
      preorderAllowed &&
      (sizeStock === 0 ||
        Boolean(overridesMap[size]) ||
        remainingInmediata <= 0)
    ) {
      return 'bajo_pedido';
    }
    return 'inmediata';
  };

  const selectedSizeStock = selectedSize ? getSizeStock(selectedSize) : 0;
  const selectedSizePreorderAllowed = selectedSize
    ? isSizePreorderAllowed(selectedSize)
    : false;
  const inCartInmediataForSize =
    product && selectedSize && product.modality === 'inmediata'
      ? getItemQuantity(product.id, selectedSize, 'inmediata')
      : 0;
  const remainingInmediataForSize =
    product && selectedSize && product.modality === 'inmediata'
      ? Math.max(0, selectedSizeStock - inCartInmediataForSize)
      : 0;

  const effectiveModality: Modality = selectedSize
    ? getEffectiveModalityForSize(selectedSize)
    : isBasePreorder
      ? 'bajo_pedido'
      : 'inmediata';

  const images = useMemo(() => {
    if (!product) return [];
    return product.images.length > 0
      ? product.images
      : ['/assets/emblema-circular.webp'];
  }, [product]);

  const collectionName = useMemo(() => {
    if (!product) return '';
    return (
      collections.find((c) => c.id === product.collection_id)?.name ??
      'OVERLOCK'
    );
  }, [collections, product]);

  const productCartLines = useMemo(() => {
    if (!product) return [];
    return items
      .filter((item) => item.productId === product.id)
      .sort((a, b) => {
        const sizeDiff = SIZE_KEYS.indexOf(a.size) - SIZE_KEYS.indexOf(b.size);
        if (sizeDiff !== 0) return sizeDiff;
        return a.modality === b.modality ? 0 : a.modality === 'inmediata' ? -1 : 1;
      });
  }, [items, product]);

  // Efecto al abrir un producto: analítica deduplicada + historial reciente + reset
  useEffect(() => {
    if (!product) return;
    trackProductView(product.id, product.modality);
    onRecordView?.(product.id);
    setActiveImageIdx(0);
    setPreorderOverrides({});
    setLightboxOpen(false);
    setJustAddedBanner(false);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
      addedTimerRef.current = null;
    }

    setSelectedSize(null);
    setDraftQuantities({
      S: 0,
      M: 0,
      L: 0,
      XL: 0,
    });
  }, [product, isBasePreorder, onRecordView]);

  // Cierre con Escape (solo si el Lightbox de zoom no está abierto)
  useEffect(() => {
    if (!product || lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [product, lightboxOpen, onClose]);

  const totalDraftPreorderUnits = product
    ? SIZE_KEYS.reduce((sum, sz) => {
        const q = draftQuantities[sz] ?? 0;
        if (q <= 0) return sum;
        return getEffectiveModalityForSize(sz) === 'bajo_pedido' ? sum + q : sum;
      }, 0)
    : 0;

  const getMaxDraftForSize = (
    size: SizeKey,
    overridesMap: Partial<Record<SizeKey, boolean>> = preorderOverrides
  ): number => {
    if (!product || !isSizeEnabled(size)) return 0;
    const mod = getEffectiveModalityForSize(size, overridesMap);
    if (mod === 'inmediata') {
      const sizeStock = getSizeStock(size);
      const inCartImm = getItemQuantity(product.id, size, 'inmediata');
      return Math.max(0, sizeStock - inCartImm);
    }
    const currentInThisSize = draftQuantities[size] ?? 0;
    const otherDraftPreorder = Math.max(
      0,
      totalDraftPreorderUnits - currentInThisSize
    );
    return Math.max(
      0,
      MAX_RETAIL_ON_DEMAND - bajoPedidoUnits - otherDraftPreorder
    );
  };

  const stockForSelected =
    product && selectedSize && effectiveModality === 'inmediata'
      ? selectedSizeStock
      : null;

  const inCartQty =
    product && selectedSize
      ? getItemQuantity(product.id, selectedSize, effectiveModality)
      : 0;

  const remainingAddable =
    stockForSelected !== null
      ? Math.max(0, stockForSelected - inCartQty)
      : null;

  const remainingRetailPreorder =
    effectiveModality === 'bajo_pedido'
      ? Math.max(0, MAX_RETAIL_ON_DEMAND - bajoPedidoUnits - totalDraftPreorderUnits)
      : null;

  const isInmediataAtMax =
    effectiveModality === 'inmediata' &&
    remainingAddable !== null &&
    remainingAddable <= 0;

  const isPreorderAtMax =
    effectiveModality === 'bajo_pedido' &&
    MAX_RETAIL_ON_DEMAND - bajoPedidoUnits <= 0;

  const activeDraftQty = selectedSize ? (draftQuantities[selectedSize] ?? 0) : 0;
  const maxForSelected = selectedSize ? getMaxDraftForSize(selectedSize) : 0;

  const draftEntries = product
    ? product.enabled_sizes
        .map((sz) => ({
          size: sz,
          qty: draftQuantities[sz] ?? 0,
          modality: getEffectiveModalityForSize(sz),
        }))
        .filter((entry) => entry.qty > 0)
    : [];

  const totalDraftQty = draftEntries.reduce((sum, e) => sum + e.qty, 0);
  const canAdd = Boolean(product) && !soldOut && totalDraftQty > 0;

  const handleSelectSize = (size: SizeKey) => {
    if (soldOut || !isSizeEnabled(size)) return;
    setSelectedSize(size);
    setJustAddedBanner(false);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
      addedTimerRef.current = null;
    }

    const currentQty = draftQuantities[size] ?? 0;
    if (currentQty === 0) {
      const cap = getMaxDraftForSize(size);
      if (cap >= 1) {
        setDraftQuantities((prev) => ({ ...prev, [size]: 1 }));
      }
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(delta) < 40) return;
    if (delta < 0) {
      setActiveImageIdx((prev) => (prev + 1) % images.length);
    } else {
      setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  const handleAddToCart = () => {
    if (!product || draftEntries.length === 0) return;

    let addedTotal = 0;
    for (const entry of draftEntries) {
      const cap =
        entry.modality === 'inmediata'
          ? Math.max(
              0,
              getSizeStock(entry.size) -
                getItemQuantity(product.id, entry.size, 'inmediata')
            )
          : Math.max(0, MAX_RETAIL_ON_DEMAND - bajoPedidoUnits);
      const safeQty = Math.min(entry.qty, cap);
      if (safeQty <= 0) continue;

      const added = addItem(product, entry.size, safeQty, entry.modality);
      if (added) {
        trackAddToCart(product.id, entry.size, entry.modality, safeQty);
        addedTotal += safeQty;
      }
    }

    if (addedTotal <= 0) return;

    onAddedToCart(
      addedTotal === 1
        ? 'Agregado al carrito • 1 prenda'
        : `Agregado al carrito • ${addedTotal} prendas`
    );
    setDraftQuantities({ S: 0, M: 0, L: 0, XL: 0 });
    setSelectedSize(null);
    setPreorderOverrides({});
    setJustAddedBanner(true);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setJustAddedBanner(false);
      addedTimerRef.current = null;
    }, 1200);
  };

  const handleShare = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/?producto=${encodeURIComponent(
      product.sku
    )}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${product.name} — OVERLOCK`,
          text: `Mira esta franela de OVERLOCK (${product.sku}) — $${product.price_bcv} BCV`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onShareCopied?.('Enlace de prenda copiado');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onShareCopied?.('Enlace de prenda copiado');
    }
  };

  return (
    <>
      <AnimatePresence>
        {product && (
          <m.div
            key="product-detail-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: IOS_EASE }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm sm:p-4 overscroll-none touch-none"
            onClick={onClose}
          >
            <m.div
              key={product.id}
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ duration: 0.28, ease: IOS_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-[100dvh] sm:h-auto sm:max-h-[92dvh] sm:max-w-4xl bg-[#141414]/95 backdrop-blur-md sm:border sm:border-[#262626]/90 sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl touch-auto"
            >
        {/* Barra superior de navegación */}
        <div className="shrink-0 h-14 px-3.5 sm:px-5 border-b border-border-subtle bg-bg-primary/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Volver al catálogo"
              className="inline-flex items-center gap-1.5 min-w-[44px] min-h-[44px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-xs font-medium text-text-primary hover:border-[#D8C7B2]/40 active:scale-95 transition-transform duration-150"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label={`Compartir ${product.name}`}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-bg-surface border border-border-subtle text-text-secondary hover:text-accent-sand hover:border-[#D8C7B2]/40 flex items-center justify-center active:scale-95 transition-transform duration-150"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <span className="text-[11px] font-display font-bold uppercase tracking-widest text-text-secondary truncate">
            {collectionName}
          </span>

          <button
            type="button"
            onClick={() => {
              onClose();
              openCart();
            }}
            aria-label={`Ver carrito (${totalUnits} prendas)`}
            className="relative inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-text-primary hover:border-[#D8C7B2]/40 active:scale-95 transition-transform duration-150"
          >
            <ShoppingBag className="w-4 h-4" />
            {totalUnits > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#E5D7C1] text-[#0A0A0A] ring-2 ring-[#141414] font-display font-extrabold text-[10px] leading-[19px] text-center tabular-nums-data">
                {totalUnits > 99 ? '99+' : totalUnits}
              </span>
            )}
          </button>
        </div>

        {/* Contenido scrollable */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-6 py-4 sm:py-6"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-7 items-start">
            {/* Galería (con miniaturas laterales verticales cuando hay 2-3 fotos) */}
            <div className="md:col-span-6 flex gap-2.5 sm:gap-3">
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                onClick={() => setLightboxOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLightboxOpen(true);
                  }
                }}
                aria-label="Ampliar imagen en pantalla completa"
                className="relative flex-1 aspect-[4/5] rounded-xl overflow-hidden bg-bg-surface border border-border-subtle select-none cursor-zoom-in group"
              >
                <img
                  src={images[activeImageIdx] ?? images[0]}
                  alt={`${product.name} — vista ${activeImageIdx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                />

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/65 backdrop-blur-sm border border-white/10 text-text-primary/85 flex items-center justify-center"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>

                {images.length > 1 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm"
                  >
                    {images.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-label={`Ver imagen ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === activeImageIdx
                            ? 'w-4 bg-accent-sand'
                            : 'w-1.5 bg-text-secondary/50'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex flex-col gap-2 w-14 sm:w-16 shrink-0">
                  {images.slice(0, 3).map((imgUrl, idx) => {
                    const isActive = idx === activeImageIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-label={`Miniatura ${idx + 1}`}
                        className={`aspect-[4/5] w-full rounded-lg overflow-hidden border active:scale-95 transition-all duration-150 ${
                          isActive
                            ? 'border-[#E5D7C1] ring-1 ring-[#E5D7C1]/40 opacity-100'
                            : 'border-border-subtle opacity-55 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Columna derecha: info, tallas, educación */}
            <div className="md:col-span-6 space-y-5">
              {/* Encabezado de producto */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {soldOut ? (
                    <span className="px-2 py-0.5 rounded-md bg-status-agotado-bg border border-status-agotado/50 text-status-agotado-text font-display font-bold uppercase tracking-wider text-[10px]">
                      AGOTADO
                    </span>
                  ) : effectiveModality === 'inmediata' ? (
                    <span className="px-2 py-0.5 rounded-md bg-status-inmediata-bg border border-status-inmediata/40 text-status-inmediata-text font-display font-bold uppercase tracking-wider text-[10px]">
                      Entrega Inmediata
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-[10px]">
                      Bajo Pedido • 50% Abono
                    </span>
                  )}

                  {scarcityLabel && !soldOut && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-status-pedido-bg border border-accent-sand/35 text-accent-sand font-display font-bold uppercase tracking-wider text-[10px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-sand shrink-0" />
                      <span>{scarcityLabel}</span>
                    </span>
                  )}

                  <span className="text-[11px] uppercase tracking-wider text-text-secondary tabular-nums-data">
                    SKU: {product.sku}
                  </span>
                </div>

                <h2 className="font-display font-extrabold text-xl sm:text-2xl uppercase tracking-tight text-text-primary leading-tight">
                  {product.name}
                </h2>

                <div className="flex items-baseline gap-2.5 pt-0.5">
                  <span className="text-xl sm:text-2xl font-bold text-text-primary tabular-nums-data">
                    {formatPriceBcv(product.price_bcv)}
                  </span>
                </div>
              </div>

              {/* Selector de tallas */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold uppercase tracking-wider text-xs text-text-primary">
                    Talla
                  </span>

                  <button
                    type="button"
                    onClick={onOpenSizeGuide}
                    className="inline-flex items-center gap-1 min-h-[44px] px-2 -mr-2 text-xs font-medium text-accent-sand hover:underline active:scale-95 transition-transform duration-150"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Guía de Tallas</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {product.enabled_sizes.map((size) => {
                    const enabled = isSizeEnabled(size);
                    const isSelected = selectedSize === size;
                    const sizeStock = getSizeStock(size);
                    const isEncargoOnly =
                      !isBasePreorder &&
                      sizeStock === 0 &&
                      isSizePreorderAllowed(size);
                    const draftQty = draftQuantities[size] ?? 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!enabled}
                        onClick={() => handleSelectSize(size)}
                        className={`relative min-w-[54px] min-h-[46px] px-3.5 py-1 rounded-xl font-display font-bold text-sm tabular-nums-data border flex flex-col items-center justify-center leading-tight active:scale-95 transition-transform duration-150 ${
                          !enabled
                            ? 'bg-bg-primary/40 border-border-subtle text-text-secondary/35 line-through cursor-not-allowed'
                            : isSelected
                              ? 'bg-accent-sand border-accent-sand text-accent-ink shadow-sm'
                              : 'bg-bg-primary/80 border-border-subtle text-text-primary hover:border-[#D8C7B2]/40'
                        }`}
                      >
                        <span>{size}</span>
                        {isEncargoOnly && (
                          <span
                            className={`text-[9px] font-medium tracking-wide ${
                              isSelected
                                ? 'text-accent-ink/80'
                                : 'text-accent-sand/90'
                            }`}
                          >
                            Encargo
                          </span>
                        )}
                        {draftQty > 0 && (
                          <span
                            aria-label={`${draftQty} seleccionadas`}
                            className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full border font-display font-extrabold text-[10px] leading-[16px] text-center tabular-nums-data shadow-sm ${
                              isSelected
                                ? 'bg-[#141414] text-accent-sand border-accent-sand'
                                : 'bg-accent-sand text-accent-ink border-[#141414]'
                            }`}
                          >
                            {draftQty}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {draftEntries.length > 0 && (
                  <p className="text-xs text-text-secondary tabular-nums-data">
                    <span className="text-text-primary font-medium">
                      Selección actual:{' '}
                    </span>
                    <span className="text-accent-sand font-semibold">
                      {draftEntries
                        .map((entry) => `${entry.qty}× Talla ${entry.size}`)
                        .join(' · ')}
                    </span>
                  </p>
                )}

                {productCartLines.length > 0 && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-bg-surface/80 border border-[#262626] text-xs">
                    <p className="text-text-secondary tabular-nums-data truncate">
                      <span className="text-text-primary font-medium">
                        Ya en tu bolsa:{' '}
                      </span>
                      <span className="text-accent-sand font-semibold">
                        {productCartLines
                          .map((line) =>
                            product.modality === 'inmediata' &&
                            line.modality === 'bajo_pedido'
                              ? `${line.quantity}× Talla ${line.size} (Encargo)`
                              : `${line.quantity}× Talla ${line.size}`
                          )
                          .join(' · ')}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openCart();
                      }}
                      className="shrink-0 min-h-[44px] px-2 -my-1.5 -mr-2 inline-flex items-center font-display font-bold text-accent-sand hover:underline whitespace-nowrap active:scale-95 transition-transform duration-150"
                    >
                      Ver bolsa →
                    </button>
                  </div>
                )}

                {/* Mensaje de stock restante o estado bajo pedido */}
                {effectiveModality === 'inmediata' &&
                  stockForSelected !== null &&
                  stockForSelected > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-text-secondary tabular-nums-data">
                        {stockForSelected <= 3 ? (
                          <span className="text-accent-sand font-medium">
                            {stockForSelected === 1
                              ? 'Última unidad disponible'
                              : `Últimas ${stockForSelected} disponibles`}
                          </span>
                        ) : (
                          <span>{stockForSelected} unidades disponibles</span>
                        )}
                        {inCartQty > 0 && (
                          <span className="text-text-secondary">
                            {' '}
                            • Ya tienes {inCartQty} en tu carrito
                          </span>
                        )}
                      </p>

                      {!isBasePreorder &&
                        selectedSize &&
                        selectedSizePreorderAllowed && (
                          <p className="text-xs text-text-secondary">
                            ¿Necesitas más unidades o prefieres encargarla?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                const nextOverrides = {
                                  ...preorderOverrides,
                                  [selectedSize]: true,
                                };
                                setPreorderOverrides(nextOverrides);
                                const cap = getMaxDraftForSize(
                                  selectedSize,
                                  nextOverrides
                                );
                                setDraftQuantities((prev) => ({
                                  ...prev,
                                  [selectedSize]: Math.min(
                                    Math.max(1, prev[selectedSize] ?? 1),
                                    cap
                                  ),
                                }));
                              }}
                              className="font-display font-bold text-accent-sand hover:underline active:scale-95 transition-transform duration-150"
                            >
                              Pedir Bajo Pedido (50% abono)
                            </button>
                          </p>
                        )}
                    </div>
                  )}

                {!soldOut && effectiveModality === 'bajo_pedido' && (
                  <div className="space-y-1.5">
                    <div className="rounded-xl bg-[#141414]/90 border border-accent-sand/25 px-3 py-2.5 flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-accent-sand shrink-0 mt-0.5" />
                      <p className="text-xs text-text-secondary leading-relaxed">
                        Tallas sujetas a confirmación: verificamos disponibilidad
                        exacta antes de solicitar tu{' '}
                        <strong className="text-accent-sand">50% de abono</strong>.
                        El 50% restante se cancela contra entrega.
                      </p>
                    </div>

                    {!isBasePreorder &&
                      selectedSize &&
                      selectedSizeStock > 0 &&
                      (remainingInmediataForSize > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const nextOverrides = {
                              ...preorderOverrides,
                              [selectedSize]: false,
                            };
                            setPreorderOverrides(nextOverrides);
                            setDraftQuantities((prev) => ({
                              ...prev,
                              [selectedSize]: Math.min(
                                Math.max(1, prev[selectedSize] ?? 1),
                                remainingInmediataForSize
                              ),
                            }));
                          }}
                          className="inline-flex items-center text-xs font-display font-bold text-status-inmediata-text hover:underline active:scale-95 transition-transform duration-150"
                        >
                          ← Volver a Entrega Inmediata ({remainingInmediataForSize}{' '}
                          disp.)
                        </button>
                      ) : (
                        <p className="text-[11px] text-text-secondary">
                          Stock físico en tu bolsa. Puedes sumar unidades
                          adicionales{' '}
                          <span className="text-accent-sand font-medium">
                            Bajo Pedido (50% abono)
                          </span>{' '}
                          con +.
                        </p>
                      ))}

                    {(isPreorderAtMax ||
                      (remainingRetailPreorder !== null &&
                        remainingRetailPreorder <= 0)) && (
                      <p className="text-[11px] text-accent-sand">
                        Límite detal alcanzado ({MAX_RETAIL_ON_DEMAND} prendas
                        bajo pedido en carrito/selección). Para 12+, cotiza al
                        mayor desde tu carrito.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Bloque fijo de Educación de Calidad (4 íconos) */}
              <QualityEducationRow />
            </div>
          </div>
        </div>

        {/* Sticky Bottom Bar: selector de cantidad + CTA (o estado Agotado + WhatsApp reposición) */}
        <div className="shrink-0 border-t border-border-subtle bg-bg-primary/85 backdrop-blur-md px-3.5 sm:px-6 py-3">
          {soldOut && product ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled
                className="w-full min-h-[44px] h-11 px-4 rounded-full bg-bg-surface border border-status-agotado/45 text-status-agotado-text font-display font-extrabold uppercase tracking-wider text-xs cursor-not-allowed opacity-85"
              >
                PRENDA AGOTADA
              </button>
              <a
                href={buildRestockWhatsappUrl(
                  whatsappNumber,
                  product.sku,
                  product.name
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[40px] px-4 py-2 rounded-full border border-border-subtle text-text-secondary hover:text-accent-sand hover:border-accent-sand/40 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Consultar reposición por WhatsApp</span>
              </a>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div
                className="inline-flex items-center rounded-xl bg-bg-surface border border-border-subtle h-11 min-h-[44px] shrink-0 overflow-hidden"
                aria-label="Cantidad"
              >
                <button
                  type="button"
                  disabled={!selectedSize || activeDraftQty <= 0}
                  onClick={() => {
                    if (!selectedSize) return;
                    setDraftQuantities((prev) => ({
                      ...prev,
                      [selectedSize]: Math.max(
                        0,
                        (prev[selectedSize] ?? 0) - 1
                      ),
                    }));
                  }}
                  aria-label="Disminuir cantidad"
                  className="w-11 min-w-[44px] h-full flex items-center justify-center text-text-primary disabled:text-text-secondary/35 hover:bg-bg-elevated active:scale-95 transition-transform duration-150"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-display font-bold text-sm tabular-nums-data text-text-primary">
                  {activeDraftQty}
                </span>
                <button
                  type="button"
                  disabled={
                    !selectedSize ||
                    !isSizeEnabled(selectedSize) ||
                    activeDraftQty >= maxForSelected
                  }
                  onClick={() => {
                    if (!selectedSize) return;
                    setDraftQuantities((prev) => ({
                      ...prev,
                      [selectedSize]: Math.min(
                        maxForSelected,
                        (prev[selectedSize] ?? 0) + 1
                      ),
                    }));
                  }}
                  aria-label="Aumentar cantidad"
                  className="w-11 min-w-[44px] h-full flex items-center justify-center text-text-primary disabled:text-text-secondary/35 hover:bg-bg-elevated active:scale-95 transition-transform duration-150"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!canAdd && !justAddedBanner}
                onClick={handleAddToCart}
                className="flex-1 min-h-[44px] h-11 px-3.5 sm:px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-[11px] sm:text-sm inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-95 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-transform duration-150"
              >
                {justAddedBanner ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">
                      Agregado a tu bolsa
                    </span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">
                      {totalDraftQty === 0
                        ? !selectedSize
                          ? 'Selecciona una talla'
                          : isInmediataAtMax
                            ? 'Ya tienes el stock máximo en tu carrito'
                            : isPreorderAtMax
                              ? `Tope detal alcanzado (máx. ${MAX_RETAIL_ON_DEMAND})`
                              : 'Selecciona cantidad'
                        : draftEntries.length === 1
                          ? draftEntries[0].modality === 'bajo_pedido'
                            ? `APARTAR ${draftEntries[0].qty}× TALLA ${draftEntries[0].size} (50%)`
                            : `AGREGAR ${draftEntries[0].qty}× TALLA ${draftEntries[0].size}`
                          : draftEntries.every(
                                (e) => e.modality === 'bajo_pedido'
                              )
                            ? `APARTAR ${totalDraftQty} PRENDAS (50%)`
                            : `AGREGAR ${totalDraftQty} PRENDAS`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      <ImageZoomLightbox
        isOpen={Boolean(product) && lightboxOpen}
        images={images}
        initialIndex={activeImageIdx}
        productName={product?.name ?? ''}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
