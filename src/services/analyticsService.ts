import { isMockMode, mockStorage, supabase } from '../lib/supabase';
import type {
  AnalyticsDashboardData,
  AnalyticsDateRange,
  AnalyticsEventRecord,
  AnalyticsEventType,
  AnalyticsTopItem,
  AnalyticsTrafficSource,
  CartItem,
  Modality,
  Product,
  SizeKey,
} from '../types';
import { isProductSoldOut } from './catalogService';

const VIEWED_SESSION_KEY = 'overlock_viewed_products_v1';
const UTM_SOURCE_KEY = 'overlock_utm_source';
const UTM_CAMPAIGN_KEY = 'overlock_utm_campaign';
const THROTTLE_WINDOW_MS = 60_000;
const MAX_EVENTS_PER_WINDOW = 20;

let recentEventTimestamps: number[] = [];

function sanitizeUtmValue(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

export function captureUtmParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    const source = sanitizeUtmValue(params.get('utm_source'));
    const campaign = sanitizeUtmValue(params.get('utm_campaign'));
    if (source) {
      window.sessionStorage.setItem(UTM_SOURCE_KEY, source);
    }
    if (campaign) {
      window.sessionStorage.setItem(UTM_CAMPAIGN_KEY, campaign);
    }
  } catch {
    // Silencioso en modo incógnito restringido
  }
}

function getStoredUtm(): { utm_source?: string; utm_campaign?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const utmSource = sanitizeUtmValue(
      window.sessionStorage.getItem(UTM_SOURCE_KEY)
    );
    const utmCampaign = sanitizeUtmValue(
      window.sessionStorage.getItem(UTM_CAMPAIGN_KEY)
    );
    const result: { utm_source?: string; utm_campaign?: string } = {};
    if (utmSource) result.utm_source = utmSource;
    if (utmCampaign) result.utm_campaign = utmCampaign;
    return result;
  } catch {
    return {};
  }
}

function isAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/admin');
}

function getViewedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(VIEWED_SESSION_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function markProductViewed(productId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const viewed = getViewedSet();
    viewed.add(productId);
    window.sessionStorage.setItem(
      VIEWED_SESSION_KEY,
      JSON.stringify(Array.from(viewed))
    );
  } catch {
    // Silencioso en modo incógnito restringido
  }
}

function dispatchEventFireAndForget(
  records: Array<{
    product_id: string;
    event_type: AnalyticsEventType;
    selected_size: SizeKey | null;
    modality: Modality;
    quantity: number;
  }>
): void {
  if (records.length === 0) return;

  const now = Date.now();
  recentEventTimestamps = recentEventTimestamps.filter(
    (ts) => now - ts < THROTTLE_WINDOW_MS
  );
  const availableSlots = Math.max(
    0,
    MAX_EVENTS_PER_WINDOW - recentEventTimestamps.length
  );
  if (availableSlots === 0) return;

  const allowedRecords = records.slice(0, availableSlots);
  for (let i = 0; i < allowedRecords.length; i += 1) {
    recentEventTimestamps.push(now);
  }

  const utm = getStoredUtm();
  const hasUtm = Boolean(utm.utm_source || utm.utm_campaign);
  const enrichedRecords = hasUtm
    ? allowedRecords.map((rec) => ({ ...rec, ...utm }))
    : allowedRecords;

  if (isMockMode || !supabase) {
    try {
      const existing = mockStorage.getAnalytics();
      const createdAt = new Date().toISOString();
      const created: AnalyticsEventRecord[] = enrichedRecords.map((rec) => ({
        ...rec,
        id: `evt-${crypto.randomUUID()}`,
        created_at: createdAt,
      }));
      mockStorage.saveAnalytics([...existing, ...created]);
    } catch {
      // Nunca propagar errores hacia la UI
    }
    return;
  }

  void Promise.resolve(
    supabase
      .from('analytics_events')
      .insert(enrichedRecords)
      .then(({ error }) => {
        if (error && hasUtm && supabase) {
          void Promise.resolve(
            supabase.from('analytics_events').insert(allowedRecords)
          ).catch(() => {});
        }
      })
  ).catch(() => {
    // Fire-and-forget: nunca bloquea ni interrumpe la navegación
  });
}

/**
 * Registra vista de producto con deduplicación obligatoria por sesión.
 */
export function trackProductView(productId: string, modality: Modality): void {
  if (isAdminRoute() || !productId) return;
  const viewed = getViewedSet();
  if (viewed.has(productId)) return;

  markProductViewed(productId);
  dispatchEventFireAndForget([
    {
      product_id: productId,
      event_type: 'view',
      selected_size: null,
      modality,
      quantity: 1,
    },
  ]);
}

/**
 * Registra evento cuando el cliente agrega una prenda al carrito.
 */
export function trackAddToCart(
  productId: string,
  size: SizeKey,
  modality: Modality,
  quantity = 1
): void {
  if (isAdminRoute() || !productId) return;

  dispatchEventFireAndForget([
    {
      product_id: productId,
      event_type: 'add_to_cart',
      selected_size: size,
      modality,
      quantity: Math.max(1, Math.floor(quantity)),
    },
  ]);
}

/**
 * Registra un evento `checkout` por cada ítem distinto del carrito al enviar por WhatsApp.
 */
export function trackWhatsappCheckout(items: CartItem[]): void {
  if (isAdminRoute() || items.length === 0) return;

  const records = items.map((item) => ({
    product_id: item.productId,
    event_type: 'checkout' as const,
    selected_size: item.size,
    modality: item.modality,
    quantity: Math.max(1, item.quantity),
  }));

  dispatchEventFireAndForget(records);
}

function getCutoffIso(range: AnalyticsDateRange): string | null {
  if (range === 'all') return null;
  const days = range === '7d' ? 7 : 30;
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function aggregateEventsTop(
  events: AnalyticsEventRecord[],
  products: Product[],
  eventType: AnalyticsEventType,
  limit = 5
): AnalyticsTopItem[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const counts = new Map<
    string,
    { total: number; sizes: Partial<Record<SizeKey, number>> }
  >();

  for (const ev of events) {
    if (ev.event_type !== eventType) continue;
    const entry = counts.get(ev.product_id) ?? { total: 0, sizes: {} };
    const qty = Math.max(1, ev.quantity);
    entry.total += qty;
    if (ev.selected_size) {
      entry.sizes[ev.selected_size] =
        (entry.sizes[ev.selected_size] ?? 0) + qty;
    }
    counts.set(ev.product_id, entry);
  }

  return Array.from(counts.entries())
    .map(([productId, data]) => {
      const prod = productMap.get(productId);
      return {
        product_id: productId,
        sku: prod?.sku ?? 'N/A',
        name: prod?.name ?? 'Prenda eliminada',
        total_count: data.total,
        size_breakdown: data.sizes,
      };
    })
    .sort((a, b) => b.total_count - a.total_count)
    .slice(0, limit);
}

function aggregateTrafficSources(
  events: Array<
    Pick<
      AnalyticsEventRecord,
      'event_type' | 'quantity' | 'utm_source' | 'utm_campaign'
    >
  >,
  limit = 6
): AnalyticsTrafficSource[] {
  const map = new Map<string, AnalyticsTrafficSource>();

  for (const ev of events) {
    const source = ev.utm_source?.trim() || 'Directo / Orgánico';
    const campaign = ev.utm_campaign?.trim() || null;
    const key = `${source}::${campaign ?? ''}`;

    const entry = map.get(key) ?? {
      source,
      campaign,
      views: 0,
      addToCart: 0,
      checkouts: 0,
      totalEvents: 0,
    };

    const qty = Math.max(1, Number(ev.quantity) || 1);
    entry.totalEvents += 1;

    if (ev.event_type === 'view') {
      entry.views += qty;
    } else if (ev.event_type === 'add_to_cart') {
      entry.addToCart += qty;
    } else if (ev.event_type === 'checkout') {
      entry.checkouts += qty;
    }

    map.set(key, entry);
  }

  return Array.from(map.values())
    .sort((a, b) => {
      if (b.checkouts !== a.checkouts) return b.checkouts - a.checkouts;
      if (b.views !== a.views) return b.views - a.views;
      return b.totalEvents - a.totalEvents;
    })
    .slice(0, limit);
}

async function fetchRpcTop(
  eventType: AnalyticsEventType
): Promise<AnalyticsTopItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_top_analytics', {
    p_event_type: eventType,
    p_limit: 5,
  });

  if (error) throw error;
  return (data ?? []) as AnalyticsTopItem[];
}

/**
 * Obtiene resumen de KPIs de inventario y rankings Top 5 para el Dashboard /admin.
 */
export async function getAnalyticsSummary(
  range: AnalyticsDateRange = '30d'
): Promise<AnalyticsDashboardData> {
  const cutoffIso = getCutoffIso(range);

  if (isMockMode || !supabase) {
    const products = mockStorage.getProducts();
    const allEvents = mockStorage.getAnalytics();
    const events = cutoffIso
      ? allEvents.filter((e) => e.created_at >= cutoffIso)
      : allEvents;

    const activeProducts = products.filter((p) => p.is_active);
    const inmediataActive = activeProducts.filter(
      (p) => p.modality === 'inmediata'
    );
    const inmediataSoldOutCount = inmediataActive.filter(isProductSoldOut).length;

    return {
      totalActiveProducts: activeProducts.length,
      inmediataInStockCount: inmediataActive.length - inmediataSoldOutCount,
      inmediataSoldOutCount,
      bajoPedidoCount: activeProducts.filter((p) => p.modality === 'bajo_pedido')
        .length,
      totalIntentionEvents: events.length,
      topViews: aggregateEventsTop(events, products, 'view', 5),
      topAddToCart: aggregateEventsTop(events, products, 'add_to_cart', 5),
      topCheckout: aggregateEventsTop(events, products, 'checkout', 5),
      trafficSources: aggregateTrafficSources(events, 6),
    };
  }

  const { data: prodRows, error: prodError } = await supabase
    .from('products')
    .select('*');

  if (prodError) throw prodError;

  const allProducts = (prodRows ?? []) as Product[];
  const activeProducts = allProducts.filter((p) => p.is_active);
  const inmediataActive = activeProducts.filter(
    (p) => p.modality === 'inmediata'
  );
  const inmediataSoldOutCount = inmediataActive.filter(isProductSoldOut).length;

  if (!cutoffIso) {
    const [
      topViews,
      topAddToCart,
      topCheckout,
      { count, error: countError },
      trafficResult,
    ] = await Promise.all([
      fetchRpcTop('view'),
      fetchRpcTop('add_to_cart'),
      fetchRpcTop('checkout'),
      supabase
        .from('analytics_events')
        .select('id', { count: 'exact', head: true }),
      supabase
        .from('analytics_events')
        .select('utm_source, utm_campaign, event_type, quantity'),
    ]);

    if (countError) throw countError;

    const trafficRows =
      !trafficResult.error && Array.isArray(trafficResult.data)
        ? (trafficResult.data as Array<
            Pick<
              AnalyticsEventRecord,
              'utm_source' | 'utm_campaign' | 'event_type' | 'quantity'
            >
          >)
        : [];

    return {
      totalActiveProducts: activeProducts.length,
      inmediataInStockCount: inmediataActive.length - inmediataSoldOutCount,
      inmediataSoldOutCount,
      bajoPedidoCount: activeProducts.filter((p) => p.modality === 'bajo_pedido')
        .length,
      totalIntentionEvents: count ?? 0,
      topViews,
      topAddToCart,
      topCheckout,
      trafficSources: aggregateTrafficSources(trafficRows, 6),
    };
  }

  const { data: eventRows, error: eventError } = await supabase
    .from('analytics_events')
    .select('*')
    .gte('created_at', cutoffIso);

  if (eventError) throw eventError;
  const events = (eventRows ?? []) as AnalyticsEventRecord[];

  return {
    totalActiveProducts: activeProducts.length,
    inmediataInStockCount: inmediataActive.length - inmediataSoldOutCount,
    inmediataSoldOutCount,
    bajoPedidoCount: activeProducts.filter((p) => p.modality === 'bajo_pedido')
      .length,
    totalIntentionEvents: events.length,
    topViews: aggregateEventsTop(events, allProducts, 'view', 5),
    topAddToCart: aggregateEventsTop(events, allProducts, 'add_to_cart', 5),
    topCheckout: aggregateEventsTop(events, allProducts, 'checkout', 5),
    trafficSources: aggregateTrafficSources(events, 6),
  };
}
