import { BadgeCheck, ChevronDown, Ruler } from 'lucide-react';
import { useState } from 'react';
import type { CustomerReview } from '../../types';

interface TrustAndFaqSectionProps {
  reviews?: CustomerReview[];
  onOpenSizeGuide: () => void;
}

const FAQ_ITEMS = [
  {
    question: '¿Cómo funciona la modalidad Bajo Pedido?',
    answer:
      'Se aparta con el 50% de abono previa confirmación de disponibilidad de talla con nuestro proveedor; el 50% restante se cancela contra entrega.',
  },
  {
    question: '¿Dónde y cómo se realizan las entregas?',
    answer:
      'Realizamos entregas coordinadas en Ciudad Bolívar según la modalidad habilitada en tu carrito al momento de confirmar tu pedido por WhatsApp.',
  },
  {
    question: '¿Qué calidad tienen las franelas?',
    answer:
      'Confeccionadas en algodón peruano hilo 20.1 con corte clásico de caballero y cuello rib reforzado que no cede ni pierde forma.',
  },
  {
    question: '¿Cómo elijo mi talla correcta?',
    answer:
      'Todas nuestras franelas manejan corte clásico real. Puedes comparar el ancho de pecho y largo total en centímetros antes de pedir.',
    hasSizeGuideAction: true,
  },
] as const;

export function TrustAndFaqSection({
  reviews = [],
  onOpenSizeGuide,
}: TrustAndFaqSectionProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  return (
    <section
      aria-label="Confianza y preguntas frecuentes"
      className="pt-4 space-y-6"
    >
      {/* Bloque 1: Reseñas verificadas */}
      {reviews.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display font-bold text-xs tracking-widest uppercase text-[#A1A1AA]">
            OPINIONES VERIFICADAS
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#171717] to-[#121212] border border-[#262626] hover:border-[#D8C7B2]/40 transition-colors p-5 flex flex-col justify-between gap-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#D8C7B2]/45 to-transparent pointer-events-none"
                />

                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute top-2 right-3.5 font-display font-extrabold text-5xl leading-none text-[#D8C7B2]/20"
                >
                  “
                </span>

                <p className="relative z-10 font-medium text-[13px] sm:text-sm text-[#F5F5F5] leading-relaxed pr-5">
                  {review.text}
                </p>

                <div className="relative z-10 pt-3 border-t border-[#262626]/80 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-[11px] text-[#F5F5F5] truncate">
                      {review.author}
                    </p>
                    <p className="text-[10px] text-[#A1A1AA] truncate">
                      {review.channel}
                    </p>
                  </div>

                  <span
                    title="Compra verificada"
                    className="inline-flex items-center gap-1 shrink-0 text-[10px] text-[#D8C7B2]/90"
                  >
                    <BadgeCheck className="w-3.5 h-3.5 text-[#D8C7B2]" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Bloque 2: Preguntas frecuentes */}
      <div className="space-y-3">
        <h2 className="font-display font-bold text-xs tracking-widest uppercase text-[#A1A1AA]">
          PREGUNTAS FRECUENTES
        </h2>

        <div className="rounded-2xl bg-[#141414]/90 border border-[#262626] divide-y divide-[#262626] overflow-hidden">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenFaqIdx((prev) => (prev === idx ? null : idx))
                  }
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#1C1C1C]/60 transition-colors"
                >
                  <span className="font-display font-bold text-xs sm:text-sm text-[#F5F5F5]">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#D8C7B2] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-4 pb-4 text-xs text-[#A1A1AA] leading-relaxed space-y-2.5">
                      <p>{item.answer}</p>
                      {'hasSizeGuideAction' in item && item.hasSizeGuideAction && (
                        <button
                          type="button"
                          onClick={onOpenSizeGuide}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0A0A0A] border border-[#262626] hover:border-[#D8C7B2]/40 font-display font-bold text-[11px] text-[#D8C7B2] active:scale-95 transition-transform"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          <span>Ver Guía de Tallas</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
