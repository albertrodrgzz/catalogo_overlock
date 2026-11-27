-- ============================================================================
-- OVERLOCK Web Catalog — Datos Semilla Iniciales (Seed)
-- Script idempotente listo para ejecutarse después de supabase/schema.sql.
-- ============================================================================

-- 1. Las 7 colecciones oficiales de OVERLOCK
INSERT INTO public.collections (name, slug, sku_prefix, display_order, is_active)
VALUES
  ('Fórmula 1',   'formula-1',   'F1',   1, true),
  ('MLB',         'mlb',         'MLB',  2, true),
  ('Racing Moto', 'racing-moto', 'MOTO', 3, true),
  ('Multimarcas', 'multimarcas', 'MM',   4, true),
  ('Básicas',     'basicas',     'BAS',  5, true),
  ('NBA',         'nba',         'NBA',  6, true),
  ('Fútbol',      'futbol',      'FUT',  7, true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  sku_prefix = EXCLUDED.sku_prefix,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

-- 2. Configuración global inicial (Singleton id = 1)
INSERT INTO public.store_config (
  id,
  whatsapp_number,
  google_photos_url,
  campaign_mode,
  banner_text,
  featured_collection_id,
  size_guide
)
VALUES (
  1,
  '584249399005',
  'https://photos.app.goo.gl/KQUeSeygpJwSd6gk9',
  true,
  'PREVENTA F1 ABIERTA • RESERVA CON 50%',
  (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
  '{
    "S":  { "width_cm": 48, "length_cm": 68 },
    "M":  { "width_cm": 51, "length_cm": 71 },
    "L":  { "width_cm": 54, "length_cm": 74 },
    "XL": { "width_cm": 57, "length_cm": 77 }
  }'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  whatsapp_number = EXCLUDED.whatsapp_number,
  google_photos_url = EXCLUDED.google_photos_url,
  campaign_mode = EXCLUDED.campaign_mode,
  banner_text = EXCLUDED.banner_text,
  featured_collection_id = EXCLUDED.featured_collection_id,
  size_guide = EXCLUDED.size_guide;

-- 3. Productos realistas de prueba (15 prendas: Inmediata, Agotados y Bajo Pedido)
INSERT INTO public.products (
  sku,
  name,
  collection_id,
  price_bcv,
  modality,
  images,
  enabled_sizes,
  stock_by_size,
  preorder_sizes,
  is_active
)
VALUES
  -- === ENTREGA INMEDIATA CON STOCK ===
  (
    'F1-FER-01',
    'Franela Ferrari Roja',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 3, "L": 2}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'F1-MER-01',
    'Franela Mercedes-AMG Negra',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 2, "L": 4}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'F1-MCL-01',
    'Franela McLaren Negra',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 1, "L": 2}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'MLB-PIR-01',
    'Franela Pirates Negra',
    (SELECT id FROM public.collections WHERE slug = 'mlb' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 2, "L": 3}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'MOTO-KTM-01',
    'Franela KTM Red Bull Blanca',
    (SELECT id FROM public.collections WHERE slug = 'racing-moto' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 2, "L": 1}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'BAS-NEG-01',
    'Franela Básica Negra',
    (SELECT id FROM public.collections WHERE slug = 'basicas' LIMIT 1),
    14.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['S', 'M', 'L', 'XL']::text[],
    '{"S": 2, "M": 5, "L": 4, "XL": 2}'::jsonb,
    '{"S": true, "M": true, "L": true, "XL": true}'::jsonb,
    true
  ),
  (
    'BAS-BLN-01',
    'Franela Básica Blanca',
    (SELECT id FROM public.collections WHERE slug = 'basicas' LIMIT 1),
    14.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 4, "L": 3}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'MM-CAR-01',
    'Franela Carhartt Arena',
    (SELECT id FROM public.collections WHERE slug = 'multimarcas' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 2, "L": 2}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),

  -- === ENTREGA INMEDIATA AGOTADAS (Stock = 0 -> al final + "Pedir Bajo Pedido") ===
  (
    'F1-RBR-01',
    'Franela Red Bull Racing Azul',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 0, "L": 0}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'NBA-LAL-01',
    'Franela Lakers Edición Negra',
    (SELECT id FROM public.collections WHERE slug = 'nba' LIMIT 1),
    16.00,
    'inmediata',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 0, "L": 0}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),

  -- === BAJO PEDIDO (50% de abono) ===
  (
    'F1-AST-01',
    'Franela Aston Martin Verde',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    16.00,
    'bajo_pedido',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 0, "L": 0}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'F1-WIL-01',
    'Franela Williams Bordada Premium',
    (SELECT id FROM public.collections WHERE slug = 'formula-1' LIMIT 1),
    20.00,
    'bajo_pedido',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['S', 'M', 'L']::text[],
    '{"S": 0, "M": 0, "L": 0}'::jsonb,
    '{"S": true, "M": true, "L": true}'::jsonb,
    true
  ),
  (
    'MLB-NYY-01',
    'Franela Yankees Azul Marino',
    (SELECT id FROM public.collections WHERE slug = 'mlb' LIMIT 1),
    16.00,
    'bajo_pedido',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 0, "L": 0}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'MOTO-DUC-01',
    'Franela Ducati Lenovo Roja',
    (SELECT id FROM public.collections WHERE slug = 'racing-moto' LIMIT 1),
    16.00,
    'bajo_pedido',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['M', 'L']::text[],
    '{"M": 0, "L": 0}'::jsonb,
    '{"M": true, "L": true}'::jsonb,
    true
  ),
  (
    'FUT-RMA-01',
    'Franela Real Madrid Negra',
    (SELECT id FROM public.collections WHERE slug = 'futbol' LIMIT 1),
    16.00,
    'bajo_pedido',
    ARRAY['/assets/emblema-circular.png']::text[],
    ARRAY['S', 'M', 'L', 'XL']::text[],
    '{"S": 0, "M": 0, "L": 0, "XL": 0}'::jsonb,
    '{"S": true, "M": true, "L": true, "XL": true}'::jsonb,
    true
  )
ON CONFLICT (sku) DO UPDATE SET
  name = EXCLUDED.name,
  collection_id = EXCLUDED.collection_id,
  price_bcv = EXCLUDED.price_bcv,
  modality = EXCLUDED.modality,
  images = EXCLUDED.images,
  enabled_sizes = EXCLUDED.enabled_sizes,
  stock_by_size = EXCLUDED.stock_by_size,
  preorder_sizes = EXCLUDED.preorder_sizes,
  is_active = EXCLUDED.is_active;
