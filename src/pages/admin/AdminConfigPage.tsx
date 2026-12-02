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
import { useEffect, useState, type FormEvent } from 'react';
import { AnnouncementBar } from '../../components/storefront/AnnouncementBar';
import { AdminQuickSecurityCard } from '../../components/admin/AdminQuickSecurityCard';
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

const DEFAULT_GUIDE: SizeGuide = {
  S: { width_cm: 48, length_cm: 68 },
  M: { width_cm: 51, length_cm: 71 },
  L: { width_cm: 54, length_cm: 74 },
  XL: { width_cm: 57, length_cm: 77 },
};

export function AdminConfigPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
        setCollections(cols);
        setWhatsappNumber(cfg.whatsapp_number ?? '');
        setGooglePhotosUrl(cfg.google_photos_url ?? '');
        setCampaignMode(Boolean(cfg.campaign_mode));
        setBannerText(cfg.banner_text ?? '');
        setFeaturedCollectionId(cfg.featured_collection_id ?? '');
        const validMethods = DELIVERY_METHODS.filter((m) =>
          cfg.enabled_delivery_methods?.includes(m)
        );
        setEnabledDeliveryMethods(
          validMethods.length > 0 ? validMethods : ['Retiro en Ciudad Bolívar']
        );
        setCustomerReviews(
          Array.isArray(cfg.customer_reviews) && cfg.customer_reviews.length > 0
            ? cfg.customer_reviews
            : MOCK_STORE_CONFIG.customer_reviews
        );
        setSizeGuide(cfg.size_guide ?? DEFAULT_GUIDE);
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
    setCustomerReviews((prev) => [
      ...prev,
      {
        id: `rev-${Date.now()}`,
        text: '',
        author: 'Cliente Verificado',
        channel: 'WhatsApp · Ciudad Bolívar',
      },
    ]);
  };

  const handleUpdateReview = (
    id: string,
    field: 'text' | 'author' | 'channel',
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
    setErrorMsg(null);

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
        google_photos_url: googlePhotosUrl.trim(),
        campaign_mode: campaignMode,
        banner_text: bannerText.trim(),
        featured_collection_id: featuredCollectionId || null,
        enabled_delivery_methods: enabledDeliveryMethods,
        customer_reviews: sanitizedReviews,
        size_guide: sizeGuide,
      });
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
        <div className="h-52 rounded-xl bg-bg-surface border border-border-subtle animate-pulse" />
        <div className="h-52 rounded-xl bg-bg-surface border border-border-subtle animate-pulse" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
            Configuración Global
          </h1>
          <p className="text-xs text-text-secondary">
            Canales de venta, tasa BCV opcional, campaña y guía de tallas
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all duration-200"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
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

      {/* Tarjeta 1: Canales y Precios */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <MessageCircle className="w-4 h-4 text-accent-sand" />
          <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
            Canales y Precios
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
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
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
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
            />
          </div>
        </div>
      </section>

      {/* Tarjeta 2: Modo Campaña */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4">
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
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-display font-bold uppercase tracking-wider transition-colors ${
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
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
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
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary focus:outline-none focus:border-accent-sand/60"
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

      {/* Tarjeta 3: Editor de Guía de Tallas */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4">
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
                <th className="py-2.5 px-4">Talla</th>
                <th className="py-2.5 px-4">Ancho de pecho (cm)</th>
                <th className="py-2.5 px-4">Largo total (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {SIZE_KEYS.map((sz) => (
                <tr key={sz}>
                  <td className="py-2.5 px-4 font-display font-bold text-sm text-accent-sand">
                    {sz}
                  </td>
                  <td className="py-2 px-4">
                    <input
                      type="number"
                      min="1"
                      aria-label={`Ancho de pecho talla ${sz}`}
                      value={sizeGuide[sz]?.width_cm ?? DEFAULT_GUIDE[sz].width_cm}
                      onChange={(e) =>
                        handleSizeMeasureChange(sz, 'width_cm', e.target.value)
                      }
                      className="w-24 min-h-[40px] px-2.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                    />
                  </td>
                  <td className="py-2 px-4">
                    <input
                      type="number"
                      min="1"
                      aria-label={`Largo total talla ${sz}`}
                      value={
                        sizeGuide[sz]?.length_cm ?? DEFAULT_GUIDE[sz].length_cm
                      }
                      onChange={(e) =>
                        handleSizeMeasureChange(sz, 'length_cm', e.target.value)
                      }
                      className="w-24 min-h-[40px] px-2.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary tabular-nums-data focus:outline-none focus:border-accent-sand/60"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tarjeta 4: Modalidades de Entrega en Carrito */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-accent-sand" />
            <h2 className="font-display font-extrabold text-sm uppercase tracking-wider text-text-primary">
              Modalidades de Entrega en Carrito
            </h2>
          </div>
          <span className="text-[11px] text-text-secondary tabular-nums-data">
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
                className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors active:scale-95 ${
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

      {/* Tarjeta 5: Reseñas Verificadas en Tienda */}
      <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-6 space-y-4">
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
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-bg-primary border border-border-subtle text-xs font-display font-bold text-accent-sand hover:border-[#D8C7B2]/40 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar reseña ({customerReviews.length}/6)</span>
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
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-text-secondary hover:text-status-agotado-text active:scale-95 transition-transform"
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
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60"
                />
                <input
                  type="text"
                  value={review.channel}
                  onChange={(e) =>
                    handleUpdateReview(review.id, 'channel', e.target.value)
                  }
                  placeholder="WhatsApp · Ciudad Bolívar"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent-sand/60"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <AdminQuickSecurityCard />

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </form>
  );
}
