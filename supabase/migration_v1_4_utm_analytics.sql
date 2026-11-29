-- Migración idempotente v1.4: Atribución UTM ligera en analytics_events
ALTER TABLE public.analytics_events
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_campaign text;
