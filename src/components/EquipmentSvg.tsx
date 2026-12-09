import { useEffect, useMemo, useState } from 'react';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { ENCHANTMENT_GEM_BY_ID } from '../data/enchantmentGems';
import { getBlueprintIconUrl } from '../data/iconManifest';
import type {
  Blueprint,
  BlueprintTier,
  EquipmentTypeId,
  QualityClassId,
  SocketedGemEntry,
} from '../types/wiki';
import { resolveFallbackRegions } from '../utils/blueprintRegions';
import {
  buildCompositeCacheKey,
  compositeBlueprintIcon,
  getCachedCompositeIcon,
} from '../utils/gearCompositor';

const BLUEPRINT_BY_ID: Record<string, Blueprint> = Object.fromEntries(
  ALL_BLUEPRINTS.map((bp) => [bp.id, bp])
);

const QUALITY_PREFIX_RE =
  /^(?:ruined|slag|common|uncommon|very\s+rare|rare|epic|unique|legendary|mysterious)\s+/i;

function findBlueprintForItem(
  typeId: EquipmentTypeId,
  blueprintId?: string,
  name?: string
): Blueprint | undefined {
  if (blueprintId && BLUEPRINT_BY_ID[blueprintId]) {
    return BLUEPRINT_BY_ID[blueprintId];
  }
  const clean = (name ?? '').trim().replace(QUALITY_PREFIX_RE, '').trim().toLowerCase();
  if (!clean) return undefined;
  return ALL_BLUEPRINTS.find(
    (bp) => bp.typeId === typeId && bp.name.toLowerCase() === clean
  );
}

interface EquipmentSvgProps {
  typeId: EquipmentTypeId;
  name?: string;
  silhouette?: string;
  tier?: BlueprintTier;
  blueprintId?: string;
  blueprint?: Blueprint;
  primaryColor?: string;
  secondaryColor?: string;
  slotColors?: string[];
  slotMaterialIds?: string[];
  qualityClass?: QualityClassId;
  socketedGems?: SocketedGemEntry[];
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

const QUALITY_BORDER_OVERRIDES: Partial<Record<QualityClassId, string>> = {
  Ruined: 'border-stone-600/50',
  Epic: 'border-fuchsia-400/65',
  Unique: 'border-amber-400/75',
  Legendary: 'border-orange-400/80 shadow-[0_0_10px_rgba(251,146,60,0.22)]',
  Mysterious: 'border-cyan-300/85 shadow-[0_0_12px_rgba(34,211,238,0.28)]',
};

export function EquipmentSvg({
  typeId,
  name = '',
  silhouette = '',
  tier = 'Journeyman',
  blueprintId,
  blueprint: blueprintProp,
  primaryColor,
  secondaryColor,
  slotColors,
  slotMaterialIds,
  qualityClass,
  socketedGems,
  className = 'w-14 h-14',
}: EquipmentSvgProps) {
  const baseSrc = getBlueprintIconUrl(typeId, name, silhouette);
  const resolvedBlueprint = useMemo(
    () => blueprintProp ?? findBlueprintForItem(typeId, blueprintId, name),
    [blueprintProp, typeId, blueprintId, name]
  );

  const regions = useMemo(
    () =>
      resolveFallbackRegions({
        typeId,
        blueprint: resolvedBlueprint,
        slotMaterialIds,
        slotColors,
        primaryColor,
        secondaryColor,
      }),
    [typeId, resolvedBlueprint, slotMaterialIds, slotColors, primaryColor, secondaryColor]
  );

  const cacheKey = useMemo(
    () =>
      regions
        ? buildCompositeCacheKey({
            iconUrl: baseSrc,
            typeId,
            regions,
            qualityClass,
            socketedGems,
          })
        : null,
    [regions, baseSrc, typeId, qualityClass, socketedGems]
  );

  const syncCachedUrl = cacheKey ? getCachedCompositeIcon(cacheKey) : undefined;
  const [asyncResult, setAsyncResult] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!regions || !cacheKey) return;
    if (getCachedCompositeIcon(cacheKey)) return;

    let cancelled = false;
    compositeBlueprintIcon({
      iconUrl: baseSrc,
      typeId,
      regions,
      qualityClass,
      socketedGems,
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setAsyncResult({ key: cacheKey, url: dataUrl });
        }
      })
      .catch(() => {
        // Keep base blueprint PNG fallback on canvas error
      });

    return () => {
      cancelled = true;
    };
  }, [regions, cacheKey, baseSrc, typeId, qualityClass, socketedGems]);

  const imgSrc =
    syncCachedUrl ??
    (cacheKey && asyncResult?.key === cacheKey ? asyncResult.url : baseSrc);

  const borderCls =
    (qualityClass ? QUALITY_BORDER_OVERRIDES[qualityClass] : undefined) ??
    TIER_BORDER_CLASSES[tier] ??
    'border-amber-500/40';

  const activeGems = useMemo(
    () => (socketedGems ?? []).filter((g): g is SocketedGemEntry => Boolean(g)),
    [socketedGems]
  );

  return (
    <div
      className={`relative rounded-lg bg-[#0B0E15] border ${borderCls} p-0.5 flex items-center justify-center overflow-hidden select-none shrink-0 ${className}`}
    >
      <img
        src={imgSrc}
        alt={name || silhouette || `${typeId} Blueprint`}
        loading="lazy"
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
      {activeGems.length > 0 && (
        <div className="pointer-events-none absolute bottom-0.5 right-0.5 flex items-center gap-0.5 bg-[#07090D]/75 rounded px-0.5 py-0.5">
          {activeGems.slice(0, 6).map((g, idx) => {
            const gemSpec = ENCHANTMENT_GEM_BY_ID[g.gemId];
            return (
              <span
                key={`${g.gemId}-${idx}`}
                className="w-1.5 h-1.5 rounded-full border border-white/40"
                style={{
                  backgroundColor: gemSpec?.colorHex ?? '#E879F9',
                  boxShadow: `0 0 4px ${gemSpec?.colorHex ?? '#E879F9'}`,
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
