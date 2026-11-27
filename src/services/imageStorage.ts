import imageCompression from 'browser-image-compression';
import { isMockMode, supabase } from '../lib/supabase';

export interface ImageUploadProgress {
  stage: 'compressing' | 'uploading' | 'done';
  percent: number;
  originalBytes: number;
  compressedBytes?: number;
}

/**
 * Interfaz agnóstica de almacenamiento de imágenes para OVERLOCK.
 * Permite migrar entre proveedores (Supabase Storage -> Cloudflare R2) sin alterar
 * ningún componente de UI ni el panel /admin.
 */
export interface ImageStorageProvider {
  uploadImage(
    file: File,
    onProgress?: (progress: ImageUploadProgress) => void
  ): Promise<string>;
  deleteImage?(url: string): Promise<void>;
}

const PRODUCT_BUCKET = 'products';

const COMPRESSION_OPTIONS = {
  maxSizeMB: 0.12, // Estricto: < 120 KB según SRS 2.2 y 5
  maxWidthOrHeight: 1200,
  fileType: 'image/webp',
  useWebWorker: true,
} as const;

export function formatFileBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Comprime obligatoriamente cualquier imagen a formato WebP (< 120 KB, max 1200px)
 * en el navegador antes de subirla al proveedor remoto.
 */
export async function compressImageToWebP(file: File): Promise<File> {
  const compressed = await imageCompression(file, COMPRESSION_OPTIONS);
  const baseName = file.name.replace(/\.[^/.]+$/, '') || 'overlock-item';
  return new File([compressed], `${baseName}.webp`, { type: 'image/webp' });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

function extractBucketPath(url: string): string | null {
  const marker = `/storage/v1/object/public/${PRODUCT_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = url.slice(idx + marker.length).split('?')[0];
  return rawPath ? decodeURIComponent(rawPath) : null;
}

/**
 * Proveedor principal: Supabase Storage (bucket público `products`).
 */
class SupabaseStorageProvider implements ImageStorageProvider {
  async uploadImage(
    file: File,
    onProgress?: (progress: ImageUploadProgress) => void
  ): Promise<string> {
    if (!supabase) {
      throw new Error('Cliente de Supabase no inicializado.');
    }

    const originalBytes = file.size;
    onProgress?.({ stage: 'compressing', percent: 25, originalBytes });

    const webpFile = await compressImageToWebP(file);
    onProgress?.({
      stage: 'uploading',
      percent: 60,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    const randomPart = Math.random().toString(36).slice(2, 8);
    const filePath = `${Date.now()}-${randomPart}.webp`;

    const { data, error } = await supabase.storage
      .from(PRODUCT_BUCKET)
      .upload(filePath, webpFile, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      throw new Error(`Error subiendo imagen a Supabase Storage: ${error.message}`);
    }

    const { data: publicData } = supabase.storage
      .from(PRODUCT_BUCKET)
      .getPublicUrl(data.path);

    if (!publicData?.publicUrl) {
      throw new Error('Supabase Storage no retornó una URL pública.');
    }

    onProgress?.({
      stage: 'done',
      percent: 100,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    return publicData.publicUrl;
  }

  async deleteImage(url: string): Promise<void> {
    if (!supabase) return;
    const relativePath = extractBucketPath(url);
    if (!relativePath) return;

    await supabase.storage.from(PRODUCT_BUCKET).remove([relativePath]);
  }
}

/**
 * Proveedor local para Modo Preview cuando `isMockMode` está activo.
 * Comprime igualmente a WebP y convierte a DataURL para persistir en localStorage.
 */
class LocalMockStorageProvider implements ImageStorageProvider {
  async uploadImage(
    file: File,
    onProgress?: (progress: ImageUploadProgress) => void
  ): Promise<string> {
    const originalBytes = file.size;
    onProgress?.({ stage: 'compressing', percent: 30, originalBytes });

    const webpFile = await compressImageToWebP(file);
    onProgress?.({
      stage: 'uploading',
      percent: 75,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    const dataUrl = await fileToDataUrl(webpFile);
    onProgress?.({
      stage: 'done',
      percent: 100,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    return dataUrl;
  }

  async deleteImage(url: string): Promise<void> {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}

/*
 * ============================================================================
 * PUNTO DE EXTENSIÓN — FASE 2 (MIGRACIÓN FUTURA A CLOUDFLARE R2)
 * ============================================================================
 * Para migrar a Cloudflare R2 sin tocar ningún componente React:
 * 1. Implementar `class CloudflareR2Provider implements ImageStorageProvider`:
 *    - En `uploadImage(file, onProgress)`:
 *      a) Llamar `const webpFile = await compressImageToWebP(file);`
 *      b) Solicitar una URL prefirmada PUT a `/api/r2/presign` (Cloudflare Pages Function).
 *      c) Hacer `fetch(presignedUrl, { method: 'PUT', body: webpFile, headers: { 'Content-Type': 'image/webp' } })`.
 *      d) Retornar la URL pública del bucket/CDN de R2.
 *    - En `deleteImage(url)`:
 *      Invocar `DELETE /api/r2/object` pasando el key del objeto.
 * 2. Reemplazar la instanciación en `createImageStorageProvider()` según
 *    `import.meta.env.VITE_STORAGE_PROVIDER === 'r2'`.
 * ============================================================================
 */

function createImageStorageProvider(): ImageStorageProvider {
  if (isMockMode || !supabase) {
    return new LocalMockStorageProvider();
  }

  return new SupabaseStorageProvider();
}

export const imageStorage: ImageStorageProvider = createImageStorageProvider();
