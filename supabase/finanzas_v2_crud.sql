-- ============================================================================
-- OVERLOCK ERP & Finanzas (/admin/finanzas) — Migración Incremental v2 (CRUD Admin)
-- Script idempotente para ejecutar en el SQL Editor de Supabase SIN borrar datos.
-- Habilita edición y eliminación administrativa de abonos (payments) y
-- cancelación controlada de ventas (sales).
-- ============================================================================

-- 1. Eliminar restricción append-only sobre public.payments
DROP TRIGGER IF EXISTS trg_payments_append_only ON public.payments;
DROP FUNCTION IF EXISTS public.prevent_payment_mutation();

-- 2. Otorgar privilegios UPDATE y DELETE sobre public.payments al administrador
REVOKE ALL ON public.payments FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;

-- 3. Políticas RLS de actualización y eliminación en public.payments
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

-- 4. RPC controlada para anular una venta, limpiar sus abonos y liberar la prenda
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
