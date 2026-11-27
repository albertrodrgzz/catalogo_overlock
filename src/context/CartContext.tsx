import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem, Modality, Product, SizeKey } from '../types';
import { calculateCartBreakdown } from '../utils/formatters';

const CART_STORAGE_KEY = 'overlock_cart_v1';

export const MAX_RETAIL_ON_DEMAND = 11;

export function getCartLineId(
  productId: string,
  size: SizeKey,
  modality: Modality
): string {
  return `${productId}::${size}::${modality}`;
}

function isValidCartItem(raw: unknown): raw is CartItem {
  if (!raw || typeof raw !== 'object') return false;
  const item = raw as Record<string, unknown>;
  const validSize =
    item.size === 'S' ||
    item.size === 'M' ||
    item.size === 'L' ||
    item.size === 'XL';
  const validModality =
    item.modality === 'inmediata' || item.modality === 'bajo_pedido';

  return (
    typeof item.productId === 'string' &&
    item.productId.length > 0 &&
    typeof item.sku === 'string' &&
    typeof item.name === 'string' &&
    validSize &&
    validModality &&
    typeof item.quantity === 'number' &&
    Number.isFinite(item.quantity) &&
    item.quantity >= 1 &&
    typeof item.price_bcv === 'number' &&
    Number.isFinite(item.price_bcv) &&
    item.price_bcv > 0 &&
    typeof item.thumbnail === 'string' &&
    (item.max_stock === null ||
      (typeof item.max_stock === 'number' && Number.isFinite(item.max_stock)))
  );
}

function normalizeRawCartItem(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const item = raw as Record<string, unknown>;
  const normalizedModality =
    item.modality === 'on_demand'
      ? 'bajo_pedido'
      : item.modality === 'in_stock'
        ? 'inmediata'
        : item.modality;

  return {
    ...item,
    modality: normalizedModality,
  };
}

function readInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid = parsed.map(normalizeRawCartItem).filter(isValidCartItem);
    let preorderAccum = 0;
    const mergedMap = new Map<string, CartItem>();

    for (const item of valid) {
      const lineId = getCartLineId(item.productId, item.size, item.modality);
      const existing = mergedMap.get(lineId);

      if (item.modality === 'inmediata') {
        const currentQty = existing?.quantity ?? 0;
        const combined = currentQty + item.quantity;
        const qty =
          item.max_stock !== null
            ? Math.min(combined, Math.max(0, item.max_stock))
            : combined;
        if (qty >= 1) {
          mergedMap.set(lineId, { ...item, quantity: qty });
        }
      } else {
        const remaining = Math.max(0, MAX_RETAIL_ON_DEMAND - preorderAccum);
        const qtyToAdd = Math.min(item.quantity, remaining);
        if (qtyToAdd >= 1) {
          preorderAccum += qtyToAdd;
          mergedMap.set(lineId, {
            ...item,
            quantity: (existing?.quantity ?? 0) + qtyToAdd,
          });
        }
      }
    }

    return Array.from(mergedMap.values());
  } catch {
    return [];
  }
}

interface CartContextValue {
  items: CartItem[];
  inmediataItems: CartItem[];
  bajoPedidoItems: CartItem[];
  bajoPedidoUnits: number;
  totalItems: number;
  totalUnits: number;
  subtotalInmediata: number;
  subtotalBajoPedido: number;
  payToday: number;
  balanceOnDelivery: number;
  hasPreorderItems: boolean;
  isCartOpen: boolean;
  stockWarning: string | null;
  clearStockWarning: () => void;
  openCart: () => void;
  closeCart: () => void;
  getItemQuantity: (productId: string, size: SizeKey, modality: Modality) => number;
  addItem: (
    product: Product,
    size: SizeKey,
    quantity: number,
    modality: Modality
  ) => boolean;
  updateQuantity: (
    productId: string,
    size: SizeKey,
    modality: Modality,
    nextQuantity: number
  ) => void;
  removeItem: (productId: string, size: SizeKey, modality: Modality) => void;
  syncWithCatalog: (activeProducts: Product[]) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readInitialCart);
  const itemsRef = useRef<CartItem[]>(items);
  itemsRef.current = items;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [stockWarning, setStockWarning] = useState<string | null>(null);
  const warningTimerRef = useRef<number | null>(null);

  const triggerStockWarning = useCallback((message: string) => {
    setStockWarning(message);
    if (warningTimerRef.current !== null) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      setStockWarning(null);
      warningTimerRef.current = null;
    }, 2800);
  }, []);

  const clearStockWarning = useCallback(() => {
    setStockWarning(null);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Silencioso si localStorage está restringido
    }
  }, [items]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const getItemQuantity = useCallback(
    (productId: string, size: SizeKey, modality: Modality): number => {
      const targetId = getCartLineId(productId, size, modality);
      const found = items.find(
        (i) => getCartLineId(i.productId, i.size, i.modality) === targetId
      );
      return found?.quantity ?? 0;
    },
    [items]
  );

  const addItem = useCallback(
    (
      product: Product,
      size: SizeKey,
      quantity: number,
      modality: Modality
    ): boolean => {
      if (quantity <= 0) return false;
      const maxStock =
        modality === 'inmediata'
          ? Math.max(0, Number(product.stock_by_size?.[size] ?? 0))
          : null;

      if (modality === 'inmediata' && (maxStock === null || maxStock <= 0)) {
        triggerStockWarning('Stock máximo disponible alcanzado');
        return false;
      }

      const targetLineId = getCartLineId(product.id, size, modality);
      const prev = itemsRef.current;
      let added = false;
      let hitStockMax = false;
      let hitPreorderCap = false;
      let nextItems = prev;

      const currentPreorderTotal = prev
        .filter((i) => i.modality === 'bajo_pedido')
        .reduce((sum, i) => sum + i.quantity, 0);

      const remainingPreorder =
        modality === 'bajo_pedido'
          ? Math.max(0, MAX_RETAIL_ON_DEMAND - currentPreorderTotal)
          : null;

      if (remainingPreorder !== null && remainingPreorder <= 0) {
        hitPreorderCap = true;
      } else {
        const index = prev.findIndex(
          (i) => getCartLineId(i.productId, i.size, i.modality) === targetLineId
        );

        if (index >= 0) {
          const current = prev[index];
          const maxAllowedAdd =
            maxStock !== null
              ? Math.max(0, maxStock - current.quantity)
              : remainingPreorder ?? quantity;

          const addable = Math.min(quantity, maxAllowedAdd);
          if (addable <= 0) {
            if (maxStock !== null) hitStockMax = true;
            if (remainingPreorder !== null) hitPreorderCap = true;
          } else {
            if (addable < quantity) {
              if (maxStock !== null) hitStockMax = true;
              if (remainingPreorder !== null) hitPreorderCap = true;
            }
            added = true;
            nextItems = [...prev];
            nextItems[index] = {
              ...current,
              quantity: current.quantity + addable,
              max_stock: maxStock,
            };
          }
        } else {
          const maxInitial =
            maxStock !== null
              ? maxStock
              : remainingPreorder ?? quantity;
          const initialQty = Math.min(quantity, maxInitial);
          if (initialQty <= 0) {
            if (maxStock !== null) hitStockMax = true;
            if (remainingPreorder !== null) hitPreorderCap = true;
          } else {
            if (initialQty < quantity) {
              if (maxStock !== null) hitStockMax = true;
              if (remainingPreorder !== null) hitPreorderCap = true;
            }
            added = true;
            nextItems = [
              ...prev,
              {
                productId: product.id,
                sku: product.sku,
                name: product.name,
                size,
                quantity: initialQty,
                modality,
                price_bcv: product.price_bcv,
                thumbnail: product.images[0] || '/assets/emblema-circular.webp',
                max_stock: maxStock,
              },
            ];
          }
        }
      }

      if (added) {
        itemsRef.current = nextItems;
        setItems(nextItems);
      }

      if (hitPreorderCap) {
        triggerStockWarning(
          `Límite de compra detal alcanzado (máx. ${MAX_RETAIL_ON_DEMAND} prendas bajo pedido)`
        );
      } else if (hitStockMax) {
        triggerStockWarning('Stock máximo disponible alcanzado');
      }

      return added;
    },
    [triggerStockWarning]
  );

  const updateQuantity = useCallback(
    (
      productId: string,
      size: SizeKey,
      modality: Modality,
      nextQuantity: number
    ) => {
      const targetLineId = getCartLineId(productId, size, modality);
      let exceededStock = false;
      let exceededPreorder = false;

      setItems((prev) => {
        if (nextQuantity <= 0) {
          return prev.filter(
            (i) => getCartLineId(i.productId, i.size, i.modality) !== targetLineId
          );
        }

        const otherPreorderUnits = prev
          .filter(
            (i) =>
              i.modality === 'bajo_pedido' &&
              getCartLineId(i.productId, i.size, i.modality) !== targetLineId
          )
          .reduce((sum, i) => sum + i.quantity, 0);

        return prev.map((item) => {
          if (getCartLineId(item.productId, item.size, item.modality) !== targetLineId) {
            return item;
          }

          if (item.modality === 'inmediata' && item.max_stock !== null) {
            if (nextQuantity > item.max_stock) {
              exceededStock = true;
              return { ...item, quantity: item.max_stock };
            }
          }

          if (item.modality === 'bajo_pedido') {
            const maxForLine = Math.max(
              1,
              MAX_RETAIL_ON_DEMAND - otherPreorderUnits
            );
            if (nextQuantity > maxForLine) {
              exceededPreorder = true;
              return { ...item, quantity: maxForLine };
            }
          }

          return { ...item, quantity: Math.max(1, nextQuantity) };
        });
      });

      if (exceededPreorder) {
        triggerStockWarning(
          `Límite de compra detal alcanzado (máx. ${MAX_RETAIL_ON_DEMAND} prendas bajo pedido)`
        );
      } else if (exceededStock) {
        triggerStockWarning('Stock máximo disponible alcanzado');
      }
    },
    [triggerStockWarning]
  );

  const removeItem = useCallback(
    (productId: string, size: SizeKey, modality: Modality) => {
      const targetLineId = getCartLineId(productId, size, modality);
      setItems((prev) =>
        prev.filter(
          (i) => getCartLineId(i.productId, i.size, i.modality) !== targetLineId
        )
      );
    },
    []
  );

  const clearCart = useCallback(() => {
    setItems([]);
    setStockWarning(null);
  }, []);

  const syncWithCatalog = useCallback(
    (activeProducts: Product[]) => {
      const prev = itemsRef.current;
      if (prev.length === 0) return;

      const productMap = new Map(activeProducts.map((p) => [p.id, p]));
      let changed = false;
      let adjustedStockOrRemoved = false;
      const next: CartItem[] = [];

      for (const item of prev) {
        const prod = productMap.get(item.productId);
        if (!prod || !prod.is_active) {
          changed = true;
          adjustedStockOrRemoved = true;
          continue;
        }

        const nextThumb = prod.images[0] || '/assets/emblema-circular.webp';
        let nextQty = item.quantity;
        let nextMaxStock = item.max_stock;

        if (item.modality === 'inmediata') {
          const liveStock = Math.max(
            0,
            Number(prod.stock_by_size?.[item.size] ?? 0)
          );
          nextMaxStock = liveStock;
          if (liveStock === 0) {
            changed = true;
            adjustedStockOrRemoved = true;
            continue;
          }
          if (nextQty > liveStock) {
            nextQty = liveStock;
            changed = true;
            adjustedStockOrRemoved = true;
          }
        } else {
          nextMaxStock = null;
        }

        if (
          prod.price_bcv !== item.price_bcv ||
          prod.name !== item.name ||
          prod.sku !== item.sku ||
          nextThumb !== item.thumbnail ||
          nextMaxStock !== item.max_stock
        ) {
          changed = true;
        }

        next.push({
          ...item,
          name: prod.name,
          sku: prod.sku,
          price_bcv: prod.price_bcv,
          thumbnail: nextThumb,
          quantity: nextQty,
          max_stock: nextMaxStock,
        });
      }

      if (changed) {
        itemsRef.current = next;
        setItems(next);
      }

      if (adjustedStockOrRemoved) {
        triggerStockWarning(
          'Tu carrito se actualizó según el stock disponible del catálogo'
        );
      }
    },
    [triggerStockWarning]
  );

  const inmediataItems = useMemo(
    () => items.filter((i) => i.modality === 'inmediata'),
    [items]
  );

  const bajoPedidoItems = useMemo(
    () => items.filter((i) => i.modality === 'bajo_pedido'),
    [items]
  );

  const bajoPedidoUnits = useMemo(
    () => bajoPedidoItems.reduce((sum, i) => sum + i.quantity, 0),
    [bajoPedidoItems]
  );

  const breakdown = useMemo(() => calculateCartBreakdown(items), [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      inmediataItems,
      bajoPedidoItems,
      bajoPedidoUnits,
      totalItems: breakdown.totalUnits,
      totalUnits: breakdown.totalUnits,
      subtotalInmediata: breakdown.totalInmediata,
      subtotalBajoPedido: breakdown.totalBajoPedido,
      payToday: breakdown.payToday,
      balanceOnDelivery: breakdown.balanceOnDelivery,
      hasPreorderItems: breakdown.hasPreorderItems,
      isCartOpen,
      stockWarning,
      clearStockWarning,
      openCart,
      closeCart,
      getItemQuantity,
      addItem,
      updateQuantity,
      removeItem,
      syncWithCatalog,
      clearCart,
    }),
    [
      items,
      inmediataItems,
      bajoPedidoItems,
      bajoPedidoUnits,
      breakdown,
      isCartOpen,
      stockWarning,
      clearStockWarning,
      openCart,
      closeCart,
      getItemQuantity,
      addItem,
      updateQuantity,
      removeItem,
      syncWithCatalog,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart debe usarse dentro de CartProvider');
  }
  return ctx;
}
