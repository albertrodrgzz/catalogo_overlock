import { ExternalLink, Images } from 'lucide-react';
import type { StoreConfig } from '../../types';

interface ExtendedArchiveCardProps {
  storeConfig: StoreConfig | null;
}

export function ExtendedArchiveCard({ storeConfig }: ExtendedArchiveCardProps) {
  const url = storeConfig?.google_photos_url?.trim();
  if (!url) return null;

  return (
    <section
      aria-label="Archivo extendido de diseños"
      className="rounded-2xl bg-[#141414]/88 backdrop-blur-md border border-[#262626]/90 p-5 sm:p-7 hover:border-[#D8C7B2]/40 transition-all duration-200"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-accent-sand">
            <Images className="w-4 h-4" />
            <span className="font-display font-bold uppercase tracking-wider text-[11px]">
              Archivo Extendido
            </span>
          </div>
          <h2 className="font-display font-extrabold text-base sm:text-lg uppercase tracking-tight text-text-primary">
            ¿Buscas más diseños?
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary max-w-md">
            Explora nuestro catálogo histórico completo de modelos disponibles por
            encargo en Google Fotos (50% de abono).
          </p>
        </div>

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-accent-sand text-accent-ink font-display font-bold uppercase tracking-wider text-xs hover:opacity-90 active:scale-[0.98] transition-all duration-200 shrink-0"
        >
          <span>Ver archivo completo en Google Fotos</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </section>
  );
}
