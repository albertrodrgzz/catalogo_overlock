import type { Product } from '../types';

/**
 * Suma el stock físico disponible de todas las tallas habilitadas
 * para productos con modalidad `inmediata`.
 */
export function getTotalStock(product: Product): number {
  if (product.modality !== 'inmediata') return 0;
  if (!product.enabled_sizes || product.enabled_sizes.length === 0) return 0;

  return product.enabled_sizes.reduce((sum, size) => {
    const qty = Number(product.stock_by_size?.[size] ?? 0);
    return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
  }, 0);
}

/**
 * Retorna la etiqueta automática de escasez real para Entrega Inmediata:
 * - totalStock === 1 -> "Última unidad"
 * - totalStock === 2 -> "Quedan 2"
 * - totalStock >= 3 o 0 -> null
 */
export function getScarcityLabel(product: Product): string | null {
  if (product.is_sold_out || product.modality !== 'inmediata') return null;
  const totalStock = getTotalStock(product);
  if (totalStock === 1) return 'Última unidad';
  if (totalStock === 2) return 'Quedan 2';
  return null;
}
