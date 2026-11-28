interface Env {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
  next: (input?: Request | string) => Promise<Response>;
}

interface HTMLRewriterElement {
  setAttribute(name: string, value: string): HTMLRewriterElement;
  setInnerContent(content: string): HTMLRewriterElement;
  remove(): HTMLRewriterElement;
}

interface HTMLRewriterInstance {
  on(
    selector: string,
    handlers: { element(el: HTMLRewriterElement): void }
  ): HTMLRewriterInstance;
  transform(response: Response): Response;
}

declare const HTMLRewriter: {
  new (): HTMLRewriterInstance;
};

interface ProductOgRow {
  sku: string;
  name: string;
  price_bcv: number;
  modality: 'inmediata' | 'bajo_pedido';
  images?: string[] | null;
}

const SITE_ORIGIN = 'https://overlock-store.pages.dev';
const FALLBACK_OG_IMAGE = `${SITE_ORIGIN}/assets/emblema-circular.png`;

function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(2);
}

function getImageMimeType(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/png';
}

export const onRequestGet = async (
  context: PagesContext
): Promise<Response> => {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const sku = url.searchParams.get('producto')?.trim();

  if (!sku) {
    return next();
  }

  const supabaseUrl = env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
  const supabaseKey = env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return next();
  }

  let product: ProductOgRow | null = null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    const endpoint = `${supabaseUrl}/rest/v1/products?sku=ilike.${encodeURIComponent(
      sku
    )}&is_active=eq.true&select=sku,name,price_bcv,modality,images&limit=1`;

    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (res.ok) {
      const rows = (await res.json()) as ProductOgRow[];
      if (Array.isArray(rows) && rows.length > 0) {
        product = rows[0];
      }
    }
  } catch {
    return next();
  }

  if (!product) {
    return next();
  }

  const baseResponse = await next();
  const contentType = baseResponse.headers.get('content-type') ?? '';
  if (!contentType.includes('text/html')) {
    return baseResponse;
  }

  const ogTitle = `${product.name} — $${formatPrice(product.price_bcv)} BCV | OVERLOCK`;
  const modalityLabel =
    product.modality === 'inmediata'
      ? 'Entrega Inmediata'
      : 'Bajo Pedido (50% abono)';
  const ogDescription = `${modalityLabel} • Algodón peruano 20.1 • SKU: ${product.sku}`;
  const ogUrl = `${SITE_ORIGIN}/?producto=${encodeURIComponent(product.sku)}`;

  const validProductImage = Array.isArray(product.images)
    ? product.images.find(
        (img): img is string =>
          typeof img === 'string' && /^https?:\/\//i.test(img)
      )
    : undefined;

  const ogImage = validProductImage ?? FALLBACK_OG_IMAGE;
  const ogImageType = getImageMimeType(ogImage);

  let rewriter = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(ogTitle);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', ogDescription);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', ogTitle);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', ogDescription);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', ogUrl);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', ogImage);
      },
    })
    .on('meta[property="og:image:secure_url"]', {
      element(el) {
        el.setAttribute('content', ogImage);
      },
    })
    .on('meta[property="og:image:type"]', {
      element(el) {
        el.setAttribute('content', ogImageType);
      },
    });

  if (validProductImage) {
    rewriter = rewriter
      .on('meta[property="og:image:width"]', {
        element(el) {
          el.remove();
        },
      })
      .on('meta[property="og:image:height"]', {
        element(el) {
          el.remove();
        },
      });
  }

  const transformed = rewriter.transform(baseResponse);
  const headers = new Headers(transformed.headers);
  headers.set('Cache-Control', 'public, max-age=300, s-maxage=300');

  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers,
  });
};
