import { getBlueprintIconUrl } from '../data/iconManifest';
import type { BlueprintTier, EquipmentTypeId } from '../types/wiki';

interface EquipmentSvgProps {
  typeId: EquipmentTypeId;
  name?: string;
  silhouette?: string;
  tier?: BlueprintTier;
  primaryColor?: string;
  secondaryColor?: string;
  slotColors?: string[];
  className?: string;
}

const TIER_BORDER_CLASSES: Record<BlueprintTier, string> = {
  Starter: 'border-slate-500/30',
  Apprentice: 'border-amber-700/45',
  Journeyman: 'border-sky-400/45',
  Veteran: 'border-violet-400/55',
  Master: 'border-amber-400/65',
  Mythic: 'border-cyan-400/70',
};

export function EquipmentSvg({
  typeId,
  name = '',
  silhouette = '',
  tier = 'Journeyman',
  className = 'w-14 h-14',
}: EquipmentSvgProps) {
  const src = getBlueprintIconUrl(typeId, name, silhouette);
  const borderCls = TIER_BORDER_CLASSES[tier] ?? 'border-amber-500/40';

  return (
    <div
      className={`rounded-lg bg-[#0B0E15] border ${borderCls} p-0.5 flex items-center justify-center overflow-hidden select-none shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={name || silhouette || `${typeId} Blueprint`}
        loading="lazy"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
}
