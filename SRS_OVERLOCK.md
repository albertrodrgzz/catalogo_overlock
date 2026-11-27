# Especificación de Requerimientos de Software (SRS)
## Proyecto: Catálogo Web OVERLOCK

**Versión:** 1.0  
**Fecha:** 26 de noviembre de 2026  
**Ubicación operativa:** Ciudad Bolívar, Venezuela  
**Estado:** Aprobado para diseño e implementación local  

---

## 1. Introducción

### 1.1 Propósito
Definir los requerimientos funcionales, no funcionales, de arquitectura, interfaz y datos para el desarrollo de **OVERLOCK Web Catalog**, una aplicación web SPA (*Single Page Application*) ligera, *mobile-first* y orientada a conversión directa vía WhatsApp.

### 1.2 Alcance del Producto
OVERLOCK Web Catalog reemplaza el flujo manual de envío de capturas de pantalla por una vitrina digital de estética **Dark Editorial**. Centraliza la oferta de franelas de caballero corte clásico (algodón peruano hilo 20.1, cuello rib reforzado) y futuras líneas (p. ej. Bordadas Premium), separa de raíz el inventario de **Entrega Inmediata** del catálogo **Bajo Pedido**, educa al comprador sobre la calidad y tallaje de la prenda, y convierte la exploración en pedidos estructurados con SKU y desglose financiero listos para cerrar en WhatsApp.

### 1.3 Contexto de Uso y Audiencia
* **Tráfico principal (~99%):** Dispositivos móviles provenientes de enlaces en Instagram (Reels, historias, biografía) y chats compartidos en WhatsApp.
* **Condición de red:** Conexiones de datos móviles 4G intermitentes o de baja velocidad en Venezuela.
* **Usuarios del sistema:**
  * **Cliente final (Invitado):** Acceso 100% abierto sin registro ni inicio de sesión.
  * **Administrador único:** Acceso privado mediante `/admin` autenticado por Supabase Auth.

### 1.4 Qué SÍ Abarca vs. Qué NO Abarca

| Qué SÍ Abarca (In-Scope) | Qué NO Abarca (Out-of-Scope) |
| :--- | :--- |
| Catálogo público 100% abierto para invitados (cero registro). | Registro, inicio de sesión o perfiles de clientes. |
| Separación radical entre **Entrega Inmediata** y **Bajo Pedido**. | Sincronización automática o *scraping* con álbumes de Google Fotos. |
| Carrito persistente (`localStorage`) con desglose de abono (50%) y checkout vía WhatsApp. | Pasarelas de pago, cobros con tarjeta, checkout bancario o facturación fiscal. |
| Educación de calidad (tela 20.1, cuello rib, corte clásico) y guía de tallas editable (`S`, `M`, `L`, `XL`). | Ropa de dama (tops) o líneas oversize. |
| Producto independiente por cada color/diseño con SKU único (autogenerable y editable). | ERP complejo, contabilidad avanzada, gestión de proveedores o correos masivos. |
| Métricas silenciosas de demanda (`view`, `add_to_cart`, `checkout`) deduplicadas por sesión en vistas. | Múltiples roles de empleados o permisos granulares (solo 1 administrador). |
| Panel `/admin` privado con compresión WebP en cliente y subida abstraída (`imageStorage.ts`). | Carga obligatoria de +100 modelos desde el día 1. |
| Enlace discreto al archivo extendido en Google Fotos al final de *Bajo Pedido*. | Service Workers complejos de caché offline para catálogo/precios. |

---

## 2. Arquitectura y Stack Tecnológico (\$0/mes)

### 2.1 Visión General del Stack

```mermaid
flowchart LR
    Cliente["Cliente Movil (IG / WhatsApp)"] -->|"HTTPS / CDN"| Pages["Cloudflare Pages / Vercel (React + Vite + Tailwind)"]
    Admin["Administrador (/admin)"] -->|"Compresion WebP (<120KB)"| ImgSvc["imageStorage.ts"]
    ImgSvc -->|"Fase 1: Bucket publico products"| SupaStorage["Supabase Storage (Plan Gratis)"]
    ImgSvc -.->|"Fase 2 (Migracion futura)"| R2["Cloudflare R2 + Pages Function"]
    Pages -->|"Lectura catalogo + Envio metricas"| Supabase["Supabase (PostgreSQL + RLS)"]
    Admin -->|"Auth + CRUD"| Supabase
    Cron["Cron-job externo (cada 3 dias)"] -->|"Ping ligero"| Supabase
```

### 2.2 Componentes Tecnológicos
* **Frontend:** React + Vite + Tailwind CSS (bundle liviano, renderizado rápido, control exacto de la estética Dark Editorial).
* **Alojamiento & CDN:** Cloudflare Pages (ancho de banda gratuito ilimitado) o Vercel (plan Hobby).
* **Almacenamiento de Imágenes:**
  * **Fase 1 (Actual):** **Supabase Storage** (bucket público `products`, plan gratuito).
  * **Abstracción obligatoria:** Servicio `src/services/imageStorage.ts` que encapsula la carga/eliminación para migrar a **Cloudflare R2** en una fase posterior (mediante *Cloudflare Pages Function* para firmas prefirmadas) sin reescribir componentes de UI.
  * **Compresión en cliente:** `browser-image-compression` ejecutada en el navegador dentro de `/admin` para convertir toda foto a formato **WebP (< 120 KB)** antes de subirla.
* **Base de Datos y Autenticación:** **Supabase** (PostgreSQL + Auth + Row Level Security).
* **Mantenimiento de actividad:** Cron-job externo gratuito con ping cada 3 días hacia Supabase para evitar la pausa automática por 7 días de inactividad.
* **Configuración inicial de desarrollo:** Implementación completa en local con `.env.example`, scripts SQL de creación de tablas, políticas RLS y datos semilla (*seed*) realistas de OVERLOCK listos para conectar credenciales reales.

---

## 3. Identidad Visual y Experiencia de Usuario (Dark Editorial)

### 3.1 Sistema Visual
* **Paleta base:**
  * Fondo principal: `#0A0A0A`
  * Superficies y tarjetas: `#121212` (bordes sutiles `#222222` / `#2A2A2A`)
  * Acento principal de marca: Crema / Arena `#D8C7B2`
  * Texto principal: Blanco / gris muy claro (`#F5F5F5`)
  * Texto secundario: Gris neutro (`#A1A1AA`)
* **Tipografía:**
  * **Tipografía Primaria (Títulos, encabezados, colecciones, badges):** `Montserrat` (pesos `700 Bold` y `800 ExtraBold`, con *tracking* ajustado y soporte de mayúsculas).
  * **Tipografía Secundaria (Cuerpos, descripciones, UI, precios y SKU):** `Inter` (pesos `400 Regular` y `500 Medium`, usando `font-variant-numeric: tabular-nums` en precios y códigos).
  * **Logo / Marca:** Stencil Industrial reservado únicamente para los archivos de imagotipo (`OVERLOCK` / `OVR / LCK`).
* **Textura editorial controlada:** Uso sutil de textura oscura de periódico (`public/assets/bg-newspaper-dark.png` / `.webp` / `.jpg`) aplicada únicamente como capa de baja opacidad (`opacity: 0.05–0.07`) en el fondo editorial, encabezado de campaña y pantalla de login, garantizando contraste WCAG AA en toda la interfaz.
* **Logotipo:** Emblema circular oficial `OVR / LCK` en crema/arena sobre fondo negro (PNG/SVG provisto por la marca).
* **PWA básica y Open Graph:**
  * `manifest.json` básico con íconos oficiales para apariencia e ícono tipo app al añadir a pantalla de inicio.
  * Sin *Service Workers* complejos para evitar servir precios, tasas o stock en caché obsoleto.
  * Etiquetas Open Graph (`og:title`, `og:description`, `og:image`, `og:type`) configuradas en `index.html` para previsualización limpia al compartir enlaces en WhatsApp e Instagram.

---

## 4. Requerimientos Funcionales

### RF-01: Escaparate Público (*Storefront Mobile-First*)
1. **Header fijo minimalista:** Logo circular `OVR / LCK`, botón de acceso rápido a *Calidad y Guía de Tallas*, e ícono de carrito con contador en tiempo real de unidades totales.
2. **Modo Campaña (`campaign_mode`):**
   * Cuando `campaign_mode = true` en `store_config`, mostrar una barra superior fija (*Announcement Bar*) con el texto editable (`banner_text`, ej. *"Preventa F1 abierta hasta el lunes 30 NOV"*).
   * Si existe una colección destacada configurada (`featured_collection_id`), mostrar un badge sutil de campaña en las tarjetas de dicha colección.
3. **Selector de Modalidad Principal (Tabs/Switch prominente):**
   * **Entrega Inmediata:** Filtra prendas con modalidad `inmediata` (stock físico en Ciudad Bolívar).
   * **Bajo Pedido:** Filtra prendas disponibles por encargo (`bajo_pedido`), mostrando un aviso visible: *"Se aparta con el 50% de abono"*.
4. **Barra de Filtros Rápidos (scroll horizontal en móvil):**
   * Filtro por colección (`Todas` + colecciones activas ordenadas por `display_order`, ej. Fórmula 1, MLB, Racing Moto, Multimarcas, Básicas, NBA, Fútbol).
   * Filtro opcional por talla (`Todas`, `S`, `M`, `L`, `XL` mostrando dinámicamente las tallas con uso activo o estándar).
5. **Cuadrícula de Productos (2 columnas en móvil, 3–4 en escritorio):**
   * Imagen WebP con `loading="lazy"`, relación de aspecto fija (CLS = 0) y *skeleton loader* durante la carga.
   * Badge de modalidad (`Entrega Inmediata`, `Bajo Pedido` o `Agotado`).
   * Nombre del modelo y código SKU discreto (ej. `F1-FER-01`).
   * Precio en dólares BCV variable por producto (`$16 BCV`, `$20 BCV`, etc.).
   * Toda la aplicación muestra precios exclusivamente en `$ BCV` (la cotización en bolívares se envía manualmente al cerrar por WhatsApp).
   * Indicador visual rápido de tallas disponibles.
6. **Manejo de Prendas Agotadas en Entrega Inmediata:**
   * Si una prenda de `Entrega Inmediata` llega a `0` unidades en todas sus tallas habilitadas, **no se oculta**.
   * Debe reordenarse automáticamente **al final de la cuadrícula** de Entrega Inmediata con opacidad atenuada, badge **"Agotado"** y un botón directo **"Pedir Bajo Pedido"** que permite agregarla al carrito bajo modalidad de encargo (50% de abono) eligiendo la talla deseada.
7. **Bloque de Archivo Extendido:**
   * Al final de la pestaña *Bajo Pedido*, tarjeta editorial con botón: *"¿Buscas más diseños? Ver archivo completo en Google Fotos"* enlazado a `store_config.google_photos_url`.

### RF-02: Vista de Detalle de Producto y Educación de Calidad
1. **Apertura:** Modal o vista superpuesta limpia al tocar cualquier tarjeta del catálogo.
2. **Galería ligera:** Soporte de 1 a 3 imágenes WebP (frente, espalda, detalle) con navegación táctil (*swipe*) e indicadores.
3. **Información del producto:** Nombre, colección, SKU, precio exclusivo en `$ BCV` y etiqueta de modalidad.
4. **Selector interactivo de tallas:**
   * Muestra únicamente las tallas habilitadas en ese producto (`enabled_sizes`, por defecto `["M", "L"]`, extensible a `S` y `XL`).
   * **En Entrega Inmediata:** Lee el stock numérico por talla (`stock_by_size`). Deshabilita visualmente tallas con `0` unidades e indica disponibilidad/límite físico para impedir que el usuario agregue más unidades de las existentes. Si todas las tallas están en `0`, habilita la acción **"Pedir Bajo Pedido"**.
   * **En Bajo Pedido:** Lee el estado booleano por talla (`preorder_sizes`). Deshabilita tallas marcadas en `false`.
5. **Bloque fijo de Educación de Calidad:** Sección compacta reutilizable con iconografía minimalista:
   * **Algodón Peruano Hilo 20.1:** Suavidad superior y alta durabilidad.
   * **Cuello Rib Reforzado:** Mantiene su forma tras múltiples lavados.
   * **Corte Clásico de Caballero:** Calce estándar tradicional (no oversize).
6. **Guía de Tallas desplegable:** Tabla comparativa (ancho de pecho y largo en cm) para `S`, `M`, `L` y `XL`, alimentada desde `store_config.size_guide` (con valores de referencia iniciales editables en `/admin`).
7. **Acción principal:** Botón **"Agregar al carrito"** (o **"Pedir Bajo Pedido"** cuando corresponda) con confirmación visual inmediata (*toast* discreto).

### RF-03: Carrito Persistente y Checkout hacia WhatsApp
1. **Persistencia (`localStorage`):** Guarda el arreglo completo de ítems (`productId`, `sku`, `name`, `size`, `quantity`, `modality`, `price_bcv`, `thumbnail`, `max_stock`) indefinidamente en el dispositivo.
2. **Validación de stock en Entrega Inmediata:** Al incrementar cantidad (`+`) en el carrito o agregar el mismo SKU+talla desde el detalle, el sistema impide superar `stock_by_size[size]`.
3. **Drawer del Carrito:**
   * Agrupa visualmente las prendas en dos secciones claras: **Entrega Inmediata** y **Bajo Pedido**.
   * Permite sumar (`+`), restar (`-`) o eliminar prendas.
   * **Desglose financiero:**
     * Subtotal de Entrega Inmediata (100%).
     * Subtotal de Bajo Pedido (100% valor de mercancía) y recordatorio automático cuando haya al menos 1 ítem Bajo Pedido: *"Las prendas bajo pedido requieren 50% de abono para reservar"*.
     * **Total a pagar hoy:** `100% Entrega Inmediata + 50% Bajo Pedido` (mostrado exclusivamente en `$ BCV`).
     * **Saldo pendiente contra entrega:** `50% Bajo Pedido` (mostrado cuando existan prendas bajo pedido).
4. **Formulario de fricción mínima en el Drawer:**
   * **Nombre del cliente:** Campo de texto corto requerido antes de enviar.
   * **Tipo de entrega:** Selector simple con 3 opciones: `Retiro en Ciudad Bolívar` (opción por defecto), `Delivery local` y `Envío nacional`.
   * **Método de pago preferido:** Selector con opciones `Pago Móvil BCV`, `Divisas Efectivo` y `Binance USDT`.
5. **Generador de Orden para WhatsApp:**
   * Construye la URL `https://wa.me/<whatsapp_number>?text=<mensaje_codificado>` agrupando las prendas por modalidad e incluyendo: datos del cliente, entrega, método de pago, listado con `SKU`, nombre, talla, cantidad, subtotal por línea, **Total a pagar hoy** y **Saldo pendiente contra entrega** (si aplica).

### RF-04: Motor de Métricas Silenciosas de Demanda
1. **Registro asíncrono no bloqueante (*fire-and-forget*):** No debe mostrar spinners, pedir permisos ni retrasar la navegación. No debe registrar eventos originados desde rutas `/admin`.
2. **Eventos soportados:**
   * `view`: Se dispara al abrir el detalle de un producto. **Deduplicación obligatoria por sesión:** si el mismo `product_id` ya fue registrado durante la sesión actual (`sessionStorage`), no se vuelve a insertar.
   * `add_to_cart`: Se dispara cada vez que el cliente agrega una prenda al carrito, guardando `product_id`, `selected_size` y `modality`.
   * `checkout`: Se dispara al pulsar **"Confirmar pedido por WhatsApp"**, insertando **un evento por cada ítem distinto del carrito** (con su `product_id`, `selected_size`, `modality` y `quantity`).

### RF-05: Panel Administrativo Privado (`/admin`)
1. **Acceso y seguridad:**
   * Rutas `/admin/login` y `/admin` sin ningún enlace público en la tienda.
   * Autenticación exclusiva mediante Supabase Auth (correo/contraseña).
2. **Dashboard de Resumen y Analítica:**
   * Contadores rápidos: Total de prendas activas, prendas en Entrega Inmediata (con stock vs. agotadas) y prendas Bajo Pedido.
   * Ranking **Top 5 prendas más vistas** (`view`).
   * Ranking **Top 5 prendas más agregadas al carrito** (`add_to_cart`) y **más enviadas a checkout** (`checkout`), con desglose de tallas (`S`, `M`, `L`, `XL`).
3. **Gestor de Productos (CRUD Express):**
   * **Formulario Crear/Editar:** Nombre, SKU, Colección, Precio `$ BCV`, Modalidad (`inmediata` / `bajo_pedido`), Tallas activas (`S`, `M`, `L`, `XL` — por defecto `M` y `L`), Control de inventario según modalidad (numérico por talla en `inmediata`, booleano por talla en `bajo_pedido`), Visibilidad (`is_active`) y Subida de 1 a 3 fotos.
   * **Autogeneración de SKU:** Botón de generación automática con formato `[PREFIJO_COLECCION]-[3_LETRAS_NOMBRE]-[CORRELATIVO]` (ej. `F1-FER-01`, `MLB-PIR-02`), manteniendo el campo siempre editable manualmente.
   * **Compresión y subida:** Al seleccionar imágenes, `browser-image-compression` las convierte a WebP (< 120 KB) en el navegador y las sube mediante `imageStorage.ts` (Supabase Storage).
   * **Controles rápidos en listado (sin abrir modal de edición):** Switches táctiles optimizados para móvil que permiten activar/desactivar visibilidad (`is_active`), cambiar modalidad o ajustar rápidamente el stock/disponibilidad de cada talla (`-`/`+` o switch) inmediatamente después de cerrar una venta por WhatsApp.
4. **Gestor de Colecciones:**
   * Crear, renombrar, definir `sku_prefix`, reordenar (`display_order`) y activar/ocultar (`is_active`).
5. **Configuración Global de la Tienda (`store_config`):**
   * Número de WhatsApp (`whatsapp_number`).
   * Enlace del álbum extendido de Google Fotos (`google_photos_url`).
   * Modo Campaña (`campaign_mode` booleano), texto del banner (`banner_text`) y colección destacada opcional (`featured_collection_id`).
   * Tabla editable de **Guía de Tallas** (`size_guide`) con ancho y largo en cm para `S`, `M`, `L` y `XL`.

---

## 5. Requerimientos No Funcionales

| Categoría | Requerimiento |
| :--- | :--- |
| **Rendimiento 4G** | Imágenes servidas estrictamente en WebP (< 120 KB) vía CDN. `loading="lazy"` en cuadrícula y dimensiones fijas para mantener `CLS = 0`. |
| **Fluidez de Interfaz** | Filtrado y búsqueda ejecutados en memoria del cliente tras una consulta inicial ligera a Supabase; *skeleton loaders* en carga inicial. |
| **Seguridad y Datos** | Row Level Security (RLS) activado en todas las tablas de Supabase. Solo lectura pública en catálogo/configuración activa; escritura de catálogo exclusiva para usuario autenticado; métricas `INSERT` público y `SELECT` exclusivo para administrador. |
| **Mantenibilidad** | Capa de almacenamiento de imágenes desacoplada en `src/services/imageStorage.ts` para futura migración Supabase Storage → Cloudflare R2 sin afectar componentes. |
| **Compatibilidad** | Diseño responsivo *mobile-first* optimizado para navegadores embebidos (In-App Browser de Instagram/WhatsApp en Android e iOS) y navegadores de escritorio modernos. |

---

## 6. Modelo de Datos (Supabase / PostgreSQL)

```mermaid
erDiagram
    collections ||--o{ products : "contiene"
    collections ||--o{ store_config : "destaca (opcional)"
    products ||--o{ analytics_events : "registra"

    collections {
        uuid id PK
        text name
        text slug UK
        text sku_prefix
        int display_order
        boolean is_active
        timestamptz created_at
    }

    products {
        uuid id PK
        text sku UK
        text name
        uuid collection_id FK
        numeric price_bcv
        text modality
        text_array images
        text_array enabled_sizes
        jsonb stock_by_size
        jsonb preorder_sizes
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    analytics_events {
        uuid id PK
        uuid product_id FK
        text event_type
        text selected_size
        text modality
        int quantity
        timestamptz created_at
    }

    store_config {
        int id PK
        text whatsapp_number
        text google_photos_url
        boolean campaign_mode
        text banner_text
        uuid featured_collection_id FK
        jsonb size_guide
        timestamptz updated_at
    }
```

### 6.1 Detalle de Estructuras JSONB y Reglas de Integridad
* **`products.enabled_sizes`:** Arreglo de tallas activas dentro del conjunto `{"S", "M", "L", "XL"}`. Valor por defecto: `{"M", "L"}`.
* **`products.stock_by_size`:** Objeto JSONB numérico utilizado en `inmediata`, ej. `{"S": 0, "M": 2, "L": 1, "XL": 0}`.
* **`products.preorder_sizes`:** Objeto JSONB booleano utilizado en `bajo_pedido` (y cuando una prenda `inmediata` agotada se solicita por encargo), ej. `{"M": true, "L": true}`.
* **`store_config` (Tabla singleton `id = 1`):**
  * `size_guide`: Objeto JSONB con medidas editables:
    ```json
    {
      "S":  { "width_cm": 48, "length_cm": 68 },
      "M":  { "width_cm": 51, "length_cm": 71 },
      "L":  { "width_cm": 54, "length_cm": 74 },
      "XL": { "width_cm": 57, "length_cm": 77 }
    }
    ```

### 6.2 Políticas de Seguridad (RLS)
1. **`collections`, `products`, `store_config`:**
   * `SELECT`: Permitido a `anon` y `authenticated` (en la tienda pública se filtran `is_active = true`; el admin ve todo).
   * `INSERT`, `UPDATE`, `DELETE`: Permitido únicamente a `authenticated`.
2. **`analytics_events`:**
   * `INSERT`: Permitido a `anon` (validando `event_type IN ('view', 'add_to_cart', 'checkout')`).
   * `SELECT`, `DELETE`: Permitido únicamente a `authenticated`.

---

## 7. Estructura de Plantilla de WhatsApp (Referencia de Salida)

El mensaje generado dinámicamente por el checkout seguirá un formato limpio y legible en WhatsApp:

```text
Hola OVERLOCK, quiero realizar el siguiente pedido:

*Cliente:* [Nombre del cliente]
*Entrega:* Retiro en Ciudad Bolívar
*Pago preferido:* [Pago Móvil BCV / Divisas Efectivo / Binance USDT]

*[ENTREGA INMEDIATA]*
- [SKU] | [Nombre] | Talla: [Talla] x[Cant.] — $[Subtotal] BCV

*[BAJO PEDIDO - 50% Abono]*
- [SKU] | [Nombre] | Talla: [Talla] x[Cant.] — $[Subtotal] BCV

*Total a pagar hoy:* $[TotalHoy] BCV
*Saldo pendiente contra entrega:* $[SaldoPendiente] BCV (solo si hay Bajo Pedido)
```

---

## 8. Plan de Implementación Local (Fase Inicial)

1. **Inicialización del proyecto:** React + Vite + Tailwind CSS + TypeScript, configuración Dark Editorial (`#0A0A0A`, `#121212`, `#D8C7B2`), `manifest.json` básico y meta tags Open Graph.
2. **Capa de datos y SQL:** Script `supabase/schema.sql` (tablas, índices, triggers `updated_at`, RLS) y `supabase/seed.sql` (colecciones, productos de prueba en ambas modalidades y `store_config` inicial), más `.env.example`.
3. **Servicios core:** Cliente Supabase, `src/services/imageStorage.ts` (Supabase Storage + compresión WebP) y servicio silencioso de métricas con deduplicación en `sessionStorage`.
4. **Storefront Público:** Header, Announcement Bar de campaña, tabs de modalidad, filtros, cuadrícula con reordenamiento de agotados al final, modal de detalle con galería *swipe*, educación de calidad y guía de tallas dinámica.
5. **Carrito y WhatsApp:** Contexto/store persistente en `localStorage`, drawer con desglose 100%/50%, validación de stock físico y generador de enlace `wa.me`.
6. **Panel `/admin`:** Login protegido, dashboard con KPIs y Top 5 por talla, CRUD express con controles táctiles rápidos en lista, generador de SKU, gestor de colecciones y configuración global.
