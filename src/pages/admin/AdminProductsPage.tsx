import { Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ProductFormModal } from '../../components/admin/ProductFormModal';
import {
  getCollectionLabel,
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

type AdminModalityFilter = 'all' | 'inmediata' | 'bajo_pedido' | 'sold_out';

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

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

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (modalityFilter === 'inmediata' && p.modality !== 'inmediata') {
        return false;
      }
      if (modalityFilter === 'bajo_pedido' && p.modality !== 'bajo_pedido') {
        return false;
      }
      if (modalityFilter === 'sold_out' && !isProductSoldOut(p)) {
        return false;
      }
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
  }, [products, modalityFilter, collectionFilter, searchQuery]);

  // Guardado optimista: Visibilidad
  const handleToggleActive = async (product: Product) => {
    const nextActive = !product.is_active;
    const prevSnapshot = products;
    setFeedbackError(null);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, is_active: nextActive } : p
      )
    );

    try {
      const updated = await updateProduct(product.id, { is_active: nextActive });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      );
    } catch (err) {
      setProducts(prevSnapshot);
      setFeedbackError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la visibilidad.'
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
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-[0.98] transition-all duration-200"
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

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: 'all', label: 'Todas' },
              { value: 'inmediata', label: 'Inmediata' },
              { value: 'bajo_pedido', label: 'Bajo Pedido' },
              { value: 'sold_out', label: 'Agotadas' },
            ] as const
          ).map((pill) => {
            const active = modalityFilter === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => setModalityFilter(pill.value)}
                className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                  active
                    ? 'bg-accent-sand border-accent-sand text-accent-ink font-display font-bold'
                    : 'bg-bg-surface border-border-subtle text-text-secondary hover:text-text-primary'
                }`}
              >
                {pill.label}
              </button>
            );
          })}

          <span className="ml-auto text-[11px] text-text-secondary tabular-nums-data">
            {filteredProducts.length} prendas
          </span>
        </div>
      </div>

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
              onToggleActive={handleToggleActive}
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
