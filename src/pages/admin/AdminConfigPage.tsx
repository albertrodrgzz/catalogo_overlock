import {
  Check,
  ExternalLink,
  Megaphone,
  MessageCircle,
  MessageSquareQuote,
  Plus,
  Ruler,
  Save,
  Trash2,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AdminQuickSecurityCard } from '../../components/admin/AdminQuickSecurityCard';
import { AnnouncementBar } from '../../components/storefront/AnnouncementBar';
import { Toast } from '../../components/ui/Toast';
import { MOCK_STORE_CONFIG } from '../../data/mockData';
import {
  getAllCollections,
  getStoreConfig,
  updateStoreConfig,
} from '../../services/catalogService';
import {
  DELIVERY_METHODS,
  SIZE_KEYS,
  type Collection,
  type CustomerReview,
  type DeliveryMethod,
  type SizeGuide,
  type SizeKey,
  type StoreConfig,
} from '../../types';

type ConfigTab = 'tienda' | 'entregas_resenas' | 'tallas_seguridad';

const CONFIG_TABS: Array<{ id: ConfigTab; label: string }> = [
  { id: 'tienda', label: 'Tienda' },
  { id: 'entregas_resenas', label: 'Entregas y Reseñas' },
  { id: 'tallas_seguridad', label: 'Tallas y Seguridad' },
];

const DEFAULT_GUIDE: SizeGuide = {
  S: { width_cm: 48, length_cm: 68 },
  M: { width_cm: 51, length_cm: 71 },
  L: { width_cm: 54, length_cm: 74 },
  XL: { width_cm: 57, length_cm: 77 },
};

interface ConfigSnapshotInput {
  whatsappNumber: string;
  googlePhotosUrl: string;
  campaignMode: boolean;
  bannerText: string;
  featuredCollectionId: string;
  enabledDeliveryMethods: DeliveryMethod[];
  customerReviews: CustomerReview[];
  sizeGuide: SizeGuide;
}

function buildConfigSnapshot(input: ConfigSnapshotInput): string {
  return JSON.stringify(input);
}

export function AdminConfigPage() {
  const [activeTab, setActiveTab] = useState<ConfigTab>('tienda');
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);

  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [googlePhotosUrl, setGooglePhotosUrl] = useState('');
  const [campaignMode, setCampaignMode] = useState(false);
  const [bannerText, setBannerText] = useState('');
  const [featuredCollectionId, setFeaturedCollectionId] = useState<string>('');
  const [enabledDeliveryMethods, setEnabledDeliveryMethods] = useState<
    DeliveryMethod[]
  >(['Retiro en Ciudad Bolívar']);
  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);
  const [customerReviews, setCustomerReviews] = useState<CustomerReview[]>(
    MOCK_STORE_CONFIG.customer_reviews
  );
  const [sizeGuide, setSizeGuide] = useState<SizeGuide>(DEFAULT_GUIDE);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getStoreConfig(), getAllCollections()])
      .then(([cfg, cols]) => {
        if (cancelled) return;
        const nextPhone = cfg.whatsapp_number ?? '';
        const nextPhotos = cfg.google_photos_url ?? '';
        const nextCampaign = Boolean(cfg.campaign_mode);
        const nextBanner = cfg.banner_text ?? '';
        const nextFeatured = cfg.featured_collection_id ?? '';
        const validMethods = DELIVERY_METHODS.filter((m) =>
          cfg.enabled_delivery_methods?.includes(m)
        );
        const nextMethods: DeliveryMethod[] =
          validMethods.length > 0 ? validMethods : ['Retiro en Ciudad Bolívar'];
        const nextReviews =
          Array.isArray(cfg.customer_reviews) && cfg.customer_reviews.length > 0
            ? cfg.customer_reviews
            : MOCK_STORE_CONFIG.customer_reviews;
        const nextGuide = cfg.size_guide ?? DEFAULT_GUIDE;

        setCollections(cols);
        setWhatsappNumber(nextPhone);
        setGooglePhotosUrl(nextPhotos);
        setCampaignMode(nextCampaign);
        setBannerText(nextBanner);
        setFeaturedCollectionId(nextFeatured);
        setEnabledDeliveryMethods(nextMethods);
        setCustomerReviews(nextReviews);
        setSizeGuide(nextGuide);

        setSavedSnapshot(
          buildConfigSnapshot({
            whatsappNumber: nextPhone,
            googlePhotosUrl: nextPhotos,
            campaignMode: nextCampaign,
            bannerText: nextBanner,
            featuredCollectionId: nextFeatured,
            enabledDeliveryMethods: nextMethods,
            customerReviews: nextReviews,
            sizeGuide: nextGuide,
          })
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la configuración.'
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

  const currentSnapshot = useMemo(
    () =>
      buildConfigSnapshot({
        whatsappNumber,
        googlePhotosUrl,
        campaignMode,
        bannerText,
        featuredCollectionId,
        enabledDeliveryMethods,
        customerReviews,
        sizeGuide,
      }),
    [
      whatsappNumber,
      googlePhotosUrl,
      campaignMode,
      bannerText,
      featuredCollectionId,
      enabledDeliveryMethods,
      customerReviews,
      sizeGuide,
    ]
  );

  const isDirty = Boolean(savedSnapshot && currentSnapshot !== savedSnapshot);

  const cleanPhone = whatsappNumber.replace(/\D/g, '');

  const previewConfig: StoreConfig = {
    id: 1,
    whatsapp_number: cleanPhone,
    google_photos_url: googlePhotosUrl,
    campaign_mode: campaignMode,
    banner_text: bannerText,
    featured_collection_id: featuredCollectionId || null,
    enabled_delivery_methods: enabledDeliveryMethods,
    customer_reviews: customerReviews,
    size_guide: sizeGuide,
    updated_at: new Date().toISOString(),
  };

  const handleAddReview = () => {
    if (customerReviews.length >= 6) return;
    const newId = `rev-${Date.now()}`;
    setCustomerReviews((prev) => [
      ...prev,
      {
        id: newId,
        text: '',
        author: 'Cliente Verificado',
        channel: 'WhatsApp · Ciudad Bolívar',
      },
    ]);
  };

  const handleUpdateReview = (
    id: string,
    field: keyof CustomerReview,
    value: string
  ) => {
    setCustomerReviews((prev) =>
      prev.map((rev) => (rev.id === id ? { ...rev, [field]: value } : rev))
    );
  };

  const handleRemoveReview = (id: string) => {
    setCustomerReviews((prev) => prev.filter((rev) => rev.id !== id));
  };

  const handleToggleDeliveryMethod = (method: DeliveryMethod) => {
    const isEnabled = enabledDeliveryMethods.includes(method);
    if (isEnabled) {
      if (enabledDeliveryMethods.length <= 1) {
        setDeliveryNotice('Debe haber al menos una modalidad de entrega activa');
        return;
      }
      setDeliveryNotice(null);
      setEnabledDeliveryMethods((prev) => prev.filter((m) => m !== method));
    } else {
      setDeliveryNotice(null);
      setEnabledDeliveryMethods((prev) =>
        DELIVERY_METHODS.filter((m) => m === method || prev.includes(m))
      );
    }
  };

  const handleSizeMeasureChange = (
    size: SizeKey,
    field: 'width_cm' | 'length_cm',
    rawValue: string
  ) => {
    const parsed = Math.max(0, Math.floor(Number(rawValue || 0)));
    setSizeGuide((prev) => ({
      ...prev,
      [size]: {
        ...prev[size],
        [field]: parsed,
      },
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isDirty || saving) return;
    setErrorMsg(null);

    const trimmedPhotos = googlePhotosUrl.trim();
    const trimmedBanner = bannerText.trim();
    const sanitizedReviews = customerReviews
      .map((rev) => ({
        ...rev,
        text: rev.text.trim(),
        author: rev.author.trim() || 'Cliente Verificado',
        channel: rev.channel.trim() || 'WhatsApp',
      }))
      .filter((rev) => rev.text.length > 0);

    setSaving(true);
    try {
      await updateStoreConfig({
        whatsapp_number: cleanPhone,
        google_photos_url: trimmedPhotos,
        campaign_mode: campaignMode,
        banner_text: trimmedBanner,
        featured_collection_id: featuredCollectionId || null,
        enabled_delivery_methods: enabledDeliveryMethods,
        customer_reviews: sanitizedReviews,
        size_guide: sizeGuide,
      });

      setWhatsappNumber(cleanPhone);
      setGooglePhotosUrl(trimmedPhotos);
      setBannerText(trimmedBanner);
      setCustomerReviews(sanitizedReviews);
      setSavedSnapshot(
        buildConfigSnapshot({
          whatsappNumber: cleanPhone,
          googlePhotosUrl: trimmedPhotos,
          campaignMode,
          bannerText: trimmedBanner,
          featuredCollectionId,
          enabledDeliveryMethods,
          customerReviews: sanitizedReviews,
          sizeGuide,
        })
      );
      setToastMsg('Configuración guardada y aplicada en tienda');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la configuración.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-52 rounded-xl bg-bg-surface animate-pulse" />
        <div className="h-12 rounded-2xl bg-bg-surface border border-border-subtle animate-pulse" />
        <div className="h-52 rounded-2xl bg-bg-surface border border-border-subtle animate-pulse" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-5 ${isDirty ? 'pb-24 md:pb-20' : 'pb-6'}`}
    >
      <div>
        <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
          Configuración Global
        </h1>
        <p className="text-xs text-text-secondary">
          Tienda, entregas, reseñas, guía de tallas y bloqueo offline
        </p>
      </div>

      {/* Barra segmentada fija de 3 pestañas — cero scroll horizontal */}
      <div
        role="tablist"
        aria-label="Secciones de configuración"
        className="grid grid-cols-3 w-full p-1 rounded-2xl bg-[#141414] border border-[#262626] gap-1"
      >
        {CONFIG_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-1.5 rounded-xl font-display font-bold text-[10.5px] sm:text-xs uppercase tracking-wide leading-tight flex items-center justify-center text-center transition-[transform,opacity] duration-150 active:scale-[0.98] ${
                active
                  ? 'bg-accent-sand text-accent-ink'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text"
        >
          {errorMsg}
        </div>
      )}

      {/* Pestaña 1: Tienda */}
      {activeTab === 'tienda' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
              <MessageCircle className="w-4 h-4 text-accent-sand" />
              <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
                Canales y Catálogo
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="cfg-whatsapp"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Número de WhatsApp (sin +)
                </label>
                <input
                  id="cfg-whatsapp"
                  type="text"
                  inputMode="numeric"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="584120000000"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                />
                {cleanPhone && (
                  <a
                    href={`https://wa.me/${cleanPhone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-accent-sand hover:underline"
                  >
                    <span>Vista previa: wa.me/{cleanPhone}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cfg-photos"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Enlace de Archivo Extendido (Google Fotos)
                </label>
                <input
                  id="cfg-photos"
                  type="url"
                  value={googlePhotosUrl}
                  onChange={(e) => setGooglePhotosUrl(e.target.value)}
                  placeholder="https://photos.google.com/..."
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-accent-sand" />
                <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
                  Modo Campaña
                </h2>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={campaignMode}
                onClick={() => setCampaignMode((v) => !v)}
                className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-display font-bold uppercase tracking-wider transition-colors duration-150 ${
                  campaignMode
                    ? 'bg-accent-sand border-accent-sand text-accent-ink'
                    : 'bg-bg-primary border-border-subtle text-text-secondary'
                }`}
              >
                {campaignMode && <Check className="w-3.5 h-3.5" />}
                <span>{campaignMode ? 'Campaña Activa' : 'Inactiva'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="cfg-banner"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Texto del Banner Superior
                </label>
                <input
                  id="cfg-banner"
                  type="text"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  placeholder="PREVENTA F1 ABIERTA • RESERVA CON 50%"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cfg-featured"
                  className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
                >
                  Colección Destacada (Opcional)
                </label>
                <select
                  id="cfg-featured"
                  value={featuredCollectionId}
                  onChange={(e) => setFeaturedCollectionId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
                >
                  <option value="">Ninguna</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Vista previa en vivo del AnnouncementBar */}
            <div className="space-y-1.5 pt-1">
              <span className="block text-[10px] font-display font-bold uppercase tracking-wider text-text-secondary">
                Vista previa del AnnouncementBar
              </span>
              <div className="rounded-lg overflow-hidden border border-border-subtle bg-bg-primary">
                {campaignMode && bannerText.trim() ? (
                  <AnnouncementBar storeConfig={previewConfig} />
                ) : (
                  <p className="py-2.5 px-3 text-center text-[11px] text-text-secondary">
                    Banner oculto (activa el Modo Campaña y escribe un texto para
                    mostrarlo).
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Pestaña 2: Entregas y Reseñas */}
      {activeTab === 'entregas_resenas' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-accent-sand" />
                <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
                  Modalidades de Entrega en Carrito
                </h2>
              </div>
              <span className="text-[11px] text-text-secondary tabular-nums-data shrink-0">
                {enabledDeliveryMethods.length} de {DELIVERY_METHODS.length} activas
              </span>
            </div>

            <p className="text-xs text-text-secondary">
              Selecciona qué métodos de entrega verá el cliente al finalizar su
              pedido en el carrito.
            </p>

            <div className="flex flex-wrap gap-2">
              {DELIVERY_METHODS.map((method) => {
                const active = enabledDeliveryMethods.includes(method);
                return (
                  <button
                    key={method}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => handleToggleDeliveryMethod(method)}
                    className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-[transform,opacity] duration-150 active:scale-95 ${
                      active
                        ? 'bg-accent-sand border-accent-sand text-accent-ink font-display font-bold'
                        : 'bg-bg-primary border-border-subtle text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{method}</span>
                  </button>
                );
              })}
            </div>

            {deliveryNotice && (
              <p role="alert" className="text-xs text-accent-sand">
                {deliveryNotice}
              </p>
            )}
          </section>

          <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="w-4 h-4 text-accent-sand" />
                <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
                  Reseñas Verificadas en Tienda
                </h2>
              </div>
              <button
                type="button"
                disabled={customerReviews.length >= 6}
                onClick={handleAddReview}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-bg-primary border border-border-subtle text-xs font-display font-bold text-accent-sand hover:border-[#D8C7B2]/40 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform duration-150 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar ({customerReviews.length}/6)</span>
              </button>
            </div>

            <div className="space-y-3">
              {customerReviews.map((review, idx) => (
                <div
                  key={review.id}
                  className="p-3.5 rounded-xl bg-bg-primary border border-border-subtle space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                      Reseña #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveReview(review.id)}
                      aria-label={`Eliminar reseña ${idx + 1}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-text-secondary hover:text-status-agotado-text active:scale-95 transition-transform duration-150"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    value={review.text}
                    onChange={(e) =>
                      handleUpdateReview(review.id, 'text', e.target.value)
                    }
                    placeholder="Mensaje real del cliente..."
                    className="w-full px-3 py-2 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60 resize-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={review.author}
                      onChange={(e) =>
                        handleUpdateReview(review.id, 'author', e.target.value)
                      }
                      placeholder="Cliente Verificado o @usuario"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60"
                    />
                    <input
                      type="text"
                      value={review.channel}
                      onChange={(e) =>
                        handleUpdateReview(review.id, 'channel', e.target.value)
                      }
                      placeholder="WhatsApp · Ciudad Bolívar"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Pestaña 3: Tallas y Seguridad */}
      {activeTab === 'tallas_seguridad' && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
              <Ruler className="w-4 h-4 text-accent-sand" />
              <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
                Editor de Guía de Tallas (cm)
              </h2>
            </div>

            <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-primary">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-bg-elevated text-[11px] font-display font-bold uppercase tracking-wider text-text-secondary">
                    <th className="py-2.5 px-3 sm:px-4">Talla</th>
                    <th className="py-2.5 px-3 sm:px-4">Ancho pecho (cm)</th>
                    <th className="py-2.5 px-3 sm:px-4">Largo total (cm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {SIZE_KEYS.map((sz) => (
                    <tr key={sz}>
                      <td className="py-2.5 px-3 sm:px-4 font-display font-bold text-sm text-accent-sand">
                        {sz}
                      </td>
                      <td className="py-2 px-3 sm:px-4">
                        <input
                          type="number"
                          min="1"
                          aria-label={`Ancho de pecho talla ${sz}`}
                          value={
                            sizeGuide[sz]?.width_cm ?? DEFAULT_GUIDE[sz].width_cm
                          }
                          onChange={(e) =>
                            handleSizeMeasureChange(
                              sz,
                              'width_cm',
                              e.target.value
                            )
                          }
                          className="w-20 sm:w-24 min-h-[40px] px-2.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                        />
                      </td>
                      <td className="py-2 px-3 sm:px-4">
                        <input
                          type="number"
                          min="1"
                          aria-label={`Largo total talla ${sz}`}
                          value={
                            sizeGuide[sz]?.length_cm ??
                            DEFAULT_GUIDE[sz].length_cm
                          }
                          onChange={(e) =>
                            handleSizeMeasureChange(
                              sz,
                              'length_cm',
                              e.target.value
                            )
                          }
                          className="w-20 sm:w-24 min-h-[40px] px-2.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <AdminQuickSecurityCard />
        </div>
      )}

      {/* Barra flotante inferior de Guardar — visible solo con cambios pendientes (isDirty) */}
      {isDirty && (
        <div
          role="region"
          aria-label="Guardar cambios pendientes"
          className="fixed bottom-[68px] md:bottom-6 inset-x-4 md:left-auto md:right-6 z-30 md:min-w-[340px]"
        >
          <div className="rounded-2xl bg-[#181818] border border-accent-sand/45 p-2.5 pl-4 shadow-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-accent-sand shrink-0" />
              <span className="text-xs font-medium text-text-primary truncate">
                Cambios sin guardar
              </span>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-[transform,opacity] duration-150 shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
            </button>
          </div>
        </div>
      )}

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </form>
  );
}
