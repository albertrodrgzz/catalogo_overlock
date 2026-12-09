-- ============================================================================
-- OVERLOCK ERP & Finanzas (/admin/finanzas) — Migración Incremental v3
-- Ventas Multi-Prenda (sale_group_id + RPC atómica register_multi_sale)
-- Script idempotente listo para ejecutarse en el SQL Editor de Supabase.
-- ============================================================================

-- 1. Columna opcional sale_group_id para agrupar ventas de una misma operación
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS sale_group_id uuid;

CREATE INDEX IF NOT EXISTS idx_sales_sale_group_id
  ON public.sales (sale_group_id);

-- 2. RPC atómica para registrar 1 o múltiples prendas en una sola transacción
CREATE OR REPLACE FUNCTION public.register_multi_sale(
  p_customer_id uuid,
  p_payment_mode text,
  p_next_due_date date,
  p_payment_method text,
  p_bcv_rate_used numeric,
  p_notes text,
  p_distribution_mode text,
  p_intent text,
  p_installment_amount_bcv numeric,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_group_id uuid := gen_random_uuid();
  v_item jsonb;
  v_unit_id uuid;
  v_sale_id uuid;
  v_payment_id uuid;
  v_linked_product_id uuid;
  v_sale_price numeric(12, 2);
  v_initial_payment numeric(12, 2);
  v_unit_status text;
  v_next_status text;
  v_is_settled boolean;
  v_installment_count integer;
  v_note_text text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado: requiere autenticación de administrador';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Debes incluir al menos una prenda para registrar la operación.';
  END IF;

  IF p_payment_mode NOT IN ('contado', 'cuotas', 'pago_unico') THEN
    RAISE EXCEPTION 'Modalidad de pago inválida: %', p_payment_mode;
  END IF;

  v_installment_count := CASE WHEN p_payment_mode = 'cuotas' THEN 2 ELSE 1 END;
  v_note_text := COALESCE(NULLIF(trim(p_notes), ''), 'Registro multi-prenda desde /admin/finanzas');

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_unit_id := (v_item->>'unit_id')::uuid;
    v_sale_id := COALESCE(NULLIF(v_item->>'sale_id', '')::uuid, gen_random_uuid());
    v_payment_id := COALESCE(NULLIF(v_item->>'payment_id', '')::uuid, gen_random_uuid());
    v_linked_product_id := NULLIF(v_item->>'linked_product_id', '')::uuid;
    v_sale_price := ROUND(COALESCE((v_item->>'sale_price_usd')::numeric, 0), 2);
    v_initial_payment := ROUND(GREATEST(0, COALESCE((v_item->>'initial_payment_usd')::numeric, 0)), 2);

    IF v_sale_price <= 0 THEN
      RAISE EXCEPTION 'El precio de venta de cada prenda debe ser mayor a 0.';
    END IF;

    IF v_initial_payment > v_sale_price THEN
      RAISE EXCEPTION 'El abono inicial no puede superar el precio de la prenda.';
    END IF;

    -- Bloquea la unidad y verifica disponibilidad
    SELECT status INTO v_unit_status
    FROM public.inventory_units
    WHERE id = v_unit_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'La prenda % no existe en inventario.', v_unit_id;
    END IF;

    IF v_unit_status <> 'disponible' THEN
      RAISE EXCEPTION 'La prenda % ya no está disponible (estado actual: %).', v_unit_id, v_unit_status;
    END IF;

    v_is_settled := v_initial_payment >= v_sale_price;
    v_next_status := CASE
      WHEN v_is_settled THEN 'pagada'
      WHEN p_intent = 'apartada' THEN 'apartada'
      ELSE 'en_cuotas'
    END;

    INSERT INTO public.sales (
      id,
      unit_id,
      customer_id,
      sale_group_id,
      total_price_bcv,
      payment_mode,
      installment_count,
      installment_amount_bcv,
      next_due_date
    ) VALUES (
      v_sale_id,
      v_unit_id,
      p_customer_id,
      v_group_id,
      v_sale_price,
      p_payment_mode,
      v_installment_count,
      CASE WHEN p_payment_mode = 'cuotas' THEN p_installment_amount_bcv ELSE NULL END,
      CASE WHEN v_is_settled THEN NULL ELSE p_next_due_date END
    )
    ON CONFLICT (id) DO NOTHING;

    UPDATE public.inventory_units
    SET status = v_next_status,
        product_id = v_linked_product_id,
        updated_at = now()
    WHERE id = v_unit_id;

    IF v_initial_payment > 0 THEN
      INSERT INTO public.payments (
        id,
        sale_id,
        payment_date,
        amount_bcv,
        amount_bs,
        bcv_rate_used,
        method,
        notes
      ) VALUES (
        v_payment_id,
        v_sale_id,
        CURRENT_DATE,
        v_initial_payment,
        ROUND(v_initial_payment * GREATEST(p_bcv_rate_used, 1), 2),
        GREATEST(p_bcv_rate_used, 1),
        p_payment_method,
        v_note_text
      )
      ON CONFLICT (id) DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_group_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_multi_sale(
  uuid, text, date, text, numeric, text, text, text, numeric, jsonb
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.register_multi_sale(
  uuid, text, date, text, numeric, text, text, text, numeric, jsonb
) TO authenticated;
