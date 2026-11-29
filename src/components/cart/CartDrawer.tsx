import { AnimatePresence, m } from 'framer-motion';
import {
  AlertCircle,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getCartLineId, MAX_RETAIL_ON_DEMAND, useCart } from '../../context/CartContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { trackWhatsappCheckout } from '../../services/analyticsService';
import {
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  type CartItem,
  type DeliveryMethod,
  type PaymentMethod,
  type StoreConfig,
} from '../../types';
import { formatPriceBcv } from '../../utils/formatters';
import { IOS_EASE } from '../../utils/motion';
import {
  buildWhatsappOrderUrl,
  buildWholesaleWhatsappUrl,
  openWhatsappUrl,
} from '../../utils/whatsapp';

interface CartDrawerProps {
  storeConfig: StoreConfig | null;
}

interface CartLineCardProps {
  item: CartItem;
  isAtMaxLimit: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}

function CartLineCard({
  item,
  isAtMaxLimit,
  onIncrement,
  onDecrement,
  onRemove,
}: CartLineCardProps) {
  const isAtMaxStock =
    item.modality === 'inmediata' &&
    item.max_stock !== null &&
    item.quantity >= item.max_stock;

  const lineTotal = item.price_bcv * item.quantity;

  return (
    <m.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.18, ease: IOS_EASE }}
      className="flex gap-3 p-3 rounded-2xl bg-[#141414]/88 backdrop-blur-md border border-[#262626]/90 hover:border-[#D8C7B2]/40 transition-colors duration-200"
    >
      <div className="w-16 aspect-[4/5] rounded-xl overflow-hidden bg-bg-primary border border-border-subtle shrink-0">
        <img
          src={item.thumbnail}
          alt={item.name}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display font-bold text-xs sm:text-sm text-text-primary leading-snug truncate">
              {item.name}
            </h4>
            <p className="text-[11px] text-text-secondary tabular-nums-data">
              {item.sku} · Talla{' '}
              <span className="text-text-primary font-semibold">{item.size}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onRemove}
            aria-label={`Eliminar ${item.name} talla ${item.size}`}
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center text-text-secondary hover:text-status-agotado-text active:scale-95 transition-transform duration-150 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex items-center rounded-xl bg-bg-primary border border-border-subtle h-11 overflow-hidden">
            <button
              type="button"
              onClick={onDecrement}
              aria-label="Restar unidad"
              className="w-11 min-w-[44px] h-full flex items-center justify-center text-text-secondary hover:text-text-primary active:bg-bg-elevated active:scale-95 transition-transform duration-150"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center font-display font-bold text-xs tabular-nums-data text-text-primary">
              {item.quantity}
            </span>
            <button
              type="button"
              disabled={isAtMaxLimit}
              onClick={onIncrement}
              aria-label="Sumar unidad"
              className="w-11 min-w-[44px] h-full flex items-center justify-center text-text-secondary hover:text-text-primary active:bg-bg-elevated active:scale-95 transition-transform duration-150 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-text-secondary"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-right">
            <span className="text-xs sm:text-sm font-semibold text-text-primary tabular-nums-data">
              {formatPriceBcv(lineTotal)}
            </span>
            {item.quantity > 1 && (
              <p className="text-[10px] text-text-secondary tabular-nums-data">
                {formatPriceBcv(item.price_bcv)} c/u
              </p>
            )}
          </div>
        </div>

        {isAtMaxStock && item.max_stock !== null && (
          <p className="text-[10px] text-accent-sand/90 tabular-nums-data">
            Stock máximo disponible ({item.max_stock} unid.)
          </p>
        )}
      </div>
    </m.div>
  );
}

const CUSTOMER_NAME_STORAGE_KEY = 'overlock_customer_name';

function readStoredCustomerName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(CUSTOMER_NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function CartDrawer({ storeConfig }: CartDrawerProps) {
  const {
    items,
    inmediataItems,
    bajoPedidoItems,
    bajoPedidoUnits,
    totalItems,
    subtotalInmediata,
    subtotalBajoPedido,
    payToday,
    balanceOnDelivery,
    hasPreorderItems,
    isCartOpen,
    stockWarning,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const activeDeliveryMethods = useMemo<DeliveryMethod[]>(() => {
    const configured = storeConfig?.enabled_delivery_methods;
    if (!configured || configured.length === 0) {
      return ['Retiro en Ciudad Bolívar'];
    }
    const ordered = DELIVERY_METHODS.filter((m) => configured.includes(m));
    return ordered.length > 0 ? ordered : ['Retiro en Ciudad Bolívar'];
  }, [storeConfig?.enabled_delivery_methods]);

  const [customerName, setCustomerName] = useState<string>(readStoredCustomerName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    activeDeliveryMethods[0]
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Pago Móvil BCV');
  const [orderSent, setOrderSent] = useState(false);

  useEffect(() => {
    try {
      if (customerName.trim().length > 0) {
        window.localStorage.setItem(CUSTOMER_NAME_STORAGE_KEY, customerName);
      } else {
        window.localStorage.removeItem(CUSTOMER_NAME_STORAGE_KEY);
      }
    } catch {
      // Silencioso si localStorage está restringido
    }
  }, [customerName]);

  useEffect(() => {
    setOrderSent(false);
  }, [items, isCartOpen]);

  useEffect(() => {
    if (!activeDeliveryMethods.includes(deliveryMethod)) {
      setDeliveryMethod(activeDeliveryMethods[0]);
    }
  }, [activeDeliveryMethods, deliveryMethod, isCartOpen]);

  useBodyScrollLock(isCartOpen);
  useModalBackHandler(isCartOpen, closeCart);

  useEffect(() => {
    if (!isCartOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isCartOpen, closeCart]);

  const handleCheckout = () => {
    const trimmed = customerName.trim();
    if (!trimmed) {
      setNameError('Ingresa tu nombre para preparar el pedido.');
      return;
    }
    setNameError(null);

    trackWhatsappCheckout(items);

    const whatsappUrl = buildWhatsappOrderUrl({
      whatsappNumber: storeConfig?.whatsapp_number ?? '',
      customerName: trimmed,
      deliveryMethod,
      paymentMethod,
      items,
    });

    openWhatsappUrl(whatsappUrl);
    setOrderSent(true);
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <m.div
          key="cart-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Carrito de compras"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: IOS_EASE }}
          className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch bg-black/80 backdrop-blur-sm overscroll-none touch-none"
          onClick={closeCart}
        >
          <m.aside
            key="cart-drawer-panel"
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 48 }}
            transition={{ duration: 0.24, ease: IOS_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md h-[92dvh] sm:h-[100dvh] bg-[#141414]/95 backdrop-blur-md border-t sm:border-t-0 sm:border-l border-[#262626]/90 rounded-t-2xl sm:rounded-none sm:rounded-l-2xl flex flex-col overflow-hidden shadow-2xl touch-auto"
          >
        {/* Header del Drawer */}
        <div className="shrink-0 h-14 px-4 border-b border-border-subtle flex items-center justify-between gap-2 bg-bg-primary">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-accent-sand" />
            <h2 className="font-display font-extrabold text-base uppercase tracking-tight text-text-primary">
              Tu Carrito
            </h2>
            {totalItems > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-bg-surface border border-border-subtle text-[11px] font-bold text-text-secondary tabular-nums-data">
                {totalItems}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="min-h-[44px] px-2.5 inline-flex items-center text-[11px] font-medium text-text-secondary hover:text-status-agotado-text active:scale-95 transition-transform duration-150"
              >
                Vaciar
              </button>
            )}
            <button
              type="button"
              onClick={closeCart}
              aria-label="Cerrar carrito"
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 active:scale-95 transition-transform duration-150"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contenido scrollable */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-9 h-9 text-text-secondary/50 mx-auto" />
              <div className="space-y-1">
                <p className="font-display font-bold text-sm uppercase tracking-wide text-text-primary">
                  Tu carrito está vacío
                </p>
                <p className="text-xs text-text-secondary max-w-xs mx-auto">
                  Explora nuestras franelas de Entrega Inmediata o Bajo Pedido
                  para armar tu orden.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Feedback de límite de stock */}
              {stockWarning && (
                <div
                  role="alert"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{stockWarning}</span>
                </div>
              )}

              {/* Sección Entrega Inmediata */}
              {inmediataItems.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-[11px] uppercase tracking-wider text-status-inmediata-text">
                      Entrega Inmediata
                    </h3>
                    <span className="text-[11px] text-text-secondary tabular-nums-data">
                      100% hoy
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    <AnimatePresence initial={false}>
                      {inmediataItems.map((item) => (
                        <CartLineCard
                          key={getCartLineId(
                            item.productId,
                            item.size,
                            item.modality
                          )}
                          item={item}
                          isAtMaxLimit={
                            item.max_stock !== null &&
                            item.quantity >= item.max_stock
                          }
                          onIncrement={() =>
                            updateQuantity(
                              item.productId,
                              item.size,
                              item.modality,
                              item.quantity + 1
                            )
                          }
                          onDecrement={() =>
                            updateQuantity(
                              item.productId,
                              item.size,
                              item.modality,
                              item.quantity - 1
                            )
                          }
                          onRemove={() =>
                            removeItem(item.productId, item.size, item.modality)
                          }
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </section>
              )}

              {/* Sección Bajo Pedido */}
              {bajoPedidoItems.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="font-display font-bold text-[11px] uppercase tracking-wider text-accent-sand">
                    BAJO PEDIDO • 50% ABONO
                  </h3>
                  <div className="space-y-2.5">
                    <AnimatePresence initial={false}>
                      {bajoPedidoItems.map((item) => (
                        <CartLineCard
                          key={getCartLineId(
                            item.productId,
                            item.size,
                            item.modality
                          )}
                          item={item}
                          isAtMaxLimit={bajoPedidoUnits >= MAX_RETAIL_ON_DEMAND}
                          onIncrement={() =>
                            updateQuantity(
                              item.productId,
                              item.size,
                              item.modality,
                              item.quantity + 1
                            )
                          }
                          onDecrement={() =>
                            updateQuantity(
                              item.productId,
                              item.size,
                              item.modality,
                              item.quantity - 1
                            )
                          }
                          onRemove={() =>
                            removeItem(item.productId, item.size, item.modality)
                          }
                        />
                      ))}
                    </AnimatePresence>
                  </div>

                  {bajoPedidoUnits >= MAX_RETAIL_ON_DEMAND && (
                    <div className="bg-[#141414] border border-[#262626] rounded-xl p-3 text-xs space-y-2">
                      <p className="text-text-secondary leading-relaxed">
                        Límite de compra detal alcanzado (máx.{' '}
                        {MAX_RETAIL_ON_DEMAND} prendas). ¿Buscas 12 o más
                        unidades?
                      </p>
                      <a
                        href={buildWholesaleWhatsappUrl(
                          storeConfig?.whatsapp_number ?? ''
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-display font-bold text-accent-sand hover:underline"
                      >
                        <span>Cotizar pedido al mayor por WhatsApp →</span>
                      </a>
                    </div>
                  )}
                </section>
              )}

              {/* Formulario de fricción mínima */}
              <section className="pt-2 border-t border-border-subtle space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cart-customer-name"
                    className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                  >
                    Nombre del cliente *
                  </label>
                  <input
                    id="cart-customer-name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="done"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    placeholder="Ej. Carlos Mendoza"
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none ${
                      nameError
                        ? 'border-status-agotado'
                        : 'border-border-subtle focus:border-accent-sand/60'
                    }`}
                  />
                  {nameError && (
                    <p className="text-[11px] text-status-agotado-text">
                      {nameError}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary">
                    Tipo de entrega
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDeliveryMethods.map((method) => {
                      const active = deliveryMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setDeliveryMethod(method)}
                          className={`px-3 py-2 rounded-xl text-xs border transition-all duration-200 active:scale-[0.98] ${
                            active
                              ? 'bg-accent-sand border-accent-sand text-accent-ink font-display font-bold'
                              : 'bg-bg-primary border-border-subtle text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40'
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>
                  {paymentMethod === 'Pago Móvil BCV' && (
                    <p className="text-[11px] text-text-secondary">
                      Calculado a tasa oficial BCV del día.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary">
                    Método de pago preferido
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {PAYMENT_METHODS.map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`px-3 py-2 rounded-xl text-xs border transition-all duration-200 active:scale-[0.98] ${
                            active
                              ? 'bg-accent-sand border-accent-sand text-accent-ink font-display font-bold'
                              : 'bg-bg-primary border-border-subtle text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40'
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>
                  {paymentMethod === 'Pago Móvil BCV' && (
                    <p className="text-[11px] text-text-secondary">
                      Calculado a tasa oficial BCV del día.
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>

        {/* Footer Financiero + CTA WhatsApp */}
        {items.length > 0 && (
          <div className="shrink-0 border-t border-border-subtle bg-bg-surface/95 p-4 space-y-3">
            <div className="space-y-1.5 text-xs">
              {subtotalInmediata > 0 && (
                <div className="flex items-center justify-between text-text-secondary">
                  <span>Subtotal Entrega Inmediata</span>
                  <span className="tabular-nums-data text-text-primary">
                    {formatPriceBcv(subtotalInmediata)}
                  </span>
                </div>
              )}

              {subtotalBajoPedido > 0 && (
                <div className="flex items-center justify-between text-text-secondary">
                  <span>Subtotal Bajo Pedido (100%)</span>
                  <span className="tabular-nums-data text-text-primary">
                    {formatPriceBcv(subtotalBajoPedido)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between pt-1.5 border-t border-border-subtle">
                <span className="font-display font-bold uppercase tracking-wide text-xs text-text-primary">
                  Total a pagar hoy
                </span>
                <div className="text-right">
                  <span className="font-display font-extrabold text-base text-accent-sand tabular-nums-data">
                    {formatPriceBcv(payToday)}
                  </span>
                </div>
              </div>

              {hasPreorderItems && (
                <div className="flex items-center justify-between text-text-secondary pt-0.5">
                  <span>Saldo pendiente contra entrega</span>
                  <span className="tabular-nums-data font-medium text-text-primary">
                    {formatPriceBcv(balanceOnDelivery)}
                  </span>
                </div>
              )}
            </div>

            {hasPreorderItems && (
              <p className="rounded-xl bg-bg-primary/80 border border-accent-sand/25 px-3 py-2 text-[11px] text-text-secondary leading-relaxed">
                Disponibilidad sujeta a confirmación: al enviar tu pedido
                verificaremos tu talla al momento antes de coordinar el{' '}
                <strong className="text-accent-sand">50% de abono</strong>.
              </p>
            )}

            {orderSent && (
              <div className="rounded-xl bg-[#141414] border border-accent-sand/40 px-3 py-2.5 flex items-center justify-between gap-2.5">
                <p className="text-[11px] text-text-primary leading-snug">
                  ¡Pedido abierto en WhatsApp! ¿Ya enviaste tu mensaje?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    clearCart();
                    setOrderSent(false);
                  }}
                  className="shrink-0 min-h-[36px] px-3 rounded-lg bg-bg-primary border border-[#262626] hover:border-accent-sand/50 font-display font-bold text-[11px] text-accent-sand whitespace-nowrap active:scale-95 transition-transform"
                >
                  Vaciar carrito
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full h-11 px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all duration-200"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Confirmar pedido por WhatsApp</span>
            </button>
          </div>
        )}
          </m.aside>
        </m.div>
      )}
    </AnimatePresence>
  );
}
