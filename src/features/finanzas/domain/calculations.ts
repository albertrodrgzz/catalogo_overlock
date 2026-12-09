import type {
  ConcentrationAlert,
  Customer,
  CustomerRiskSummary,
  DebtorSummary,
  ExecutiveKpis,
  InventoryUnit,
  PaymentDistributionMode,
  SalesLedgerRow,
} from './types';

export interface BatchCostCalculationInput {
  totalUsdt: number;
  binanceRate: number;
  bcvRate: number;
  shippingBs: number;
  totalUnits: number;
}

export interface BatchCostBreakdown {
  capitalBs: number;
  totalInvestedBs: number;
  totalEquivalentBcv: number;
  unitCostBcv: number;
  isValid: boolean;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Replica exactamente la fórmula de la columna generada `batches.unit_cost_bcv`:
 *   ROUND((((total_usdt * binance_rate) + shipping_bs) / bcv_rate) / total_units, 2)
 */
export function calculateBatchCost(
  input: BatchCostCalculationInput
): BatchCostBreakdown {
  const { totalUsdt, binanceRate, bcvRate, shippingBs, totalUnits } = input;

  if (
    !Number.isFinite(totalUsdt) ||
    !Number.isFinite(binanceRate) ||
    !Number.isFinite(bcvRate) ||
    !Number.isFinite(shippingBs) ||
    !Number.isFinite(totalUnits) ||
    totalUsdt < 0 ||
    binanceRate <= 0 ||
    bcvRate <= 0 ||
    shippingBs < 0 ||
    totalUnits <= 0
  ) {
    return {
      capitalBs: 0,
      totalInvestedBs: 0,
      totalEquivalentBcv: 0,
      unitCostBcv: 0,
      isValid: false,
    };
  }

  const capitalBs = round2(totalUsdt * binanceRate);
  const totalInvestedBs = round2(totalUsdt * binanceRate + shippingBs);
  const totalEquivalentBcv = round2(totalInvestedBs / bcvRate);
  const unitCostBcv = round2(totalInvestedBs / bcvRate / totalUnits);

  return {
    capitalBs,
    totalInvestedBs,
    totalEquivalentBcv,
    unitCostBcv,
    isValid: true,
  };
}

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `$${safe.toFixed(2)} BCV`;
}

export function formatBs(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Bs. ${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return 'Sin fecha';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getLocalTodayIso(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toIsoDateOnly(d: Date): string {
  return getLocalTodayIso(d);
}

/**
 * Calcula los 4 KPIs ejecutivos y alertas de concentración (>30%) a partir de `v_sales_ledger`
 * e `inventory_units`.
 */
export function calculateExecutiveKpis(
  ledger: SalesLedgerRow[],
  units: InventoryUnit[],
  dailyBcvRate: number,
  referenceDate: Date = new Date()
): ExecutiveKpis {
  const safeRate =
    Number.isFinite(dailyBcvRate) && dailyBcvRate > 0 ? dailyBcvRate : 1;

  const todayIso = toIsoDateOnly(referenceDate);
  const fortnightDate = new Date(referenceDate);
  fortnightDate.setDate(fortnightDate.getDate() + 15);
  const fortnightIso = toIsoDateOnly(fortnightDate);

  let receivablesTotalBcv = 0;
  let openSalesCount = 0;
  let overdueBcv = 0;
  let overdueUnitsCount = 0;
  const overdueCustomerIds = new Set<string>();

  let nextFortnightDueBcv = 0;
  let nextFortnightUnitsCount = 0;

  let realizedProfitBcv = 0;
  let paidSalesCount = 0;

  const debtorMap = new Map<string, DebtorSummary>();

  for (const row of ledger) {
    const pending = Math.max(0, Number(row.pending_bcv) || 0);
    const isPaid = row.collection_status === 'pagado' || pending <= 0;

    if (isPaid) {
      realizedProfitBcv += Number(row.net_profit_bcv) || 0;
      paidSalesCount += 1;
      continue;
    }

    openSalesCount += 1;
    receivablesTotalBcv += pending;

    const isOverdue = row.collection_status === 'atrasado';
    if (isOverdue) {
      overdueBcv += pending;
      overdueUnitsCount += 1;
      overdueCustomerIds.add(row.customer_id);
    }

    // Cobros próxima quincena: cuotas/saldos abiertos cuyo próximo cobro vence entre hoy y +15 días
    if (
      row.next_due_date &&
      row.next_due_date >= todayIso &&
      row.next_due_date <= fortnightIso
    ) {
      nextFortnightDueBcv += Math.max(0, Number(row.amount_due_next) || 0);
      nextFortnightUnitsCount += 1;
    }

    const existing = debtorMap.get(row.customer_id);
    if (!existing) {
      debtorMap.set(row.customer_id, {
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        unitsCount: 1,
        overdueUnitsCount: isOverdue ? 1 : 0,
        pendingBcv: pending,
        overdueBcv: isOverdue ? pending : 0,
        sharePct: 0,
        nearestDueDate: row.next_due_date,
      });
    } else {
      existing.unitsCount += 1;
      existing.pendingBcv += pending;
      if (isOverdue) {
        existing.overdueUnitsCount += 1;
        existing.overdueBcv += pending;
      }
      if (
        row.next_due_date &&
        (!existing.nearestDueDate || row.next_due_date < existing.nearestDueDate)
      ) {
        existing.nearestDueDate = row.next_due_date;
      }
    }
  }

  let projectedStockProfitBcv = 0;
  let availableUnitsCount = 0;
  for (const unit of units) {
    if (unit.status === 'disponible') {
      availableUnitsCount += 1;
      projectedStockProfitBcv +=
        (Number(unit.list_price_bcv) || 0) - (Number(unit.unit_cost_bcv) || 0);
    }
  }

  const roundedReceivables = round2(receivablesTotalBcv);
  const debtors: DebtorSummary[] = [];
  const concentrationAlerts: ConcentrationAlert[] = [];

  for (const debtor of debtorMap.values()) {
    const roundedPending = round2(debtor.pendingBcv);
    const sharePct =
      roundedReceivables > 0
        ? round2((roundedPending / roundedReceivables) * 100)
        : 0;

    debtors.push({
      ...debtor,
      pendingBcv: roundedPending,
      overdueBcv: round2(debtor.overdueBcv),
      sharePct,
    });

    if (sharePct > 30) {
      concentrationAlerts.push({
        customerId: debtor.customerId,
        customerName: debtor.customerName,
        amountBcv: roundedPending,
        sharePct,
      });
    }
  }

  debtors.sort((a, b) => b.pendingBcv - a.pendingBcv);
  concentrationAlerts.sort((a, b) => b.sharePct - a.sharePct);

  return {
    receivablesTotalBcv: roundedReceivables,
    receivablesTotalBs: round2(roundedReceivables * safeRate),
    openSalesCount,
    overdueBcv: round2(overdueBcv),
    overdueCustomersCount: overdueCustomerIds.size,
    overdueUnitsCount,
    nextFortnightDueBcv: round2(nextFortnightDueBcv),
    nextFortnightUnitsCount,
    realizedProfitBcv: round2(realizedProfitBcv),
    paidSalesCount,
    projectedStockProfitBcv: round2(projectedStockProfitBcv),
    availableUnitsCount,
    concentrationAlerts,
    debtors,
  };
}

function normalizeWhatsappPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    return `58${digits.slice(1)}`;
  }
  return digits;
}

export function buildCollectionWhatsappUrl(params: {
  customerName: string;
  customerPhone: string;
  modelName: string;
  pendingBcv: number;
  dailyBcvRate: number;
}): string {
  const safePending = Math.max(0, Number(params.pendingBcv) || 0);
  const safeRate =
    Number.isFinite(params.dailyBcvRate) && params.dailyBcvRate > 0
      ? params.dailyBcvRate
      : 1;
  const amountBs = round2(safePending * safeRate);

  const lines = [
    `Hola ${params.customerName}, te escribimos de OVERLOCK para recordarte tu saldo pendiente por *${params.modelName}*:`,
    `• Pendiente: ${formatUsd(safePending)}`,
    `• Equivalente hoy: ${formatBs(amountBs)} (Tasa BCV ${safeRate.toFixed(2)})`,
    '',
    '¡Gracias por tu preferencia!',
  ];

  const cleanPhone = normalizeWhatsappPhone(params.customerPhone);
  const encoded = encodeURIComponent(lines.join('\n'));
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildCustomerConsolidatedWhatsappUrl(params: {
  customerName: string;
  customerPhone: string;
  openSales: SalesLedgerRow[];
  dailyBcvRate: number;
}): string {
  const safeRate =
    Number.isFinite(params.dailyBcvRate) && params.dailyBcvRate > 0
      ? params.dailyBcvRate
      : 1;
  const cleanPhone = normalizeWhatsappPhone(params.customerPhone);

  if (params.openSales.length === 0) {
    const greeting = encodeURIComponent(
      `Hola ${params.customerName}, te escribimos de OVERLOCK.`
    );
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${greeting}`
      : `https://wa.me/?text=${greeting}`;
  }

  if (params.openSales.length === 1) {
    const only = params.openSales[0];
    return buildCollectionWhatsappUrl({
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      modelName: only.model_name,
      pendingBcv: only.pending_bcv,
      dailyBcvRate: safeRate,
    });
  }

  let totalPending = 0;
  const itemLines = params.openSales.map((s) => {
    const p = Math.max(0, Number(s.pending_bcv) || 0);
    totalPending += p;
    return `• ${s.model_name}: ${formatUsd(p)}`;
  });

  const roundedTotal = round2(totalPending);
  const amountBs = round2(roundedTotal * safeRate);

  const lines = [
    `Hola ${params.customerName}, te escribimos de OVERLOCK con el resumen de tus prendas pendientes:`,
    '',
    ...itemLines,
    '',
    `*Total pendiente:* ${formatUsd(roundedTotal)}`,
    `*Equivalente hoy:* ${formatBs(amountBs)} (Tasa BCV ${safeRate.toFixed(2)})`,
    '',
    '¡Gracias por tu preferencia!',
  ];

  const encoded = encodeURIComponent(lines.join('\n'));
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildCustomerRiskList(
  customers: Customer[],
  ledger: SalesLedgerRow[]
): CustomerRiskSummary[] {
  const map = new Map<string, CustomerRiskSummary>();

  for (const customer of customers) {
    map.set(customer.id, {
      customerId: customer.id,
      customerName: customer.full_name,
      customerPhone: customer.phone_whatsapp,
      creditLimitBcv: Number(customer.credit_limit_bcv) || 0,
      totalUnitsCount: 0,
      paidUnitsCount: 0,
      openUnitsCount: 0,
      overdueUnitsCount: 0,
      overdueDebtBcv: 0,
      upcomingDebtBcv: 0,
      totalDebtBcv: 0,
      sharePct: 0,
      hasOverdue: false,
      nearestDueDate: null,
    });
  }

  let portfolioTotal = 0;

  for (const row of ledger) {
    let summary = map.get(row.customer_id);
    if (!summary) {
      summary = {
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        creditLimitBcv: 0,
        totalUnitsCount: 0,
        paidUnitsCount: 0,
        openUnitsCount: 0,
        overdueUnitsCount: 0,
        overdueDebtBcv: 0,
        upcomingDebtBcv: 0,
        totalDebtBcv: 0,
        sharePct: 0,
        hasOverdue: false,
        nearestDueDate: null,
      };
      map.set(row.customer_id, summary);
    }

    summary.totalUnitsCount += 1;
    const pending = Math.max(0, Number(row.pending_bcv) || 0);
    const isPaid = row.collection_status === 'pagado' || pending <= 0;

    if (isPaid) {
      summary.paidUnitsCount += 1;
      continue;
    }

    summary.openUnitsCount += 1;
    summary.totalDebtBcv += pending;
    portfolioTotal += pending;

    if (row.collection_status === 'atrasado') {
      summary.overdueUnitsCount += 1;
      summary.overdueDebtBcv += pending;
      summary.hasOverdue = true;
    } else {
      summary.upcomingDebtBcv += pending;
    }

    if (
      row.next_due_date &&
      (!summary.nearestDueDate || row.next_due_date < summary.nearestDueDate)
    ) {
      summary.nearestDueDate = row.next_due_date;
    }
  }

  const roundedPortfolio = round2(portfolioTotal);
  const result: CustomerRiskSummary[] = [];

  for (const entry of map.values()) {
    const totalDebt = round2(entry.totalDebtBcv);
    result.push({
      ...entry,
      overdueDebtBcv: round2(entry.overdueDebtBcv),
      upcomingDebtBcv: round2(entry.upcomingDebtBcv),
      totalDebtBcv: totalDebt,
      sharePct:
        roundedPortfolio > 0
          ? round2((totalDebt / roundedPortfolio) * 100)
          : 0,
    });
  }

  result.sort((a, b) => {
    if (a.hasOverdue !== b.hasOverdue) return a.hasOverdue ? -1 : 1;
    if (b.totalDebtBcv !== a.totalDebtBcv) return b.totalDebtBcv - a.totalDebtBcv;
    return b.totalUnitsCount - a.totalUnitsCount;
  });

  return result;
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholeToken(
  normalizedText: string,
  normalizedToken: string,
  allowTallaPrefix = false
): boolean {
  if (!normalizedText || !normalizedToken) return false;
  const prefix = allowTallaPrefix ? '(?:talla\\s+)?' : '';
  const pattern = new RegExp(
    `(?:^|[\\s\\-_/.,(])${prefix}${escapeRegExp(normalizedToken)}(?:[\\s\\-_/.,)]|$)`
  );
  return pattern.test(normalizedText);
}

/**
 * Evita duplicar talla o color cuando `model_name` ya los incluye.
 */
export function formatUnitSubtitleParts(
  modelName: string,
  size: string,
  color: string
): { showSize: boolean; showColor: boolean; subtitleExtra: string } {
  const normModel = normalizeSearchText(modelName);
  const cleanSize = size.trim().toUpperCase();
  const normSize = normalizeSearchText(cleanSize);
  const cleanColor = color.trim();
  const normColor = normalizeSearchText(cleanColor);

  const showSize =
    Boolean(cleanSize) && !containsWholeToken(normModel, normSize, true);

  let colorAlreadyPresent = false;
  if (normColor) {
    colorAlreadyPresent = containsWholeToken(normModel, normColor, false);
    // Contempla concordancia de género en español (ej. Negro / Negra, Blanco / Blanca)
    if (
      !colorAlreadyPresent &&
      normColor.length >= 4 &&
      (normColor.endsWith('o') || normColor.endsWith('a'))
    ) {
      const altColor =
        normColor.slice(0, -1) + (normColor.endsWith('o') ? 'a' : 'o');
      colorAlreadyPresent = containsWholeToken(normModel, altColor, false);
    }
  }

  const showColor = Boolean(cleanColor) && !colorAlreadyPresent;
  const parts: string[] = [];
  if (showSize) parts.push(`Talla ${cleanSize}`);
  if (showColor) parts.push(cleanColor);

  return {
    showSize,
    showColor,
    subtitleExtra: parts.join(' · '),
  };
}

const GENERIC_MODEL_STOPWORDS = new Set([
  'camiseta',
  'franela',
  'polera',
  'chemise',
  'hoodie',
  'sueter',
  'short',
  'pantalon',
  'conjunto',
  'oversize',
  'boxy',
  'fit',
  'talla',
  'color',
  'negro',
  'negra',
  'blanco',
  'blanca',
  'beige',
  'azul',
  'marino',
  'gris',
  'verde',
  'rojo',
  'roja',
  'rosa',
  'marron',
  'cafe',
  'arena',
  'crema',
  'para',
  'con',
  'sin',
  'del',
  'las',
  'los',
  'una',
  'uno',
]);

/**
 * Puntúa coincidencia entre un producto del catálogo público y `unit.model_name`
 * para ordenar sugerencias relevantes primero.
 */
export function scoreProductMatch(
  productName: string,
  modelName: string
): number {
  const normProd = normalizeSearchText(productName);
  const normModel = normalizeSearchText(modelName);
  if (!normProd || !normModel) return 0;

  if (normProd === normModel) return 100;
  if (normModel.includes(normProd) || normProd.includes(normModel)) return 80;

  const prodTokens = normProd
    .split(/[\s\-_/.,()]+/)
    .filter((t) => t.length >= 3 && !GENERIC_MODEL_STOPWORDS.has(t));
  const modelTokens = new Set(
    normModel
      .split(/[\s\-_/.,()]+/)
      .filter((t) => t.length >= 3 && !GENERIC_MODEL_STOPWORDS.has(t))
  );

  let matchedTokens = 0;
  for (const token of prodTokens) {
    if (modelTokens.has(token)) {
      matchedTokens += 1;
    }
  }

  return matchedTokens > 0 ? matchedTokens * 20 : 0;
}

export interface DistributedSaleItem {
  unitId: string;
  salePriceUsd: number;
  initialPaymentUsd: number;
  pendingUsd: number;
}

/**
 * Distribuye un abono inicial entre N prendas con exactitud de 2 decimales.
 * - `cascade` (FIFO): cubre primero la prenda 1 al 100%, luego la prenda 2, etc.
 * - `proportional`: prorratea según el precio de cada prenda (ideal para apartados).
 */
export function distributeInitialPayment(
  items: Array<{ unitId: string; salePriceUsd: number }>,
  totalInitialPaymentUsd: number,
  mode: PaymentDistributionMode = 'cascade'
): DistributedSaleItem[] {
  if (items.length === 0) return [];

  const cleanItems = items.map((item) => ({
    unitId: item.unitId,
    salePriceUsd: Math.max(0, round2(Number(item.salePriceUsd) || 0)),
  }));

  const totalPrice = round2(
    cleanItems.reduce((sum, item) => sum + item.salePriceUsd, 0)
  );
  const clampedPayment = Math.min(
    totalPrice,
    Math.max(0, round2(Number(totalInitialPaymentUsd) || 0))
  );

  if (mode === 'cascade' || totalPrice <= 0 || clampedPayment <= 0) {
    let remaining = clampedPayment;
    return cleanItems.map((item) => {
      const alloc = round2(Math.min(item.salePriceUsd, remaining));
      remaining = round2(remaining - alloc);
      return {
        unitId: item.unitId,
        salePriceUsd: item.salePriceUsd,
        initialPaymentUsd: alloc,
        pendingUsd: round2(item.salePriceUsd - alloc),
      };
    });
  }

  // Prorrateo exacto al centavo con distribución del resto por mayor fracción
  const rawEntries = cleanItems.map((item, index) => {
    const exactCents = ((item.salePriceUsd / totalPrice) * clampedPayment) * 100;
    const maxCents = Math.round(item.salePriceUsd * 100);
    const flooredCents = Math.min(maxCents, Math.floor(exactCents + 1e-9));
    return {
      index,
      unitId: item.unitId,
      salePriceUsd: item.salePriceUsd,
      maxCents,
      cents: flooredCents,
      fraction: exactCents - Math.floor(exactCents + 1e-9),
    };
  });

  const targetCents = Math.round(clampedPayment * 100);
  const assignedCents = rawEntries.reduce((sum, entry) => sum + entry.cents, 0);
  let remainderCents = targetCents - assignedCents;

  if (remainderCents > 0) {
    const byFraction = [...rawEntries].sort((a, b) => b.fraction - a.fraction);
    for (const entry of byFraction) {
      if (remainderCents <= 0) break;
      if (entry.cents < entry.maxCents) {
        entry.cents += 1;
        remainderCents -= 1;
      }
    }
  }

  return rawEntries.map((entry) => {
    const initialPaymentUsd = round2(entry.cents / 100);
    return {
      unitId: entry.unitId,
      salePriceUsd: entry.salePriceUsd,
      initialPaymentUsd,
      pendingUsd: round2(entry.salePriceUsd - initialPaymentUsd),
    };
  });
}
