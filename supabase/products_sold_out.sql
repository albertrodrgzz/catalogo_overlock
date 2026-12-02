-- ============================================================================
-- OVERLOCK Web Catalog — Migración Incremental: Estado Agotado (is_sold_out)
-- Script idempotente para ejecutar en el SQL Editor de Supabase sin borrar datos.
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_sold_out boolean NOT NULL DEFAULT false;
