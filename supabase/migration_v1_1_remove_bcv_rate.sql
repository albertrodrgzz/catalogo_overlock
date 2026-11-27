-- ============================================================================
-- Migración v1.1 — Operación exclusiva en dólares BCV ($ BCV)
-- Ejecutar en Supabase SQL Editor si la tabla store_config ya fue creada.
-- ============================================================================

ALTER TABLE public.store_config
  DROP COLUMN IF EXISTS bcv_rate;
