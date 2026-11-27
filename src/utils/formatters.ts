import type { CartBreakdown, CartItem } from '../types';

/**
 * Formatea montos exclusivamente en dólares BCV (ej. "$16 BCV" o "$16.50 BCV").
 */
export function formatPriceBcv(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
  return `$${formatted} BCV`;
}

/**
 * Calcula el desglose financiero del carrito en $ BCV:
 * - Entrega Inmediata: 100% al momento
 * - Bajo Pedido: 50% de abono hoy, 50% saldo pendiente contra entrega
 */
export function calculateCartBreakdown(items: CartItem[]): CartBreakdown {
  let totalInmediata = 0;
  let totalBajoPedido = 0;
  let totalUnits = 0;

  for (const item of items) {
    const lineTotal = item.price_bcv * item.quantity;
    totalUnits += item.quantity;

    if (item.modality === 'inmediata') {
      totalInmediata += lineTotal;
    } else {
      totalBajoPedido += lineTotal;
    }
  }

  const preorderDeposit = Number((totalBajoPedido * 0.5).toFixed(2));
  const payToday = Number((totalInmediata + preorderDeposit).toFixed(2));
  const balanceOnDelivery = Number((totalBajoPedido - preorderDeposit).toFixed(2));

  return {
    totalInmediata: Number(totalInmediata.toFixed(2)),
    totalBajoPedido: Number(totalBajoPedido.toFixed(2)),
    payToday,
    balanceOnDelivery,
    hasPreorderItems: totalBajoPedido > 0,
    totalUnits,
  };
}
