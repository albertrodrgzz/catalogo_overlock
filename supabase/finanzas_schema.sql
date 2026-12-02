-- ============================================================================
-- OVERLOCK ERP & Finanzas (/admin/finanzas) — Esquema SQL (Supabase / PostgreSQL)
-- Módulo privado de lotes, inventario físico, clientes, ventas y abonos.
-- Script idempotente listo para ejecutarse en el SQL Editor de Supabase.
-- ============================================================================

-- 1. Extensiones y funciones auxiliares
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Reutiliza la convención de public.schema.sql para mantener updated_at al día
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
-- 2. Tablas relacionales del ERP (/admin/finanzas)
-- ============================================================================

-- 2.1 Lotes de compra / importación (batches)
-- unit_cost_bcv se calcula automáticamente en USD a tasa BCV:
--   Costo total en Bs = (total_usdt * binance_rate) + shipping_bs
--   Costo unitario en USD BCV = (Costo total en Bs / bcv_rate) / total_units
CREATE TABLE IF NOT EXISTS public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_number integer NOT NULL UNIQUE CHECK (batch_number > 0),
  supplier_name text NOT NULL CHECK (char_length(trim(supplier_name)) > 0),
  purchase_date date NOT NULL DEFAULT CURRENT_DATE,
  total_usdt numeric(12, 2) NOT NULL CHECK (total_usdt >= 0),
  binance_rate numeric(12, 4) NOT NULL CHECK (binance_rate > 0),
  bcv_rate numeric(12, 4) NOT NULL CHECK (bcv_rate > 0),
  shipping_bs numeric(12, 2) NOT NULL DEFAULT 0 CHECK (shipping_bs >= 0),
  total_units integer NOT NULL CHECK (total_units > 0),
  unit_cost_bcv numeric(12, 2) GENERATED ALWAYS AS (
    ROUND((((total_usdt * binance_rate) + shipping_bs) / bcv_rate) / total_units, 2)
  ) STORED,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Unidades físicas de inventario (inventory_units)
-- product_id es FK opcional hacia public.products(id) para vincular sin alterar el catálogo público.
CREATE TABLE IF NOT EXISTS public.inventory_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  model_name text NOT NULL CHECK (char_length(trim(model_name)) > 0),
  size text NOT NULL CHECK (char_length(trim(size)) BETWEEN 1 AND 16),
  color text NOT NULL DEFAULT '',
  unit_cost_bcv numeric(12, 2) NOT NULL CHECK (unit_cost_bcv >= 0),
  list_price_bcv numeric(12, 2) NOT NULL CHECK (list_price_bcv >= 0),
  status text NOT NULL DEFAULT 'disponible'
    CHECK (status IN ('disponible', 'apartada', 'en_cuotas', 'pagada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.3 Clientes (customers)
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL UNIQUE CHECK (char_length(trim(full_name)) > 0),
  phone_whatsapp text NOT NULL DEFAULT '',
  credit_limit_bcv numeric(12, 2) NOT NULL DEFAULT 0 CHECK (credit_limit_bcv >= 0),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.4 Ventas (sales)
-- Cada unidad física solo puede venderse una vez (unit_id UNIQUE).
-- installment_count / installment_amount_bcv permiten calcular amount_due_next en cuotas
-- sin depender de fórmulas frágiles y manteniendo compatibilidad si se omiten.
CREATE TABLE IF NOT EXISTS public.sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL UNIQUE REFERENCES public.inventory_units(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  total_price_bcv numeric(12, 2) NOT NULL CHECK (total_price_bcv > 0),
  payment_mode text NOT NULL CHECK (payment_mode IN ('contado', 'cuotas', 'pago_unico')),
  installment_count integer NOT NULL DEFAULT 2 CHECK (installment_count >= 1),
  installment_amount_bcv numeric(12, 2)
    CHECK (installment_amount_bcv IS NULL OR installment_amount_bcv > 0),
  next_due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.5 Historial de abonos (payments)
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  amount_bcv numeric(12, 2) NOT NULL CHECK (amount_bcv > 0),
  amount_bs numeric(14, 2) NOT NULL DEFAULT 0 CHECK (amount_bs >= 0),
  bcv_rate_used numeric(12, 4) NOT NULL CHECK (bcv_rate_used > 0),
  method text NOT NULL
    CHECK (method IN ('pago_movil', 'binance', 'efectivo', 'transferencia')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Índices de rendimiento (FKs, status, customer_id y next_due_date)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_inventory_units_batch_id
  ON public.inventory_units (batch_id);

CREATE INDEX IF NOT EXISTS idx_inventory_units_product_id
  ON public.inventory_units (product_id);

CREATE INDEX IF NOT EXISTS idx_inventory_units_status
  ON public.inventory_units (status);

CREATE INDEX IF NOT EXISTS idx_sales_customer_id
  ON public.sales (customer_id);

CREATE INDEX IF NOT EXISTS idx_sales_next_due_date
  ON public.sales (next_due_date);

CREATE INDEX IF NOT EXISTS idx_sales_payment_mode
  ON public.sales (payment_mode);

CREATE INDEX IF NOT EXISTS idx_payments_sale_id
  ON public.payments (sale_id);

CREATE INDEX IF NOT EXISTS idx_payments_payment_date
  ON public.payments (payment_date DESC);

-- ============================================================================
-- 4. Triggers (updated_at)
-- ============================================================================

DROP TRIGGER IF EXISTS trg_inventory_units_updated_at ON public.inventory_units;
CREATE TRIGGER trg_inventory_units_updated_at
  BEFORE UPDATE ON public.inventory_units
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_sales_updated_at ON public.sales;
CREATE TRIGGER trg_sales_updated_at
  BEFORE UPDATE ON public.sales
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payments_append_only ON public.payments;

-- ============================================================================
-- 5. Vista analítica y libro mayor de ventas: v_sales_ledger
-- ============================================================================
-- Reglas de negocio:
--   - total_paid_bcv: suma de payments.amount_bcv asociados a la venta
--   - pending_bcv: total_price_bcv - total_paid_bcv
--   - net_profit_bcv: total_price_bcv - inventory_units.unit_cost_bcv
--   - amount_due_next:
--       * 0 si pending_bcv <= 0
--       * pending_bcv si payment_mode IN ('contado', 'pago_unico')
--       * LEAST(pending_bcv, cuota_configurada) si payment_mode = 'cuotas'
--   - collection_status (orden estricto para corregir fórmulas de Notion):
--       1) 'pagado' si pending_bcv <= 0
--       2) 'atrasado' si next_due_date < CURRENT_DATE
--       3) 'a_tiempo' en cualquier otro caso

CREATE OR REPLACE VIEW public.v_sales_ledger
WITH (security_invoker = true) AS
WITH payment_agg AS (
  SELECT
    p.sale_id,
    ROUND(COALESCE(SUM(p.amount_bcv), 0), 2)::numeric(12, 2) AS total_paid_bcv,
    COUNT(p.id)::integer AS payments_count,
    MAX(p.payment_date) AS last_payment_date
  FROM public.payments p
  GROUP BY p.sale_id
),
calc AS (
  SELECT
    s.id AS sale_id,
    s.unit_id,
    s.customer_id,
    c.full_name AS customer_name,
    c.phone_whatsapp AS customer_phone,
    iu.batch_id,
    b.batch_number,
    iu.product_id,
    iu.model_name,
    iu.size,
    iu.color,
    iu.status AS unit_status,
    iu.unit_cost_bcv,
    iu.list_price_bcv,
    s.total_price_bcv,
    s.payment_mode,
    s.installment_count,
    s.installment_amount_bcv,
    s.next_due_date,
    COALESCE(pa.total_paid_bcv, 0.00::numeric(12, 2)) AS total_paid_bcv,
    COALESCE(pa.payments_count, 0) AS payments_count,
    pa.last_payment_date,
    ROUND(s.total_price_bcv - COALESCE(pa.total_paid_bcv, 0), 2)::numeric(12, 2) AS pending_bcv,
    ROUND(s.total_price_bcv - iu.unit_cost_bcv, 2)::numeric(12, 2) AS net_profit_bcv,
    s.created_at,
    s.updated_at
  FROM public.sales s
  JOIN public.inventory_units iu ON iu.id = s.unit_id
  JOIN public.batches b ON b.id = iu.batch_id
  JOIN public.customers c ON c.id = s.customer_id
  LEFT JOIN payment_agg pa ON pa.sale_id = s.id
)
SELECT
  calc.*,
  CASE
    WHEN calc.pending_bcv <= 0 THEN 0.00::numeric(12, 2)
    WHEN calc.payment_mode IN ('contado', 'pago_unico') THEN calc.pending_bcv
    ELSE LEAST(
      calc.pending_bcv,
      COALESCE(
        calc.installment_amount_bcv,
        ROUND(calc.total_price_bcv / GREATEST(calc.installment_count, 1), 2)
      )
    )::numeric(12, 2)
  END AS amount_due_next,
  CASE
    WHEN calc.pending_bcv <= 0 THEN 'pagado'
    WHEN calc.next_due_date IS NOT NULL AND calc.next_due_date < CURRENT_DATE THEN 'atrasado'
    ELSE 'a_tiempo'
  END AS collection_status
FROM calc;

-- ============================================================================
-- 6. Seguridad estricta: RLS + Revocación total de acceso público (anon/PUBLIC)
-- ============================================================================
-- IMPORTANTE (Seguridad Auth):
-- Estas políticas asumen un único usuario administrador en Supabase Auth.
-- Mantén DESACTIVADO el registro público en Supabase Dashboard:
--   Authentication -> Providers -> Email -> Desactivar "Allow new users to sign up"
-- Si en el futuro habilitas registros públicos para clientes, sustituye
-- `auth.uid() IS NOT NULL` por un filtro explícito de correo/rol administrador,
-- p. ej.: `(auth.jwt() ->> 'email') = 'tu-admin@overlock.com'`.

ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Defensa en profundidad: revocar privilegios a PUBLIC y anon en tablas y vista
REVOKE ALL ON public.batches FROM PUBLIC, anon;
REVOKE ALL ON public.inventory_units FROM PUBLIC, anon;
REVOKE ALL ON public.customers FROM PUBLIC, anon;
REVOKE ALL ON public.sales FROM PUBLIC, anon;
REVOKE ALL ON public.payments FROM PUBLIC, anon;
REVOKE ALL ON public.v_sales_ledger FROM PUBLIC, anon;

-- Otorgar privilegios únicamente al rol autenticado (administrador)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.batches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_units TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT SELECT ON public.v_sales_ledger TO authenticated;

-- Políticas RLS: solo usuario autenticado (auth.uid() IS NOT NULL)
-- 6.1 batches
DROP POLICY IF EXISTS "batches_admin_all" ON public.batches;
CREATE POLICY "batches_admin_all"
  ON public.batches FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- 6.2 inventory_units
DROP POLICY IF EXISTS "inventory_units_admin_all" ON public.inventory_units;
CREATE POLICY "inventory_units_admin_all"
  ON public.inventory_units FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- 6.3 customers
DROP POLICY IF EXISTS "customers_admin_all" ON public.customers;
CREATE POLICY "customers_admin_all"
  ON public.customers FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- 6.4 sales
DROP POLICY IF EXISTS "sales_admin_all" ON public.sales;
CREATE POLICY "sales_admin_all"
  ON public.sales FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- 6.5 payments (CRUD administrativo completo)
DROP POLICY IF EXISTS "payments_admin_select" ON public.payments;
CREATE POLICY "payments_admin_select"
  ON public.payments FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "payments_admin_insert" ON public.payments;
CREATE POLICY "payments_admin_insert"
  ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "payments_admin_update" ON public.payments;
CREATE POLICY "payments_admin_update"
  ON public.payments FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "payments_admin_delete" ON public.payments;
CREATE POLICY "payments_admin_delete"
  ON public.payments FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- ============================================================================
-- 7. RPCs administrativas (stock atómico y anulación controlada de ventas)
-- ============================================================================
-- Usa SECURITY INVOKER para respetar las políticas RLS de public.products
-- y jsonb_set para decrementar de forma atómica sin condiciones de carrera.

CREATE OR REPLACE FUNCTION public.decrement_product_size_stock(
  p_product_id uuid,
  p_size text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_size text := upper(trim(coalesce(p_size, '')));
  v_rows integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado: requiere autenticación de administrador';
  END IF;

  IF v_size NOT IN ('S', 'M', 'L', 'XL') THEN
    RETURN false;
  END IF;

  UPDATE public.products
  SET stock_by_size = jsonb_set(
    coalesce(stock_by_size, '{}'::jsonb),
    ARRAY[v_size],
    to_jsonb(GREATEST(0, COALESCE((stock_by_size ->> v_size)::integer, 0) - 1)),
    true
  )
  WHERE id = p_product_id
    AND modality = 'inmediata'
    AND COALESCE((stock_by_size ->> v_size)::integer, 0) > 0;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.decrement_product_size_stock(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decrement_product_size_stock(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_sale_and_release_unit(
  p_sale_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_unit_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado: requiere autenticación de administrador';
  END IF;

  SELECT unit_id INTO v_unit_id
  FROM public.sales
  WHERE id = p_sale_id;

  IF v_unit_id IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM public.payments WHERE sale_id = p_sale_id;
  DELETE FROM public.sales WHERE id = p_sale_id;
  UPDATE public.inventory_units
  SET status = 'disponible',
      updated_at = now()
  WHERE id = v_unit_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_sale_and_release_unit(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_sale_and_release_unit(uuid) TO authenticated;
