import { ChevronDown, Ruler } from 'lucide-react';
import { useState } from 'react';

interface TrustAndFaqSectionProps {
  onOpenSizeGuide: () => void;
}

const REVIEWS = [
  {
    quote:
      'El algodón peruano 20.1 se siente grueso y fresco al mismo tiempo. La tela no transparenta nada.',
    author: 'Carlos M.',
    detail: 'Ciudad Bolívar',
  },
  {
    quote:
      'El cuello rib reforzado mantiene la forma intacta después de varias lavadas. Corte clásico impecable.',
    author: 'Andrés R.',
    detail: 'Cliente verificado',
  },
  {
    quote:
      'Coordiné el retiro en Ciudad Bolívar por WhatsApp y la atención fue súper rápida y puntual.',
    author: 'Luis G.',
    detail: 'Entrega Inmediata',
  },
] as const;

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
  onOpenSizeGuide,
}: TrustAndFaqSectionProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  return (
    <section
      aria-label="Confianza y preguntas frecuentes"
      className="pt-4 space-y-6"
    >
      {/* Bloque 1: Reseñas verificadas */}
      <div className="space-y-3">
        <h2 className="font-display font-bold text-xs tracking-widest uppercase text-[#A1A1AA]">
          OPINIONES VERIFICADAS
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {REVIEWS.map((review) => (
            <article
              key={review.author}
              className="rounded-2xl bg-[#141414]/90 border border-[#262626] p-4 flex flex-col justify-between gap-3"
            >
              <p className="text-xs text-[#F5F5F5]/90 leading-relaxed">
                <span className="text-[#D8C7B2] font-display font-bold mr-1">
                  “
                </span>
                {review.quote}
                <span className="text-[#D8C7B2] font-display font-bold ml-1">
                  ”
                </span>
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                <span className="text-[#D8C7B2] font-medium">
                  {review.author}
                </span>{' '}
                · {review.detail}
              </p>
            </article>
          ))}
        </div>
      </div>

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
