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
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'all', label: 'Todo' },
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
    <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-5 space-y-4">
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
        <ol className="space-y-2.5">
          {items.map((item, idx) => {
            const sizeEntries = SIZE_KEYS.filter(
              (sz) => (item.size_breakdown?.[sz] ?? 0) > 0
            );

            return (
              <li
                key={item.product_id}
                className="p-3 rounded-lg bg-bg-primary/70 border border-border-subtle flex items-start justify-between gap-3"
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
  const [data, setData] = useState<AnalyticsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl uppercase tracking-tight text-text-primary">
            Resumen y Demanda
          </h1>
          <p className="text-xs text-text-secondary">
            Inventario activo e intención real de compra
          </p>
        </div>

        {/* Selector rápido de rango */}
        <div
          role="group"
          aria-label="Rango de fechas"
          className="inline-flex p-1 rounded-full bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 self-start sm:self-auto"
        >
          {DATE_RANGES.map((opt) => {
            const active = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-display font-bold uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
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

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-1.5">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Prendas Activas
            </span>
            <Package className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.totalActiveProducts ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary">Visibles en tienda</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-1.5">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Entrega Inmediata
            </span>
            <span className="w-2 h-2 rounded-full bg-status-inmediata" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.inmediataInStockCount ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary tabular-nums-data">
            Con stock · {loading ? '—' : data?.inmediataSoldOutCount ?? 0}{' '}
            agotadas
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-1.5">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Bajo Pedido
            </span>
            <span className="w-2 h-2 rounded-full bg-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.bajoPedidoCount ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary">Por encargo (50%)</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 space-y-1.5">
          <div className="flex items-center justify-between text-text-secondary">
            <span className="text-[11px] font-display font-bold uppercase tracking-wider">
              Eventos Intención
            </span>
            <Activity className="w-4 h-4 text-accent-sand" />
          </div>
          <p className="font-display font-extrabold text-2xl text-text-primary tabular-nums-data">
            {loading ? '—' : data?.totalIntentionEvents ?? 0}
          </p>
          <p className="text-[11px] text-text-secondary">
            {DATE_RANGES.find((r) => r.value === range)?.label}
          </p>
        </div>
      </div>

      {/* Rankings Top 5 */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 rounded-xl bg-bg-surface border border-border-subtle animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <RankingCard
            title="Top 5 Más Vistas"
            subtitle="Aperturas de detalle por sesión"
            icon={<Eye className="w-4 h-4" />}
            items={data?.topViews ?? []}
            unitLabel="vistas"
          />

          <RankingCard
            title="Top 5 Carrito"
            subtitle="Agregadas con desglose por talla"
            icon={<ShoppingBag className="w-4 h-4" />}
            items={data?.topAddToCart ?? []}
            showSizeBreakdown
            unitLabel="agregados"
          />

          <RankingCard
            title="Top 5 WhatsApp"
            subtitle="Unidades enviadas a checkout"
            icon={<MessageCircle className="w-4 h-4" />}
            items={data?.topCheckout ?? []}
            showSizeBreakdown
            unitLabel="unidades"
          />
        </div>
      )}

      {/* Origen de Tráfico (UTMs) */}
      {!loading && (
        <section className="rounded-2xl bg-[#141414]/92 backdrop-blur-sm border border-[#262626]/90 p-4 sm:p-5 space-y-4">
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
            <p className="py-4 text-center text-xs text-text-secondary">
              Sin eventos registrados en este rango.
            </p>
          ) : (
            <div className="space-y-2">
              {data!.trafficSources.map((src) => (
                <div
                  key={`${src.source}::${src.campaign ?? ''}`}
                  className="p-3 rounded-xl bg-bg-primary/70 border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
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
    </div>
  );
}
