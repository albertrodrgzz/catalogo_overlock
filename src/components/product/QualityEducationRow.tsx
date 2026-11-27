import { Feather, MapPin, ShieldCheck, Shirt } from 'lucide-react';

const QUALITY_PILLARS = [
  {
    icon: Feather,
    label: 'Algodón Peruano 20.1',
  },
  {
    icon: ShieldCheck,
    label: 'Cuello Rib Reforzado',
  },
  {
    icon: Shirt,
    label: 'Corte Clásico Caballero',
  },
  {
    icon: MapPin,
    label: 'Entregas Ciudad Bolívar',
  },
] as const;

export function QualityEducationRow() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-2xl bg-[#141414]/92 border border-[#262626]/90">
      {QUALITY_PILLARS.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className="flex flex-col items-center text-center gap-1.5 px-1.5 py-2.5 rounded-xl bg-bg-primary/70"
          >
            <Icon className="w-4 h-4 text-accent-sand shrink-0" />
            <span className="text-[11px] leading-tight font-medium text-text-secondary">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
