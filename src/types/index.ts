export type SizeKey = 'S' | 'M' | 'L' | 'XL';

export const SIZE_KEYS: readonly SizeKey[] = ['S', 'M', 'L', 'XL'] as const;

export type Modality = 'inmediata' | 'bajo_pedido';

export type DeliveryMethod =
  | 'Retiro en Ciudad Bolívar'
  | 'Delivery local'
  | 'Envío nacional';

export const DELIVERY_METHODS: readonly DeliveryMethod[] = [
  'Retiro en Ciudad Bolívar',
  'Delivery local',
  'Envío nacional',
] as const;

export type PaymentMethod =
  | 'Pago Móvil BCV'
  | 'Divisas Efectivo'
  | 'Binance USDT';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Pago Móvil BCV',
  'Divisas Efectivo',
  'Binance USDT',
] as const;

export type AnalyticsEventType = 'view' | 'add_to_cart' | 'checkout';

export type AnalyticsDateRange = '7d' | '30d' | 'all';

export type CatalogSortBy = 'newest' | 'price_asc' | 'price_desc';

export interface SizeMeasurements {
  width_cm: number;
  length_cm: number;
}

export type SizeGuide = Record<SizeKey, SizeMeasurements>;

export interface CustomerReview {
  id: string;
  text: string;
  author: string;
  channel: string;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  sku_prefix: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export type CollectionInput = Omit<Collection, 'id' | 'created_at'>;

export interface Product {
  id: string;
  sku: string;
  name: string;
  collection_id: string;
  price_bcv: number;
  modality: Modality;
  images: string[];
  enabled_sizes: SizeKey[];
  stock_by_size: Partial<Record<SizeKey, number>>;
  preorder_sizes: Partial<Record<SizeKey, boolean>>;
  is_active: boolean;
  is_sold_out: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductInput = Omit<Product, 'id' | 'created_at' | 'updated_at'>;

export interface StoreConfig {
  id: number;
  whatsapp_number: string;
  google_photos_url: string;
  campaign_mode: boolean;
  banner_text: string;
  featured_collection_id: string | null;
  enabled_delivery_methods: DeliveryMethod[];
  customer_reviews: CustomerReview[];
  size_guide: SizeGuide;
  updated_at: string;
}

export type StoreConfigInput = Omit<StoreConfig, 'id' | 'updated_at'>;

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  size: SizeKey;
  quantity: number;
  modality: Modality;
  price_bcv: number;
  thumbnail: string;
  max_stock: number | null;
}

export interface CartBreakdown {
  totalInmediata: number;
  totalBajoPedido: number;
  payToday: number;
  balanceOnDelivery: number;
  hasPreorderItems: boolean;
  totalUnits: number;
}

export interface AnalyticsEventRecord {
  id: string;
  product_id: string;
  event_type: AnalyticsEventType;
  selected_size: SizeKey | null;
  modality: Modality | null;
  quantity: number;
  utm_source?: string | null;
  utm_campaign?: string | null;
  created_at: string;
}

export interface AnalyticsTopItem {
  product_id: string;
  sku: string;
  name: string;
  total_count: number;
  size_breakdown: Partial<Record<SizeKey, number>>;
}

export interface AnalyticsTrafficSource {
  source: string;
  campaign: string | null;
  views: number;
  addToCart: number;
  checkouts: number;
  totalEvents: number;
}

export interface AnalyticsDashboardData {
  totalActiveProducts: number;
  inmediataInStockCount: number;
  inmediataSoldOutCount: number;
  bajoPedidoCount: number;
  totalIntentionEvents: number;
  topViews: AnalyticsTopItem[];
  topAddToCart: AnalyticsTopItem[];
  topCheckout: AnalyticsTopItem[];
  trafficSources: AnalyticsTrafficSource[];
}
