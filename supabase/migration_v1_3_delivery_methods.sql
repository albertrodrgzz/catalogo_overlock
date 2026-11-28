-- Migración idempotente v1.3: Modalidades de entrega configurables en store_config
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
