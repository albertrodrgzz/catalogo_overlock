import { m } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { generateSku } from '../../services/catalogService';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { ADMIN_MODAL_EASE } from '../../utils/motion';
import {
  formatFileBytes,
  imageStorage,
  type ImageUploadProgress,
} from '../../services/imageStorage';
import {
  SIZE_KEYS,
  type Collection,
  type Modality,
  type Product,
  type ProductInput,
  type SizeKey,
} from '../../types';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  collections: Collection[];
  existingProducts: Product[];
  onClose: () => void;
  onSave: (input: ProductInput, editingId?: string) => Promise<void>;
}

interface ImageEntry {
  url: string;
  savingsLabel?: string;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  collections,
  existingProducts,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [priceBcv, setPriceBcv] = useState('16');
  const [modality, setModality] = useState<Modality>('inmediata');
  const [isActive, setIsActive] = useState(true);
  const [isSoldOut, setIsSoldOut] = useState(false);
  const [soldOutNotice, setSoldOutNotice] = useState<string | null>(null);
  const [enabledSizes, setEnabledSizes] = useState<SizeKey[]>(['M', 'L']);
  const [stockBySize, setStockBySize] = useState<Partial<Record<SizeKey, number>>>({
    S: 0,
    M: 1,
    L: 1,
    XL: 0,
  });
  const [preorderSizes, setPreorderSizes] = useState<
    Partial<Record<SizeKey, boolean>>
  >({
    S: true,
    M: true,
    L: true,
    XL: true,
  });
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [uploadProgress, setUploadProgress] =
    useState<ImageUploadProgress | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [skuNotice, setSkuNotice] = useState<string | null>(null);
  const [nameFocused, setNameFocused] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const collectionsRef = useRef(collections);
  collectionsRef.current = collections;

  useBodyScrollLock(isOpen);
  useModalBackHandler(isOpen, () => {
    if (!saving) onClose();
  });

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSkuNotice(null);
    setSoldOutNotice(null);
    setNameFocused(false);
    setUploadProgress(null);

    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCollectionId(editingProduct.collection_id);
      setPriceBcv(String(editingProduct.price_bcv));
      setModality(editingProduct.modality);
      setIsActive(editingProduct.is_active);
      setIsSoldOut(Boolean(editingProduct.is_sold_out));
      setEnabledSizes(
        editingProduct.enabled_sizes.length > 0
          ? editingProduct.enabled_sizes
          : ['M', 'L']
      );
      setStockBySize({
        S: editingProduct.stock_by_size?.S ?? 0,
        M: editingProduct.stock_by_size?.M ?? 0,
        L: editingProduct.stock_by_size?.L ?? 0,
        XL: editingProduct.stock_by_size?.XL ?? 0,
      });
      setPreorderSizes({
        S: editingProduct.preorder_sizes?.S ?? true,
        M: editingProduct.preorder_sizes?.M ?? true,
        L: editingProduct.preorder_sizes?.L ?? true,
        XL: editingProduct.preorder_sizes?.XL ?? true,
      });
      setImages(editingProduct.images.map((url) => ({ url })));
    } else {
      setName('');
      setSku('');
      setCollectionId(collectionsRef.current[0]?.id ?? '');
      setPriceBcv('16');
      setModality('inmediata');
      setIsActive(true);
      setIsSoldOut(false);
      setEnabledSizes(['M', 'L']);
      setStockBySize({ S: 0, M: 2, L: 2, XL: 0 });
      setPreorderSizes({ S: true, M: true, L: true, XL: true });
      setImages([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingProduct?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, saving, onClose]);

  const otherProducts = useMemo(
    () => existingProducts.filter((p) => p.id !== editingProduct?.id),
    [existingProducts, editingProduct?.id]
  );

  const normalizedName = normalizeText(name);

  const nameSuggestions = useMemo(() => {
    if (normalizedName.length < 2) return [];
    return otherProducts
      .filter((p) => normalizeText(p.name).includes(normalizedName))
      .slice(0, 6);
  }, [otherProducts, normalizedName]);

  const exactNameMatch = useMemo(() => {
    if (!normalizedName) return null;
    return (
      otherProducts.find((p) => normalizeText(p.name) === normalizedName) ??
      null
    );
  }, [otherProducts, normalizedName]);

  const cleanSkuInput = sku.trim().toUpperCase();

  const duplicateSkuProduct = useMemo(() => {
    if (!cleanSkuInput) return null;
    return (
      otherProducts.find(
        (p) => p.sku.trim().toUpperCase() === cleanSkuInput
      ) ?? null
    );
  }, [otherProducts, cleanSkuInput]);

  const isSkuFormatValid =
    cleanSkuInput.length >= 3 && /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(cleanSkuInput);

  if (!isOpen) return null;

  const selectedCollection = collections.find((c) => c.id === collectionId);

  const handleGenerateSku = () => {
    if (!name.trim()) {
      setSkuNotice('Escribe primero el nombre de la prenda para generar el SKU.');
      nameInputRef.current?.focus();
      return;
    }

    const prefix = selectedCollection?.sku_prefix ?? 'OVR';
    const otherSkus = otherProducts.map((p) => p.sku);
    const nextSku = generateSku(prefix, name, otherSkus);
    setSku(nextSku);
    setSkuNotice(null);
    setErrorMsg(null);
  };

  const handleToggleSize = (size: SizeKey) => {
    setEnabledSizes((prev) => {
      const exists = prev.includes(size);
      const next = exists
        ? prev.filter((s) => s !== size)
        : SIZE_KEYS.filter((s) => s === size || prev.includes(s));
      return next;
    });
  };

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = 3 - images.length;
    if (remainingSlots <= 0) {
      setErrorMsg('Máximo 3 fotos por producto.');
      return;
    }

    const filesToProcess = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots);

    if (filesToProcess.length === 0) {
      setErrorMsg('Selecciona archivos de imagen válidos (JPG, PNG, WebP).');
      return;
    }

    setErrorMsg(null);
    for (const file of filesToProcess) {
      try {
        let lastProgress: ImageUploadProgress | null = null;
        const url = await imageStorage.uploadImage(file, (prog) => {
          lastProgress = prog;
          setUploadProgress(prog);
        });

        const finalProg = lastProgress as ImageUploadProgress | null;
        const savingsLabel =
          finalProg?.compressedBytes !== undefined
            ? `${formatFileBytes(finalProg.originalBytes)} → ${formatFileBytes(
                finalProg.compressedBytes
              )} WebP`
            : 'WebP optimizada';

        setImages((prev) => [...prev, { url, savingsLabel }].slice(0, 3));
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo procesar o subir la imagen.'
        );
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void processFiles(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void processFiles(e.dataTransfer.files);
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSku = sku.trim().toUpperCase();
    const numericPrice = Number(priceBcv);

    if (!cleanName) {
      setErrorMsg('El nombre del producto es obligatorio.');
      return;
    }
    if (exactNameMatch) {
      setErrorMsg('Ya existe una prenda registrada con este nombre.');
      return;
    }
    if (!collectionId) {
      setErrorMsg('Selecciona una colección.');
      return;
    }
    if (!cleanSku) {
      setErrorMsg('Ingresa o genera un código SKU.');
      return;
    }

    if (duplicateSkuProduct) {
      setErrorMsg(
        `Este código SKU ya pertenece a: ${duplicateSkuProduct.name}`
      );
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('El precio en $ BCV debe ser mayor a 0.');
      return;
    }

    if (enabledSizes.length === 0) {
      setErrorMsg('Habilita al menos una talla (S, M, L o XL).');
      return;
    }

    if (images.length === 0) {
      setErrorMsg('Sube al menos 1 imagen del producto.');
      return;
    }

    const sanitizedStock: Partial<Record<SizeKey, number>> = {};
    const sanitizedPreorder: Partial<Record<SizeKey, boolean>> = {};
    for (const sz of enabledSizes) {
      sanitizedStock[sz] = Math.max(0, Math.floor(Number(stockBySize[sz] ?? 0)));
      sanitizedPreorder[sz] = preorderSizes[sz] !== false;
    }

    const payload: ProductInput = {
      name: cleanName,
      sku: cleanSku,
      collection_id: collectionId,
      price_bcv: Number(numericPrice.toFixed(2)),
      modality,
      images: images.map((img) => img.url),
      enabled_sizes: enabledSizes,
      stock_by_size: sanitizedStock,
      preorder_sizes: sanitizedPreorder,
      is_active: isActive,
      is_sold_out: isSoldOut,
    };

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(payload, editingProduct?.id);
      if (editingProduct && imageStorage.deleteImage) {
        const keptUrls = new Set(payload.images);
        const removedUrls = editingProduct.images.filter(
          (url) => !keptUrls.has(url)
        );
        if (removedUrls.length > 0) {
          void Promise.allSettled(
            removedUrls.map((url) => imageStorage.deleteImage!(url))
          );
        }
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error al guardar el producto.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: ADMIN_MODAL_EASE }}
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Editar producto' : 'Nuevo producto'}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-md md:p-4 overscroll-none touch-none"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <m.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ duration: 0.26, ease: ADMIN_MODAL_EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[92dvh] md:h-auto md:max-h-[92dvh] md:max-w-2xl bg-bg-primary border border-white/10 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl touch-auto"
      >
        <div className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>
        {/* Header */}
        <div className="shrink-0 h-14 px-4 sm:px-6 border-b border-border-subtle flex items-center justify-between">
          <h2 className="font-display font-extrabold text-base uppercase tracking-tight text-text-primary">
            {editingProduct ? 'Editar Prenda' : 'Nueva Prenda'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="p-1.5 rounded-xl bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body + Sticky Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-5"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
          {/* Nombre + Colección */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="relative space-y-1.5">
              <label
                htmlFor="prod-name"
                className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
              >
                Nombre del modelo *
              </label>
              <input
                ref={nameInputRef}
                id="prod-name"
                type="text"
                autoComplete="off"
                value={name}
                onFocus={() => setNameFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setNameFocused(false), 150);
                }}
                onChange={(e) => {
                  setName(e.target.value);
                  if (skuNotice) setSkuNotice(null);
                }}
                placeholder="Ej. Franela Ferrari Roja"
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border text-base sm:text-sm text-text-primary placeholder:text-text-secondary/45 focus:outline-none ${
                  exactNameMatch
                    ? 'border-status-agotado focus:border-status-agotado'
                    : 'border-border-subtle focus:border-accent-sand/60'
                }`}
              />

              {exactNameMatch && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-[11px] text-status-agotado-text pt-0.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Ya existe una prenda registrada con este nombre</span>
                </p>
              )}

              {/* Buscador predictivo Dark Editorial */}
              {nameFocused && nameSuggestions.length > 0 && (
                <div
                  role="region"
                  aria-label="Coincidencias existentes en el catálogo"
                  className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-xl bg-[#141414] border border-[#262626] shadow-2xl overflow-hidden"
                >
                  <div className="px-3 py-1.5 bg-bg-elevated border-b border-[#262626] flex items-center justify-between">
                    <span className="text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                      Coincidencias en catálogo ({nameSuggestions.length})
                    </span>
                  </div>
                  <ul className="max-h-48 overflow-y-auto divide-y divide-[#262626]">
                    {nameSuggestions.map((match) => (
                      <li
                        key={match.id}
                        className="px-3 py-2 flex items-center gap-2.5 hover:bg-bg-elevated/60"
                      >
                        <img
                          src={match.images[0] || '/assets/emblema-circular.webp'}
                          alt=""
                          className="w-8 h-10 rounded-md object-cover bg-bg-primary border border-[#262626] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-text-primary truncate">
                            {match.name}
                          </p>
                          <p className="text-[10px] text-text-secondary tabular-nums-data">
                            {match.sku}
                          </p>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-display font-bold uppercase text-[9px] shrink-0 ${
                            match.modality === 'inmediata'
                              ? 'bg-status-inmediata-bg text-status-inmediata-text border border-status-inmediata/40'
                              : 'bg-accent-sand/15 text-accent-sand border border-accent-sand/30'
                          }`}
                        >
                          {match.modality === 'inmediata'
                            ? 'INMEDIATA'
                            : 'BAJO PEDIDO'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prod-collection"
                className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
              >
                Colección *
              </label>
              <select
                id="prod-collection"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.sku_prefix})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SKU + Precio + Modalidad */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="prod-sku"
                className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
              >
                Código SKU *
              </label>
              <div className="flex gap-2">
                <input
                  id="prod-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => {
                    const sanitized = e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9-]/g, '');
                    setSku(sanitized);
                    if (skuNotice) setSkuNotice(null);
                  }}
                  placeholder="F1-FER-01"
                  className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border text-base sm:text-sm text-text-primary uppercase tabular-nums-data focus:outline-none ${
                    duplicateSkuProduct
                      ? 'border-status-agotado focus:border-status-agotado'
                      : cleanSkuInput && isSkuFormatValid
                        ? 'border-status-inmediata/60 focus:border-status-inmediata'
                        : 'border-border-subtle focus:border-accent-sand/60'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleGenerateSku}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-bg-elevated border border-accent-sand/40 text-accent-sand font-display font-bold uppercase tracking-wider text-[11px] hover:bg-accent-sand hover:text-accent-ink transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generar SKU</span>
                </button>
              </div>

              {skuNotice && (
                <p className="text-[11px] text-accent-sand pt-0.5">
                  {skuNotice}
                </p>
              )}

              {duplicateSkuProduct ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-[11px] text-status-agotado-text pt-0.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Este código SKU ya pertenece a: {duplicateSkuProduct.name}
                  </span>
                </p>
              ) : (
                cleanSkuInput.length > 0 &&
                isSkuFormatValid && (
                  <p className="flex items-center gap-1.5 text-[11px] text-status-inmediata-text pt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Código disponible</span>
                  </p>
                )
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prod-price"
                className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
              >
                Precio ($ BCV) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="1"
                value={priceBcv}
                onChange={(e) => setPriceBcv(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
              />
            </div>
          </div>

          {/* Modalidad + Visibilidad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <span className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary">
                Modalidad
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['inmediata', 'bajo_pedido'] as const).map((mod) => {
                  const active = modality === mod;
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setModality(mod)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-display font-bold uppercase tracking-wider transition-colors ${
                        active
                          ? 'bg-accent-sand border-accent-sand text-accent-ink'
                          : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {mod === 'inmediata' ? 'Inmediata' : 'Bajo Pedido'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary">
                Visibilidad en catálogo
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive((v) => !v)}
                className={`w-full min-h-[38px] px-3 rounded-xl border flex items-center justify-between text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-status-inmediata-bg border-status-inmediata/40 text-status-inmediata-text'
                    : 'bg-bg-surface border-border-subtle text-text-secondary'
                }`}
              >
                <span>
                  {isActive ? 'Visible en la tienda pública' : 'Oculto (Borrador)'}
                </span>
                <span className="font-display font-bold uppercase text-[10px]">
                  {isActive ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Control de Agotado manual (aplica a Inmediata y Bajo Pedido) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary">
                Disponibilidad (Agotado)
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isSoldOut}
              onClick={() => {
                const next = !isSoldOut;
                setIsSoldOut(next);
                if (!next && modality === 'inmediata') {
                  const totalStock = enabledSizes.reduce(
                    (sum, sz) =>
                      sum + Math.max(0, Math.floor(Number(stockBySize[sz] ?? 0))),
                    0
                  );
                  if (totalStock <= 0) {
                    setSoldOutNotice(
                      'Esta prenda tiene stock en 0. Suma al menos 1 unidad en una talla para que vuelva a estar disponible.'
                    );
                    return;
                  }
                }
                setSoldOutNotice(null);
              }}
              className={`w-full min-h-[38px] px-3 rounded-xl border flex items-center justify-between text-xs font-medium transition-colors ${
                isSoldOut
                  ? 'bg-status-agotado-bg border-status-agotado/50 text-status-agotado-text'
                  : 'bg-bg-surface border-border-subtle text-text-primary'
              }`}
            >
              <span>
                {isSoldOut
                  ? 'Marcada como AGOTADA en catálogo'
                  : 'Disponible según stock / tallas'}
              </span>
              <span className="font-display font-bold uppercase text-[10px]">
                {isSoldOut ? 'AGOTADO' : 'NO'}
              </span>
            </button>
            {soldOutNotice && (
              <p className="text-[11px] text-accent-sand">{soldOutNotice}</p>
            )}
          </div>

          {/* Selector de Tallas Flexibles + Inventario */}
          <div className="p-3.5 rounded-xl bg-bg-surface border border-border-subtle space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-[11px] uppercase tracking-wider text-text-primary">
                Tallas habilitadas *
              </span>
              <span className="text-[11px] text-text-secondary">
                Por defecto M y L
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {SIZE_KEYS.map((sz) => {
                const enabled = enabledSizes.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleToggleSize(sz)}
                    className={`min-w-[48px] h-9 px-3 rounded-xl border font-display font-bold text-xs transition-colors ${
                      enabled
                        ? 'bg-accent-sand border-accent-sand text-accent-ink'
                        : 'bg-bg-primary border-border-subtle text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            {enabledSizes.length > 0 && (
              <div className="pt-2 border-t border-border-subtle space-y-2.5">
                {modality === 'inmediata' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {enabledSizes.map((sz) => (
                      <div key={sz} className="space-y-1">
                        <label
                          htmlFor={`stock-${sz}`}
                          className="block text-[10px] font-display font-bold uppercase text-text-secondary"
                        >
                          Stock {sz}
                        </label>
                        <input
                          id={`stock-${sz}`}
                          type="number"
                          min="0"
                          value={stockBySize[sz] ?? 0}
                          onChange={(e) =>
                            setStockBySize((prev) => ({
                              ...prev,
                              [sz]: Math.max(0, Number(e.target.value || 0)),
                            }))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                    Disponibilidad Bajo Pedido (50% abono / si se agota)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {enabledSizes.map((sz) => {
                      const active = preorderSizes[sz] !== false;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setPreorderSizes((prev) => ({
                              ...prev,
                              [sz]: !active,
                            }))
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-accent-sand/15 border-accent-sand/40 text-accent-sand'
                              : 'bg-bg-primary border-border-subtle text-text-secondary/50 line-through'
                          }`}
                        >
                          {sz}: {active ? 'Disponible' : 'No'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Gestor de Imágenes (1 a 3 fotos) con compresión WebP */}
          <div className="p-3.5 rounded-xl bg-bg-surface border border-border-subtle space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[11px] uppercase tracking-wider text-text-primary">
                Imágenes ({images.length}/3) *
              </span>
              <span className="text-[10px] text-text-secondary">
                Compresión automática WebP &lt; 120 KB
              </span>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url.slice(0, 32)}-${idx}`}
                    className="relative rounded-lg overflow-hidden bg-bg-primary border border-border-subtle flex flex-col"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden">
                      <img
                        src={img.url}
                        alt={`Vista ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-accent-sand text-accent-ink font-display font-bold text-[9px] uppercase">
                          Portada
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label={`Eliminar imagen ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-xl bg-black/75 text-text-primary hover:text-status-agotado-text"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="p-1.5 flex items-center justify-between gap-1 border-t border-border-subtle">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, -1)}
                        aria-label="Mover a la izquierda"
                        className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-25"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <span className="text-[9px] text-status-inmediata-text truncate text-center tabular-nums-data">
                        {img.savingsLabel ?? `#${idx + 1}`}
                      </span>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, 1)}
                        aria-label="Mover a la derecha"
                        className="p-1 text-text-secondary hover:text-text-primary disabled:opacity-25"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {uploadProgress && (
              <div className="space-y-1.5 p-2.5 rounded-lg bg-bg-primary border border-accent-sand/30">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-accent-sand font-medium">
                    {uploadProgress.stage === 'compressing'
                      ? 'Comprimiendo a WebP (<120 KB)...'
                      : 'Subiendo imagen optimizada...'}
                  </span>
                  <span className="text-text-secondary tabular-nums-data">
                    {uploadProgress.compressedBytes !== undefined
                      ? `${formatFileBytes(
                          uploadProgress.originalBytes
                        )} → ${formatFileBytes(
                          uploadProgress.compressedBytes
                        )} WebP`
                      : `${uploadProgress.percent}%`}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-bg-elevated overflow-hidden">
                  <div
                    className="h-full bg-accent-sand transition-all duration-200"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {images.length < 3 && (
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-1.5 p-4 rounded-lg border border-dashed cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-accent-sand bg-accent-sand/10'
                    : 'border-border-subtle bg-bg-primary/60 hover:border-accent-sand/50'
                }`}
              >
                <ImagePlus className="w-5 h-5 text-accent-sand" />
                <span className="text-xs font-medium text-text-primary">
                  Toca para elegir o arrastra hasta {3 - images.length}{' '}
                  {3 - images.length === 1 ? 'foto' : 'fotos'}
                </span>
                <span className="text-[10px] text-text-secondary">
                  Se optimizan automáticamente a WebP en tu navegador
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs text-status-agotado-text bg-status-agotado-bg border border-status-agotado/40 rounded-xl px-3 py-2"
            >
              {errorMsg}
            </p>
          )}
          </div>

          {/* Sticky Footer Buttons */}
          <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-bg-primary border-t border-border-subtle flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl bg-bg-surface border border-border-subtle text-xs font-medium text-text-secondary hover:text-text-primary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                Boolean(uploadProgress) ||
                Boolean(exactNameMatch) ||
                Boolean(duplicateSkuProduct)
              }
              className="min-h-[40px] px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              {saving
                ? 'Guardando...'
                : editingProduct
                  ? 'Guardar cambios'
                  : 'Crear prenda'}
            </button>
          </div>
        </form>
      </m.div>
    </m.div>
  );
}
