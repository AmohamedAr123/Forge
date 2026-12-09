import { MATERIALS } from '../data/materials';
import type {
  Blueprint,
  BlueprintSlotKind,
  BlueprintSlotSpec,
  EquipmentTypeId,
  ResolvedBlueprintRegions,
  ResolvedRegionMaterial,
} from '../types/wiki';

const MATERIAL_BY_ID: Record<string, (typeof MATERIALS)[number]> = Object.fromEntries(
  MATERIALS.map((m) => [m.id, m])
);

const DEFAULT_KIND_COLOR: Record<BlueprintSlotKind, string> = {
  metal: '#9CA3AF',
  wood: '#8C6239',
  hide: '#7C5436',
  structural: '#A5B1C2',
  monster_core: '#F97316',
  gemstone: '#38BDF8',
  runic: '#22D3EE',
};

const TIER_NUM: Record<Blueprint['tier'], number> = {
  Starter: 1,
  Apprentice: 1,
  Journeyman: 2,
  Veteran: 3,
  Master: 5,
  Mythic: 6,
};

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function entryFromSlot(
  spec: BlueprintSlotSpec | undefined,
  slotMaterialIds: string[],
  fallbackSlotColors?: string[]
): ResolvedRegionMaterial | null {
  if (!spec) return null;
  const rawId = slotMaterialIds[spec.slotIndex];
  const mat = rawId ? MATERIAL_BY_ID[rawId] : undefined;
  const fallbackHex = fallbackSlotColors?.[spec.slotIndex];
  return {
    materialId: mat ? mat.id : rawId || null,
    colorHex: mat?.colorHex ?? fallbackHex ?? DEFAULT_KIND_COLOR[spec.kind],
  };
}

const SECONDARY_LABEL_RE =
  /guard|pommel|fit|rim|brace|rivet|cradle|band|boss|plate|collar|hilt|frame|prod|claw|chain|scale|horn|mount|filigree|ring|clasp|bezel/i;
const TERTIARY_LABEL_RE =
  /grip|haft|handle|shaft|wrap|liner|back|string|limb|padding|strap|cuff|heel|boot|sheath|cloth|cape|leather|tunic|under|core_wrap/i;

export function resolveBlueprintRegions(
  blueprint: Blueprint,
  slotMaterialIds: string[] = [],
  fallbackSlotColors?: string[]
): ResolvedBlueprintRegions {
  const specs = blueprint.slotSpecs ?? [];
  const primarySpec = specs[0];
  const primary: ResolvedRegionMaterial = entryFromSlot(
    primarySpec,
    slotMaterialIds,
    fallbackSlotColors
  ) ?? {
    materialId: slotMaterialIds[0] || null,
    colorHex: fallbackSlotColors?.[0] || '#A5B1C2',
  };

  const remaining = specs.slice(1);
  const usedIndices = new Set<number>();

  // 1. Resolve rune / secondary arcane slot candidate first or along with gem
  const runicSpecs = remaining.filter((s) => s.kind === 'runic');
  const gemSpecs = remaining.filter((s) => s.kind === 'gemstone');
  const coreSpecs = remaining.filter((s) => s.kind === 'monster_core');

  let gemSpec: BlueprintSlotSpec | undefined =
    gemSpecs[0] ?? coreSpecs[0] ?? runicSpecs[0];
  if (gemSpec) usedIndices.add(gemSpec.slotIndex);

  let runeSpec: BlueprintSlotSpec | undefined =
    runicSpecs.find((s) => !usedIndices.has(s.slotIndex)) ??
    coreSpecs.find((s) => !usedIndices.has(s.slotIndex)) ??
    gemSpecs.find((s) => !usedIndices.has(s.slotIndex));
  if (runeSpec) usedIndices.add(runeSpec.slotIndex);

  // 2. Resolve secondary (fittings, guard, rim, cradle, trim)
  let secondarySpec: BlueprintSlotSpec | undefined =
    remaining.find(
      (s) =>
        !usedIndices.has(s.slotIndex) &&
        (s.kind === 'metal' || s.kind === 'structural') &&
        SECONDARY_LABEL_RE.test(s.label)
    ) ??
    remaining.find(
      (s) => !usedIndices.has(s.slotIndex) && (s.kind === 'metal' || s.kind === 'structural')
    ) ??
    remaining.find(
      (s) => !usedIndices.has(s.slotIndex) && SECONDARY_LABEL_RE.test(s.label)
    );
  if (secondarySpec) usedIndices.add(secondarySpec.slotIndex);

  // 3. Resolve tertiary (handle, shaft, grip, wrap, liner, bowstring)
  let tertiarySpec: BlueprintSlotSpec | undefined =
    remaining.find(
      (s) =>
        !usedIndices.has(s.slotIndex) &&
        (s.kind === 'wood' || s.kind === 'hide' || TERTIARY_LABEL_RE.test(s.label))
    ) ?? remaining.find((s) => !usedIndices.has(s.slotIndex));
  if (tertiarySpec) usedIndices.add(tertiarySpec.slotIndex);

  // If secondary wasn't found yet, grab any remaining slot
  if (!secondarySpec) {
    secondarySpec = remaining.find((s) => !usedIndices.has(s.slotIndex));
    if (secondarySpec) usedIndices.add(secondarySpec.slotIndex);
  }

  // Fallback for 2-slot items where the single secondary slot went to tertiary (e.g., wooden shaft) or gem
  const slot1Fallback = entryFromSlot(remaining[0], slotMaterialIds, fallbackSlotColors);

  const secondary: ResolvedRegionMaterial =
    entryFromSlot(secondarySpec, slotMaterialIds, fallbackSlotColors) ??
    (tertiarySpec && tertiarySpec.kind === 'metal'
      ? entryFromSlot(tertiarySpec, slotMaterialIds, fallbackSlotColors)!
      : {
          materialId: primary.materialId,
          colorHex: darkenHex(primary.colorHex, 0.8),
        });

  const tertiary: ResolvedRegionMaterial =
    entryFromSlot(tertiarySpec, slotMaterialIds, fallbackSlotColors) ??
    (blueprint.typeId === 'rings' ||
    blueprint.typeId === 'bracelets' ||
    blueprint.typeId === 'necklaces'
      ? { materialId: secondary.materialId, colorHex: darkenHex(secondary.colorHex, 0.82) }
      : slot1Fallback && slot1Fallback.colorHex !== secondary.colorHex
      ? slot1Fallback
      : {
          materialId: null,
          colorHex: '#6B4F35',
        });

  const gem: ResolvedRegionMaterial =
    entryFromSlot(gemSpec, slotMaterialIds, fallbackSlotColors) ??
    (blueprint.typeId === 'orbs'
      ? primary
      : {
          materialId: secondary.materialId,
          colorHex: secondary.colorHex,
        });

  const rune: ResolvedRegionMaterial | null = runeSpec
    ? entryFromSlot(runeSpec, slotMaterialIds, fallbackSlotColors)
    : null;

  return {
    primary,
    secondary,
    tertiary,
    gem,
    rune,
  };
}

export function resolveFallbackRegions(params: {
  typeId: EquipmentTypeId;
  blueprint?: Blueprint;
  slotMaterialIds?: string[];
  slotColors?: string[];
  primaryColor?: string;
  secondaryColor?: string;
}): ResolvedBlueprintRegions | null {
  const { typeId, blueprint, slotMaterialIds, slotColors, primaryColor, secondaryColor } = params;

  if (blueprint && ((slotMaterialIds && slotMaterialIds.length > 0) || (slotColors && slotColors.length > 0))) {
    return resolveBlueprintRegions(blueprint, slotMaterialIds ?? [], slotColors);
  }

  const hasCustomColors =
    Boolean(primaryColor) ||
    Boolean(secondaryColor) ||
    Boolean(slotColors && slotColors.length > 0) ||
    Boolean(slotMaterialIds && slotMaterialIds.length > 0);

  if (!hasCustomColors) {
    return null;
  }

  const resolveSlot = (idx: number, fallbackColor: string): ResolvedRegionMaterial => {
    const id = slotMaterialIds?.[idx] ?? null;
    const mat = id ? MATERIAL_BY_ID[id] : undefined;
    return {
      materialId: mat?.id ?? id,
      colorHex: mat?.colorHex ?? slotColors?.[idx] ?? fallbackColor,
    };
  };

  const pHex = primaryColor ?? '#A5B1C2';
  const sHex = secondaryColor ?? darkenHex(pHex, 0.82);

  const primary = resolveSlot(0, pHex);
  const secondary = resolveSlot(1, sHex);
  const tertiary = resolveSlot(
    2,
    typeId === 'rings' || typeId === 'bracelets' || typeId === 'necklaces'
      ? darkenHex(secondary.colorHex, 0.82)
      : '#6B4F35'
  );
  const gem = resolveSlot(3, typeId === 'orbs' ? primary.colorHex : secondary.colorHex);
  const rune =
    slotMaterialIds?.[4] || slotColors?.[4]
      ? resolveSlot(4, '#22D3EE')
      : null;

  return { primary, secondary, tertiary, gem, rune };
}

function pickMaterialForKind(kind: BlueprintSlotKind, targetTier: number, seed: number): string {
  const famMatch = (m: (typeof MATERIALS)[number]) => {
    if (kind === 'metal') return m.family === 'Metals & Alloys';
    if (kind === 'wood') return m.family === 'Hardwoods & Shafts';
    if (kind === 'hide') return m.family === 'Hides & Scales';
    if (kind === 'monster_core') return m.family === 'Monster Cores';
    if (kind === 'gemstone' || kind === 'runic') return m.family === 'Gemstones & Runes';
    return m.family === 'Metals & Alloys' || m.family === 'Hardwoods & Shafts';
  };

  const pool = MATERIALS.filter((m) => !m.forgeRole && famMatch(m));
  if (pool.length === 0) return 'bog_iron';
  const near = pool.filter((m) => Math.abs(m.tier - targetTier) <= 1);
  const active = near.length > 0 ? near : pool;
  return active[Math.abs(seed) % active.length].id;
}

export function getDefaultSlotMaterialsForBlueprint(blueprint: Blueprint, seed = 0): string[] {
  const targetTier = TIER_NUM[blueprint.tier] ?? 2;
  return blueprint.slotSpecs.map((spec, idx) => pickMaterialForKind(spec.kind, targetTier, seed + idx));
}
