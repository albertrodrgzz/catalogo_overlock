import type { SizeKey } from '../../../types';
import { formatUsd, scoreProductMatch } from '../domain/calculations';
import type {
  CatalogProductSummary,
  Customer,
  CustomerRiskSummary,
} from '../domain/types';

export type ComboboxBadgeVariant = 'sand' | 'danger' | 'success' | 'neutral';

export interface ComboboxOption<T = unknown> {
  id: string;
  label: string;
  secondary?: string;
  searchText?: string;
  badge?: {
    text: string;
    variant?: ComboboxBadgeVariant;
  };
  data?: T;
}

export function buildCustomerComboboxOptions(
  customers: Customer[],
  customerRisks: CustomerRiskSummary[] = []
): ComboboxOption<Customer>[] {
  const riskById = new Map<string, CustomerRiskSummary>();
  for (const risk of customerRisks) {
    riskById.set(risk.customerId, risk);
  }

  return customers.map((c) => {
    const risk = riskById.get(c.id);
    const parts: string[] = [];
    if (c.phone_whatsapp) parts.push(c.phone_whatsapp);
    if (risk?.hasOverdue) {
      parts.push(`Mora: ${formatUsd(risk.overdueDebtBcv)}`);
    } else if (risk && risk.totalDebtBcv > 0) {
      parts.push(`Saldo: ${formatUsd(risk.totalDebtBcv)}`);
    }

    return {
      id: c.id,
      label: c.full_name,
      secondary: parts.join(' · ') || undefined,
      searchText: `${c.full_name} ${c.phone_whatsapp}`,
      badge: risk?.hasOverdue
        ? { text: 'Mora', variant: 'danger' as const }
        : undefined,
      data: c,
    };
  });
}

export function buildCatalogProductComboboxOptions(
  catalogProducts: CatalogProductSummary[],
  unitSize?: string,
  modelName?: string
): ComboboxOption<CatalogProductSummary>[] {
  const upperSize = unitSize?.trim().toUpperCase() ?? '';
  const isSizeKey =
    upperSize === 'S' ||
    upperSize === 'M' ||
    upperSize === 'L' ||
    upperSize === 'XL';

  const scored = catalogProducts.map((p) => {
    const score = modelName ? scoreProductMatch(p.name, modelName) : 0;
    const secondary =
      p.modality === 'inmediata'
        ? isSizeKey
          ? `${p.sku} · Stock talla ${upperSize}: ${Number(
              p.stock_by_size?.[upperSize as SizeKey] ?? 0
            )}`
          : `${p.sku} · Inmediata`
        : `${p.sku} · Bajo pedido`;

    return {
      score,
      option: {
        id: p.id,
        label: p.name,
        secondary,
        searchText: `${p.name} ${p.sku}`,
        badge:
          score > 0
            ? { text: 'Sugerido', variant: 'sand' as const }
            : undefined,
        data: p,
      } satisfies ComboboxOption<CatalogProductSummary>,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.option.label.localeCompare(b.option.label);
  });

  return scored.map((entry) => entry.option);
}
