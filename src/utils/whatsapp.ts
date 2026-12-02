import type {
  CartItem,
  DeliveryMethod,
  PaymentMethod,
} from '../types';
import { calculateCartBreakdown } from './formatters';

interface WhatsappOrderParams {
  whatsappNumber: string;
  customerName: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  items: CartItem[];
}

function formatLineAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
}

function formatOrderLine(item: CartItem): string {
  const subtotal = item.price_bcv * item.quantity;
  return `- ${item.sku} | ${item.name} | Talla: ${item.size} x${item.quantity} — $${formatLineAmount(subtotal)} BCV`;
}

/**
 * Construye el mensaje exacto definido en la Sección 7 de SRS_OVERLOCK.md
 * operando 100% en $ BCV.
 */
export function buildWhatsappMessage({
  customerName,
  deliveryMethod,
  paymentMethod,
  items,
}: Omit<WhatsappOrderParams, 'whatsappNumber'>): string {
  const inmediataItems = items.filter((i) => i.modality === 'inmediata');
  const bajoPedidoItems = items.filter((i) => i.modality === 'bajo_pedido');
  const breakdown = calculateCartBreakdown(items);

  const lines: string[] = [
    'Hola OVERLOCK, quiero realizar el siguiente pedido:',
    '',
    `*Cliente:* ${customerName.trim()}`,
    `*Entrega:* ${deliveryMethod}`,
    `*Pago preferido:* ${paymentMethod}`,
  ];

  if (inmediataItems.length > 0) {
    lines.push('', '*[ENTREGA INMEDIATA]*');
    for (const item of inmediataItems) {
      lines.push(formatOrderLine(item));
    }
  }

  if (bajoPedidoItems.length > 0) {
    lines.push('', '*[BAJO PEDIDO - 50% Abono]*');
    for (const item of bajoPedidoItems) {
      lines.push(formatOrderLine(item));
    }
  }

  lines.push(
    '',
    `*Total a pagar hoy:* $${formatLineAmount(breakdown.payToday)} BCV`
  );

  if (breakdown.hasPreorderItems) {
    lines.push(
      `*Saldo pendiente contra entrega:* $${formatLineAmount(breakdown.balanceOnDelivery)} BCV`,
      '_Nota: Tallas bajo pedido sujetas a confirmación de disponibilidad antes del 50% de abono._'
    );
  }

  return lines.join('\n');
}

export const DEFAULT_WHATSAPP_NUMBER = '584249399005';

/**
 * Construye la URL `https://wa.me/<numero>?text=<mensaje_codificado>`.
 */
export function buildWhatsappOrderUrl(params: WhatsappOrderParams): string {
  const cleanPhone =
    params.whatsappNumber.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  const message = buildWhatsappMessage(params);
  const encoded = encodeURIComponent(message);

  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

/**
 * Abre la URL de WhatsApp en una nueva pestaña con respaldo seguro para
 * navegadores embebidos (In-App Browser de Instagram/WhatsApp).
 */
export function openWhatsappUrl(url: string): void {
  const popup = window.open(url, '_blank', 'noopener,noreferrer');
  if (!popup) {
    window.location.href = url;
  }
}

const WHOLESALE_PREFILL_MESSAGE =
  'Hola OVERLOCK, me interesa cotizar un pedido de 12 o más franelas bajo pedido.';

/**
 * Construye el enlace directo de WhatsApp para cotizaciones al mayor (12+ unidades).
 */
export function buildWholesaleWhatsappUrl(whatsappNumber: string): string {
  const cleanPhone =
    whatsappNumber.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  const encoded = encodeURIComponent(WHOLESALE_PREFILL_MESSAGE);
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

/**
 * Construye el enlace de WhatsApp para consultar reposición de una prenda agotada.
 */
export function buildRestockWhatsappUrl(
  whatsappNumber: string,
  sku: string,
  productName: string
): string {
  const cleanPhone =
    whatsappNumber.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  const message = `Hola OVERLOCK, ¿tienen fecha de reposición para la prenda *${productName}* (SKU: ${sku})?`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
