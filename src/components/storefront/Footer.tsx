import { useState } from 'react';

export function Footer() {
  const [logoError, setLogoError] = useState(false);

  return (
    <footer className="border-t border-border-subtle/80 bg-[#0A0A0A]/75 backdrop-blur-md py-8 px-4">
      <div className="max-w-6xl mx-auto flex flex-col items-center text-center gap-3">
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
      </div>
    </footer>
  );
}
