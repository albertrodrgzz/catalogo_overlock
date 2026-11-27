# Guía de Despliegue — OVERLOCK Web Catalog ($0/mes)

Esta guía resume los 4 pasos para llevar **OVERLOCK** a producción con costo operativo **$0/mes** usando Supabase, Cloudinary, Cloudflare Pages (o Vercel) y cron-job.org.

---

## 1. Base de Datos y Administrador Único (Supabase)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y ejecuta (**Run**).
3. Abre una nueva consulta en el **SQL Editor**, pega [`supabase/seed.sql`](./supabase/seed.sql) y ejecuta (**Run**) para cargar las 7 colecciones, `store_config` inicial y prendas de prueba.
4. Ve a **Authentication → Users → Add user → Create new user** y crea el único usuario administrador con su correo y contraseña. Ese acceso te permitirá entrar a `/admin/login`.

---

## 2. Almacenamiento de Imágenes (Cloudinary Unsigned Preset)

1. Crea o abre tu cuenta gratuita en [cloudinary.com](https://cloudinary.com) y copia tu **Cloud Name** desde el Dashboard.
2. Ve a **Settings (engrane) → Upload → Upload presets → Add upload preset**.
3. Configura:
   - **Upload preset name:** `overlock_unsigned_webp`
   - **Signing Mode:** `Unsigned`
   - **Folder:** `overlock_catalog`
   - **Allowed formats:** `webp` (el cliente comprime automáticamente a WebP `< 120 KB` antes de subir).
4. Guarda el preset.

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
VITE_CLOUDINARY_CLOUD_NAME=tu-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=overlock_unsigned_webp
VITE_CLOUDINARY_FOLDER=overlock_catalog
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
