import type { Modality, SizeKey } from '../../../types';

export type UnitStatus = 'disponible' | 'apartada' | 'en_cuotas' | 'pagada';

export type PaymentMode = 'contado' | 'cuotas' | 'pago_unico';

export type PaymentMethod =
  | 'pago_movil'
  | 'binance'
  | 'efectivo'
  | 'transferencia';

export type CollectionStatus = 'pagado' | 'atrasado' | 'a_tiempo';

export interface Batch {
  id: string;
  batch_number: number;
  supplier_name: string;
  purchase_date: string;
  total_usdt: number;
  binance_rate: number;
  bcv_rate: number;
  shipping_bs: number;
  total_units: number;
  unit_cost_bcv: number;
  notes: string;
  created_at: string;
}

export interface CreateBatchInput {
  batch_number: number;
  supplier_name: string;
  purchase_date: string;
  total_usdt: number;
  binance_rate: number;
  bcv_rate: number;
  shipping_bs: number;
  total_units: number;
  notes: string;
}

export interface InventoryUnit {
  id: string;
  batch_id: string;
  product_id: string | null;
  model_name: string;
  size: string;
  color: string;
  unit_cost_bcv: number;
  list_price_bcv: number;
  status: UnitStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateInventoryUnitInput {
  batch_id: string;
  product_id: string | null;
  model_name: string;
  size: string;
  color: string;
  unit_cost_bcv: number;
  list_price_bcv: number;
}

export interface Customer {
  id: string;
  full_name: string;
  phone_whatsapp: string;
  credit_limit_bcv: number;
  notes: string;
  created_at: string;
}

export interface CreateCustomerInput {
  full_name: string;
  phone_whatsapp: string;
  credit_limit_bcv?: number;
  notes?: string;
}

export interface SalesLedgerRow {
  sale_id: string;
  unit_id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  batch_id: string;
  batch_number: number;
  product_id: string | null;
  model_name: string;
  size: string;
  color: string;
  unit_status: UnitStatus;
  unit_cost_bcv: number;
  list_price_bcv: number;
  total_price_bcv: number;
  payment_mode: PaymentMode;
  installment_count: number;
  installment_amount_bcv: number | null;
  next_due_date: string | null;
  total_paid_bcv: number;
  payments_count: number;
  last_payment_date: string | null;
  pending_bcv: number;
  net_profit_bcv: number;
  amount_due_next: number;
  collection_status: CollectionStatus;
  created_at: string;
  updated_at: string;
}

export type SaleOperationIntent =
  | 'contado'
  | 'cuotas'
  | 'pago_unico'
  | 'apartada';

export type PaymentDistributionMode = 'cascade' | 'proportional';

export interface MultiSaleItemInput {
  unit: InventoryUnit;
  linkedProductId: string | null;
  salePriceUsd: number;
}

export interface RegisterMultiSaleInput {
  customerId: string;
  intent: SaleOperationIntent;
  totalInitialPaymentUsd: number;
  distributionMode: PaymentDistributionMode;
  bcvRateUsed: number;
  paymentMethod: PaymentMethod;
  installmentAmountBcv: number | null;
  nextDueDate: string | null;
  notes: string;
  items: MultiSaleItemInput[];
}

export interface RegisterSaleInput {
  unit: InventoryUnit;
  customerId: string;
  linkedProductId: string | null;
  intent: SaleOperationIntent;
  totalPriceBcv: number;
  initialPaymentBcv: number;
  bcvRateUsed: number;
  paymentMethod: PaymentMethod;
  installmentAmountBcv: number | null;
  nextDueDate: string | null;
  notes: string;
}

export interface CatalogProductSummary {
  id: string;
  sku: string;
  name: string;
  price_bcv: number;
  modality: Modality;
  enabled_sizes: SizeKey[];
  stock_by_size: Partial<Record<SizeKey, number>>;
  is_active: boolean;
}

export interface ConcentrationAlert {
  customerId: string;
  customerName: string;
  amountBcv: number;
  sharePct: number;
}

export interface DebtorSummary {
  customerId: string;
  customerName: string;
  customerPhone: string;
  unitsCount: number;
  overdueUnitsCount: number;
  pendingBcv: number;
  overdueBcv: number;
  sharePct: number;
  nearestDueDate: string | null;
}

export interface ExecutiveKpis {
  receivablesTotalBcv: number;
  receivablesTotalBs: number;
  openSalesCount: number;
  overdueBcv: number;
  overdueCustomersCount: number;
  overdueUnitsCount: number;
  nextFortnightDueBcv: number;
  nextFortnightUnitsCount: number;
  realizedProfitBcv: number;
  paidSalesCount: number;
  projectedStockProfitBcv: number;
  availableUnitsCount: number;
  concentrationAlerts: ConcentrationAlert[];
  debtors: DebtorSummary[];
}

export interface PaymentRecord {
  id: string;
  sale_id: string;
  payment_date: string;
  amount_bcv: number;
  amount_bs: number;
  bcv_rate_used: number;
  method: PaymentMethod;
  notes: string;
  created_at: string;
}

export interface RegisterPaymentInput {
  sale: SalesLedgerRow;
  amountBcv: number;
  amountBs: number;
  bcvRateUsed: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}

export interface CustomerRiskSummary {
  customerId: string;
  customerName: string;
  customerPhone: string;
  creditLimitBcv: number;
  totalUnitsCount: number;
  paidUnitsCount: number;
  openUnitsCount: number;
  overdueUnitsCount: number;
  overdueDebtBcv: number;
  upcomingDebtBcv: number;
  totalDebtBcv: number;
  sharePct: number;
  hasOverdue: boolean;
  nearestDueDate: string | null;
}

export interface FinanzasSnapshot {
  batches: Batch[];
  units: InventoryUnit[];
  customers: Customer[];
  ledger: SalesLedgerRow[];
  payments: PaymentRecord[];
  catalogProducts: CatalogProductSummary[];
}

export interface UpdatePaymentInput {
  amount_bcv?: number;
  amount_bs?: number;
  bcv_rate_used?: number;
  payment_date?: string;
  method?: PaymentMethod;
  notes?: string;
}

export interface UpdateSaleInput {
  customer_id?: string;
  total_price_bcv?: number;
  payment_mode?: PaymentMode;
  installment_count?: number;
  installment_amount_bcv?: number | null;
  next_due_date?: string | null;
}

export interface UpdateCustomerInput {
  full_name?: string;
  phone_whatsapp?: string;
  credit_limit_bcv?: number;
  notes?: string;
}

export interface UpdateInventoryUnitInput {
  product_id?: string | null;
  model_name?: string;
  size?: string;
  color?: string;
  unit_cost_bcv?: number;
  list_price_bcv?: number;
}
