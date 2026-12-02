import { MOCK_STORE_CONFIG } from '../data/mockData';
import { isMockMode, mockStorage, supabase } from '../lib/supabase';
import type {
  Collection,
  CollectionInput,
  Product,
  ProductInput,
  StoreConfig,
  StoreConfigInput,
} from '../types';

const GARMENT_PREFIX_STOPWORDS = new Set([
  'franela',
  'franelas',
  'camisa',
  'camisas',
  'camiseta',
  'camisetas',
  'polera',
  'playera',
  'tshirt',
  't-shirt',
  'tee',
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'y',
  'e',
  'con',
  'para',
  'en',
  'edicion',
  'modelo',
  'tipo',
]);

/**
 * Determina si una prenda está agotada bajo cualquiera de estas 3 condiciones:
 * 1) `is_sold_out` marcado manualmente como true (aplica a inmediata y bajo_pedido).
 * 2) Modalidad `inmediata` sin stock > 0 en ninguna talla habilitada.
 * 3) Modalidad `bajo_pedido` con todas las tallas habilitadas desactivadas (`preorder_sizes[size] === false`).
 */
export function isProductSoldOut(product: Product): boolean {
  if (product.is_sold_out) return true;
  if (!product.enabled_sizes || product.enabled_sizes.length === 0) return true;

  if (product.modality === 'inmediata') {
    return product.enabled_sizes.every(
      (size) => Number(product.stock_by_size?.[size] ?? 0) <= 0
    );
  }

  return product.enabled_sizes.every(
    (size) => product.preorder_sizes?.[size] === false
  );
}

function normalizeProduct(raw: Product): Product {
  return {
    ...raw,
    is_sold_out: Boolean(raw.is_sold_out),
  };
}

/**
 * Ordena productos moviendo los de Entrega Inmediata agotados al final,
 * preservando el orden relativo de los disponibles y de Bajo Pedido.
 */
export function sortProductsWithSoldOutLast(products: Product[]): Product[] {
  const available: Product[] = [];
  const soldOut: Product[] = [];

  for (const product of products) {
    if (isProductSoldOut(product)) {
      soldOut.push(product);
    } else {
      available.push(product);
    }
  }

  return [...available, ...soldOut];
}

/**
 * Genera un SKU único con el formato [PREFIJO]-[CLAVE]-[CORRELATIVO]
 * (ej. F1-FER-NEG-01, F1-RB-AZU-01, MLB-PIR-02).
 */
export function generateSku(
  prefix: string,
  name: string,
  existingSkus: string[]
): string {
  const cleanPrefix =
    prefix
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase() || 'OVR';

  const words = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  const meaningfulWords = words.filter(
    (word) => !GARMENT_PREFIX_STOPWORDS.has(word.toLowerCase())
  );
  const keywords = (meaningfulWords.length > 0 ? meaningfulWords : words).map(
    (w) => w.toUpperCase()
  );

  let keywordCode = 'MOD';
  if (keywords.length === 1) {
    keywordCode = keywords[0].slice(0, 3).padEnd(3, 'X');
  } else if (keywords.length === 2) {
    keywordCode = `${keywords[0].slice(0, 3)}-${keywords[1].slice(0, 3)}`;
  } else if (keywords.length >= 3) {
    const leadAcronym = keywords
      .slice(0, -1)
      .map((w) => w[0])
      .join('')
      .slice(0, 3);
    const tailCode = keywords[keywords.length - 1].slice(0, 3);
    keywordCode = `${leadAcronym}-${tailCode}`;
  }

  const baseCode = `${cleanPrefix}-${keywordCode}`;

  const existingSet = new Set(existingSkus.map((s) => s.trim().toUpperCase()));
  let counter = 1;
  while (counter < 1000) {
    const candidate = `${baseCode}-${String(counter).padStart(2, '0')}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
    counter += 1;
  }

  return `${baseCode}-${Date.now().toString().slice(-3)}`;
}

// ============================================================================
// Lecturas públicas (Storefront)
// ============================================================================

export async function getActiveCollections(): Promise<Collection[]> {
  if (isMockMode || !supabase) {
    return mockStorage
      .getCollections()
      .filter((c) => c.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }

  const { data, error } = await supabase
    .from('collections')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Collection[];
}

export async function getActiveProducts(): Promise<Product[]> {
  if (isMockMode || !supabase) {
    const active = mockStorage
      .getProducts()
      .map(normalizeProduct)
      .filter((p) => p.is_active);
    return sortProductsWithSoldOutLast(active);
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return sortProductsWithSoldOutLast(
    ((data ?? []) as Product[]).map(normalizeProduct)
  );
}

export async function getStoreConfig(): Promise<StoreConfig> {
  if (isMockMode || !supabase) {
    const cfg = mockStorage.getStoreConfig();
    return {
      ...cfg,
      customer_reviews:
        Array.isArray(cfg.customer_reviews) && cfg.customer_reviews.length > 0
          ? cfg.customer_reviews
          : MOCK_STORE_CONFIG.customer_reviews,
    };
  }

  const { data, error } = await supabase
    .from('store_config')
    .select('*')
    .eq('id', 1)
    .single();

  if (error) throw error;
  const cfg = data as StoreConfig;
  return {
    ...cfg,
    customer_reviews:
      Array.isArray(cfg.customer_reviews) && cfg.customer_reviews.length > 0
        ? cfg.customer_reviews
        : MOCK_STORE_CONFIG.customer_reviews,
  };
}

// ============================================================================
// CRUD Administrativo (/admin)
// ============================================================================

export async function getAllCollections(): Promise<Collection[]> {
  if (isMockMode || !supabase) {
    return mockStorage
      .getCollections()
      .sort((a, b) => a.display_order - b.display_order);
  }

  const { data, error } = await supabase
    .from('collections')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Collection[];
}

export async function createCollection(
  input: CollectionInput
): Promise<Collection> {
  if (isMockMode || !supabase) {
    const collections = mockStorage.getCollections();
    const created: Collection = {
      ...input,
      id: `col-${crypto.randomUUID()}`,
      created_at: new Date().toISOString(),
    };
    mockStorage.saveCollections([...collections, created]);
    return created;
  }

  const { data, error } = await supabase
    .from('collections')
    .insert(input)
    .select()
    .single();

  if (error) throw error;
  return data as Collection;
}

export async function updateCollection(
  id: string,
  updates: Partial<CollectionInput>
): Promise<Collection> {
  if (isMockMode || !supabase) {
    const collections = mockStorage.getCollections();
    const index = collections.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Colección no encontrada');
    const updated: Collection = { ...collections[index], ...updates };
    collections[index] = updated;
    mockStorage.saveCollections(collections);
    return updated;
  }

  const { data, error } = await supabase
    .from('collections')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Collection;
}

export async function deleteCollection(id: string): Promise<void> {
  if (isMockMode || !supabase) {
    const collections = mockStorage.getCollections().filter((c) => c.id !== id);
    mockStorage.saveCollections(collections);
    return;
  }

  const { error } = await supabase.from('collections').delete().eq('id', id);
  if (error) throw error;
}

export async function getAllProducts(): Promise<Product[]> {
  if (isMockMode || !supabase) {
    return mockStorage.getProducts().map(normalizeProduct);
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as Product[]).map(normalizeProduct);
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const payload: ProductInput = {
    ...input,
    is_sold_out: Boolean(input.is_sold_out),
  };

  if (isMockMode || !supabase) {
    const products = mockStorage.getProducts().map(normalizeProduct);
    const now = new Date().toISOString();
    const created: Product = {
      ...payload,
      id: `prod-${crypto.randomUUID()}`,
      created_at: now,
      updated_at: now,
    };
    mockStorage.saveProducts([created, ...products]);
    return created;
  }

  const { data, error } = await supabase
    .from('products')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return normalizeProduct(data as Product);
}

export async function updateProduct(
  id: string,
  updates: Partial<ProductInput>
): Promise<Product> {
  const sanitizedUpdates: Partial<ProductInput> = {
    ...updates,
    ...(updates.is_sold_out !== undefined
      ? { is_sold_out: Boolean(updates.is_sold_out) }
      : {}),
  };

  if (isMockMode || !supabase) {
    const products = mockStorage.getProducts().map(normalizeProduct);
    const index = products.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('Producto no encontrado');
    const updated: Product = normalizeProduct({
      ...products[index],
      ...sanitizedUpdates,
      updated_at: new Date().toISOString(),
    });
    products[index] = updated;
    mockStorage.saveProducts(products);
    return updated;
  }

  const { data, error } = await supabase
    .from('products')
    .update(sanitizedUpdates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return normalizeProduct(data as Product);
}

export async function deleteProduct(id: string): Promise<void> {
  if (isMockMode || !supabase) {
    const products = mockStorage.getProducts().filter((p) => p.id !== id);
    mockStorage.saveProducts(products);
    return;
  }

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function updateStoreConfig(
  updates: Partial<StoreConfigInput>
): Promise<StoreConfig> {
  if (isMockMode || !supabase) {
    const current = mockStorage.getStoreConfig();
    const updated: StoreConfig = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    mockStorage.saveStoreConfig(updated);
    return updated;
  }

  const { data, error } = await supabase
    .from('store_config')
    .update(updates)
    .eq('id', 1)
    .select()
    .single();

  if (error) throw error;
  return data as StoreConfig;
}
