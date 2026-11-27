import imageCompression from 'browser-image-compression';

export interface ImageUploadProgress {
  stage: 'compressing' | 'uploading' | 'done';
  percent: number;
  originalBytes: number;
  compressedBytes?: number;
}

/**
 * Interfaz agnóstica de almacenamiento de imágenes para OVERLOCK.
 * Permite migrar entre proveedores (Cloudinary -> Cloudflare R2) sin alterar
 * ningún componente de UI ni el panel /admin.
 */
export interface ImageStorageProvider {
  uploadImage(
    file: File,
    onProgress?: (progress: ImageUploadProgress) => void
  ): Promise<string>;
  deleteImage?(url: string): Promise<void>;
}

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

/**
 * Proveedor Fase 1: Cloudinary mediante Unsigned Upload Preset.
 */
class CloudinaryStorageProvider implements ImageStorageProvider {
  private cloudName: string;
  private uploadPreset: string;
  private folder: string;

  constructor(cloudName: string, uploadPreset: string, folder: string) {
    this.cloudName = cloudName;
    this.uploadPreset = uploadPreset;
    this.folder = folder;
  }

  async uploadImage(
    file: File,
    onProgress?: (progress: ImageUploadProgress) => void
  ): Promise<string> {
    const originalBytes = file.size;
    onProgress?.({ stage: 'compressing', percent: 25, originalBytes });

    const webpFile = await compressImageToWebP(file);
    onProgress?.({
      stage: 'uploading',
      percent: 60,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    const formData = new FormData();
    formData.append('file', webpFile);
    formData.append('upload_preset', this.uploadPreset);
    if (this.folder) {
      formData.append('folder', this.folder);
    }

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(
        `Error subiendo imagen a Cloudinary (${response.status}): ${errorText}`
      );
    }

    const payload = (await response.json()) as { secure_url?: string };
    if (!payload.secure_url) {
      throw new Error('Cloudinary no retornó una URL segura.');
    }

    onProgress?.({
      stage: 'done',
      percent: 100,
      originalBytes,
      compressedBytes: webpFile.size,
    });

    return payload.secure_url;
  }

  async deleteImage(_url: string): Promise<void> {
    // La eliminación directa con unsigned preset no se expone en cliente por seguridad.
    // Se gestionará vía endpoint firmado al migrar a Cloudflare R2 o mediante Admin API.
  }
}

/**
 * Proveedor local para Modo Preview cuando no hay credenciales de Cloudinary.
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
  const cloudName =
    (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim() ?? '';
  const uploadPreset =
    (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim() ?? '';
  const folder =
    (import.meta.env.VITE_CLOUDINARY_FOLDER as string | undefined)?.trim() ??
    'overlock/products';

  const hasCloudinary =
    Boolean(cloudName) &&
    Boolean(uploadPreset) &&
    !cloudName.includes('tu-cloud-name') &&
    uploadPreset !== 'overlock_unsigned_webp';

  if (hasCloudinary) {
    return new CloudinaryStorageProvider(cloudName, uploadPreset, folder);
  }

  return new LocalMockStorageProvider();
}

export const imageStorage: ImageStorageProvider = createImageStorageProvider();
