import { MATERIALS } from './materials';
import type { Material, MaterialFamily } from '../types/wiki';

export interface MaterialVisualProfile {
  materialId: string;
  baseColor: string;
  textureUrl?: string;
  uvScale: number;
  alignToDiagonal: boolean;
  metalness: number;
  roughness: number;
  emissiveColor?: string;
  emissiveIntensity?: number;
}

const FAMILY_DEFAULTS: Record<
  MaterialFamily,
  Omit<MaterialVisualProfile, 'materialId' | 'baseColor'>
> = {
  'Metals & Alloys': {
    uvScale: 1.5,
    alignToDiagonal: true,
    metalness: 0.86,
    roughness: 0.28,
  },
  'Hardwoods & Shafts': {
    uvScale: 1.35,
    alignToDiagonal: true,
    metalness: 0.08,
    roughness: 0.78,
  },
  'Hides & Scales': {
    uvScale: 1.7,
    alignToDiagonal: false,
    metalness: 0.12,
    roughness: 0.7,
  },
  'Monster Cores': {
    uvScale: 1.9,
    alignToDiagonal: false,
    metalness: 0.3,
    roughness: 0.25,
    emissiveIntensity: 0.42,
  },
  'Gemstones & Runes': {
    uvScale: 2.1,
    alignToDiagonal: false,
    metalness: 0.22,
    roughness: 0.14,
    emissiveIntensity: 0.3,
  },
  'Forge Fuels & Fluxes': {
    uvScale: 1.4,
    alignToDiagonal: false,
    metalness: 0.1,
    roughness: 0.65,
  },
};

type VisualOverride = Partial<Omit<MaterialVisualProfile, 'materialId'>>;

const MATERIAL_VISUAL_OVERRIDES: Record<string, VisualOverride> = {
  // Metals & Alloys
  bog_iron: { metalness: 0.72, roughness: 0.48 },
  bronze: { metalness: 0.85, roughness: 0.34 },
  malachite_ore: {
    metalness: 0.76,
    roughness: 0.36,
    emissiveColor: '#10B981',
    emissiveIntensity: 0.16,
  },
  carbon_steel: { metalness: 0.88, roughness: 0.28 },
  silver_alloy: { metalness: 0.94, roughness: 0.18 },
  embersteel: {
    metalness: 0.84,
    roughness: 0.3,
    emissiveColor: '#FB923C',
    emissiveIntensity: 0.36,
  },
  frostsilver: {
    metalness: 0.9,
    roughness: 0.22,
    emissiveColor: '#93C5FD',
    emissiveIntensity: 0.28,
  },
  obsidian_iron: {
    metalness: 0.78,
    roughness: 0.22,
    emissiveColor: '#6366F1',
    emissiveIntensity: 0.1,
  },
  mithril: {
    metalness: 0.95,
    roughness: 0.16,
    emissiveColor: '#BAE6FD',
    emissiveIntensity: 0.24,
  },
  adamant: { metalness: 0.86, roughness: 0.36 },
  orichalcum_ore: {
    metalness: 0.92,
    roughness: 0.22,
    emissiveColor: '#FBBF24',
    emissiveIntensity: 0.28,
  },
  void_titanium: {
    metalness: 0.9,
    roughness: 0.22,
    emissiveColor: '#A855F7',
    emissiveIntensity: 0.38,
  },
  star_iron: {
    metalness: 0.94,
    roughness: 0.18,
    emissiveColor: '#FDE047',
    emissiveIntensity: 0.42,
  },
  celestial_iridium: {
    metalness: 0.96,
    roughness: 0.14,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.48,
  },
  blazemithril: {
    metalness: 0.92,
    roughness: 0.2,
    emissiveColor: '#F97316',
    emissiveIntensity: 0.4,
  },
  glacial_obsidian: {
    metalness: 0.86,
    roughness: 0.22,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.32,
  },
  orichalcum_steel: {
    metalness: 0.92,
    roughness: 0.2,
    emissiveColor: '#FB923C',
    emissiveIntensity: 0.42,
  },
  astral_adamant: {
    metalness: 0.92,
    roughness: 0.22,
    emissiveColor: '#FBBF24',
    emissiveIntensity: 0.4,
  },
  chrono_void_alloy: {
    metalness: 0.95,
    roughness: 0.16,
    emissiveColor: '#818CF8',
    emissiveIntensity: 0.5,
  },
  red_iron: { metalness: 0.8, roughness: 0.4 },
  cobalt_ore: {
    metalness: 0.88,
    roughness: 0.28,
    emissiveColor: '#3B82F6',
    emissiveIntensity: 0.14,
  },
  black_steel: { metalness: 0.84, roughness: 0.34 },
  storm_iron: {
    metalness: 0.88,
    roughness: 0.26,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.32,
  },
  soul_silver: {
    metalness: 0.92,
    roughness: 0.2,
    emissiveColor: '#E2E8F0',
    emissiveIntensity: 0.28,
  },
  moonsteel_ore: {
    metalness: 0.94,
    roughness: 0.18,
    emissiveColor: '#93C5FD',
    emissiveIntensity: 0.36,
  },
  demonite_ore: {
    metalness: 0.86,
    roughness: 0.28,
    emissiveColor: '#EF4444',
    emissiveIntensity: 0.38,
  },

  // Hardwoods & Shafts
  ashwood: { metalness: 0.05, roughness: 0.82 },
  ironbark: { metalness: 0.12, roughness: 0.74 },
  bloodoak: {
    metalness: 0.1,
    roughness: 0.68,
    emissiveColor: '#DC2626',
    emissiveIntensity: 0.16,
  },
  whisperwillow: { metalness: 0.1, roughness: 0.66 },
  petrified_yew: { metalness: 0.2, roughness: 0.58 },
  lumina_sap: {
    metalness: 0.14,
    roughness: 0.52,
    emissiveColor: '#FCD34D',
    emissiveIntensity: 0.34,
  },
  heart_ebony: {
    metalness: 0.18,
    roughness: 0.56,
    emissiveColor: '#7C3AED',
    emissiveIntensity: 0.18,
  },
  celestial_cypress: {
    metalness: 0.22,
    roughness: 0.48,
    emissiveColor: '#E0F2FE',
    emissiveIntensity: 0.24,
  },
  cursed_bone: {
    metalness: 0.16,
    roughness: 0.52,
    emissiveColor: '#A7F3D0',
    emissiveIntensity: 0.14,
  },
  dragonbone: { metalness: 0.24, roughness: 0.44 },

  // Hides & Scales
  boarhide: { metalness: 0.04, roughness: 0.86 },
  alpha_tusk_ivory: { metalness: 0.14, roughness: 0.62 },
  basilisk_hide: { metalness: 0.12, roughness: 0.64 },
  wyvern_scale: { metalness: 0.32, roughness: 0.46 },
  drake_carapace: {
    metalness: 0.36,
    roughness: 0.42,
    emissiveColor: '#EF4444',
    emissiveIntensity: 0.22,
  },
  astral_silk: {
    metalness: 0.26,
    roughness: 0.44,
    emissiveColor: '#C4B5FD',
    emissiveIntensity: 0.28,
  },
  chitin_plate: { metalness: 0.34, roughness: 0.38 },
  shadow_pelt: {
    metalness: 0.08,
    roughness: 0.78,
    emissiveColor: '#7C3AED',
    emissiveIntensity: 0.2,
  },
  wolf_pelt: { metalness: 0.04, roughness: 0.88 },
  gnoll_hide: { metalness: 0.06, roughness: 0.82 },
  yeti_fur: { metalness: 0.04, roughness: 0.9 },
  gargoyle_wing: { metalness: 0.22, roughness: 0.58 },
  elder_dragon_scale: {
    metalness: 0.44,
    roughness: 0.34,
    emissiveColor: '#DC2626',
    emissiveIntensity: 0.24,
  },

  // Monster Cores
  venom_sac: {
    metalness: 0.18,
    roughness: 0.28,
    emissiveColor: '#22C55E',
    emissiveIntensity: 0.36,
  },
  frost_marrow: {
    metalness: 0.28,
    roughness: 0.2,
    emissiveColor: '#38BDF8',
    emissiveIntensity: 0.42,
  },
  cinder_heart: {
    metalness: 0.32,
    roughness: 0.22,
    emissiveColor: '#F97316',
    emissiveIntensity: 0.5,
  },
  storm_gland: {
    metalness: 0.34,
    roughness: 0.2,
    emissiveColor: '#FACC15',
    emissiveIntensity: 0.48,
  },
  glacier_heart: {
    metalness: 0.3,
    roughness: 0.14,
    emissiveColor: '#0EA5E9',
    emissiveIntensity: 0.52,
  },
  phoenix_ash_plume: {
    metalness: 0.24,
    roughness: 0.28,
    emissiveColor: '#FB7185',
    emissiveIntensity: 0.5,
  },
  titan_spark: {
    metalness: 0.45,
    roughness: 0.2,
    emissiveColor: '#FB923C',
    emissiveIntensity: 0.5,
  },
  abyssal_shard: {
    metalness: 0.35,
    roughness: 0.16,
    emissiveColor: '#C084FC',
    emissiveIntensity: 0.58,
  },
  chronos_core: {
    metalness: 0.4,
    roughness: 0.12,
    emissiveColor: '#2DD4BF',
    emissiveIntensity: 0.64,
  },
  acid_gland: {
    metalness: 0.16,
    roughness: 0.3,
    emissiveColor: '#84CC16',
    emissiveIntensity: 0.35,
  },
  golem_core: {
    metalness: 0.38,
    roughness: 0.32,
    emissiveColor: '#D97706',
    emissiveIntensity: 0.38,
  },
  abyssal_horn: {
    metalness: 0.4,
    roughness: 0.24,
    emissiveColor: '#F97316',
    emissiveIntensity: 0.48,
  },

  // Gemstones & Runes
  pyrite_dust: {
    metalness: 0.62,
    roughness: 0.26,
    emissiveColor: '#EAB308',
    emissiveIntensity: 0.22,
  },
  garnet: {
    metalness: 0.2,
    roughness: 0.14,
    emissiveColor: '#EF4444',
    emissiveIntensity: 0.28,
  },
  sapphire: {
    metalness: 0.22,
    roughness: 0.12,
    emissiveColor: '#3B82F6',
    emissiveIntensity: 0.32,
  },
  bloodstone: {
    metalness: 0.22,
    roughness: 0.18,
    emissiveColor: '#E11D48',
    emissiveIntensity: 0.26,
  },
  pyroclast_ruby: {
    metalness: 0.24,
    roughness: 0.12,
    emissiveColor: '#F43F5E',
    emissiveIntensity: 0.42,
  },
  sunstone: {
    metalness: 0.28,
    roughness: 0.12,
    emissiveColor: '#F59E0B',
    emissiveIntensity: 0.46,
  },
  astral_quartz: {
    metalness: 0.25,
    roughness: 0.1,
    emissiveColor: '#22D3EE',
    emissiveIntensity: 0.52,
  },
  void_opal: {
    metalness: 0.26,
    roughness: 0.1,
    emissiveColor: '#A855F7',
    emissiveIntensity: 0.55,
  },
  topaz: {
    metalness: 0.22,
    roughness: 0.14,
    emissiveColor: '#F59E0B',
    emissiveIntensity: 0.32,
  },
  jade_cluster: {
    metalness: 0.2,
    roughness: 0.16,
    emissiveColor: '#10B981',
    emissiveIntensity: 0.34,
  },
  alchemy_spores: {
    metalness: 0.14,
    roughness: 0.28,
    emissiveColor: '#34D399',
    emissiveIntensity: 0.42,
  },
};

function buildProfile(mat: Material): MaterialVisualProfile {
  const fam = FAMILY_DEFAULTS[mat.family] ?? FAMILY_DEFAULTS['Metals & Alloys'];
  const ov = MATERIAL_VISUAL_OVERRIDES[mat.id];
  const needsEmissive =
    ov?.emissiveColor !== undefined ||
    mat.family === 'Monster Cores' ||
    mat.family === 'Gemstones & Runes';
  return {
    materialId: mat.id,
    baseColor: ov?.baseColor ?? mat.colorHex,
    textureUrl: ov?.textureUrl,
    uvScale: ov?.uvScale ?? fam.uvScale,
    alignToDiagonal: ov?.alignToDiagonal ?? fam.alignToDiagonal,
    metalness: ov?.metalness ?? fam.metalness,
    roughness: ov?.roughness ?? fam.roughness,
    emissiveColor: ov?.emissiveColor ?? (needsEmissive ? mat.colorHex : undefined),
    emissiveIntensity: ov?.emissiveIntensity ?? fam.emissiveIntensity,
  };
}

export const MATERIAL_VISUAL_PROFILES: Record<string, MaterialVisualProfile> = Object.fromEntries(
  MATERIALS.map((mat) => [mat.id, buildProfile(mat)])
);

export function getMaterialVisualProfile(
  materialId?: string | null,
  fallbackHex = '#94A3B8',
  regionHint?: 'primary' | 'secondary' | 'tertiary' | 'gem' | 'rune'
): MaterialVisualProfile {
  if (materialId && MATERIAL_VISUAL_PROFILES[materialId]) {
    return MATERIAL_VISUAL_PROFILES[materialId];
  }
  if (regionHint === 'gem') {
    return {
      materialId: materialId ?? 'fallback_gem',
      baseColor: fallbackHex,
      uvScale: 2.0,
      alignToDiagonal: false,
      metalness: 0.24,
      roughness: 0.14,
      emissiveColor: fallbackHex,
      emissiveIntensity: 0.34,
    };
  }
  if (regionHint === 'rune') {
    return {
      materialId: materialId ?? 'fallback_rune',
      baseColor: fallbackHex,
      uvScale: 2.0,
      alignToDiagonal: false,
      metalness: 0.35,
      roughness: 0.15,
      emissiveColor: fallbackHex,
      emissiveIntensity: 0.52,
    };
  }
  if (regionHint === 'tertiary') {
    return {
      materialId: materialId ?? 'fallback_tertiary',
      baseColor: fallbackHex,
      uvScale: 1.4,
      alignToDiagonal: true,
      metalness: 0.14,
      roughness: 0.72,
    };
  }
  return {
    materialId: materialId ?? 'fallback_metal',
    baseColor: fallbackHex,
    uvScale: 1.5,
    alignToDiagonal: true,
    metalness: 0.82,
    roughness: 0.3,
  };
}
