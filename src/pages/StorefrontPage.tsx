import { WifiOff } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CartDrawer } from '../components/cart/CartDrawer';
import { ProductDetailModal } from '../components/product/ProductDetailModal';
import { SizeGuideModal } from '../components/product/SizeGuideModal';
import { AnnouncementBar } from '../components/storefront/AnnouncementBar';
import { ExtendedArchiveCard } from '../components/storefront/ExtendedArchiveCard';
import { FilterBar } from '../components/storefront/FilterBar';
import { Footer } from '../components/storefront/Footer';
import { Header } from '../components/storefront/Header';
import { ModalityTabs } from '../components/storefront/ModalityTabs';
import { ProductGrid } from '../components/storefront/ProductGrid';
import { RecentlyViewedStrip } from '../components/storefront/RecentlyViewedStrip';
import { TrustAndFaqSection } from '../components/storefront/TrustAndFaqSection';
import { FloatingDock } from '../components/ui/FloatingDock';
import { Toast } from '../components/ui/Toast';
import { useCart } from '../context/CartContext';
import { useRecentlyViewed } from '../hooks/useRecentlyViewed';
import { captureUtmParams } from '../services/analyticsService';
import {
  getActiveCollections,
  getActiveProducts,
  getStoreConfig,
  isProductSoldOut,
} from '../services/catalogService';
import {
  SIZE_KEYS,
  type CatalogSortBy,
  type Collection,
  type Modality,
  type Product,
  type SizeKey,
  type StoreConfig,
} from '../types';

export function StorefrontPage() {
  const { totalUnits, payToday, isCartOpen, openCart, syncWithCatalog } =
    useCart();
  const { recentIds, recordProductView } = useRecentlyViewed();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeModality, setActiveModality] = useState<Modality>('inmediata');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | 'all'>('all');
  const [selectedSize, setSelectedSize] = useState<SizeKey | 'all'>('all');
  const [sortBy, setSortBy] = useState<CatalogSortBy>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const [selectedProduct, setSelectedProduct] = useState<{
    product: Product;
    forcePreorder: boolean;
  } | null>(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    showCartAction: boolean;
  } | null>(null);
  const deepLinkHandledRef = useRef(false);
  const lastFetchAtRef = useRef<number>(0);

  const loadCatalog = useCallback(async (isInitial = false) => {
    lastFetchAtRef.current = Date.now();
    try {
      const [cols, prods, cfg] = await Promise.all([
        getActiveCollections(),
        getActiveProducts(),
        getStoreConfig(),
      ]);
      setCollections(cols);
      setProducts(prods);
      syncWithCatalog(prods);
      setStoreConfig(cfg);
      setLoadError(null);

      if (isInitial && !deepLinkHandledRef.current) {
        deepLinkHandledRef.current = true;
        const params = new URLSearchParams(window.location.search);
        const targetSku = params.get('producto')?.trim().toLowerCase();
        if (targetSku) {
          const match = prods.find(
            (p) => p.sku.trim().toLowerCase() === targetSku
          );
          if (match) {
            setActiveModality(match.modality);
            setSelectedProduct({
              product: match,
              forcePreorder: isProductSoldOut(match),
            });
          }
        }
      }
    } catch {
      setLoadError(
        'No pudimos conectar con el catálogo. Verifica tu conexión e intenta de nuevo.'
      );
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [syncWithCatalog]);

  useEffect(() => {
    captureUtmParams();
    void loadCatalog(true);

    const handleFocusRefresh = () => {
      if (Date.now() - lastFetchAtRef.current < 30_000) return;
      void loadCatalog(false);
    };

    const handleStorageRefresh = () => {
      void loadCatalog(false);
    };

    window.addEventListener('focus', handleFocusRefresh);
    window.addEventListener('storage', handleStorageRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      window.removeEventListener('storage', handleStorageRefresh);
    };
  }, [loadCatalog]);

  const campaignCollectionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const col of collections) {
      const hasCampaignFlag =
        (col as Collection & { is_campaign?: boolean }).is_campaign === true;
      if (hasCampaignFlag) {
        ids.add(col.id);
      }
    }
    if (storeConfig?.campaign_mode && storeConfig.featured_collection_id) {
      ids.add(storeConfig.featured_collection_id);
    }
    return ids;
  }, [collections, storeConfig]);

  const orderedCollections = useMemo(() => {
    return [...collections].sort((a, b) => {
      const aCamp = campaignCollectionIds.has(a.id) ? 0 : 1;
      const bCamp = campaignCollectionIds.has(b.id) ? 0 : 1;
      if (aCamp !== bCamp) return aCamp - bCamp;
      return a.display_order - b.display_order;
    });
  }, [collections, campaignCollectionIds]);

  const modalityProducts = useMemo(
    () => products.filter((p) => p.modality === activeModality),
    [products, activeModality]
  );

  const visibleCollections = useMemo(() => {
    const activeIds = new Set(modalityProducts.map((p) => p.collection_id));
    return orderedCollections.filter((col) => activeIds.has(col.id));
  }, [orderedCollections, modalityProducts]);

  useEffect(() => {
    if (loading) return;
    if (
      selectedCollectionId !== 'all' &&
      !visibleCollections.some((col) => col.id === selectedCollectionId)
    ) {
      setSelectedCollectionId('all');
    }
  }, [loading, selectedCollectionId, visibleCollections]);

  const inmediataCount = useMemo(
    () =>
      products.filter(
        (p) => p.modality === 'inmediata' && !isProductSoldOut(p)
      ).length,
    [products]
  );

  const bajoPedidoCount = useMemo(
    () => products.filter((p) => p.modality === 'bajo_pedido').length,
    [products]
  );

  const availableSizes = useMemo(() => {
    const activeSet = new Set<SizeKey>(['M', 'L']);
    for (const prod of modalityProducts) {
      for (const size of prod.enabled_sizes) {
        if (size === 'S' || size === 'XL') {
          activeSet.add(size);
        }
      }
    }
    return SIZE_KEYS.filter((s) => activeSet.has(s));
  }, [modalityProducts]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    const filtered = modalityProducts.filter((product) => {
      if (
        selectedCollectionId !== 'all' &&
        product.collection_id !== selectedCollectionId
      ) {
        return false;
      }

      if (selectedSize !== 'all') {
        if (!product.enabled_sizes.includes(selectedSize)) return false;
      }

      if (q.length > 0) {
        const matchesName = product.name.toLowerCase().includes(q);
        const matchesSku = product.sku.toLowerCase().includes(q);
        if (!matchesName && !matchesSku) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const aSold = isProductSoldOut(a) ? 1 : 0;
      const bSold = isProductSoldOut(b) ? 1 : 0;
      if (aSold !== bSold) return aSold - bSold;

      if (sortBy === 'price_asc') {
        const diff = a.price_bcv - b.price_bcv;
        if (diff !== 0) return diff;
      } else if (sortBy === 'price_desc') {
        const diff = b.price_bcv - a.price_bcv;
        if (diff !== 0) return diff;
      } else {
        const aCamp = campaignCollectionIds.has(a.collection_id) ? 0 : 1;
        const bCamp = campaignCollectionIds.has(b.collection_id) ? 0 : 1;
        if (aCamp !== bCamp) return aCamp - bCamp;
      }

      const aTime = Date.parse(a.created_at);
      const bTime = Date.parse(b.created_at);
      const safeATime = Number.isFinite(aTime) ? aTime : 0;
      const safeBTime = Number.isFinite(bTime) ? bTime : 0;
      if (safeBTime !== safeATime) return safeBTime - safeATime;

      return b.id.localeCompare(a.id);
    });
  }, [
    modalityProducts,
    selectedCollectionId,
    selectedSize,
    debouncedSearchQuery,
    campaignCollectionIds,
    sortBy,
  ]);

  const handleClearFilters = useCallback(() => {
    setSelectedCollectionId('all');
    setSelectedSize('all');
    setSearchQuery('');
    setDebouncedSearchQuery('');
  }, []);

  const handleSelectProduct = useCallback(
    (product: Product, forcePreorder = false) => {
      setSelectedProduct({ product, forcePreorder });
    },
    []
  );

  const handleCloseProductDetail = useCallback(() => {
    setSelectedProduct(null);
    const params = new URLSearchParams(window.location.search);
    if (params.has('producto')) {
      params.delete('producto');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${
        nextSearch ? `?${nextSearch}` : ''
      }${window.location.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, []);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenQualityModal = useCallback(() => {
    setSizeGuideOpen(true);
  }, []);

  const handleCloseSizeGuide = useCallback(() => {
    setSizeGuideOpen(false);
  }, []);

  const handleModalityChange = useCallback((mod: Modality) => {
    setActiveModality(mod);
    setSelectedSize('all');
  }, []);

  const handleAddedToCart = useCallback((msg: string) => {
    setToast({ message: msg, showCartAction: true });
  }, []);

  const handleShareCopied = useCallback((msg: string) => {
    setToast({ message: msg, showCartAction: false });
  }, []);

  const handleDismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const isDockHidden =
    isCartOpen || Boolean(selectedProduct) || sizeGuideOpen;

  return (
    <div className="relative z-10 min-h-screen bg-transparent text-text-primary flex flex-col pb-24">
      <AnnouncementBar storeConfig={storeConfig} />

      <Header
        cartCount={totalUnits}
        onOpenQualityModal={handleOpenQualityModal}
        onOpenCart={openCart}
        onLogoClick={handleClearFilters}
      />

      {/* Encabezado editorial superior sólido semitransparente */}
      <section className="border-b border-border-subtle/70 bg-[#0A0A0A]/85">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-3 sm:py-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h1 className="font-display font-extrabold text-lg sm:text-xl uppercase tracking-tight text-text-primary">
                Catálogo Oficial
              </h1>
              <p className="text-xs text-text-secondary">
                Algodón peruano 20.1 • Corte clásico • Ciudad Bolívar
              </p>
            </div>
            <span className="text-[11px] font-medium text-text-secondary tabular-nums-data shrink-0">
              {loading
                ? '...'
                : loadError && products.length === 0
                  ? 'Sin conexión'
                  : `${filteredProducts.length} ${
                      filteredProducts.length === 1 ? 'modelo' : 'modelos'
                    }`}
            </span>
          </div>

          <ModalityTabs
            activeModality={activeModality}
            onChange={handleModalityChange}
            inmediataCount={inmediataCount}
            bajoPedidoCount={bajoPedidoCount}
          />

          <FilterBar
            collections={visibleCollections}
            selectedCollectionId={selectedCollectionId}
            onSelectCollection={setSelectedCollectionId}
            availableSizes={availableSizes}
            selectedSize={selectedSize}
            onSelectSize={setSelectedSize}
            sortBy={sortBy}
            onSortChange={setSortBy}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
        </div>
      </section>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-8">
        {loadError && products.length === 0 && !loading ? (
          <div className="rounded-2xl bg-[#141414]/90 border border-[#262626] p-8 text-center space-y-4 max-w-md mx-auto">
            <WifiOff className="w-9 h-9 text-accent-sand mx-auto" />
            <div className="space-y-1.5">
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-text-primary">
                Error de conexión
              </h2>
              <p className="text-xs text-text-secondary leading-relaxed">
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setLoading(true);
                void loadCatalog(true);
              }}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-95 transition-transform duration-150"
            >
              Reintentar conexión
            </button>
          </div>
        ) : (
          <ProductGrid
            products={filteredProducts}
            loading={loading}
            modality={activeModality}
            storeConfig={storeConfig}
            onSelectProduct={handleSelectProduct}
            onClearFilters={handleClearFilters}
          />
        )}

        {!loading && (
          <RecentlyViewedStrip
            recentIds={recentIds}
            products={products}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {activeModality === 'bajo_pedido' && !loading && (
          <ExtendedArchiveCard storeConfig={storeConfig} />
        )}

        <TrustAndFaqSection
          reviews={storeConfig?.customer_reviews}
          onOpenSizeGuide={handleOpenQualityModal}
        />
      </main>

      <Footer storeConfig={storeConfig} />

      <ProductDetailModal
        product={selectedProduct?.product ?? null}
        forcePreorder={selectedProduct?.forcePreorder ?? false}
        whatsappNumber={storeConfig?.whatsapp_number ?? ''}
        collections={collections}
        onClose={handleCloseProductDetail}
        onOpenSizeGuide={handleOpenQualityModal}
        onAddedToCart={handleAddedToCart}
        onShareCopied={handleShareCopied}
        onRecordView={recordProductView}
      />

      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={handleCloseSizeGuide}
        sizeGuide={storeConfig?.size_guide}
      />

      <CartDrawer storeConfig={storeConfig} />

      <FloatingDock
        totalItems={totalUnits}
        payToday={payToday}
        isHidden={isDockHidden}
        onScrollTop={handleScrollTop}
        onOpenQualityModal={handleOpenQualityModal}
        onOpenCart={openCart}
      />

      <Toast
        message={toast?.message ?? null}
        actionLabel={toast?.showCartAction ? 'Ver carrito' : undefined}
        onAction={toast?.showCartAction ? openCart : undefined}
        onDismiss={handleDismissToast}
      />
    </div>
  );
}
