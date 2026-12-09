import { Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ProductFormModal } from '../../components/admin/ProductFormModal';
import {
  getCollectionLabel,
  type ProductCardStatus,
  ProductQuickCard,
} from '../../components/admin/ProductQuickCard';
import {
  createProduct,
  deleteProduct,
  getAllCollections,
  getAllProducts,
  isProductSoldOut,
  updateProduct,
} from '../../services/catalogService';
import { imageStorage } from '../../services/imageStorage';
import type {
  Collection,
  Product,
  ProductInput,
  SizeKey,
} from '../../types';

type AdminModalityFilter =
  | 'all'
  | 'inmediata'
  | 'bajo_pedido'
  | 'sold_out'
  | 'hidden';

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [stockNotice, setStockNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [modalityFilter, setModalityFilter] =
    useState<AdminModalityFilter>('all');
  const [collectionFilter, setCollectionFilter] = useState<string | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAllProducts(), getAllCollections()])
      .then(([prods, cols]) => {
        if (cancelled) return;
        setProducts(prods);
        setCollections(cols);
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedbackError(
            err instanceof Error ? err.message : 'Error cargando productos.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const baseFilteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (collectionFilter !== 'all' && p.collection_id !== collectionFilter) {
        return false;
      }
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = p.sku.toLowerCase().includes(q);
        if (!matchName && !matchSku) return false;
      }
      return true;
    });
  }, [products, collectionFilter, searchQuery]);

  const statusCounts = useMemo(() => {
    let inmediata = 0;
    let bajoPedido = 0;
    let soldOut = 0;
    let hidden = 0;

    for (const p of baseFilteredProducts) {
      if (p.modality === 'inmediata') inmediata += 1;
      else if (p.modality === 'bajo_pedido') bajoPedido += 1;
      if (isProductSoldOut(p)) soldOut += 1;
      if (!p.is_active) hidden += 1;
    }

    return {
      all: baseFilteredProducts.length,
      inmediata,
      bajo_pedido: bajoPedido,
      sold_out: soldOut,
      hidden,
    };
  }, [baseFilteredProducts]);

  const filteredProducts = useMemo(() => {
    return baseFilteredProducts.filter((p) => {
      if (modalityFilter === 'inmediata' && p.modality !== 'inmediata') {
        return false;
      }
      if (modalityFilter === 'bajo_pedido' && p.modality !== 'bajo_pedido') {
        return false;
      }
      if (modalityFilter === 'sold_out' && !isProductSoldOut(p)) {
        return false;
      }
      if (modalityFilter === 'hidden' && p.is_active) {
        return false;
      }
      return true;
    });
  }, [baseFilteredProducts, modalityFilter]);

  // Guardado optimista: Estado segmentado (Visible / Agotado / Oculto)
  const handleSetProductStatus = async (
    product: Product,
    status: ProductCardStatus
  ) => {
    const patch: Partial<Product> =
      status === 'visible'
        ? { is_active: true, is_sold_out: false }
        : status === 'agotado'
          ? { is_active: true, is_sold_out: true }
          : { is_active: false };

    if (
      patch.is_active === product.is_active &&
      (patch.is_sold_out === undefined ||
        patch.is_sold_out === product.is_sold_out)
    ) {
      return;
    }

    const prevSnapshot = products;
    setFeedbackError(null);
    setStockNotice(null);

    if (status === 'visible' && product.modality === 'inmediata') {
      const totalStock = product.enabled_sizes.reduce(
        (sum, sz) => sum + Math.max(0, Number(product.stock_by_size?.[sz] ?? 0)),
        0
      );
      if (totalStock <= 0) {
        setStockNotice(
          `Pasaste "${product.name}" a Visible, pero su stock en Entrega Inmediata es 0. Suma al menos 1 unidad en una talla para que vuelva a estar disponible.`
        );
      }
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, ...patch } : p))
    );

    try {
      const updated = await updateProduct(product.id, patch);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      );
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado del producto.'
      );
    }
  };

  // Guardado optimista: Modalidad
  const handleToggleModality = async (product: Product) => {
    const nextModality =
      product.modality === 'inmediata' ? 'bajo_pedido' : 'inmediata';
    const prevSnapshot = products;
    setFeedbackError(null);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, modality: nextModality } : p
      )
    );

    try {
      const updated = await updateProduct(product.id, {
        modality: nextModality,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      );
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error ? err.message : 'No se pudo cambiar la modalidad.'
      );
    }
  };

  // Guardado optimista: Ajuste rápido de stock (- / +)
  const handleAdjustStock = async (
    product: Product,
    size: SizeKey,
    delta: number
  ) => {
    const currentQty = Math.max(0, Number(product.stock_by_size?.[size] ?? 0));
    const nextQty = Math.max(0, currentQty + delta);
    if (nextQty === currentQty) return;

    const nextStock = {
      ...product.stock_by_size,
      [size]: nextQty,
    };

    const prevSnapshot = products;
    setFeedbackError(null);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, stock_by_size: nextStock } : p
      )
    );

    try {
      const updated = await updateProduct(product.id, {
        stock_by_size: nextStock,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      );
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error ? err.message : 'No se pudo ajustar el stock.'
      );
    }
  };

  // Guardado optimista: Toggle talla Bajo Pedido
  const handleTogglePreorderSize = async (product: Product, size: SizeKey) => {
    const current = product.preorder_sizes?.[size] !== false;
    const nextPreorder = {
      ...product.preorder_sizes,
      [size]: !current,
    };

    const prevSnapshot = products;
    setFeedbackError(null);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, preorder_sizes: nextPreorder } : p
      )
    );

    try {
      const updated = await updateProduct(product.id, {
        preorder_sizes: nextPreorder,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      );
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la disponibilidad de talla.'
      );
    }
  };

  const handleDelete = async (product: Product) => {
    const prevSnapshot = products;
    setFeedbackError(null);
    setProducts((prev) => prev.filter((p) => p.id !== product.id));

    try {
      await deleteProduct(product.id);
      if (imageStorage.deleteImage && product.images.length > 0) {
        void Promise.allSettled(
          product.images.map((url) => imageStorage.deleteImage!(url))
        );
      }
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error ? err.message : 'No se pudo eliminar el producto.'
      );
    }
  };

  const handleSaveProduct = async (
    input: ProductInput,
    editingId?: string
  ) => {
    if (editingId) {
      const updated = await updateProduct(editingId, input);
      setProducts((prev) =>
        prev.map((p) => (p.id === editingId ? updated : p))
      );
    } else {
      const created = await createProduct(input);
      setProducts((prev) => [created, ...prev]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
            Gestor de Productos
          </h1>
          <p className="text-xs text-text-secondary">
            Ajuste rápido de stock en 1 toque tras ventas por WhatsApp
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-[0.98] transition-[transform,opacity] duration-150"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Producto</span>
        </button>
      </div>

      {/* Filtros rápidos */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre o SKU..."
              className="w-full min-h-[40px] pl-9 pr-10 py-2 rounded-xl appearance-none bg-[#141414] border border-border-subtle text-base sm:text-sm text-[#F5F5F5] caret-[#D8C7B2] placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary active:scale-95 transition-transform"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            aria-label="Filtrar por colección"
            className="min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
          >
            <option value="all">Todas las colecciones</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
          {(
            [
              { value: 'all', label: 'Todos', count: statusCounts.all },
              {
                value: 'inmediata',
                label: 'Inmediata',
                count: statusCounts.inmediata,
              },
              {
                value: 'bajo_pedido',
                label: 'Bajo Pedido',
                count: statusCounts.bajo_pedido,
              },
              {
                value: 'sold_out',
                label: 'Agotados',
                count: statusCounts.sold_out,
              },
              { value: 'hidden', label: 'Ocultos', count: statusCounts.hidden },
            ] as const
          ).map((pill) => {
            const active = modalityFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => setModalityFilter(pill.value)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors duration-150 ${
                  active
                    ? 'bg-accent-sand border-accent-sand text-accent-ink font-display font-bold'
                    : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`text-[10px] tabular-nums-data px-1.5 py-0.5 rounded-full ${
                    active
                      ? 'bg-accent-ink/15 text-accent-ink'
                      : 'bg-bg-primary text-text-secondary'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {stockNotice && (
        <div
          role="status"
          className="p-3 rounded-lg bg-status-pedido-bg border border-accent-sand/35 text-xs text-accent-sand flex items-center justify-between gap-2"
        >
          <span>{stockNotice}</span>
          <button
            type="button"
            onClick={() => setStockNotice(null)}
            aria-label="Cerrar aviso"
            className="p-1 text-accent-sand/80 hover:text-accent-sand shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedbackError && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
        >
          {feedbackError}
        </div>
      )}

      {/* Listado */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-xl bg-bg-surface border border-border-subtle animate-pulse"
            />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-12 px-4 rounded-xl bg-bg-surface border border-border-subtle text-center space-y-2">
          <p className="font-display font-bold text-sm uppercase text-text-primary">
            Sin productos que coincidan
          </p>
          <p className="text-xs text-text-secondary">
            Ajusta los filtros o crea una nueva prenda con el botón superior.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredProducts.map((product) => (
            <ProductQuickCard
              key={product.id}
              product={product}
              collectionName={getCollectionLabel(
                product.collection_id,
                collections
              )}
              onSetStatus={handleSetProductStatus}
              onToggleModality={handleToggleModality}
              onAdjustStock={handleAdjustStock}
              onTogglePreorderSize={handleTogglePreorderSize}
              onEdit={(prod) => {
                setEditingProduct(prod);
                setModalOpen(true);
              }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <ProductFormModal
        isOpen={modalOpen}
        editingProduct={editingProduct}
        collections={collections}
        existingProducts={products}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
      />
    </div>
  );
}
