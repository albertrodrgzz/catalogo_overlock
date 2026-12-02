-- ============================================================================
-- OVERLOCK Web Catalog — Esquema de Base de Datos (Supabase / PostgreSQL)
-- Basado en la Sección 6 de SRS_OVERLOCK.md
-- Script idempotente listo para ejecutarse en el SQL Editor de Supabase.
-- ============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Función genérica para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. Tablas principales
-- ============================================================================

-- 3.1 Colecciones
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  sku_prefix text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 Productos
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE RESTRICT,
  price_bcv numeric(10, 2) NOT NULL CHECK (price_bcv > 0),
  modality text NOT NULL CHECK (modality IN ('inmediata', 'bajo_pedido')),
  images text[] NOT NULL DEFAULT '{}'::text[],
  enabled_sizes text[] NOT NULL DEFAULT ARRAY['M', 'L']::text[]
    CHECK (
      enabled_sizes <@ ARRAY['S', 'M', 'L', 'XL']::text[]
      AND cardinality(enabled_sizes) > 0
    ),
  stock_by_size jsonb NOT NULL DEFAULT '{"M": 0, "L": 0}'::jsonb,
  preorder_sizes jsonb NOT NULL DEFAULT '{"M": true, "L": true}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  is_sold_out boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 Eventos de analítica silenciosa
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('view', 'add_to_cart', 'checkout')),
  selected_size text CHECK (selected_size IS NULL OR selected_size IN ('S', 'M', 'L', 'XL')),
  modality text CHECK (modality IS NULL OR modality IN ('inmediata', 'bajo_pedido')),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 50),
  utm_source text CHECK (utm_source IS NULL OR length(utm_source) <= 64),
  utm_campaign text CHECK (utm_campaign IS NULL OR length(utm_campaign) <= 64),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 Configuración global de la tienda (Singleton id = 1)
CREATE TABLE IF NOT EXISTS public.store_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  whatsapp_number text NOT NULL DEFAULT '',
  google_photos_url text NOT NULL DEFAULT '',
  campaign_mode boolean NOT NULL DEFAULT false,
  banner_text text NOT NULL DEFAULT '',
  featured_collection_id uuid REFERENCES public.collections(id) ON DELETE SET NULL,
  enabled_delivery_methods text[] NOT NULL DEFAULT ARRAY['Retiro en Ciudad Bolívar']::text[]
    CHECK (
      enabled_delivery_methods <@ ARRAY['Retiro en Ciudad Bolívar', 'Delivery local', 'Envío nacional']::text[]
      AND cardinality(enabled_delivery_methods) > 0
    ),
  customer_reviews jsonb NOT NULL DEFAULT '[
    { "id": "rev-1", "text": "Hermano, te voy a ser sincero, me encantó. Se nota la calidad.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" },
    { "id": "rev-2", "text": "Mano, están súper buenas. La calidad, el cuello, todo bello.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" },
    { "id": "rev-3", "text": "Hermano, cumplieron las expectativas al 100%.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" }
  ]'::jsonb,
  size_guide jsonb NOT NULL DEFAULT '{
    "S":  { "width_cm": 48, "length_cm": 68 },
    "M":  { "width_cm": 51, "length_cm": 71 },
    "L":  { "width_cm": 54, "length_cm": 74 },
    "XL": { "width_cm": 57, "length_cm": 77 }
  }'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 Evolución idempotente sobre instalaciones existentes
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_sold_out boolean NOT NULL DEFAULT false;

ALTER TABLE public.store_config
  DROP COLUMN IF EXISTS bcv_rate;

ALTER TABLE public.store_config
  ADD COLUMN IF NOT EXISTS enabled_delivery_methods text[] NOT NULL DEFAULT ARRAY['Retiro en Ciudad Bolívar']::text[];

ALTER TABLE public.store_config
  DROP CONSTRAINT IF EXISTS store_config_enabled_delivery_methods_check;

ALTER TABLE public.store_config
  ADD CONSTRAINT store_config_enabled_delivery_methods_check
  CHECK (
    enabled_delivery_methods <@ ARRAY['Retiro en Ciudad Bolívar', 'Delivery local', 'Envío nacional']::text[]
    AND cardinality(enabled_delivery_methods) > 0
  );

ALTER TABLE public.store_config
  ADD COLUMN IF NOT EXISTS customer_reviews jsonb NOT NULL DEFAULT '[
    { "id": "rev-1", "text": "Hermano, te voy a ser sincero, me encantó. Se nota la calidad.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" },
    { "id": "rev-2", "text": "Mano, están súper buenas. La calidad, el cuello, todo bello.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" },
    { "id": "rev-3", "text": "Hermano, cumplieron las expectativas al 100%.", "author": "Cliente Verificado", "channel": "WhatsApp · Ciudad Bolívar" }
  ]'::jsonb;

ALTER TABLE public.analytics_events
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_campaign text;

ALTER TABLE public.analytics_events
  DROP CONSTRAINT IF EXISTS analytics_events_quantity_check;

ALTER TABLE public.analytics_events
  ADD CONSTRAINT analytics_events_quantity_check
  CHECK (quantity BETWEEN 1 AND 50);

ALTER TABLE public.analytics_events
  DROP CONSTRAINT IF EXISTS analytics_events_utm_source_check;

ALTER TABLE public.analytics_events
  ADD CONSTRAINT analytics_events_utm_source_check
  CHECK (utm_source IS NULL OR length(utm_source) <= 64);

ALTER TABLE public.analytics_events
  DROP CONSTRAINT IF EXISTS analytics_events_utm_campaign_check;

ALTER TABLE public.analytics_events
  ADD CONSTRAINT analytics_events_utm_campaign_check
  CHECK (utm_campaign IS NULL OR length(utm_campaign) <= 64);

-- ============================================================================
-- 4. Índices optimizados (Storefront & Dashboard Analítico)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_collections_active_order
  ON public.collections (is_active, display_order);

CREATE INDEX IF NOT EXISTS idx_products_modality_active
  ON public.products (modality, is_active);

CREATE INDEX IF NOT EXISTS idx_products_collection_id
  ON public.products (collection_id);

CREATE INDEX IF NOT EXISTS idx_products_active_created
  ON public.products (is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_product_event_created
  ON public.analytics_events (product_id, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_created_at
  ON public.analytics_events (created_at DESC);

-- ============================================================================
-- 5. Triggers de actualización automática de updated_at
-- ============================================================================

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_store_config_updated_at ON public.store_config;
CREATE TRIGGER trg_store_config_updated_at
  BEFORE UPDATE ON public.store_config
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_analytics_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_count integer;
BEGIN
  SELECT COUNT(*)::integer INTO recent_count
  FROM public.analytics_events
  WHERE created_at >= now() - interval '1 minute';

  IF recent_count >= 60 THEN
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_analytics_rate_limit ON public.analytics_events;
CREATE TRIGGER trg_analytics_rate_limit
  BEFORE INSERT ON public.analytics_events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_analytics_rate_limit();

-- ============================================================================
-- 6. Row Level Security (RLS) y Políticas Explícitas
-- ============================================================================

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_config ENABLE ROW LEVEL SECURITY;

-- 6.1 collections
DROP POLICY IF EXISTS "collections_select_public" ON public.collections;
CREATE POLICY "collections_select_public"
  ON public.collections FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "collections_insert_auth" ON public.collections;
CREATE POLICY "collections_insert_auth"
  ON public.collections FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "collections_update_auth" ON public.collections;
CREATE POLICY "collections_update_auth"
  ON public.collections FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "collections_delete_auth" ON public.collections;
CREATE POLICY "collections_delete_auth"
  ON public.collections FOR DELETE
  TO authenticated
  USING (true);

-- 6.2 products
DROP POLICY IF EXISTS "products_select_public" ON public.products;
CREATE POLICY "products_select_public"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "products_insert_auth" ON public.products;
CREATE POLICY "products_insert_auth"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "products_update_auth" ON public.products;
CREATE POLICY "products_update_auth"
  ON public.products FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "products_delete_auth" ON public.products;
CREATE POLICY "products_delete_auth"
  ON public.products FOR DELETE
  TO authenticated
  USING (true);

-- 6.3 store_config
DROP POLICY IF EXISTS "store_config_select_public" ON public.store_config;
CREATE POLICY "store_config_select_public"
  ON public.store_config FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "store_config_insert_auth" ON public.store_config;
CREATE POLICY "store_config_insert_auth"
  ON public.store_config FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "store_config_update_auth" ON public.store_config;
CREATE POLICY "store_config_update_auth"
  ON public.store_config FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "store_config_delete_auth" ON public.store_config;
CREATE POLICY "store_config_delete_auth"
  ON public.store_config FOR DELETE
  TO authenticated
  USING (true);

-- 6.4 analytics_events
DROP POLICY IF EXISTS "analytics_insert_public" ON public.analytics_events;
CREATE POLICY "analytics_insert_public"
  ON public.analytics_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    event_type IN ('view', 'add_to_cart', 'checkout')
    AND quantity BETWEEN 1 AND 50
  );

DROP POLICY IF EXISTS "analytics_select_auth" ON public.analytics_events;
CREATE POLICY "analytics_select_auth"
  ON public.analytics_events FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "analytics_delete_auth" ON public.analytics_events;
CREATE POLICY "analytics_delete_auth"
  ON public.analytics_events FOR DELETE
  TO authenticated
  USING (true);

-- ============================================================================
-- 7. RPC segura para Ranking Top 5 de Analítica en /admin
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_top_analytics(
  p_event_type text,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  product_id uuid,
  sku text,
  name text,
  total_count bigint,
  size_breakdown jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado: requiere autenticación de administrador';
  END IF;

  IF p_event_type NOT IN ('view', 'add_to_cart', 'checkout') THEN
    RAISE EXCEPTION 'Tipo de evento inválido: %', p_event_type;
  END IF;

  RETURN QUERY
  WITH per_size AS (
    SELECT
      ae.product_id,
      COALESCE(ae.selected_size, 'N/A') AS size_key,
      SUM(ae.quantity)::bigint AS size_qty
    FROM public.analytics_events ae
    WHERE ae.event_type = p_event_type
    GROUP BY ae.product_id, COALESCE(ae.selected_size, 'N/A')
  ),
  aggregated AS (
    SELECT
      ps.product_id,
      SUM(ps.size_qty)::bigint AS total_count,
      jsonb_object_agg(ps.size_key, ps.size_qty) AS size_breakdown
    FROM per_size ps
    GROUP BY ps.product_id
  )
  SELECT
    p.id AS product_id,
    p.sku,
    p.name,
    a.total_count,
    a.size_breakdown
  FROM aggregated a
  JOIN public.products p ON p.id = a.product_id
  ORDER BY a.total_count DESC, p.name ASC
  LIMIT GREATEST(1, COALESCE(p_limit, 5));
END;
$$;

REVOKE ALL ON FUNCTION public.get_top_analytics(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_top_analytics(text, integer) TO authenticated;
