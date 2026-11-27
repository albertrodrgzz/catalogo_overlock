import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  MOCK_ANALYTICS_EVENTS,
  MOCK_COLLECTIONS,
  MOCK_PRODUCTS,
  MOCK_STORE_CONFIG,
} from '../data/mockData';
import type {
  AnalyticsEventRecord,
  Collection,
  Product,
  StoreConfig,
} from '../types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
const forceMock =
  (import.meta.env.VITE_USE_MOCK as string | undefined)?.trim().toLowerCase() === 'true';

const hasValidCredentials =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('tu-proyecto.supabase.co') &&
  !supabaseAnonKey.includes('tu-anon-key');

/**
 * Bandera global para Modo Preview Local inteligente.
 * Se activa si falta configuración de Supabase o si VITE_USE_MOCK=true.
 */
export const isMockMode: boolean = forceMock || !hasValidCredentials;

export const supabase: SupabaseClient | null = isMockMode
  ? null
  : createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
        persistSession: true,
        autoRefreshToken: true,
      },
    });

const STORAGE_KEYS = {
  collections: 'overlock_mock_collections_v1',
  products: 'overlock_mock_products_v1',
  config: 'overlock_mock_store_config_v1',
  analytics: 'overlock_mock_analytics_v1',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return structuredClone(fallback);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return structuredClone(fallback);
    }
    return JSON.parse(raw) as T;
  } catch {
    return structuredClone(fallback);
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Silencioso en caso de cuota excedida en modo preview
  }
}

export const mockStorage = {
  getCollections: (): Collection[] =>
    readStorage<Collection[]>(STORAGE_KEYS.collections, MOCK_COLLECTIONS),
  saveCollections: (items: Collection[]): void =>
    writeStorage(STORAGE_KEYS.collections, items),

  getProducts: (): Product[] =>
    readStorage<Product[]>(STORAGE_KEYS.products, MOCK_PRODUCTS),
  saveProducts: (items: Product[]): void =>
    writeStorage(STORAGE_KEYS.products, items),

  getStoreConfig: (): StoreConfig => {
    const cfg = readStorage<StoreConfig>(STORAGE_KEYS.config, MOCK_STORE_CONFIG);
    let migrated = false;
    if (
      !cfg.google_photos_url ||
      cfg.google_photos_url === 'https://photos.google.com/'
    ) {
      cfg.google_photos_url = MOCK_STORE_CONFIG.google_photos_url;
      migrated = true;
    }
    if (!cfg.whatsapp_number || cfg.whatsapp_number === '584120000000') {
      cfg.whatsapp_number = MOCK_STORE_CONFIG.whatsapp_number;
      migrated = true;
    }
    if (migrated) {
      writeStorage(STORAGE_KEYS.config, cfg);
    }
    return cfg;
  },
  saveStoreConfig: (config: StoreConfig): void =>
    writeStorage(STORAGE_KEYS.config, config),

  getAnalytics: (): AnalyticsEventRecord[] =>
    readStorage<AnalyticsEventRecord[]>(
      STORAGE_KEYS.analytics,
      MOCK_ANALYTICS_EVENTS
    ),
  saveAnalytics: (events: AnalyticsEventRecord[]): void =>
    writeStorage(STORAGE_KEYS.analytics, events),
};
