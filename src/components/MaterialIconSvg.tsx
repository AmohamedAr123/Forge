import { getMaterialIconUrl } from '../data/iconManifest';
import type { Material } from '../types/wiki';

interface MaterialIconSvgProps {
  material: Material;
  className?: string;
}

const MATERIAL_TIER_BORDER: Record<number, string> = {
  1: 'border-slate-500/30',
  2: 'border-emerald-500/35',
  3: 'border-sky-500/40',
  4: 'border-violet-500/45',
  5: 'border-amber-500/50',
  6: 'border-orange-500/55',
  7: 'border-cyan-400/60',
};

export function MaterialIconSvg({
  material,
  className = 'w-11 h-11',
}: MaterialIconSvgProps) {
  const src = getMaterialIconUrl(material.id);
  const borderCls = MATERIAL_TIER_BORDER[material.tier] ?? 'border-slate-500/30';

  return (
    <div
      className={`rounded-lg bg-[#0B0E15] border ${borderCls} p-0.5 flex items-center justify-center overflow-hidden select-none shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={material.name}
        loading="lazy"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
}
