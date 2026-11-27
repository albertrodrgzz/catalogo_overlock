import type { StoreConfig } from '../../types';

interface AnnouncementBarProps {
  storeConfig: StoreConfig | null;
}

export function AnnouncementBar({ storeConfig }: AnnouncementBarProps) {
  if (!storeConfig?.campaign_mode) return null;
  const text = storeConfig.banner_text?.trim();
  if (!text) return null;

  return (
    <div
      role="region"
      aria-label="Anuncio de campaña"
      className="w-full bg-accent-sand text-accent-ink px-3 py-1.5 text-center border-b border-black/15"
    >
      <p className="font-display font-bold uppercase tracking-[0.06em] text-[11px] sm:text-xs leading-tight truncate">
        {text}
      </p>
    </div>
  );
}
