# Guía de Despliegue y Producción — OVERLOCK Web Catalog ($0/mes)

Documentación de la arquitectura en producción desplegada con costo operativo **$0/mes** sobre **Cloudflare Pages**, **Supabase** (PostgreSQL + Auth + Storage) y **cron-job.org**.

---

## 1. Dominios de Producción

- **Storefront público:** `https://overlock-store.pages.dev`
- **Panel Administrativo:** `https://overlock-store.pages.dev/admin/login`

Las rutas SPA (`/admin`, `/admin/login`) están cubiertas por [`public/_redirects`](./public/_redirects) (`/* /index.html 200`) en Cloudflare Pages.

---

## 2. Base de Datos y Administrador Único (Supabase)

1. En el proyecto de Supabase (`nhqexkxxypsujyaqgwat`), el esquema y datos iniciales corresponden a:
   - [`supabase/schema.sql`](./supabase/schema.sql) (tablas `collections`, `products`, `analytics_events`, `store_config`, índices, triggers y políticas RLS).
   - [`supabase/seed.sql`](./supabase/seed.sql) (7 colecciones oficiales, configuración inicial y prendas base).
2. El acceso administrativo único se gestiona desde **Authentication → Users** en Supabase (correo/contraseña).

---

## 3. Almacenamiento de Imágenes (Supabase Storage)

- Las imágenes se comprimen automáticamente en el navegador dentro de `/admin/productos` a formato **WebP (`< 120 KB`, máx. `1200px`)** mediante `browser-image-compression` antes de enviarse.
- Se alojan en **Supabase Storage** dentro del bucket público **`products`** (`src/services/imageStorage.ts` → `SupabaseStorageProvider`), con políticas RLS configuradas para:
  - **Lectura pública (`SELECT`):** `anon` y `authenticated`.
  - **Subida, actualización y borrado (`INSERT`, `UPDATE`, `DELETE`):** exclusivamente `authenticated`.

---

## 4. Variables de Entorno en Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `dist`

Variables activas configuradas en **Cloudflare Pages → Settings → Environment variables**:

```env
VITE_USE_MOCK=false
VITE_SUPABASE_URL=https://nhqexkxxypsujyaqgwat.supabase.co
VITE_SUPABASE_ANON_KEY=<tu-anon-key-de-supabase>
```

---

## 5. Mantenimiento Anti-Pausa (`cron-job.org`)

Para evitar la pausa automática del plan gratuito de Supabase tras 7 días de inactividad, está configurada una tarea programada cada **3 días** (`0 9 */3 * *`) en [cron-job.org](https://cron-job.org):

- **Method:** `GET`
- **URL:**
  ```text
  https://nhqexkxxypsujyaqgwat.supabase.co/rest/v1/store_config?select=id
  ```
- **Header requerido:**
  - `apikey`: `<tu-anon-key-de-supabase>`
