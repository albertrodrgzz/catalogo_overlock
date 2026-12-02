import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Edit3,
  EyeOff,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import {
  createCollection,
  deleteCollection,
  getAllCollections,
  getAllProducts,
  getStoreConfig,
  updateCollection,
} from '../../services/catalogService';
import type {
  Collection,
  CollectionInput,
  Product,
  StoreConfig,
} from '../../types';

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminCollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Crear / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(
    null
  );
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [skuPrefix, setSkuPrefix] = useState('');
  const [displayOrder, setDisplayOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Prevención al eliminar
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);

  useBodyScrollLock(modalOpen || Boolean(deleteTarget));
  useModalBackHandler(modalOpen, () => {
    if (!saving) setModalOpen(false);
  });
  useModalBackHandler(Boolean(deleteTarget), () => setDeleteTarget(null));

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (deleteTarget) {
          setDeleteTarget(null);
        } else if (modalOpen && !saving) {
          setModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [modalOpen, deleteTarget, saving]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAllCollections(), getAllProducts(), getStoreConfig()])
      .then(([cols, prods, cfg]) => {
        if (cancelled) return;
        setCollections(cols);
        setProducts(prods);
        setStoreConfig(cfg);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Error cargando colecciones.'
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

  const productCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const prod of products) {
      map.set(prod.collection_id, (map.get(prod.collection_id) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const sortedCollections = useMemo(
    () => [...collections].sort((a, b) => a.display_order - b.display_order),
    [collections]
  );

  const openCreateModal = () => {
    const nextOrder =
      sortedCollections.length > 0
        ? sortedCollections[sortedCollections.length - 1].display_order + 1
        : 1;
    setEditingCollection(null);
    setName('');
    setSlug('');
    setSlugTouched(false);
    setSkuPrefix('');
    setDisplayOrder(String(nextOrder));
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (col: Collection) => {
    setEditingCollection(col);
    setName(col.name);
    setSlug(col.slug);
    setSlugTouched(true);
    setSkuPrefix(col.sku_prefix);
    setDisplayOrder(String(col.display_order));
    setIsActive(col.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedCollections.length) return;

    const current = sortedCollections[index];
    const neighbor = sortedCollections[targetIdx];
    const prevSnapshot = collections;

    setErrorMsg(null);
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === current.id) {
          return { ...c, display_order: neighbor.display_order };
        }
        if (c.id === neighbor.id) {
          return { ...c, display_order: current.display_order };
        }
        return c;
      })
    );

    try {
      await Promise.all([
        updateCollection(current.id, { display_order: neighbor.display_order }),
        updateCollection(neighbor.id, { display_order: current.display_order }),
      ]);
    } catch (err) {
      setCollections(prevSnapshot);
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo reordenar.'
      );
    }
  };

  const handleToggleActive = async (col: Collection) => {
    const nextActive = !col.is_active;
    const prevSnapshot = collections;
    setErrorMsg(null);
    setCollections((prev) =>
      prev.map((c) => (c.id === col.id ? { ...c, is_active: nextActive } : c))
    );

    try {
      const updated = await updateCollection(col.id, { is_active: nextActive });
      setCollections((prev) =>
        prev.map((c) => (c.id === col.id ? updated : c))
      );
    } catch (err) {
      setCollections(prevSnapshot);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la visibilidad.'
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slugify(slug || cleanName);
    const cleanPrefix = skuPrefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 5);
    const orderNum = Math.max(0, Math.floor(Number(displayOrder || 0)));

    if (!cleanName) {
      setFormError('El nombre es obligatorio.');
      return;
    }
    if (!cleanSlug) {
      setFormError('El slug es obligatorio.');
      return;
    }
    if (!cleanPrefix || cleanPrefix.length > 5) {
      setFormError('El prefijo SKU debe tener entre 1 y 5 caracteres.');
      return;
    }

    const duplicateSlug = collections.some(
      (c) => c.id !== editingCollection?.id && c.slug === cleanSlug
    );
    if (duplicateSlug) {
      setFormError(`Ya existe una colección con el slug "${cleanSlug}".`);
      return;
    }

    const payload: CollectionInput = {
      name: cleanName,
      slug: cleanSlug,
      sku_prefix: cleanPrefix,
      display_order: orderNum,
      is_active: isActive,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingCollection) {
        const updated = await updateCollection(editingCollection.id, payload);
        setCollections((prev) =>
          prev.map((c) => (c.id === editingCollection.id ? updated : c))
        );
      } else {
        const created = await createCollection(payload);
        setCollections((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Error al guardar colección.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const count = productCountMap.get(deleteTarget.id) ?? 0;
    if (count > 0) return;

    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    const prevSnapshot = collections;
    setCollections((prev) => prev.filter((c) => c.id !== targetId));

    try {
      await deleteCollection(targetId);
    } catch (err) {
      setCollections(prevSnapshot);
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo eliminar la colección.'
      );
    }
  };

  const handleHideInsteadOfDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    if (target.is_active) {
      await handleToggleActive(target);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
            Gestor de Colecciones
          </h1>
          <p className="text-xs text-text-secondary">
            Orden en barra de filtros, prefijos SKU y visibilidad pública
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-[0.98] transition-[transform,opacity] duration-150"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Colección</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-xl bg-bg-surface border border-border-subtle animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedCollections.map((col, idx) => {
            const count = productCountMap.get(col.id) ?? 0;
            return (
              <div
                key={col.id}
                className={`p-3.5 sm:p-4 rounded-2xl bg-[#141414] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-[border-color,opacity] duration-150 ${
                  col.is_active
                    ? 'border-[#262626] hover:border-[#D8C7B2]/40'
                    : 'border-[#262626]/70 opacity-70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Controles de orden */}
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label={`Subir ${col.name}`}
                      className="p-1 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedCollections.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label={`Bajar ${col.name}`}
                      className="p-1 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-text-primary disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display font-bold text-sm text-text-primary truncate">
                        {col.name}
                      </h2>
                      <span className="px-1.5 py-0.5 rounded-md bg-bg-primary border border-border-subtle font-display font-bold text-[10px] uppercase text-accent-sand tabular-nums-data">
                        {col.sku_prefix}
                      </span>
                      {storeConfig?.campaign_mode &&
                        storeConfig.featured_collection_id === col.id && (
                          <span className="px-2 py-0.5 rounded-full bg-accent-sand/15 border border-accent-sand/40 text-accent-sand font-display font-bold text-[10px] uppercase tracking-wider">
                            CAMPAÑA ACTIVA
                          </span>
                        )}
                    </div>
                    <p className="text-[11px] text-text-secondary tabular-nums-data">
                      /{col.slug} · Orden #{col.display_order} · {count}{' '}
                      {count === 1 ? 'prenda' : 'prendas'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={col.is_active}
                    onClick={() => handleToggleActive(col)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-colors ${
                      col.is_active
                        ? 'bg-status-inmediata-bg border-status-inmediata/40 text-status-inmediata-text'
                        : 'bg-bg-primary border-border-subtle text-text-secondary'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        col.is_active
                          ? 'bg-status-inmediata-text'
                          : 'bg-text-secondary/50'
                      }`}
                    />
                    <span>{col.is_active ? 'Visible' : 'Oculta'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(col)}
                    aria-label={`Editar ${col.name}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-bg-primary border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-sand/40"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(col)}
                    aria-label={`Eliminar ${col.name}`}
                    className="p-1.5 rounded-xl bg-bg-primary border border-border-subtle text-text-secondary hover:text-status-agotado-text"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Colección */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingCollection ? 'Editar colección' : 'Nueva colección'
          }
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4 overscroll-none touch-none"
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[92dvh] flex flex-col bg-bg-primary border border-border-subtle rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl touch-auto"
          >
            <div className="h-14 px-5 border-b border-border-subtle flex items-center justify-between">
              <h2 className="font-display font-extrabold text-base uppercase tracking-tight text-text-primary">
                {editingCollection ? 'Editar Colección' : 'Nueva Colección'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="col-name"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Nombre *
                </label>
                <input
                  id="col-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setName(val);
                    if (!slugTouched) {
                      setSlug(slugify(val));
                    }
                  }}
                  placeholder="Ej. Fórmula 1"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="col-slug"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Slug *
                </label>
                <input
                  id="col-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="formula-1"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="col-prefix"
                    className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                  >
                    Prefijo SKU (máx 5) *
                  </label>
                  <input
                    id="col-prefix"
                    type="text"
                    maxLength={5}
                    value={skuPrefix}
                    onChange={(e) =>
                      setSkuPrefix(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                      )
                    }
                    placeholder="F1"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary uppercase tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="col-order"
                    className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                  >
                    Orden
                  </label>
                  <input
                    id="col-order"
                    type="number"
                    min="0"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                  />
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs text-status-agotado-text bg-status-agotado-bg border border-status-agotado/40 rounded-xl px-3 py-2"
                >
                  {formError}
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl bg-bg-surface border border-border-subtle text-xs text-text-secondary hover:text-text-primary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-5 rounded-xl bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Prevención al Eliminar */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar acción sobre colección"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overscroll-none touch-none"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-bg-primary border border-border-subtle rounded-2xl p-5 space-y-4 shadow-2xl touch-auto"
          >
            {(productCountMap.get(deleteTarget.id) ?? 0) > 0 ? (
              <>
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-accent-sand shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-display font-bold text-sm uppercase text-text-primary">
                      Colección con prendas asociadas
                    </h3>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      <strong>{deleteTarget.name}</strong> tiene{' '}
                      <strong>
                        {productCountMap.get(deleteTarget.id)} prendas
                      </strong>{' '}
                      vinculadas. Para no romper el historial del catálogo, te
                      recomendamos ocultarla en lugar de borrarla.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-bg-surface border border-border-subtle text-xs text-text-secondary"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleHideInsteadOfDelete}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-accent-sand text-accent-ink font-display font-bold uppercase text-xs"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Ocultar colección</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-sm uppercase text-text-primary">
                    ¿Eliminar "{deleteTarget.name}"?
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Esta colección no tiene prendas asociadas. Esta acción no se
                    puede deshacer.
                  </p>
                </div>

                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-bg-surface border border-border-subtle text-xs text-text-secondary"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="min-h-[38px] px-4 rounded-xl bg-status-agotado text-text-primary font-display font-bold uppercase text-xs"
                  >
                    Eliminar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
