import {
  Activity,
  Compass,
  Eye,
  MessageCircle,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { getAnalyticsSummary } from '../../services/analyticsService';
import {
  SIZE_KEYS,
  type AnalyticsDashboardData,
  type AnalyticsDateRange,
  type AnalyticsTopItem,
} from '../../types';

const DATE_RANGES: Array<{ value: AnalyticsDateRange; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: 'all', label: 'Todo' },
];

type AnalyticsTab = 'views' | 'cart' | 'checkout' | 'traffic';

const ANALYTICS_TABS: Array<{ id: AnalyticsTab; label: string }> = [
  { id: 'views', label: 'Vistas' },
  { id: 'cart', label: 'Carrito' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'traffic', label: 'Tráfico' },
];

interface RankingCardProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  items: AnalyticsTopItem[];
  showSizeBreakdown?: boolean;
  unitLabel: string;
}

function RankingCard({
  title,
  subtitle,
  icon,
  items,
  showSizeBreakdown = false,
  unitLabel,
}: RankingCardProps) {
  return (
    <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display font-extrabold text-sm uppercase tracking-wide text-text-primary">
            {title}
          </h2>
          <p className="text-[11px] text-text-secondary">{subtitle}</p>
        </div>
        <div className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-accent-sand">
          {icon}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-secondary">
          Sin eventos registrados en este rango.
        </p>
      ) : (
        <ol className="space-y-2">
          {items.map((item, idx) => {
            const sizeEntries = SIZE_KEYS.filter(
              (sz) => (item.size_breakdown?.[sz] ?? 0) > 0
            );

            return (
              <li
                key={item.product_id}
                className="p-3 rounded-xl bg-bg-primary border border-border-subtle flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-bg-elevated text-accent-sand font-display font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums-data">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-display font-bold text-xs text-text-primary truncate">
                      {item.name}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-text-secondary tabular-nums-data">
                      {item.sku}
                    </p>

                    {showSizeBreakdown && sizeEntries.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {sizeEntries.map((sz) => (
                          <span
                            key={sz}
                            className="px-1.5 py-0.5 rounded-md bg-bg-surface border border-border-subtle text-[10px] font-medium text-text-secondary tabular-nums-data"
                          >
                            {sz}: {item.size_breakdown[sz]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-display font-extrabold text-sm text-accent-sand tabular-nums-data">
                    {item.total_count}
                  </span>
                  <p className="text-[10px] text-text-secondary">{unitLabel}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function AdminDashboardPage() {
  const [range, setRange] = useState<AnalyticsDateRange>('30d');
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('views');
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSelectRange = (nextRange: AnalyticsDateRange) => {
    if (nextRange === range) return;
    setLoading(true);
    setError(null);
    setRange(nextRange);
  };

  useEffect(() => {
    let cancelled = false;

    getAnalyticsSummary(range)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la analítica.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const activeRangeLabel =
    range === '7d' ? 'Últimos 7 días' : range === '30d' ? 'Últimos 30 días' : 'Histórico';

  return (
    <div className="space-y-5">
      {/* Cabecera compacta + selector rápido de rango en dos filas limpias en móvil */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
            Resumen y Demanda
          </h1>
          <p className="text-xs text-text-secondary">
            Inventario e intención real de compra
          </p>
        </div>

        <div
          role="group"
          aria-label="Rango de fechas"
          className="grid grid-cols-3 p-0.5 rounded-xl bg-[#141414] border border-[#262626] self-start sm:self-auto shrink-0"
        >
          {DATE_RANGES.map((opt) => {
            const active = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelectRange(opt.value)}
                className={`min-h-[34px] px-2.5 sm:px-3.5 rounded-lg text-[11px] font-display font-bold uppercase tracking-wider transition-[transform,opacity] duration-150 active:scale-[0.97] ${
                  active
                    ? 'bg-accent-sand text-accent-ink'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-status-agotado-bg border border-status-agotado/40 text-xs text-status-agotado-text">
          {error}
        </div>
      )}

      {/* Tarjetas KPI 2x2 (y 4 col en desktop) — sólidas 60 FPS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-1">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              Activas
            </span>
            <Package className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.totalActiveProducts ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary tabular-nums-data truncate">
            {loading ? 'Cargando…' : `${data?.bajoPedidoCount ?? 0} bajo pedido`}
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-1">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              En Stock
            </span>
            <span className="w-2 h-2 rounded-full bg-status-inmediata" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.inmediataInStockCount ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary truncate">
            Entrega inmediata
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-1">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              Agotadas
            </span>
            <span className="w-2 h-2 rounded-full bg-status-agotado" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.inmediataSoldOutCount ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary truncate">
            Sin stock inmediato
          </p>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141414] border border-[#262626] space-y-1">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider">
              Intención
            </span>
            <Activity className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.totalIntentionEvents ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary truncate">
            {activeRangeLabel}
          </p>
        </div>
      </div>

      {/* Barra segmentada fija para Rankings y Tráfico (cero scroll horizontal) */}
      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="Métricas de demanda"
          className="grid grid-cols-4 w-full p-1 rounded-2xl bg-[#141414] border border-[#262626] gap-1"
        >
          {ANALYTICS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-1.5 rounded-xl font-display font-bold text-[11px] uppercase tracking-wider transition-[transform,opacity] duration-150 active:scale-[0.98] ${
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

        {loading ? (
          <div className="h-64 rounded-2xl bg-[#141414] border border-[#262626] animate-pulse" />
        ) : (
          <>
            {activeTab === 'views' && (
              <RankingCard
                title="Top 5 Más Vistas"
                subtitle="Aperturas de detalle por sesión"
                icon={<Eye className="w-4 h-4" />}
                items={data?.topViews ?? []}
                unitLabel="vistas"
              />
            )}

            {activeTab === 'cart' && (
              <RankingCard
                title="Top 5 Carrito"
                subtitle="Agregadas con desglose por talla"
                icon={<ShoppingBag className="w-4 h-4" />}
                items={data?.topAddToCart ?? []}
                showSizeBreakdown
                unitLabel="agregados"
              />
            )}

            {activeTab === 'checkout' && (
              <RankingCard
                title="Top 5 Checkout WhatsApp"
                subtitle="Unidades enviadas a checkout"
                icon={<MessageCircle className="w-4 h-4" />}
                items={data?.topCheckout ?? []}
                showSizeBreakdown
                unitLabel="unidades"
              />
            )}

            {activeTab === 'traffic' && (
              <section className="rounded-2xl bg-[#141414] border border-[#262626] p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display font-extrabold text-sm uppercase tracking-wide text-text-primary">
                      Origen de Tráfico (UTMs)
                    </h2>
                    <p className="text-[11px] text-text-secondary">
                      Canales y campañas que generan vistas, carrito y pedidos por WhatsApp
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-primary border border-border-subtle text-accent-sand">
                    <Compass className="w-4 h-4" />
                  </div>
                </div>

                {(data?.trafficSources ?? []).length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-secondary">
                    Sin eventos registrados en este rango.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data!.trafficSources.map((src) => (
                      <div
                        key={`${src.source}::${src.campaign ?? ''}`}
                        className="p-3 rounded-xl bg-bg-primary border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-2">
                          <span className="font-display font-bold text-xs text-text-primary truncate">
                            {src.source}
                          </span>
                          {src.campaign && (
                            <span className="px-2 py-0.5 rounded-md bg-accent-sand/15 border border-accent-sand/30 text-accent-sand font-medium text-[10px] truncate">
                              {src.campaign}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums-data shrink-0">
                          <span className="px-2 py-0.5 rounded-md bg-bg-surface border border-border-subtle text-text-secondary">
                            Vistas: <strong className="text-text-primary">{src.views}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-bg-surface border border-border-subtle text-text-secondary">
                            Carrito: <strong className="text-text-primary">{src.addToCart}</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-accent-sand/15 border border-accent-sand/35 text-accent-sand font-semibold">
                            WhatsApp: <strong>{src.checkouts}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {(data?.trafficSources ?? []).every(
                  (s) => s.source === 'Directo / Orgánico' && !s.campaign
                ) && (
                  <p className="text-[11px] text-text-secondary border-t border-border-subtle pt-3">
                    Usa enlaces con{' '}
                    <code className="px-1.5 py-0.5 rounded bg-bg-primary text-accent-sand">
                      ?utm_source=ig_story&amp;utm_campaign=f1
                    </code>{' '}
                    en tus historias para medir qué contenido convierte más.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
