# Guía de Despliegue — OVERLOCK Web Catalog ($0/mes)

Esta guía resume los 4 pasos para llevar **OVERLOCK** a producción con costo operativo **$0/mes** usando Supabase (PostgreSQL + Auth + Storage), Cloudflare Pages (o Vercel) y cron-job.org.

---

## 1. Base de Datos y Administrador Único (Supabase)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y ejecuta (**Run**).
3. Abre una nueva consulta en el **SQL Editor**, pega [`supabase/seed.sql`](./supabase/seed.sql) y ejecuta (**Run**) para cargar las 7 colecciones, `store_config` inicial y prendas de prueba.
4. Ve a **Authentication → Users → Add user → Create new user** y crea el único usuario administrador con su correo y contraseña. Ese acceso te permitirá entrar a `/admin/login`.

---

## 2. Almacenamiento de Imágenes (Supabase Storage)

1. En tu proyecto de Supabase, ve a **Storage → New bucket**.
2. Crea el bucket con el nombre exacto **`products`** y marca la casilla **Public bucket** (`ON`).
3. En **Storage → Policies** (para el bucket `products`), asegúrate de permitir:
   - **Lectura pública (`SELECT`)** para `anon` y `authenticated`.
   - **Subida, actualización y borrado (`INSERT`, `UPDATE`, `DELETE`)** únicamente para `authenticated`.
4. Desde `/admin/productos`, todas las fotos se comprimen automáticamente en el navegador a **WebP (`< 120 KB`)** antes de subirse al bucket `products`.

---

## 3. Variables de Entorno y Hosting SPA (Cloudflare Pages / Vercel)

Conecta tu repositorio en **Cloudflare Pages** (recomendado: ancho de banda gratuito ilimitado) o **Vercel**:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- Las rutas SPA (`/admin`, `/admin/login`) ya están cubiertas por [`public/_redirects`](./public/_redirects) (Cloudflare Pages) y [`vercel.json`](./vercel.json) (Vercel).

Carga estas variables de entorno exactas en el panel de tu hosting:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-de-supabase
```

---

## 4. Mantener Supabase Activo (Ping cada 3 días)

El plan gratuito de Supabase pausa la base de datos tras 7 días sin actividad. Configura un monitor gratuito en [cron-job.org](https://cron-job.org):

1. Crea un nuevo cronjob cada **3 días** (`0 9 */3 * *`).
2. **URL:**
   ```text
   https://tu-proyecto.supabase.co/rest/v1/store_config?select=id&limit=1
   ```
3. **Method:** `GET`
4. **Headers:**
   - `apikey`: `tu-anon-key-de-supabase`
   - `Authorization`: `Bearer tu-anon-key-de-supabase`

Con esto el catálogo y el panel `/admin` permanecerán activos de forma continua sin costo mensual.
