import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { StoreConfig } from '../../types';
import { DEFAULT_WHATSAPP_NUMBER } from '../../utils/whatsapp';

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

interface FooterProps {
  storeConfig?: StoreConfig | null;
}

export function Footer({ storeConfig }: FooterProps) {
  const [logoError, setLogoError] = useState(false);

  const cleanPhone =
    (storeConfig?.whatsapp_number ?? '').replace(/\D/g, '') ||
    DEFAULT_WHATSAPP_NUMBER;
  const whatsappText = encodeURIComponent(
    'Hola OVERLOCK, tengo una consulta sobre el catálogo.'
  );
  const whatsappUrl = `https://wa.me/${cleanPhone}?text=${whatsappText}`;

  return (
    <footer className="border-t border-border-subtle/80 bg-[#0A0A0A]/75 backdrop-blur-md py-8 px-4">
      <div className="max-w-6xl mx-auto flex flex-col items-center text-center gap-3.5">
        {!logoError ? (
          <img
            src="/assets/logo-vertical.webp"
            alt="OVERLOCK"
            onError={() => setLogoError(true)}
            className="h-14 w-auto object-contain opacity-90 select-none"
          />
        ) : (
          <span className="font-display font-extrabold text-base tracking-widest uppercase text-accent-sand">
            OVERLOCK
          </span>
        )}

        <p className="text-[11px] uppercase tracking-[0.14em] text-text-secondary">
          Ciudad Bolívar, Venezuela
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
          <a
            href="https://instagram.com/overlock.cb"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#141414] border border-[#262626] hover:border-[#D8C7B2]/40 text-xs text-text-primary transition-colors"
          >
            <InstagramIcon className="w-3.5 h-3.5 text-accent-sand shrink-0" />
            <span>@overlock.cb</span>
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#141414] border border-[#262626] hover:border-[#D8C7B2]/40 text-xs text-text-primary transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-accent-sand shrink-0" />
            <span>WhatsApp Directo</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
