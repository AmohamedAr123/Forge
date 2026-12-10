import { PURITY_TIERS, QUALITY_CLASSES, RISK_MODIFIERS } from '../data/systemsAndLore';
import type { AggregatedSkillBonuses } from '../data/skillsTree';
import type {
  AlloyRecipe,
  Blueprint,
  BlueprintSlotKind,
  BlueprintSlotSpec,
  BlueprintTier,
  ElementType,
  EquipmentTypeId,
  MarketEventSpec,
  Material,
  MaterialPurityId,
  QualityClassId,
  RpgItemStats,
} from '../types/wiki';
import { PURITY_GRADE_SPECS } from './materialPurity';

export interface SlotSelection {
  material: Material;
  purity: MaterialPurityId;
}

export interface ForgeSynergyModifiers {
  heatRetentionPct: number;
  temperPrecisionPct: number;
  haulingSavingsPct: number;
}

export interface ForgeSimInputs {
  blueprint: Blueprint;
  slots: SlotSelection[];
  fuel: Material;
  fuelPurity?: MaterialPurityId;
  flux?: Material | null;
  fluxPurity?: MaterialPurityId;
  quench?: Material | null;
  quenchPurity?: MaterialPurityId;
  workshopSynergies?: ForgeSynergyModifiers;
  blacksmithBonus?: {
    craftingSpeedPct: number;
    qualityBonusPct: number;
  };
  marketEvent?: MarketEventSpec | null;
  mainXp: number;
  typeXp: number;
  blueprintXp: number;
  hammerTier: number; // 1 to 10
  activeRiskIds: string[];
  executionSkill: number; // 0 to 100 simulated heat & hammer timing
  luck: number; // 0 to 100 fortune governing rare-to-mysterious breakthroughs
  skillBonuses?: Partial<AggregatedSkillBonuses>;
}

export interface QualityClassForecast {
  qualityClass: QualityClassId;
  probabilityPct: number;
  minPower: number;
  maxPower: number;
  valueEstimateMin: number;
  valueEstimateMax: number;
  isHazy: boolean;
  isCapped?: boolean;
}

export interface QualityDriversBreakdown {
  xpScore: number; // 0 - 100 (from Main/200, Type/200, Bp/150 & readiness)
  toolsScore: number; // 0 - 35 (Hammer Tier + Staff Hammer + Workshop tools)
  temperScore: number; // 0 - 35 (Execution + Quench + Flux + Heat Match)
  riskScore: number; // 0 - 32 (Risk Modifiers + Material Purity + Tier)
  luckScore: number; // 0 - 100 (Player/Workshop Luck)
  masteryIndex: number; // Combined Craft Mastery Index
  luckMultiplier: number; // Applied rare breakthrough multiplier
  avgPurityGrade: number; // 1.0 - 6.0 (Cracked -> Primordial)
  purityClassMultiplier: number; // 0.40x - 3.40x Quality Class boost
}

export interface ProjectedStatRange {
  min: number;
  max: number;
}

export interface ProjectedItemStats {
  category: RpgItemStats['category'];
  isGemVessel: boolean;
  durability: ProjectedStatRange;
  weight: ProjectedStatRange;
  // Physical weapon
  attackPower?: ProjectedStatRange;
  attackSpeed?: ProjectedStatRange;
  reach?: number;
  critChance?: ProjectedStatRange;
  critDamage?: ProjectedStatRange;
  armorPen?: ProjectedStatRange;
  // Magic weapon / focus / gem vessel
  magicPower?: ProjectedStatRange;
  castSpeed?: ProjectedStatRange;
  manaCapacity?: ProjectedStatRange;
  manaRegen?: ProjectedStatRange;
  // Armor & shield
  defense?: ProjectedStatRange;
  magicResist?: ProjectedStatRange;
  maxHealth?: ProjectedStatRange;
  dodgeMoveSpeed?: ProjectedStatRange;
  blockChance?: ProjectedStatRange;
  blockPower?: ProjectedStatRange;
  // Pickaxes
  miningPower?: ProjectedStatRange;
  gatherYieldPct?: ProjectedStatRange;
  rareDropChancePct?: ProjectedStatRange;
  // Hammers & armor bonuses
  craftingSpeedPct?: ProjectedStatRange;
  qualityBonusPct?: ProjectedStatRange;
  // Elemental & status affixes
  elementalDamage?: {
    type: ElementType;
    min: number;
    max: number;
  } | null;
  bleedDamage?: ProjectedStatRange | null;
  stunChance?: ProjectedStatRange | null;
  lifestealPct?: ProjectedStatRange | null;
  // Socket clarity
  activeSocketCount: number;
  activeSocketSources: string[];
}

export interface ForgeProjection {
  materialCost: number;
  projectedPowerMin: number;
  projectedPowerMax: number;
  projectedWeightMin: number;
  projectedWeightMax: number;
  slagRiskPercent: number;
  epicPlusOddsPercent: number;
  legendaryOddsPercent: number;
  mysteriousOddsPercent: number;
  readinessDelta: number;
  appraisalSkill: number;
  appraisalRank: string;
  appraisalMarginPct: number;
  qualityDrivers: QualityDriversBreakdown;
  classForecasts: QualityClassForecast[];
  traitOdds: { trait: string; probability: number; source: string; dormant?: boolean }[];
  heatMatchWarning: string | null;
  difficultyGuidance: string[];
  dormantSocketWarnings: string[];
  statCeilingValue: number;
  maxQualityLabel: string;
  projectedCategory: RpgItemStats['category'];
  projectedSecondarySummary: string;
  projectedStats: ProjectedItemStats;
}

export interface BuyerValuation {
  buyerName: string;
  buyerRole: string;
  buyerArchetype: 'Warrior' | 'Rogue' | 'Mage';
  offerGold: number;
  bonusPct: number;
  reason: string;
}

export interface SimulatedForgeOutcome {
  qualityClass: QualityClassId;
  rolledPower: number;
  rolledWeight: number;
  rolledDurability: number;
  maxDurability: number;
  rpgStats: RpgItemStats;
  materialCost: number;
  emergedTraits: string[];
  flawNote: string | null;
  auctionEligible: boolean;
  fameGain: number;
  buyerValuations: BuyerValuation[];
  auctionRange: { min: number; max: number } | null;
  summaryText: string;
}

const PURITY_STAT_MULT: Record<MaterialPurityId, number> = {
  Cracked: 0.8,
  Impure: 0.9,
  Standard: 1.0,
  Pure: 1.15,
  Radiant: 1.35,
  Primordial: 1.6,
};

const PURITY_COST_MULT: Record<MaterialPurityId, number> = {
  Cracked: 0.65,
  Impure: 0.82,
  Standard: 1.0,
  Pure: 1.45,
  Radiant: 2.35,
  Primordial: 4.2,
};

const PURITY_RISK_DELTA: Record<MaterialPurityId, number> = {
  Cracked: 22,
  Impure: 10,
  Standard: 0,
  Pure: -6,
  Radiant: -10,
  Primordial: 8,
};

const PURITY_MASTERY_BONUS: Record<MaterialPurityId, number> = {
  Cracked: -10,
  Impure: -4,
  Standard: 0,
  Pure: 8,
  Radiant: 16,
  Primordial: 25,
};

const QUALITY_EXEC_MULT: Record<QualityClassId, [number, number]> = {
  Ruined: [0.36, 0.52],
  Common: [0.68, 0.78],
  Uncommon: [0.88, 1.0],
  Rare: [1.14, 1.3],
  'Very Rare': [1.5, 1.72],
  Epic: [2.38, 2.78],
  Unique: [3.45, 4.0],
  Legendary: [5.1, 5.95],
  Mysterious: [7.4, 8.8],
};

export const QUALITY_CEILING_BREAKTHROUGH: Record<QualityClassId, number> = {
  Ruined: 0.65,
  Common: 0.85,
  Uncommon: 0.96,
  Rare: 1.0,
  'Very Rare': 1.18,
  Epic: 1.75,
  Unique: 2.5,
  Legendary: 3.7,
  Mysterious: 5.4,
};

export const QUALITY_VALUE_MULT: Record<QualityClassId, number> = {
  Ruined: 0.32,
  Common: 0.78,
  Uncommon: 1.00,
  Rare: 1.18,
  'Very Rare': 1.38,
  Epic: 1.75,
  Unique: 2.25,
  Legendary: 3.00,
  Mysterious: 4.10,
};

const MATERIAL_TIER_STAT_MULT: Record<number, number> = {
  1: 1.0,
  2: 1.05,
  3: 1.12,
  4: 1.20,
  5: 1.28,
  6: 1.36,
  7: 1.52,
};

export function computeMaterialTierStatMult(
  slots: SlotSelection[],
  blueprint: Blueprint
): number {
  if (slots.length === 0) return 1.0;
  let weightedSum = 0;
  let totalQty = 0;
  slots.forEach((slot, idx) => {
    const qty = blueprint.slotQuantities[idx] ?? 1;
    let mult = MATERIAL_TIER_STAT_MULT[slot.material.tier] ?? 1.0;
    if (slot.material.id === 'star_iron') mult = 1.38;
    else if (slot.material.id === 'celestial_iridium') mult = 1.42;
    else if (slot.material.id === 'chrono_void_alloy') mult = 1.52;
    weightedSum += mult * qty;
    totalQty += qty;
  });
  return Number((weightedSum / Math.max(1, totalQty)).toFixed(3));
}

const RUNIC_COMPATIBLE_IDS = new Set([
  'cinder_heart',
  'frost_marrow',
  'storm_gland',
  'glacier_heart',
  'phoenix_ash_plume',
  'titan_spark',
  'abyssal_shard',
  'chronos_core',
  'lumina_sap',
  'heart_ebony',
  'astral_silk',
  'void_titanium',
  'star_iron',
  'celestial_iridium',
  'chrono_void_alloy',
  'astral_adamant',
  'orichalcum_steel',
]);

export function isSpecializedSocket(kind?: BlueprintSlotKind): boolean {
  return kind === 'monster_core' || kind === 'gemstone' || kind === 'runic';
}

export function getSlotSocketBadge(kind: BlueprintSlotKind): string {
  switch (kind) {
    case 'metal':
      return 'Metal Slot';
    case 'wood':
      return 'Wood Shaft';
    case 'hide':
      return 'Hide & Scale';
    case 'structural':
      return 'Structural Slot';
    case 'monster_core':
      return 'Monster Core Socket';
    case 'gemstone':
      return 'Gemstone Inlay';
    case 'runic':
      return 'Runic Channel';
  }
}

export function isMaterialAllowedForSlot(
  material: Material,
  slotSpec?: BlueprintSlotSpec
): boolean {
  if (material.forgeRole) return false;
  if (!slotSpec) return true;

  switch (slotSpec.kind) {
    case 'metal':
      return material.family === 'Metals & Alloys';
    case 'wood':
      return material.family === 'Hardwoods & Shafts';
    case 'hide':
      return material.family === 'Hides & Scales';
    case 'structural':
      return (
        material.family === 'Metals & Alloys' ||
        material.family === 'Hardwoods & Shafts' ||
        material.family === 'Hides & Scales'
      );
    case 'monster_core':
      return material.family === 'Monster Cores';
    case 'gemstone':
      return material.family === 'Gemstones & Runes';
    case 'runic':
      return (
        material.family === 'Gemstones & Runes' ||
        RUNIC_COMPATIBLE_IDS.has(material.id)
      );
  }
}

export function getQualityTierOrder(id: QualityClassId): number {
  return QUALITY_CLASSES.find((q) => q.id === id)?.tierOrder ?? 1;
}

export function isGemVesselAccessory(typeId: EquipmentTypeId): boolean {
  return typeId === 'rings' || typeId === 'bracelets' || typeId === 'necklaces';
}

export function getRpgCategory(typeId: EquipmentTypeId): RpgItemStats['category'] {
  if (typeId === 'pickaxes') return 'pickaxe';
  if (typeId === 'forge_hammers') return 'hammer';
  if (
    typeId === 'orbs' ||
    typeId === 'staves' ||
    typeId === 'rings' ||
    typeId === 'bracelets' ||
    typeId === 'necklaces'
  ) {
    return 'magic';
  }
  if (typeId === 'shields') return 'shield';
  if (
    typeId === 'helmets' ||
    typeId === 'chestplates' ||
    typeId === 'light_armor' ||
    typeId === 'gauntlets' ||
    typeId === 'greaves' ||
    typeId === 'cloaks'
  ) {
    return 'armor';
  }
  return 'weapon';
}

function getBaseWeaponSpeedAndRange(typeId: EquipmentTypeId): { speed: number; range: number; basePen: number } {
  switch (typeId) {
    case 'daggers':
      return { speed: 1.92, range: 1.1, basePen: 8 };
    case 'shortswords':
      return { speed: 1.42, range: 1.4, basePen: 6 };
    case 'longswords':
      return { speed: 1.18, range: 1.8, basePen: 10 };
    case 'greatswords':
      return { speed: 0.78, range: 2.4, basePen: 18 };
    case 'axes':
      return { speed: 0.98, range: 1.6, basePen: 16 };
    case 'warhammers':
      return { speed: 0.85, range: 1.9, basePen: 26 };
    case 'spears':
      return { speed: 1.12, range: 2.9, basePen: 14 };
    case 'bows':
      return { speed: 1.32, range: 16, basePen: 10 };
    case 'crossbows':
      return { speed: 0.85, range: 20, basePen: 24 };
    default:
      return { speed: 1.15, range: 1.5, basePen: 8 };
  }
}

const CONSUMABLE_PURITY_EFFECT: Record<
  MaterialPurityId,
  {
    fuelHeatDelta: number;
    fuelSlagDelta: number;
    fuelTimeMult: number;
    temperBonus: number;
    fluxScale: number;
    quenchScale: number;
    luckDelta: number;
  }
> = {
  Cracked: {
    fuelHeatDelta: -6,
    fuelSlagDelta: 4,
    fuelTimeMult: 1.1,
    temperBonus: -2.5,
    fluxScale: 0.72,
    quenchScale: 0.74,
    luckDelta: -2,
  },
  Impure: {
    fuelHeatDelta: -3,
    fuelSlagDelta: 2,
    fuelTimeMult: 1.05,
    temperBonus: -1.0,
    fluxScale: 0.88,
    quenchScale: 0.9,
    luckDelta: -1,
  },
  Standard: {
    fuelHeatDelta: 0,
    fuelSlagDelta: 0,
    fuelTimeMult: 1.0,
    temperBonus: 0,
    fluxScale: 1.0,
    quenchScale: 1.0,
    luckDelta: 0,
  },
  Pure: {
    fuelHeatDelta: 5,
    fuelSlagDelta: -2,
    fuelTimeMult: 0.94,
    temperBonus: 2.0,
    fluxScale: 1.24,
    quenchScale: 1.22,
    luckDelta: 2,
  },
  Radiant: {
    fuelHeatDelta: 10,
    fuelSlagDelta: -4,
    fuelTimeMult: 0.88,
    temperBonus: 4.0,
    fluxScale: 1.5,
    quenchScale: 1.46,
    luckDelta: 4,
  },
  Primordial: {
    fuelHeatDelta: 16,
    fuelSlagDelta: -6,
    fuelTimeMult: 0.82,
    temperBonus: 6.5,
    fluxScale: 1.85,
    quenchScale: 1.75,
    luckDelta: 7,
  },
};

function getFuelMaxHeat(fuel: Material, fuelPurity: MaterialPurityId = 'Standard'): number {
  let base = 78;
  if (fuel.id === 'peat_fuel') base = 46;
  else if (fuel.id === 'wood_charcoal') base = 55;
  else if (fuel.id === 'deep_coal') base = 82;
  else if (fuel.id === 'dragon_coke') base = 100;
  else if (fuel.id === 'world_soul_coal') base = 116;
  return base + (CONSUMABLE_PURITY_EFFECT[fuelPurity]?.fuelHeatDelta ?? 0);
}

function getFluxMitigation(
  flux?: Material | null,
  fluxPurity: MaterialPurityId = 'Standard'
): { slagReduction: number; instabilityScale: number } {
  if (!flux) return { slagReduction: 0, instabilityScale: 1.0 };
  const scale = CONSUMABLE_PURITY_EFFECT[fluxPurity]?.fluxScale ?? 1.0;
  let baseSlag = Math.max(0, -flux.instability);
  let baseInstab = 0.85;
  if (flux.id === 'nether_sulfur') {
    baseSlag = 16;
    baseInstab = 0.65;
  } else if (flux.id === 'borax_flux') {
    baseSlag = 12;
    baseInstab = 0.72;
  } else if (flux.id === 'limestone_flux') {
    baseSlag = 5;
    baseInstab = 0.88;
  }
  const tightenedInstab = Math.max(
    0.42,
    Math.min(0.98, baseInstab - (scale - 1) * 0.12)
  );
  return {
    slagReduction: Number((baseSlag * scale).toFixed(1)),
    instabilityScale: Number(tightenedInstab.toFixed(2)),
  };
}

function getQuenchModifiers(
  quench?: Material | null,
  quenchPurity: MaterialPurityId = 'Standard'
): {
  crackMitigation: number;
  traitAwakenBonus: number;
  overheatRelief: number;
  preventsObsidianChip: boolean;
} {
  if (!quench) {
    return { crackMitigation: 0, traitAwakenBonus: 0, overheatRelief: 0, preventsObsidianChip: false };
  }
  const scale = CONSUMABLE_PURITY_EFFECT[quenchPurity]?.quenchScale ?? 1.0;
  const grade = PURITY_GRADE_SPECS[quenchPurity]?.grade ?? 3;
  const extraRelief = Math.max(0, (grade - 3) * 2);

  if (quench.id === 'glacial_amber') {
    return {
      crackMitigation: Number((20 * scale).toFixed(1)),
      traitAwakenBonus: Math.round(24 * scale),
      overheatRelief: 10 + extraRelief,
      preventsObsidianChip: true,
    };
  }
  if (quench.id === 'star_tallow') {
    return {
      crackMitigation: Number((15 * scale).toFixed(1)),
      traitAwakenBonus: Math.round(16 * scale),
      overheatRelief: 4 + extraRelief,
      preventsObsidianChip: true,
    };
  }
  if (quench.id === 'tempering_oil') {
    return {
      crackMitigation: Number((9 * scale).toFixed(1)),
      traitAwakenBonus: Math.round(9 * scale),
      overheatRelief: extraRelief,
      preventsObsidianChip: true,
    };
  }
  if (quench.id === 'cold_brine') {
    return {
      crackMitigation: Number((4 * scale).toFixed(1)),
      traitAwakenBonus: Math.round(5 * scale),
      overheatRelief: extraRelief,
      preventsObsidianChip: grade >= 5,
    };
  }
  return {
    crackMitigation: Number((Math.max(0, -quench.instability) * scale).toFixed(1)),
    traitAwakenBonus: Math.round(6 * scale),
    overheatRelief: extraRelief,
    preventsObsidianChip: grade >= 5,
  };
}

export interface WorkshopLuckBreakdown {
  totalLuck: number;
  baseLuck: number;
  loadoutLuck: number;
  displayLuck: number;
  fameLuck: number;
  catalystLuck: number;
}

export function computeWorkshopLuck(params: {
  fame: number;
  loadoutBonus: number; // from equipped weapons/armor/rings/bracelets/necklaces
  displayBonus: number; // from Arcane Pedestals & showcased Epic+ gear
  guildBonus: number; // from Arcanum + Cartel standing
  quenchId?: string | null;
  fuelPurity?: MaterialPurityId;
  fluxPurity?: MaterialPurityId;
  quenchPurity?: MaterialPurityId;
  activeRiskIds?: string[];
}): WorkshopLuckBreakdown {
  const baseLuck = 8;
  const loadoutLuck = Math.min(28, Math.max(0, Math.round(params.loadoutBonus)));
  const displayLuck = Math.min(14, Math.max(0, Math.round(params.displayBonus)));
  const fameLuck =
    Math.min(18, Math.floor(Math.max(0, params.fame) / 180)) +
    Math.min(8, Math.max(0, Math.round(params.guildBonus)));
  let catalystLuck = 0;
  const qScale = params.quenchPurity
    ? CONSUMABLE_PURITY_EFFECT[params.quenchPurity]?.quenchScale ?? 1.0
    : 1.0;
  if (params.quenchId === 'glacial_amber') catalystLuck += Math.round(12 * qScale);
  else if (params.quenchId === 'star_tallow') catalystLuck += Math.round(9 * qScale);
  else if (params.quenchId === 'tempering_oil') catalystLuck += Math.round(4 * qScale);
  else if (params.quenchId === 'cold_brine') catalystLuck += Math.round(2 * qScale);

  if (params.fuelPurity) {
    catalystLuck += Math.round((CONSUMABLE_PURITY_EFFECT[params.fuelPurity]?.luckDelta ?? 0) * 0.5);
  }
  if (params.fluxPurity) {
    catalystLuck += Math.round((CONSUMABLE_PURITY_EFFECT[params.fluxPurity]?.luckDelta ?? 0) * 0.5);
  }

  const risks = params.activeRiskIds ?? [];
  if (risks.includes('volatile_flux')) catalystLuck += 6;
  if (risks.includes('abyssal_quench')) catalystLuck += 8;

  const totalLuck = Math.max(
    4,
    Math.min(100, baseLuck + loadoutLuck + displayLuck + fameLuck + catalystLuck)
  );
  return {
    totalLuck,
    baseLuck,
    loadoutLuck,
    displayLuck,
    fameLuck,
    catalystLuck,
  };
}

function deriveElementAndStatusFromSlots(
  slots: SlotSelection[],
  blueprint: Blueprint,
  powerBasis: number,
  execScale: number
): {
  elementalDamage: { type: ElementType; amount: number } | null;
  bleedDamage: number;
  stunChance: number;
  lifestealPct: number;
  critBonus: number;
  critDmgBonus: number;
  speedMod: number;
  penBonus: number;
  durabilityMod: number;
  magicBonus: number;
  castSpeedSocketBonus: number;
  rareDropSocketBonus: number;
  dormantSocketWarnings: string[];
  activeSocketSources: string[];
} {
  let fireScore = 0;
  let iceScore = 0;
  let lightningScore = 0;
  let poisonScore = 0;
  let arcaneScore = 0;
  let bleedScore = 0;
  let stunScore = 0;
  let lifestealScore = 0;
  let critBonus = 0;
  let critDmgBonus = 0;
  let speedMod = 0;
  let penBonus = 0;
  let durabilityMod = 0;
  let magicBonus = 0;
  let castSpeedSocketBonus = 0;
  let rareDropSocketBonus = 0;
  const dormantSocketWarnings: string[] = [];
  const activeSocketSources: string[] = [];

  slots.forEach((s, idx) => {
    const pMult = PURITY_STAT_MULT[s.purity];
    const id = s.material.id;
    const slotSpec = blueprint.slotSpecs[idx];
    const inSpecializedSocket = isSpecializedSocket(slotSpec?.kind);

    // Physical density trade-offs apply in any slot
    if (s.material.density >= 1.1) {
      durabilityMod += 16 * pMult;
      speedMod -= 0.09;
      penBonus += 5;
    } else if (s.material.density > 0 && s.material.density <= 0.72) {
      speedMod += 0.12 * pMult;
      critBonus += 4 * pMult;
    }

    // Physical structural bonuses
    if (
      id === 'carbon_steel' ||
      id === 'bloodoak' ||
      id === 'bloodstone' ||
      id === 'alpha_tusk_ivory' ||
      id === 'chitin_plate'
    ) {
      bleedScore += (id === 'bloodstone' ? 12 : id === 'chitin_plate' ? 10 : 7) * pMult;
      if (id === 'chitin_plate') penBonus += 8 * pMult;
    }
    if (id === 'obsidian_iron' || id === 'glacial_obsidian' || id === 'celestial_iridium') {
      penBonus += (id === 'celestial_iridium' ? 20 : 14) * pMult;
      if (id === 'obsidian_iron') durabilityMod -= 14;
      if (id === 'celestial_iridium') durabilityMod += 28 * pMult;
    }
    if (id === 'titan_spark' || id === 'adamant' || id === 'ironbark' || id === 'bronze' || id === 'alpha_tusk_ivory') {
      stunScore += (id === 'titan_spark' ? 12 : 6) * pMult;
      durabilityMod += 14 * pMult;
    }
    if (
      id === 'mithril' ||
      id === 'blazemithril' ||
      id === 'whisperwillow' ||
      id === 'astral_silk' ||
      id === 'celestial_cypress' ||
      id === 'shadow_pelt'
    ) {
      speedMod += 0.14 * pMult;
      critBonus += 6 * pMult;
    }

    // High-tier RPG affixes (Elemental Damage, Lifesteal %, Cast Speed %, Rare Drop %)
    // ONLY awaken when slotted into a Specialized Socket (Monster Core / Gemstone / Runic)
    const grantsFire =
      id === 'embersteel' ||
      id === 'blazemithril' ||
      id === 'cinder_heart' ||
      id === 'drake_carapace' ||
      id === 'sunstone' ||
      id === 'orichalcum_ore' ||
      id === 'orichalcum_steel' ||
      id === 'phoenix_ash_plume' ||
      id === 'pyroclast_ruby' ||
      id === 'pyrite_dust';
    const grantsIce =
      id === 'frostsilver' ||
      id === 'glacial_obsidian' ||
      id === 'frost_marrow' ||
      id === 'glacier_heart';
    const grantsLightning = id === 'storm_gland' || id === 'malachite_ore';
    const grantsPoison = id === 'venom_sac' || id === 'basilisk_hide';
    const grantsArcane =
      id === 'silver_alloy' ||
      id === 'void_titanium' ||
      id === 'star_iron' ||
      id === 'astral_adamant' ||
      id === 'sapphire' ||
      id === 'astral_quartz' ||
      id === 'heart_ebony' ||
      id === 'celestial_iridium' ||
      id === 'chrono_void_alloy' ||
      id === 'lumina_sap' ||
      id === 'chronos_core' ||
      id === 'void_opal';
    const grantsLifesteal =
      id === 'bloodoak' ||
      id === 'bloodstone' ||
      id === 'abyssal_shard' ||
      id === 'shadow_pelt' ||
      id === 'void_opal' ||
      id === 'phoenix_ash_plume';

    if (!inSpecializedSocket) {
      if (grantsFire || grantsIce || grantsLightning || grantsPoison || grantsLifesteal) {
        dormantSocketWarnings.push(
          `${s.material.name} elemental/lifesteal affix dormant — requires a Monster Core, Gemstone, or Runic socket.`
        );
      }
      // Basic structural metals still contribute a small magic conduit stat if it's an arcane metal
      if (grantsArcane) {
        magicBonus += s.material.tier * 2.1 * pMult;
      }
      return;
    }

    const hasSpecializedAffix =
      grantsFire ||
      grantsIce ||
      grantsLightning ||
      grantsPoison ||
      grantsArcane ||
      grantsLifesteal ||
      id === 'garnet' ||
      id === 'pyroclast_ruby' ||
      id === 'astral_quartz' ||
      id === 'sunstone' ||
      id === 'void_opal';
    if (hasSpecializedAffix) {
      activeSocketSources.push(`${s.material.name} (${slotSpec?.label ?? 'Socket'})`);
    }

    if (grantsFire) {
      const fireW =
        id === 'phoenix_ash_plume'
          ? 24
          : id === 'cinder_heart' || id === 'orichalcum_steel'
          ? 19
          : id === 'pyrite_dust'
          ? 6
          : 13;
      fireScore += fireW * pMult;
      critDmgBonus += (id === 'pyrite_dust' ? 6 : 16) * pMult;
      magicBonus += (id === 'pyrite_dust' ? 4 : 14) * pMult;
    }
    if (grantsIce) {
      iceScore += (id === 'glacier_heart' ? 24 : id === 'frost_marrow' ? 18 : 11) * pMult;
      critBonus += (id === 'glacier_heart' ? 8 : 5) * pMult;
      magicBonus += (id === 'glacier_heart' ? 16 : 10) * pMult;
      if (id === 'glacier_heart') stunScore += 7 * pMult;
    }
    if (grantsLightning) {
      lightningScore += (id === 'storm_gland' ? 20 : 7) * pMult;
      speedMod += (id === 'storm_gland' ? 0.18 : 0.06) * pMult;
      stunScore += (id === 'storm_gland' ? 9 : 3) * pMult;
      magicBonus += (id === 'storm_gland' ? 14 : 6) * pMult;
      castSpeedSocketBonus += 8 * pMult;
    }
    if (grantsPoison) {
      poisonScore += 15 * pMult;
      bleedScore += 5 * pMult;
      critBonus += 4 * pMult;
    }
    if (grantsArcane) {
      arcaneScore += s.material.tier * 3.1 * pMult;
      magicBonus += s.material.tier * 5.2 * pMult;
      if (slotSpec?.kind === 'runic' || slotSpec?.kind === 'gemstone') {
        castSpeedSocketBonus += (4 + s.material.tier * 1.4) * pMult;
        rareDropSocketBonus += (2 + s.material.tier * 0.9) * pMult;
      }
      if (id === 'star_iron' || id === 'astral_adamant' || id === 'celestial_iridium') {
        critDmgBonus += 24 * pMult;
      }
      if (id === 'chronos_core' || id === 'chrono_void_alloy') {
        speedMod += 0.2 * pMult;
        critBonus += 9 * pMult;
        penBonus += 14 * pMult;
      }
    }
    if (grantsLifesteal) {
      lifestealScore +=
        id === 'abyssal_shard'
          ? 10 * pMult
          : id === 'void_opal' || id === 'shadow_pelt'
          ? 7 * pMult
          : id === 'phoenix_ash_plume'
          ? 5 * pMult
          : 4 * pMult;
    }
    if (id === 'garnet' || id === 'pyroclast_ruby') {
      critBonus += (id === 'pyroclast_ruby' ? 12 : 8) * pMult;
      critDmgBonus += (id === 'pyroclast_ruby' ? 28 : 18) * pMult;
    }
    if (id === 'astral_quartz' || id === 'sunstone' || id === 'void_opal') {
      rareDropSocketBonus += (id === 'void_opal' ? 9 : 6) * pMult;
      castSpeedSocketBonus += (id === 'astral_quartz' ? 10 : 6) * pMult;
    }
  });

  const elems: { type: ElementType; score: number }[] = [
    { type: 'Fire', score: fireScore },
    { type: 'Ice', score: iceScore },
    { type: 'Lightning', score: lightningScore },
    { type: 'Poison', score: poisonScore },
    { type: 'Arcane', score: arcaneScore },
  ];
  elems.sort((a, b) => b.score - a.score);
  const topElem = elems[0];
  const elementalDamage =
    topElem.score >= 5
      ? {
          type: topElem.type,
          amount: Math.max(3, Math.round((topElem.score * 0.65 + powerBasis * 0.14) * execScale)),
        }
      : null;

  return {
    elementalDamage,
    bleedDamage: bleedScore > 0 ? Math.max(2, Math.round(bleedScore * execScale)) : 0,
    stunChance: Math.min(45, Math.round(stunScore)),
    lifestealPct: Math.min(20, Math.round(lifestealScore)),
    critBonus: Math.round(critBonus),
    critDmgBonus: Math.round(critDmgBonus),
    speedMod,
    penBonus: Math.min(60, Math.round(penBonus)),
    durabilityMod: Math.round(durabilityMod),
    magicBonus: Math.round(magicBonus),
    castSpeedSocketBonus: Math.round(castSpeedSocketBonus),
    rareDropSocketBonus: Math.round(rareDropSocketBonus),
    dormantSocketWarnings: Array.from(new Set(dormantSocketWarnings)),
    activeSocketSources: Array.from(new Set(activeSocketSources)),
  };
}

export interface RpgValuationContext {
  materialCost?: number;
  blueprintTier?: BlueprintTier;
  avgMaterialTier?: number;
  baselineCombatScore?: number;
}

const BP_TIER_NATURAL_MAT_MAX: Record<BlueprintTier, number> = {
  Starter: 2.5,
  Apprentice: 3.5,
  Journeyman: 4.5,
  Veteran: 5.5,
  Master: 6.5,
  Mythic: 7.5,
};

function extractCoreCombatScores(stats: RpgItemStats): {
  coreCombatScore: number;
  affixVal: number;
} {
  let coreCombatScore = 18;
  const elemVal = stats.elementalDamage ? stats.elementalDamage.amount * 1.45 : 0;
  const affixVal =
    elemVal +
    (stats.bleedDamage ?? 0) * 1.2 +
    (stats.stunChance ?? 0) * 1.5 +
    (stats.lifestealPct ?? 0) * 3.2;

  if (stats.category === 'weapon') {
    const dps = (stats.attackPower ?? 10) * (stats.attackSpeed ?? 1.0);
    const critMult = 1 + ((stats.critChance ?? 5) / 100) * ((stats.critDamage ?? 150) / 100 - 1);
    const penFactor = 1 + (stats.armorPen ?? 0) / 120;
    coreCombatScore = dps * critMult * penFactor * 2.2;
  } else if (stats.category === 'magic') {
    const castFactor = 1 + (stats.castSpeed ?? 0) / 110;
    coreCombatScore =
      (stats.magicPower ?? 15) * castFactor * 2.0 +
      (stats.manaCapacity ?? 20) * 0.45 +
      (stats.manaRegen ?? 2) * 3.5;
  } else if (stats.category === 'armor' || stats.category === 'shield') {
    coreCombatScore =
      (stats.defense ?? 10) * 1.8 +
      (stats.magicResist ?? 8) * 1.4 +
      (stats.maxHealth ?? 20) * 0.5 +
      (stats.blockPower ?? 0) * 0.9 +
      Math.max(0, stats.dodgeMoveSpeed ?? 0) * 1.6;
  } else if (stats.category === 'pickaxe') {
    coreCombatScore =
      (stats.miningPower ?? 15) * 2.3 +
      (stats.gatherYieldPct ?? 10) * 1.4 +
      (stats.rareDropChancePct ?? 2) * 3.5;
  } else if (stats.category === 'hammer') {
    coreCombatScore =
      (stats.craftingSpeedPct ?? 10) * 2.1 +
      (stats.qualityBonusPct ?? 5) * 3.2;
  }

  return { coreCombatScore, affixVal };
}

export function computeRpgBaseValue(
  stats: RpgItemStats,
  qualityClass: QualityClassId,
  durability: number,
  maxDurability: number,
  typeId: EquipmentTypeId,
  marketEvent?: MarketEventSpec | null,
  valuationContext?: RpgValuationContext
): {
  baseValue: number;
  warriorOffer: number;
  rogueOffer: number;
  mageOffer: number;
  warriorBonusPct: number;
  rogueBonusPct: number;
  mageBonusPct: number;
} {
  const { coreCombatScore, affixVal } = extractCoreCombatScores(stats);

  const qcBreak = QUALITY_CEILING_BREAKTHROUGH[qualityClass] ?? 1.0;
  const effectiveCombatScore = Math.max(1, coreCombatScore / Math.max(0.5, qcBreak));
  const effectiveAffixScore = affixVal / Math.max(0.5, qcBreak);

  const qualMult = QUALITY_VALUE_MULT[qualityClass] ?? 1.0;
  const durRatio = maxDurability > 0 ? Math.max(0.25, Math.min(1, durability / maxDurability)) : 1;
  const marketMult = marketEvent?.sellTypeMultipliers[typeId] ?? 1.0;

  let unscaledValue: number;
  const matCost = valuationContext?.materialCost;
  if (matCost !== undefined && matCost > 0) {
    // Cushion sub-600g early crafts (Basic Shop has 3.4x markup over market price)
    const earlyShopCushion =
      matCost < 600 ? 1 + 1.15 * Math.pow(1 - matCost / 600, 1.5) : 1.0;
    const overTier =
      valuationContext?.blueprintTier && valuationContext?.avgMaterialTier
        ? Math.max(
            0,
            valuationContext.avgMaterialTier -
              BP_TIER_NATURAL_MAT_MAX[valuationContext.blueprintTier]
          )
        : 0;
    const tierMatchEfficiency = Math.max(0.4, 1 - overTier * 0.16);
    const baselineScore = valuationContext?.baselineCombatScore ?? 0;
    const statRatio =
      baselineScore > 0
        ? Math.max(0.86, Math.min(1.14, Math.pow(effectiveCombatScore / baselineScore, 0.35)))
        : 1.0;
    const affixFactor =
      1 + Math.min(0.14, effectiveAffixScore / Math.max(55, effectiveCombatScore * 2.2));
    unscaledValue =
      matCost * earlyShopCushion * tierMatchEfficiency * statRatio * affixFactor;
  } else {
    const statBaseValue = 0.65 * Math.pow(effectiveCombatScore, 1.65);
    const activeAffixValue =
      effectiveAffixScore > 0
        ? effectiveAffixScore * Math.max(6, Math.pow(effectiveCombatScore, 0.58))
        : 0;
    unscaledValue = statBaseValue + activeAffixValue;
  }

  const baseValue = Math.max(
    8,
    Math.round(unscaledValue * qualMult * (0.45 + 0.55 * durRatio) * marketMult)
  );

  const warriorSignals = [
    (stats.attackPower ?? 0) >= 24,
    (stats.defense ?? 0) >= 20,
    (stats.blockPower ?? 0) >= 15,
    (stats.stunChance ?? 0) >= 6,
    (stats.armorPen ?? 0) >= 18,
    (stats.maxHealth ?? 0) >= 160,
  ].filter(Boolean).length;
  const rogueSignals = [
    (stats.attackSpeed ?? 0) >= 1.25,
    (stats.critChance ?? 0) >= 14,
    (stats.dodgeMoveSpeed ?? 0) >= 8,
    (stats.bleedDamage ?? 0) > 0,
    (stats.critDamage ?? 0) >= 175,
  ].filter(Boolean).length;
  const mageSignals = [
    (stats.magicPower ?? 0) >= 18,
    (stats.castSpeed ?? 0) >= 12,
    (stats.manaCapacity ?? 0) >= 25,
    Boolean(stats.elementalDamage),
    (stats.magicResist ?? 0) >= 120,
  ].filter(Boolean).length;

  const warriorBonusPct = warriorSignals > 0 ? Math.min(45, 25 + (warriorSignals - 1) * 5) : 0;
  const rogueBonusPct = rogueSignals > 0 ? Math.min(45, 25 + (rogueSignals - 1) * 5) : 0;
  const mageBonusPct = mageSignals > 0 ? Math.min(45, 25 + (mageSignals - 1) * 5) : 0;

  return {
    baseValue,
    warriorOffer: Math.max(6, Math.round(baseValue * (1 + warriorBonusPct / 100))),
    rogueOffer: Math.max(6, Math.round(baseValue * (1 + rogueBonusPct / 100))),
    mageOffer: Math.max(6, Math.round(baseValue * (1 + mageBonusPct / 100))),
    warriorBonusPct,
    rogueBonusPct,
    mageBonusPct,
  };
}

export function computeForgeProjection(input: ForgeSimInputs): ForgeProjection {
  const {
    blueprint,
    slots,
    fuel,
    fuelPurity = 'Standard',
    flux = null,
    fluxPurity = 'Standard',
    quench = null,
    quenchPurity = 'Standard',
    workshopSynergies,
    blacksmithBonus,
    mainXp,
    typeXp,
    blueprintXp,
    hammerTier,
    activeRiskIds,
  } = input;

  const consumableUnits = Math.max(1, Math.ceil(blueprint.difficulty / 28));
  const fuelEff = CONSUMABLE_PURITY_EFFECT[fuelPurity];
  const fluxEff = CONSUMABLE_PURITY_EFFECT[fluxPurity];
  const quenchEff = CONSUMABLE_PURITY_EFFECT[quenchPurity];

  let materialCost =
    Math.round(fuel.baseMarketCost * consumableUnits * PURITY_COST_MULT[fuelPurity]) +
    (flux ? Math.round(flux.baseMarketCost * PURITY_COST_MULT[fluxPurity]) : 0) +
    (quench ? Math.round(quench.baseMarketCost * PURITY_COST_MULT[quenchPurity]) : 0);

  let avgStatFactor = 0;
  let totalWeightRaw = 0;
  let avgInstability = 0;
  let maxMaterialHeat = 0;
  let totalUnits = 0;

  const quenchMod = getQuenchModifiers(quench, quenchPurity);
  const fluxMod = getFluxMitigation(flux, fluxPurity);
  const heatSyn = workshopSynergies?.heatRetentionPct ?? 0;
  const temperSyn = workshopSynergies?.temperPrecisionPct ?? 0;
  const staffQualityBonus = blacksmithBonus?.qualityBonusPct ?? 0;

  const traitMap = new Map<string, { score: number; source: string; dormant: boolean }>();

  slots.forEach((slot, idx) => {
    const qty = blueprint.slotQuantities[idx] ?? 1;
    totalUnits += qty;

    const pCost = PURITY_COST_MULT[slot.purity];
    const pStat = PURITY_STAT_MULT[slot.purity];

    materialCost += Math.round(qty * slot.material.baseMarketCost * pCost);
    avgStatFactor += (1 + slot.material.tier * 0.14) * pStat * qty;
    totalWeightRaw += qty * slot.material.density;
    avgInstability +=
      (slot.material.instability * fluxMod.instabilityScale + PURITY_RISK_DELTA[slot.purity]) * qty;
    maxMaterialHeat = Math.max(maxMaterialHeat, slot.material.optimalHeat);

    const slotSpec = blueprint.slotSpecs[idx];
    const inSpecialized = isSpecializedSocket(slotSpec?.kind);

    slot.material.specialEffects.forEach((fx) => {
      const isHighTierFx =
        /fire|ice|frost|lightning|poison|lifesteal|arcane|cast|rare drop|mana/i.test(fx);
      const dormant = isHighTierFx && !inSpecialized;
      const baseChance = dormant
        ? 0
        : 34 +
          slot.material.tier * 6 +
          quenchMod.traitAwakenBonus +
          (slot.purity === 'Pure'
            ? 12
            : slot.purity === 'Radiant'
            ? 24
            : slot.purity === 'Primordial'
            ? 35
            : 0);
      const prev = traitMap.get(fx);
      if (!prev || baseChance > prev.score) {
        traitMap.set(fx, { score: baseChance, source: slot.material.name, dormant });
      }
    });
  });

  const denom = Math.max(1, totalUnits);
  const normalizedStatFactor = avgStatFactor / denom;
  const meanInstability = avgInstability / denom;

  const activeRisks = RISK_MODIFIERS.filter((r) => activeRiskIds.includes(r.id));
  const riskCeiling = activeRisks.reduce((acc, r) => acc + r.ceilingBonus, 0);
  const riskSlag = activeRisks.reduce((acc, r) => acc + r.slagRiskPenalty, 0);
  const riskTrait = activeRisks.reduce((acc, r) => acc + r.traitBonusChance, 0);
  const riskWeightShift = activeRisks.reduce((acc, r) => acc + r.weightShift, 0);

  const mainNorm = Math.min(200, Math.max(0, mainXp)) / 200;
  const typeNorm = Math.min(200, Math.max(0, typeXp)) / 200;
  const bpNorm = Math.min(150, Math.max(0, blueprintXp)) / 150;
  const sb = input.skillBonuses;
  const luckScore = Math.max(0, Math.min(100, Math.round(input.luck ?? 20)));
  const executionSkill = Math.max(
    10,
    Math.min(100, input.executionSkill + (sb?.executionBonusPct ?? 0))
  );

  const effectiveReadiness =
    mainXp * 0.36 +
    typeXp * 0.44 +
    blueprintXp * 0.28 +
    hammerTier * 3.6 +
    heatSyn * 0.14 +
    temperSyn * 0.14 +
    staffQualityBonus * 0.3;
  const readinessDelta = Math.round(effectiveReadiness - blueprint.difficulty);

  // Crafting Difficulty Band Mechanics
  const band = blueprint.archetypeDifficultyBand;
  const difficultyGuidance: string[] = [];
  let bandSlagDelta = 0;
  let bandPowerMult = 1.0;
  let heatToleranceGrace = 8 + (sb?.heatToleranceBonus ?? 0);

  if (band === 'Beginner') {
    heatToleranceGrace = 18 + (sb?.heatToleranceBonus ?? 0);
    bandSlagDelta = -7; // forgiving slag buildup
    difficultyGuidance.push(
      'Beginner Forging (Diff 5–25): Wide heat tolerance (+18° grace), low Slag risk, forgiving low Main XP.'
    );
  } else if (band === 'Intermediate') {
    heatToleranceGrace = 8 + (sb?.heatToleranceBonus ?? 0);
    const hasOptimalQuench =
      quench?.id === 'tempering_oil' ||
      quench?.id === 'glacial_amber' ||
      quench?.id === 'star_tallow';
    const typeDeficit = typeXp < Math.max(4, blueprint.recommendedTypeXp * 0.45);
    if (!hasOptimalQuench) {
      bandSlagDelta += 7;
      bandPowerMult *= 0.92;
      difficultyGuidance.push(
        'Intermediate Precision: Pair Tempering Oil, Glacial Amber, or Star-Tallow Quench to avoid -8% stat penalty.'
      );
    }
    if (typeDeficit) {
      bandPowerMult *= 0.9;
      difficultyGuidance.push(
        `Moderate Type XP needed (~${Math.round(blueprint.recommendedTypeXp * 0.45)} ${blueprint.typeName} XP) to avoid -10% edge dulling.`
      );
    }
    if (hasOptimalQuench && !typeDeficit) {
      difficultyGuidance.push('Intermediate Mastery Met: Optimal Quench & Type XP stabilizing edge geometry.');
    }
  } else if (band === 'Veteran') {
    heatToleranceGrace = 5 + (sb?.heatToleranceBonus ?? 0);
    const strongFlux = flux?.id === 'borax_flux' || flux?.id === 'nether_sulfur';
    if (!strongFlux) {
      bandSlagDelta += 16;
      difficultyGuidance.push(
        'Veteran Alloy Stress: Heavy multi-slot volume spikes Slag (+16%) without Borax or Volcanic Sulfur Flux.'
      );
    }
    if (fuel.tier < 3) {
      bandSlagDelta += 8;
      difficultyGuidance.push('Veteran Hearth Demand: Deep Coal or Dragon-Coke recommended for uniform heat.');
    }
    if (strongFlux && fuel.tier >= 3) {
      difficultyGuidance.push('Veteran Crucible Stabilized: Strong Fuel & Flux keeping heavy slag suppressed.');
    }
  } else {
    // Master & Mythic
    heatToleranceGrace = 2 + (sb?.heatToleranceBonus ?? 0);
    const highEndQuench = quench?.id === 'glacial_amber' || quench?.id === 'star_tallow';
    if (!highEndQuench) {
      bandSlagDelta += 18;
      bandPowerMult *= 0.88;
      difficultyGuidance.push(
        'Master/Mythic Brittle Quench Window: Needs Glacial Amber or Star-Tallow (-18% Slag & full ceiling access).'
      );
    }
    if (mainXp < blueprint.requiredMainXpLevel || typeXp < blueprint.requiredTypeXpLevel) {
      bandSlagDelta += 14;
      bandPowerMult *= 0.86;
      difficultyGuidance.push(
        `Strict XP Discipline: Requires Main Lv.${blueprint.requiredMainXpLevel} & ${blueprint.typeName} Lv.${blueprint.requiredTypeXpLevel}.`
      );
    }
    if (highEndQuench && mainXp >= blueprint.requiredMainXpLevel && typeXp >= blueprint.requiredTypeXpLevel) {
      difficultyGuidance.push('Masterwork Harmony: Strict XP, Quench window & specialized sockets aligned.');
    }
  }

  const fuelMaxHeat = Math.min(
    125,
    getFuelMaxHeat(fuel, fuelPurity) + Math.floor(heatSyn * 0.18) + quenchMod.overheatRelief
  );

  let heatMatchWarning: string | null = null;
  let heatPenalty = 0;
  if (maxMaterialHeat > fuelMaxHeat + heatToleranceGrace) {
    heatMatchWarning = `${fuel.name} (${fuelPurity}, cap ${fuelMaxHeat}°) struggles to reach ${maxMaterialHeat}° needed for slotted materials (+22% Slag risk).`;
    heatPenalty = 22;
  }

  const volatileStress = slots.some(
    (s) => s.material.id === 'obsidian_iron' || s.material.family === 'Monster Cores'
  )
    ? 6
    : 0;

  const adjustedReadinessForSlag =
    band === 'Beginner' ? Math.max(-4, readinessDelta) : readinessDelta;

  const rawSlagRisk =
    11 +
    meanInstability * 0.85 +
    fuel.instability +
    fuelEff.fuelSlagDelta +
    riskSlag +
    heatPenalty +
    bandSlagDelta +
    volatileStress -
    fluxMod.slagReduction -
    quenchMod.crackMitigation * 0.85 -
    temperSyn * 0.35 -
    heatSyn * 0.25 -
    adjustedReadinessForSlag * 0.42 -
    hammerTier * 1.4 -
    staffQualityBonus * 0.28 -
    (sb?.slagRiskReductionPct ?? 0);

  const slagRiskPercent = Math.max(2, Math.min(92, Math.round(rawSlagRisk)));

  // Apply statProfile & Material Tier Stat Multiplier (Tier 6-7 metals push past normal ceilings)
  const matTierStatMult = computeMaterialTierStatMult(slots, blueprint);
  const statCeilingValue = Math.round(blueprint.statCeilings.primaryStatMax * matTierStatMult);
  const spatialPowerBoost = heatSyn * 0.004 + temperSyn * 0.004;
  const skillPowerMult = 1 + (sb?.forgePowerPct ?? 0) / 100;
  const rawPowerMin = Math.round(
    blueprint.basePowerMin *
      normalizedStatFactor *
      Math.sqrt(matTierStatMult) *
      0.86 *
      bandPowerMult *
      skillPowerMult *
      (1 + spatialPowerBoost * 0.5)
  );
  const rawPowerMax = Math.round(
    blueprint.basePowerMax *
      normalizedStatFactor *
      matTierStatMult *
      bandPowerMult *
      skillPowerMult *
      (1.35 + hammerTier * 0.04 + riskCeiling / 160)
  );

  const projectedPowerMin = Math.max(4, Math.min(statCeilingValue, rawPowerMin));
  const projectedPowerMax = Math.max(
    projectedPowerMin,
    Math.min(statCeilingValue, Math.max(projectedPowerMin + 2, rawPowerMax))
  );

  const weightSkillMult = Math.max(0.6, 1 - (sb?.weightReductionPct ?? 0) / 100);
  const baseWeight = Math.max(
    0.1,
    totalWeightRaw *
      (0.24 + blueprint.baseVolume * 0.08) *
      (blueprint.statProfile.weightMult ?? 1.0) *
      (1 + riskWeightShift) *
      weightSkillMult
  );
  const projectedWeightMin = Number((baseWeight * 0.91).toFixed(2));
  const projectedWeightMax = Number((baseWeight * 1.11).toFixed(2));

  // 5 Quality Drivers: 3-Tier XP, Tools, Tempering, Risks & Purity, and Luck
  const xpScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(mainNorm * 28 + typeNorm * 38 + bpNorm * 24 + Math.max(-22, Math.min(10, readinessDelta * 0.22)))
    )
  );
  const toolsScore = Math.max(
    0,
    Math.min(
      35,
      Number((hammerTier * 2.4 + Math.min(8, staffQualityBonus * 0.16) + Math.min(3, (heatSyn + temperSyn) * 0.05)).toFixed(1))
    )
  );
  const consumableTemperMod =
    fuelEff.temperBonus * 0.5 +
    (flux ? fluxEff.temperBonus * 0.4 : 0) +
    (quench ? quenchEff.temperBonus * 0.65 : 0);
  const temperScore = Math.max(
    0,
    Math.min(
      35,
      Number(
        (
          (executionSkill / 100) * 18 +
          (quenchMod.traitAwakenBonus / 24) * 9 +
          Math.min(5, temperSyn * 0.15) +
          Math.min(3, fluxMod.slagReduction * 0.2) +
          consumableTemperMod -
          (heatPenalty > 0 ? 8 : 0)
        ).toFixed(1)
      )
    )
  );
  const consumablePurityList: MaterialPurityId[] = [fuelPurity];
  if (flux) consumablePurityList.push(fluxPurity);
  if (quench) consumablePurityList.push(quenchPurity);
  const consumableWeight = 0.35;
  const totalPurityWeight = denom + consumablePurityList.length * consumableWeight;

  const avgPurityMastery =
    (slots.reduce(
      (acc, s, idx) => acc + PURITY_MASTERY_BONUS[s.purity] * (blueprint.slotQuantities[idx] ?? 1),
      0
    ) +
      consumablePurityList.reduce(
        (acc, p) => acc + PURITY_MASTERY_BONUS[p] * consumableWeight,
        0
      )) /
    totalPurityWeight;
  const avgPurityGrade = Number(
    (
      (slots.reduce(
        (acc, s, idx) =>
          acc + PURITY_GRADE_SPECS[s.purity].grade * (blueprint.slotQuantities[idx] ?? 1),
        0
      ) +
        consumablePurityList.reduce(
          (acc, p) => acc + PURITY_GRADE_SPECS[p].grade * consumableWeight,
          0
        )) /
      totalPurityWeight
    ).toFixed(2)
  );
  const purityClassMultiplier = Number(
    (
      (slots.reduce(
        (acc, s, idx) =>
          acc +
          PURITY_GRADE_SPECS[s.purity].classBreakthroughMult * (blueprint.slotQuantities[idx] ?? 1),
        0
      ) +
        consumablePurityList.reduce(
          (acc, p) => acc + PURITY_GRADE_SPECS[p].classBreakthroughMult * consumableWeight,
          0
        )) /
      totalPurityWeight
    ).toFixed(2)
  );
  const purityBellShift =
    (slots.reduce(
      (acc, s, idx) =>
        acc + PURITY_GRADE_SPECS[s.purity].bellCurveShift * (blueprint.slotQuantities[idx] ?? 1),
      0
    ) +
      consumablePurityList.reduce(
        (acc, p) => acc + PURITY_GRADE_SPECS[p].bellCurveShift * consumableWeight,
        0
      )) /
    totalPurityWeight;
  const avgMaterialTier =
    slots.reduce((acc, s, idx) => acc + s.material.tier * (blueprint.slotQuantities[idx] ?? 1), 0) / denom;
  const riskScore = Math.max(
    0,
    Math.min(
      32,
      Number(
        (
          Math.min(18, riskCeiling * 0.36) +
          Math.max(-6, Math.min(14, avgPurityMastery * 0.56)) +
          Math.min(4, avgMaterialTier * 0.65) +
          (fuel.id === 'world_soul_coal' ? 3 : 0)
        ).toFixed(1)
      )
    )
  );

  const masteryIndex = Number(
    Math.max(0, xpScore * 0.68 + toolsScore + temperScore + riskScore + avgPurityMastery * 0.45).toFixed(1)
  );
  const luckMultiplier = Number((0.2 + Math.pow(luckScore / 100, 1.2) * 1.9).toFixed(2));

  const tempDerived = deriveElementAndStatusFromSlots(slots, blueprint, projectedPowerMax, 1.0);

  const traitOdds = Array.from(traitMap.entries()).map(([trait, info]) => ({
    trait,
    probability: info.dormant
      ? 0
      : Math.max(
          12,
          Math.min(95, Math.round(info.score + riskTrait * 0.65 + blueprintXp * 0.28 + temperSyn * 0.2 + luckScore * 0.08))
        ),
    source: info.source,
    dormant: info.dormant,
  }));

  const category = getRpgCategory(blueprint.typeId);
  const baseSpeedSpec = getBaseWeaponSpeedAndRange(blueprint.typeId);
  const speedPreview = Math.max(
    0.45,
    (baseSpeedSpec.speed * (blueprint.statProfile.attackSpeedMult ?? 1)) - (baseWeight - 2.2) * 0.06
  );

  const projectedSecondarySummary =
    category === 'weapon'
      ? `Atk Speed ~${speedPreview.toFixed(2)}/s · Reach ${blueprint.statProfile.rangeOverride ?? baseSpeedSpec.range}m · Cap ${statCeilingValue} Atk`
      : isGemVesselAccessory(blueprint.typeId)
      ? `Gem Vessel (Cap ${statCeilingValue} Base) · Minimal innate stats; customize via Altar Gems`
      : category === 'magic'
      ? `Magic Power (Cap ${statCeilingValue}) · Cast Speed +${blueprint.statProfile.castSpeedBonus ?? 0}% · Mana Regen`
      : category === 'pickaxe'
      ? `Mining Power Cap ${statCeilingValue} · Yield +${blueprint.statProfile.gatherYieldBonus ?? 0}% · Rare Drop %`
      : category === 'hammer'
      ? `Crafting Speed Cap +${statCeilingValue}% · Quality Bonus +${blueprint.statProfile.qualityBonus ?? 0}%`
      : category === 'shield'
      ? `Defense Cap ${statCeilingValue} · Magic Res · Block Chance & Power`
      : `Defense Cap ${statCeilingValue} · Max Health · Dodge ${blueprint.statProfile.dodgeBonus ? `+${blueprint.statProfile.dodgeBonus}%` : 'Scaled'}`;

  // Smith Appraisal Precision Skill (0-100)
  const appraisalSkill = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        mainNorm * 26 +
          typeNorm * 24 +
          bpNorm * 18 +
          hammerTier * 2.4 +
          staffQualityBonus * 0.2 +
          (sb?.appraisalPrecisionBonus ?? 0)
      )
    )
  );
  const appraisalRank =
    appraisalSkill >= 85
      ? 'Grandmaster Appraisal'
      : appraisalSkill >= 60
      ? 'Master Appraiser'
      : appraisalSkill >= 35
      ? 'Seasoned Estimator'
      : 'Novice Eye';
  const appraisalMarginPct = Math.max(3, Math.round((100 - appraisalSkill) * 0.36 + 3));

  // Quality Class Ceiling enforcement by Blueprint Tier
  const maxOrderBase = getQualityTierOrder(blueprint.maxQualityClass);
  const exceptionalOrder = blueprint.exceptionalQualityClass
    ? getQualityTierOrder(blueprint.exceptionalQualityClass)
    : maxOrderBase;
  const exceptionalBreakthroughAllowed =
    blueprint.tier === 'Starter' && luckScore >= 26 && masteryIndex >= 20;
  const effectiveMaxQualityOrder = exceptionalBreakthroughAllowed
    ? Math.max(maxOrderBase, exceptionalOrder)
    : maxOrderBase;

  const maxQualityLabel = blueprint.exceptionalQualityClass
    ? `${blueprint.maxQualityClass} (${blueprint.exceptionalQualityClass} Rare Roll)`
    : blueprint.maxQualityClass === 'Mysterious'
    ? 'Mythic (Mysterious)'
    : blueprint.maxQualityClass;

  const adjustedSlagThreshold = Math.max(
    1,
    Math.min(94, slagRiskPercent + (55 - executionSkill) * 0.38 - luckScore * 0.06)
  );
  const nonSlagPool = Math.max(1, 100 - adjustedSlagThreshold);

  const epicMasteryGate = avgPurityGrade >= 4 ? 34 : 44;
  const epicBase =
    masteryIndex < epicMasteryGate
      ? 0
      : Math.min(12.5, Math.pow((masteryIndex - epicMasteryGate) / 115, 1.1) * 12.5);
  const epicMult = 1 + (sb?.epicPlusWeightPct ?? 0) / 100;
  let epicShare =
    effectiveMaxQualityOrder >= getQualityTierOrder('Epic')
      ? Math.min(
          nonSlagPool * 0.42,
          epicBase * (0.24 + Math.pow(luckScore / 100, 1.1) * 1.48) * purityClassMultiplier * epicMult
        )
      : 0;

  const uniqueMasteryGate = avgPurityGrade >= 5 ? 60 : 72;
  const uniqueBase =
    masteryIndex < uniqueMasteryGate
      ? 0
      : Math.min(4.2, Math.pow((masteryIndex - uniqueMasteryGate) / 96, 1.2) * 4.2);
  let uniqueShare =
    effectiveMaxQualityOrder >= getQualityTierOrder('Unique')
      ? Math.min(
          nonSlagPool * 0.18,
          uniqueBase * (0.16 + Math.pow(luckScore / 100, 1.25) * 1.5) * purityClassMultiplier * epicMult
        )
      : 0;

  const legendaryUnlocked =
    effectiveMaxQualityOrder >= getQualityTierOrder('Legendary') &&
    masteryIndex >= (avgPurityGrade >= 5.2 ? 84 : 96) &&
    hammerTier >= 6 &&
    temperScore >= 18;
  const legendaryGate = avgPurityGrade >= 5.2 ? 84 : 96;
  const legendaryBase = !legendaryUnlocked
    ? 0
    : Math.min(0.95, Math.pow((masteryIndex - legendaryGate) / 74, 1.32) * 0.95);
  const legMult = 1 + (sb?.legendaryChanceBoostPct ?? 0) / 100;
  let legendaryShare = Math.min(
    4.5,
    legendaryBase *
      (0.1 + Math.pow(luckScore / 100, 1.45) * 1.65) *
      (0.65 + purityClassMultiplier * 0.45) *
      legMult
  );

  const hasMysteriousCatalyst =
    activeRisks.length > 0 ||
    slots.some((s) => s.purity === 'Primordial') ||
    quench?.id === 'star_tallow' ||
    quench?.id === 'glacial_amber';
  const mysteriousGate = avgPurityGrade >= 5.5 ? 102 : 114;
  const mysteriousUnlocked =
    effectiveMaxQualityOrder >= getQualityTierOrder('Mysterious') &&
    masteryIndex >= mysteriousGate &&
    hammerTier >= 7 &&
    temperScore >= 21 &&
    hasMysteriousCatalyst;
  const mysteriousBase = !mysteriousUnlocked
    ? 0
    : Math.min(0.28, Math.pow((masteryIndex - mysteriousGate) / 56, 1.45) * 0.28);
  let mysteriousShare = Math.min(
    1.5,
    mysteriousBase *
      (0.06 + Math.pow(luckScore / 100, 1.6) * 1.75) *
      (0.55 + purityClassMultiplier * 0.55) *
      legMult
  );

  // Enforce exact tierOrder bounds (Epic = 5, Unique = 6, Legendary = 7, Mysterious = 8)
  if (effectiveMaxQualityOrder < 5) epicShare = 0;
  if (effectiveMaxQualityOrder < 6) uniqueShare = 0;
  if (effectiveMaxQualityOrder < 7) legendaryShare = 0;
  if (effectiveMaxQualityOrder < 8) mysteriousShare = 0;

  const highTierTotal = epicShare + uniqueShare + legendaryShare + mysteriousShare;
  const standardPool = Math.max(0, nonSlagPool - highTierTotal);

  const classWeights: Record<QualityClassId, number> = {
    Ruined: adjustedSlagThreshold,
    Common: 0,
    Uncommon: 0,
    Rare: 0,
    'Very Rare': 0,
    Epic: epicShare,
    Unique: uniqueShare,
    Legendary: legendaryShare,
    Mysterious: mysteriousShare,
  };

  const samples = 48;
  const baseCenter =
    masteryIndex * 0.6 +
    luckScore * 0.14 +
    purityBellShift +
    (sb?.rareQualityWeightPct ?? 0) * 0.28;
  for (let i = 0; i < samples; i++) {
    const u = (i + 0.5) / samples;
    const bellBias = (u - 0.5) * 38;
    const score = baseCenter + bellBias;
    const share = standardPool / samples;

    let targetClass: QualityClassId;
    if (score >= 76) targetClass = 'Very Rare';
    else if (score >= 52) targetClass = 'Rare';
    else if (score >= 30) targetClass = 'Uncommon';
    else targetClass = 'Common';

    // Clamp standard distribution into blueprint's quality cap
    const targetOrder = getQualityTierOrder(targetClass);
    if (targetOrder > effectiveMaxQualityOrder) {
      if (effectiveMaxQualityOrder >= 4) targetClass = 'Rare';
      else if (effectiveMaxQualityOrder >= 3) targetClass = 'Uncommon';
      else targetClass = 'Common';
    }
    classWeights[targetClass] += share;
  }

  // Starter exceptional Rare breakthrough cap: keep Rare modest (<18%) so Starter feels genuinely Uncommon-capped
  if (blueprint.tier === 'Starter' && classWeights.Rare > 18) {
    const excess = classWeights.Rare - 18;
    classWeights.Rare = 18;
    classWeights.Uncommon += excess;
  }

  const epicPlusOddsPercent = Number(
    Math.min(35, epicShare + uniqueShare + legendaryShare + mysteriousShare).toFixed(1)
  );
  const legendaryOddsPercent = Number(legendaryShare.toFixed(2));
  const mysteriousOddsPercent = Number(mysteriousShare.toFixed(2));

  const midPower = (projectedPowerMin + projectedPowerMax) / 2;
  const midWeight = Number(((projectedWeightMin + projectedWeightMax) / 2).toFixed(2));
  const baselineSnap = buildRpgStatsSnapshot({
    blueprint,
    slots,
    qualityClass: 'Rare',
    execScale: 1.0,
    rolledPower: Math.max(2, Math.round(midPower)),
    rolledWeight: midWeight,
    matTierStatMult,
  });
  const baselineCombatScore = extractCoreCombatScores(baselineSnap.rpgStats).coreCombatScore;
  const valuationCtx: RpgValuationContext = {
    materialCost,
    blueprintTier: blueprint.tier,
    avgMaterialTier,
    baselineCombatScore,
  };
  const err = appraisalMarginPct / 100;

  const classForecasts: QualityClassForecast[] = QUALITY_CLASSES.map((qSpec) => {
    const qc = qSpec.id;
    const isCapped = qSpec.tierOrder > effectiveMaxQualityOrder;
    const [execMin, execMax] = QUALITY_EXEC_MULT[qc];
    const qcCap = Math.max(4, Math.round(statCeilingValue * QUALITY_CEILING_BREAKTHROUGH[qc]));
    const trueMin = Math.max(
      2,
      Math.min(
        qcCap,
        Math.round(midPower * 0.86 * execMin)
      )
    );
    const trueMax = Math.max(
      trueMin,
      Math.min(
        qcCap,
        Math.round(midPower * 1.08 * execMax)
      )
    );
    const minPower = Math.max(2, Math.min(qcCap, Math.round(trueMin * (1 - err * 0.65))));
    const maxPower = Math.max(
      minPower,
      Math.min(qcCap, Math.round(trueMax * (1 + err * 0.75)))
    );

    const lowSnap = buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: qc,
      execScale: execMin,
      rolledPower: Math.max(2, Math.round(midPower * 0.88 * execMin)),
      rolledWeight: projectedWeightMax,
      matTierStatMult,
    });
    const highSnap = buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: qc,
      execScale: execMax,
      rolledPower: Math.max(2, Math.round(midPower * 1.06 * execMax)),
      rolledWeight: projectedWeightMin,
      matTierStatMult,
    });
    const lowVal = computeRpgBaseValue(
      lowSnap.rpgStats,
      qc,
      lowSnap.maxDurability,
      lowSnap.maxDurability,
      blueprint.typeId,
      input.marketEvent,
      valuationCtx
    );
    const highVal = computeRpgBaseValue(
      highSnap.rpgStats,
      qc,
      highSnap.maxDurability,
      highSnap.maxDurability,
      blueprint.typeId,
      input.marketEvent,
      valuationCtx
    );
    const baseEstMin = Math.max(6, Math.round(lowVal.baseValue * (1 - err * 0.25)));
    const baseEstMax = Math.max(
      baseEstMin + 4,
      Math.round(
        Math.max(highVal.warriorOffer, highVal.rogueOffer, highVal.mageOffer) * (1 + err * 0.25)
      )
    );

    const isHazy =
      !isCapped &&
      ((qc === 'Mysterious' && appraisalSkill < 70) ||
        (qc === 'Legendary' && appraisalSkill < 50) ||
        (qc === 'Unique' && appraisalSkill < 30));

    const rawProb = isCapped ? 0 : classWeights[qc];
    const probabilityPct =
      rawProb <= 0
        ? 0
        : rawProb < 1
        ? Number(rawProb.toFixed(2))
        : rawProb < 10
        ? Number(rawProb.toFixed(1))
        : Math.round(rawProb);

    return {
      qualityClass: qc,
      probabilityPct,
      minPower,
      maxPower,
      valueEstimateMin: baseEstMin,
      valueEstimateMax: baseEstMax,
      isHazy,
      isCapped,
    };
  });

  // Normalize probabilities to sum cleanly to 100%
  const sumPct = classForecasts.reduce((acc, c) => acc + c.probabilityPct, 0);
  if (Math.abs(sumPct - 100) > 0.001 && classForecasts.length > 0) {
    let bestIdx = 1;
    let bestProb = -1;
    classForecasts.forEach((c, idx) => {
      if (!c.isCapped && c.probabilityPct > bestProb) {
        bestProb = c.probabilityPct;
        bestIdx = idx;
      }
    });
    classForecasts[bestIdx].probabilityPct = Number(
      Math.max(0, classForecasts[bestIdx].probabilityPct + (100 - sumPct)).toFixed(2)
    );
  }

  const activeNonCapped = classForecasts.filter(
    (cf) => !cf.isCapped && cf.qualityClass !== 'Ruined' && cf.probabilityPct > 0
  );
  const fallbackNonCapped =
    classForecasts.find((cf) => !cf.isCapped && cf.qualityClass !== 'Ruined') ?? classForecasts[0];
  const minCf = activeNonCapped[0] ?? fallbackNonCapped;
  const maxCf = activeNonCapped[activeNonCapped.length - 1] ?? fallbackNonCapped;

  const calcRolledPowerForBound = (qc: QualityClassId, rollFactor: number, execScale: number) => {
    const qcCeilingMult = QUALITY_CEILING_BREAKTHROUGH[qc] ?? 1.0;
    const effectivePrimaryCeiling = Math.max(
      4,
      Math.round(statCeilingValue * qcCeilingMult)
    );
    return Math.max(
      3,
      Math.min(effectivePrimaryCeiling, Math.round(midPower * rollFactor * execScale))
    );
  };

  const minExec = QUALITY_EXEC_MULT[minCf.qualityClass][0];
  const maxExec = QUALITY_EXEC_MULT[maxCf.qualityClass][1];
  const lowPower = calcRolledPowerForBound(minCf.qualityClass, 0.88, minExec);
  const highPower = calcRolledPowerForBound(maxCf.qualityClass, 1.06, maxExec);

  const snaps = [
    buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: minCf.qualityClass,
      execScale: minExec,
      rolledPower: lowPower,
      rolledWeight: projectedWeightMax,
    }),
    buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: minCf.qualityClass,
      execScale: minExec,
      rolledPower: lowPower,
      rolledWeight: projectedWeightMin,
    }),
    buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: maxCf.qualityClass,
      execScale: maxExec,
      rolledPower: highPower,
      rolledWeight: projectedWeightMin,
    }),
    buildRpgStatsSnapshot({
      blueprint,
      slots,
      qualityClass: maxCf.qualityClass,
      execScale: maxExec,
      rolledPower: highPower,
      rolledWeight: projectedWeightMax,
    }),
  ];

  const rangeOf = (nums: number[]): ProjectedStatRange => ({
    min: Math.min(...nums),
    max: Math.max(...nums),
  });
  const optRangeOf = (vals: (number | undefined)[]): ProjectedStatRange | undefined => {
    const clean = vals.filter((v): v is number => v !== undefined);
    if (clean.length === 0) return undefined;
    return rangeOf(clean);
  };

  const elemAmounts = snaps
    .map((s) => s.rpgStats.elementalDamage?.amount)
    .filter((v): v is number => v !== undefined);
  const elemType = snaps.find((s) => s.rpgStats.elementalDamage)?.rpgStats.elementalDamage?.type;
  const bleedVals = snaps.map((s) => s.rpgStats.bleedDamage ?? 0);
  const stunVals = snaps.map((s) => s.rpgStats.stunChance ?? 0);
  const lifeVals = snaps.map((s) => s.rpgStats.lifestealPct ?? 0);

  const maxBleed = Math.max(...bleedVals);
  const maxStun = Math.max(...stunVals);
  const maxLife = Math.max(...lifeVals);

  const specializedSlotsFilled = blueprint.slotSpecs.filter((s) =>
    isSpecializedSocket(s.kind)
  ).length;

  const projectedStats: ProjectedItemStats = {
    category,
    isGemVessel: isGemVesselAccessory(blueprint.typeId),
    durability: rangeOf(snaps.map((s) => s.maxDurability)),
    weight: { min: projectedWeightMin, max: projectedWeightMax },
    attackPower: optRangeOf(snaps.map((s) => s.rpgStats.attackPower)),
    attackSpeed: optRangeOf(snaps.map((s) => s.rpgStats.attackSpeed)),
    reach: snaps[0].rpgStats.range,
    critChance: optRangeOf(snaps.map((s) => s.rpgStats.critChance)),
    critDamage: optRangeOf(snaps.map((s) => s.rpgStats.critDamage)),
    armorPen: optRangeOf(snaps.map((s) => s.rpgStats.armorPen)),
    magicPower: optRangeOf(snaps.map((s) => s.rpgStats.magicPower)),
    castSpeed: optRangeOf(snaps.map((s) => s.rpgStats.castSpeed)),
    manaCapacity: optRangeOf(snaps.map((s) => s.rpgStats.manaCapacity)),
    manaRegen: optRangeOf(snaps.map((s) => s.rpgStats.manaRegen)),
    defense: optRangeOf(snaps.map((s) => s.rpgStats.defense)),
    magicResist: optRangeOf(snaps.map((s) => s.rpgStats.magicResist)),
    maxHealth: optRangeOf(snaps.map((s) => s.rpgStats.maxHealth)),
    dodgeMoveSpeed: optRangeOf(snaps.map((s) => s.rpgStats.dodgeMoveSpeed)),
    blockChance: optRangeOf(snaps.map((s) => s.rpgStats.blockChance)),
    blockPower: optRangeOf(snaps.map((s) => s.rpgStats.blockPower)),
    miningPower: optRangeOf(snaps.map((s) => s.rpgStats.miningPower)),
    gatherYieldPct: optRangeOf(snaps.map((s) => s.rpgStats.gatherYieldPct)),
    rareDropChancePct: optRangeOf(snaps.map((s) => s.rpgStats.rareDropChancePct)),
    craftingSpeedPct: optRangeOf(snaps.map((s) => s.rpgStats.craftingSpeedPct)),
    qualityBonusPct: optRangeOf(snaps.map((s) => s.rpgStats.qualityBonusPct)),
    elementalDamage:
      elemType && elemAmounts.length > 0
        ? { type: elemType, min: Math.min(...elemAmounts), max: Math.max(...elemAmounts) }
        : null,
    bleedDamage: maxBleed > 0 ? { min: Math.min(...bleedVals), max: maxBleed } : null,
    stunChance: maxStun > 0 ? { min: Math.min(...stunVals), max: maxStun } : null,
    lifestealPct: maxLife > 0 ? { min: Math.min(...lifeVals), max: maxLife } : null,
    activeSocketCount: specializedSlotsFilled,
    activeSocketSources: tempDerived.activeSocketSources,
  };

  return {
    materialCost,
    projectedPowerMin,
    projectedPowerMax,
    projectedWeightMin,
    projectedWeightMax,
    slagRiskPercent: Math.round(adjustedSlagThreshold),
    epicPlusOddsPercent,
    legendaryOddsPercent,
    mysteriousOddsPercent,
    readinessDelta,
    appraisalSkill,
    appraisalRank,
    appraisalMarginPct,
    qualityDrivers: {
      xpScore,
      toolsScore,
      temperScore,
      riskScore,
      luckScore,
      masteryIndex,
      luckMultiplier,
      avgPurityGrade,
      purityClassMultiplier,
    },
    classForecasts,
    traitOdds,
    heatMatchWarning,
    difficultyGuidance,
    dormantSocketWarnings: tempDerived.dormantSocketWarnings,
    statCeilingValue,
    maxQualityLabel,
    projectedCategory: category,
    projectedSecondarySummary,
    projectedStats,
  };
}

function buildRpgStatsSnapshot(params: {
  blueprint: Blueprint;
  slots: SlotSelection[];
  qualityClass: QualityClassId;
  execScale: number;
  rolledPower: number;
  rolledWeight: number;
  durabilityBonusPct?: number;
  matTierStatMult?: number;
}): { maxDurability: number; rpgStats: RpgItemStats } {
  const {
    blueprint,
    slots,
    qualityClass,
    execScale,
    rolledPower,
    rolledWeight,
    durabilityBonusPct = 0,
    matTierStatMult = computeMaterialTierStatMult(slots, blueprint),
  } = params;
  const classSpec = QUALITY_CLASSES.find((q) => q.id === qualityClass)!;
  const qcCeilingMult = QUALITY_CEILING_BREAKTHROUGH[qualityClass] ?? 1.0;
  const derived = deriveElementAndStatusFromSlots(slots, blueprint, rolledPower, execScale);
  const prof = blueprint.statProfile;

  const baseMaxDurability = Math.max(
    45,
    Math.round(
      (85 + blueprint.difficulty * 0.65 + derived.durabilityMod + classSpec.tierOrder * 16) *
        (prof.durabilityMult ?? 1.0) *
        (1 + Math.max(0, durabilityBonusPct) / 100)
    )
  );
  const maxDurability =
    qualityClass === 'Ruined' ? Math.round(baseMaxDurability * 0.45) : baseMaxDurability;

  const category = getRpgCategory(blueprint.typeId);
  let rpgStats: RpgItemStats;

  if (category === 'weapon') {
    const baseSpec = getBaseWeaponSpeedAndRange(blueprint.typeId);
    const weightPenalty = Math.max(-0.4, Math.min(0.4, (2.4 - rolledWeight) * 0.09));
    const attackSpeed = Number(
      Math.max(
        0.45,
        Math.min(
          2.6,
          baseSpec.speed * (prof.attackSpeedMult ?? 1.0) + weightPenalty + derived.speedMod * 0.45
        )
      ).toFixed(2)
    );
    const baseCrit = blueprint.typeId === 'daggers' || blueprint.typeId === 'bows' ? 10 : 6;
    const critChance = Math.max(
      2,
      Math.min(
        blueprint.statCeilings.critChanceMax ?? 65,
        Math.round(baseCrit + (prof.critChanceBonus ?? 0) + derived.critBonus + classSpec.tierOrder * 3)
      )
    );
    const critDamage = Math.round(
      145 + (prof.critDmgBonus ?? 0) + derived.critDmgBonus + Math.pow(classSpec.tierOrder, 1.35) * 9
    );
    const armorPen = Math.min(
      blueprint.statCeilings.armorPenMax ?? 80,
      Math.round(baseSpec.basePen + (prof.armorPenBonus ?? 0) + derived.penBonus + classSpec.tierOrder * 3)
    );
    const cappedAttack = Math.min(
      Math.round(
        (blueprint.statCeilings.attackPowerMax ?? blueprint.statCeilings.primaryStatMax) *
          matTierStatMult *
          qcCeilingMult
      ),
      rolledPower
    );

    rpgStats = {
      category: 'weapon',
      attackPower: cappedAttack,
      attackSpeed,
      critChance,
      critDamage,
      armorPen,
      range: prof.rangeOverride ?? baseSpec.range,
      elementalDamage: derived.elementalDamage,
      bleedDamage: derived.bleedDamage + (prof.bleedBonus ?? 0),
      stunChance: Math.min(55, derived.stunChance + (prof.stunBonus ?? 0)),
      lifestealPct: derived.lifestealPct,
    };
  } else if (category === 'magic') {
    if (isGemVesselAccessory(blueprint.typeId)) {
      const vesselCeiling = Math.max(
        4,
        Math.round(
          (blueprint.statCeilings.magicPowerMax ?? blueprint.statCeilings.primaryStatMax) *
            matTierStatMult *
            Math.min(1.5, qcCeilingMult)
        )
      );
      const magicPower = Math.max(
        3,
        Math.min(vesselCeiling, Math.round(rolledPower * 0.45 + derived.magicBonus * 0.1))
      );
      const castSpeed = Math.max(2, Math.min(8, Math.round(2 + classSpec.tierOrder * 0.65)));
      const manaCapacity = Math.round(8 + classSpec.tierOrder * 3);
      const manaRegen = Number((0.4 + classSpec.tierOrder * 0.2).toFixed(1));
      rpgStats = {
        category: 'magic',
        magicPower,
        castSpeed,
        manaCapacity,
        manaRegen,
        elementalDamage: derived.elementalDamage,
        lifestealPct: derived.lifestealPct ? Math.min(4, derived.lifestealPct) : undefined,
      };
    } else {
      const rawMagic = Math.round(rolledPower + derived.magicBonus * 0.42);
      const magicPower = Math.max(
        6,
        Math.min(
          Math.round(
            (blueprint.statCeilings.magicPowerMax ?? blueprint.statCeilings.primaryStatMax) *
              matTierStatMult *
              qcCeilingMult
          ),
          rawMagic
        )
      );
      const castSpeed = Math.max(
        4,
        Math.round(
          10 +
            (prof.castSpeedBonus ?? 0) +
            (1.6 - Math.min(2.0, rolledWeight)) * 10 +
            derived.castSpeedSocketBonus +
            Math.pow(classSpec.tierOrder, 1.3) * 3.5
        )
      );
      const manaCapacity = Math.round(25 + blueprint.difficulty * 0.8 + derived.magicBonus * 0.7 + classSpec.tierOrder * 14);
      const manaRegen = Number(
        (2.2 + blueprint.difficulty * 0.05 + (prof.manaRegenBonus ?? 0) * 0.4 + classSpec.tierOrder * 1.1).toFixed(1)
      );

      rpgStats = {
        category: 'magic',
        magicPower,
        castSpeed,
        manaCapacity,
        manaRegen,
        elementalDamage: derived.elementalDamage,
        lifestealPct: derived.lifestealPct,
        rareDropChancePct:
          (prof.rareDropBonus ?? 0) + derived.rareDropSocketBonus > 0
            ? Math.min(45, (prof.rareDropBonus ?? 0) + derived.rareDropSocketBonus)
            : undefined,
        qualityBonusPct: prof.qualityBonus ? prof.qualityBonus : undefined,
      };
    }
  } else if (category === 'shield') {
    const blockChance = Math.min(72, Math.round(18 + blueprint.difficulty * 0.22 + classSpec.tierOrder * 4));
    const blockPower = Math.round(rolledPower * 1.15);
    const dodgeMoveSpeed = prof.dodgeBonus
      ? prof.dodgeBonus
      : Math.round(-Math.max(0, rolledWeight - 2.5) * 2.5);
    const cappedDef = Math.min(
      Math.round(
        (blueprint.statCeilings.defenseMax ?? blueprint.statCeilings.primaryStatMax) *
          matTierStatMult *
          qcCeilingMult
      ),
      Math.round(rolledPower * 0.94)
    );
    rpgStats = {
      category: 'shield',
      defense: cappedDef,
      magicResist: Math.round(cappedDef * 0.52 + derived.magicBonus * 0.55),
      blockChance,
      blockPower,
      dodgeMoveSpeed,
      maxHealth: Math.round(18 + cappedDef * 1.05),
      elementalDamage: derived.elementalDamage,
      stunChance: derived.stunChance + (prof.stunBonus ?? 0),
    };
  } else if (category === 'armor') {
    const isLightArmor =
      blueprint.typeId === 'light_armor' || blueprint.typeId === 'cloaks';
    const dodgeMoveSpeed = isLightArmor
      ? Math.max(4, Math.round((prof.dodgeBonus ?? 10) + classSpec.tierOrder * 3))
      : prof.dodgeBonus
      ? Math.round(prof.dodgeBonus)
      : Math.round(Math.min(4, (4.2 - rolledWeight) * 2.2));
    const cappedDef = Math.min(
      Math.round(
        (blueprint.statCeilings.defenseMax ?? blueprint.statCeilings.primaryStatMax) *
          matTierStatMult *
          qcCeilingMult
      ),
      rolledPower
    );
    rpgStats = {
      category: 'armor',
      defense: cappedDef,
      magicResist: Math.round(cappedDef * (isLightArmor ? 0.85 : 0.48) + derived.magicBonus * 0.55),
      dodgeMoveSpeed,
      maxHealth: Math.round(22 + cappedDef * (blueprint.typeId === 'chestplates' ? 1.4 : 1.1) + classSpec.tierOrder * 10),
      castSpeed: prof.castSpeedBonus ? prof.castSpeedBonus + derived.castSpeedSocketBonus : undefined,
      manaRegen: prof.manaRegenBonus ? Number((prof.manaRegenBonus * 0.4).toFixed(1)) : undefined,
      craftingSpeedPct: prof.craftSpeedBonus ? prof.craftSpeedBonus + classSpec.tierOrder : undefined,
      qualityBonusPct: prof.qualityBonus ? prof.qualityBonus : undefined,
      elementalDamage: derived.elementalDamage,
    };
  } else if (category === 'pickaxe') {
    const rawMining = Math.max(
      8,
      Math.round(rolledPower * (prof.miningPowerMult ?? 1.0) * (blueprint.isStarter ? 0.95 : 1.04))
    );
    const miningPower = Math.min(
      Math.round(
        (blueprint.statCeilings.miningPowerMax ?? blueprint.statCeilings.primaryStatMax) *
          matTierStatMult *
          qcCeilingMult
      ),
      rawMining
    );
    const gatherYieldPct = Math.round(
      10 + (prof.gatherYieldBonus ?? 0) + blueprint.difficulty * 0.35 + Math.pow(classSpec.tierOrder, 1.35) * 6
    );
    const rareDropChancePct = Math.min(
      55,
      Math.round(
        2 +
          (prof.rareDropBonus ?? 0) +
          derived.rareDropSocketBonus +
          classSpec.tierOrder * 3 +
          (derived.elementalDamage ? 4 : 0)
      )
    );
    rpgStats = {
      category: 'pickaxe',
      miningPower,
      gatherYieldPct,
      rareDropChancePct,
      elementalDamage: derived.elementalDamage,
    };
  } else {
    const rawCraftSpeed = Math.round(
      6 + (prof.craftSpeedBonus ?? 0) + blueprint.difficulty * 0.32 + Math.pow(classSpec.tierOrder, 1.45) * 5 + Math.max(0, derived.speedMod * 16)
    );
    const craftingSpeedPct = Math.min(
      Math.round(
        (blueprint.statCeilings.craftingSpeedMax ?? blueprint.statCeilings.primaryStatMax) *
          matTierStatMult *
          qcCeilingMult
      ),
      rawCraftSpeed
    );
    const qualityBonusPct = Math.round(
      2 + (prof.qualityBonus ?? 0) + blueprint.difficulty * 0.2 + Math.pow(classSpec.tierOrder, 1.35) * 4
    );
    rpgStats = {
      category: 'hammer',
      craftingSpeedPct,
      qualityBonusPct,
      elementalDamage: derived.elementalDamage,
    };
  }

  return { maxDurability, rpgStats };
}

export function executeSimulatedForge(input: ForgeSimInputs): SimulatedForgeOutcome {
  const proj = computeForgeProjection(input);
  const {
    blueprint,
    slots,
    quench = null,
    quenchPurity = 'Standard',
    marketEvent,
  } = input;

  const quenchMod = getQuenchModifiers(quench, quenchPurity);

  const totalProb = proj.classForecasts.reduce((acc, cf) => acc + cf.probabilityPct, 0);
  const fateRoll = Math.random() * Math.max(1, totalProb);
  let cumulative = 0;
  let qualityClass: QualityClassId = 'Common';
  for (const cf of proj.classForecasts) {
    if (cf.probabilityPct <= 0) continue;
    cumulative += cf.probabilityPct;
    qualityClass = cf.qualityClass;
    if (fateRoll <= cumulative) {
      break;
    }
  }

  const classSpec = QUALITY_CLASSES.find((q) => q.id === qualityClass)!;
  const [execMin, execMax] = QUALITY_EXEC_MULT[qualityClass];
  const execScale = execMin + Math.random() * (execMax - execMin);

  const rolledWeight = Number(
    (
      proj.projectedWeightMin +
      Math.random() * (proj.projectedWeightMax - proj.projectedWeightMin)
    ).toFixed(2)
  );

  const matTierStatMult = computeMaterialTierStatMult(slots, blueprint);
  const qcCeilingMult = QUALITY_CEILING_BREAKTHROUGH[qualityClass] ?? 1.0;
  const effectivePrimaryCeiling = Math.max(
    4,
    Math.round(proj.statCeilingValue * qcCeilingMult)
  );
  const midPower = (proj.projectedPowerMin + proj.projectedPowerMax) / 2;
  const rawRolledPower = Math.round(
    midPower * (0.88 + Math.random() * 0.18) * execScale
  );
  const rolledPower = Math.max(
    3,
    Math.min(effectivePrimaryCeiling, rawRolledPower)
  );

  const { maxDurability, rpgStats } = buildRpgStatsSnapshot({
    blueprint,
    slots,
    qualityClass,
    execScale,
    rolledPower,
    rolledWeight,
    durabilityBonusPct: input.skillBonuses?.durabilityBonusPct ?? 0,
    matTierStatMult,
  });
  const rolledDurability = maxDurability;

  // Emerged traits
  const emergedTraits: string[] = [];
  if (qualityClass !== 'Ruined') {
    proj.traitOdds.forEach((t) => {
      if (t.dormant) return;
      const roll = Math.random() * 100;
      const bonus = classSpec.tierOrder * 5;
      if (roll <= t.probability + bonus) {
        emergedTraits.push(t.trait);
      }
    });
    if (qualityClass === 'Mysterious') {
      emergedTraits.push('Anomalous Resonance (Hidden Synergy)');
    } else if (qualityClass === 'Unique' || qualityClass === 'Legendary') {
      emergedTraits.push(`${blueprint.silhouette} Signature Edge`);
    }
  }

  const obsidianChipChance = quenchMod.preventsObsidianChip ? 0.08 : 0.35;
  const flawNote =
    qualityClass === 'Ruined'
      ? 'Internal slag fracture — structural failure reduces practical value below material cost.'
      : slots.some((s) => s.material.id === 'obsidian_iron') && Math.random() < obsidianChipChance
      ? 'Minor Obsidian Micro-Chip (-8% durability under heavy parry)'
      : null;

  const sb = input.skillBonuses;
  const auctionEligible = classSpec.auctionEligible;
  const fameMult = 1 + (sb?.fameGainPct ?? 0) / 100;
  const fameGain =
    qualityClass === 'Ruined'
      ? 0
      : Math.round(Math.pow(classSpec.tierOrder, 1.7) * (auctionEligible ? 4.5 : 1.5) * fameMult);

  const totalExecUnits = Math.max(
    1,
    slots.reduce((acc, _s, idx) => acc + (blueprint.slotQuantities[idx] ?? 1), 0)
  );
  const execAvgMatTier =
    slots.reduce(
      (acc, s, idx) => acc + s.material.tier * (blueprint.slotQuantities[idx] ?? 1),
      0
    ) / totalExecUnits;
  const execBaselineSnap = buildRpgStatsSnapshot({
    blueprint,
    slots,
    qualityClass: 'Rare',
    execScale: 1.0,
    rolledPower: Math.max(2, Math.round((proj.projectedPowerMin + proj.projectedPowerMax) / 2)),
    rolledWeight: Number(((proj.projectedWeightMin + proj.projectedWeightMax) / 2).toFixed(2)),
    matTierStatMult,
  });
  const val = computeRpgBaseValue(
    rpgStats,
    qualityClass,
    rolledDurability,
    maxDurability,
    blueprint.typeId,
    marketEvent,
    {
      materialCost: proj.materialCost,
      blueprintTier: blueprint.tier,
      avgMaterialTier: execAvgMatTier,
      baselineCombatScore: extractCoreCombatScores(execBaselineSnap.rpgStats).coreCombatScore,
    }
  );
  const offerMult = 1 + (sb?.offerGoldPct ?? 0) / 100;
  const auctionMult = 1 + (sb?.auctionValuePct ?? 0) / 100;

  const buyerValuations: BuyerValuation[] = [
    {
      buyerName: 'Commander Garrick',
      buyerRole: `Iron Vanguard Warrior (+${val.warriorBonusPct}%)`,
      buyerArchetype: 'Warrior',
      offerGold: Math.round(val.warriorOffer * offerMult),
      bonusPct: val.warriorBonusPct,
      reason:
        val.warriorBonusPct > 0
          ? 'Pays premium for high Attack Power, Defense, Block, Armor Pen & Stun endurance.'
          : 'Standard Guild appraisal (0%): prefers frontline durability and raw stopping power.',
    },
    {
      buyerName: 'Vespera Vance',
      buyerRole: `Shadow Syndicate Rogue (+${val.rogueBonusPct}%)`,
      buyerArchetype: 'Rogue',
      offerGold: Math.round(val.rogueOffer * offerMult),
      bonusPct: val.rogueBonusPct,
      reason:
        val.rogueBonusPct > 0
          ? 'Pays high bonus for fast Attack Speed, Crit, Dodge & Bleed synergy.'
          : 'Standard Guild appraisal (0%): seeks nimble speed, criticals & mobility.',
    },
    {
      buyerName: 'Magister Lyra',
      buyerRole: `Crimson Arcanum Mage (+${val.mageBonusPct}%)`,
      buyerArchetype: 'Mage',
      offerGold: Math.round(val.mageOffer * offerMult),
      bonusPct: val.mageBonusPct,
      reason:
        val.mageBonusPct > 0
          ? 'Pays premium for Magic Power, Cast Speed, Mana Flow & Elemental conduits.'
          : 'Standard Arcanum appraisal (0%): rewards arcane power and elemental conduits.',
    },
  ];

  const topBuyer = Math.max(...buyerValuations.map((b) => b.offerGold));
  const auctionRange = auctionEligible
    ? {
        min: Math.round(topBuyer * 1.25 * auctionMult),
        max: Math.round(topBuyer * (1.6 + classSpec.tierOrder * 0.12) * auctionMult),
      }
    : null;

  const summaryText =
    qualityClass === 'Ruined'
      ? `The ingot fractured during quench! Sells for less than the ${proj.materialCost}g material cost.`
      : `Forged a ${qualityClass} ${blueprint.name} (${rolledWeight} kg · ${rolledDurability}/${maxDurability} Dur) with ${emergedTraits.length} trait(s).`;

  return {
    qualityClass,
    rolledPower,
    rolledWeight,
    rolledDurability,
    maxDurability,
    rpgStats,
    materialCost: proj.materialCost,
    emergedTraits: emergedTraits.length > 0 ? emergedTraits : ['None (Pure Physical Construction)'],
    flawNote,
    auctionEligible,
    fameGain,
    buyerValuations,
    auctionRange,
    summaryText,
  };
}

export function getPurityMultiplierInfo(id: MaterialPurityId) {
  return PURITY_TIERS.find((p) => p.id === id) ?? PURITY_TIERS[2];
}

export interface ForgeDurationEstimate {
  totalSeconds: number;
  breakdown: {
    blueprintSec: number;
    materialsSec: number;
    optionsSec: number;
    selectedOptionsCount: number;
    fuelMultiplier: number;
    fuelLabel: string;
    xpSpeedMultiplier: number;
    xpSpeedReductionPct: number;
    readinessSec: number;
  };
}

export interface SmeltDurationEstimate {
  totalSeconds: number;
  fuelLabel: string;
  xpSpeedReductionPct: number;
  crucibleSpeedPct: number;
}

const BLUEPRINT_TIER_BASE_SEC: Record<BlueprintTier, number> = {
  Starter: 0,
  Apprentice: 3,
  Journeyman: 6,
  Veteran: 10,
  Master: 15,
  Mythic: 22,
};

const FUEL_SPEED_FACTOR: Record<string, { mult: number; label: string }> = {
  peat_fuel: { mult: 1.08, label: 'Slow Steady Burn (+8%)' },
  wood_charcoal: { mult: 1.0, label: 'Standard Burn (1.00×)' },
  deep_coal: { mult: 0.86, label: 'High-Heat Coal (-14%)' },
  dragon_coke: { mult: 0.72, label: 'Rapid Dragon-Coke (-28%)' },
  world_soul_coal: { mult: 0.6, label: 'Star-Flame Soul Coal (-40%)' },
};

export function formatCraftDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (m <= 0) return `${s}s`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function computeForgeDurationEstimate(params: {
  blueprint: Blueprint;
  slots: SlotSelection[];
  fuel: Material;
  fuelPurity?: MaterialPurityId;
  flux?: Material | null;
  fluxPurity?: MaterialPurityId;
  quench?: Material | null;
  quenchPurity?: MaterialPurityId;
  activeRiskIds: string[];
  mainXp: number;
  typeXp: number;
  blueprintXp: number;
  blacksmithCraftingSpeedPct?: number;
  skillCraftTimeReductionPct?: number;
}): ForgeDurationEstimate {
  const {
    blueprint,
    slots,
    fuel,
    fuelPurity = 'Standard',
    flux = null,
    fluxPurity = 'Standard',
    quench = null,
    quenchPurity = 'Standard',
    activeRiskIds,
    mainXp,
    typeXp,
    blueprintXp,
    blacksmithCraftingSpeedPct = 0,
    skillCraftTimeReductionPct = 0,
  } = params;

  // 1. Blueprint Difficulty & Tier
  const blueprintSec =
    8 +
    (blueprint.difficulty / 100) * 24 +
    (BLUEPRINT_TIER_BASE_SEC[blueprint.tier] ?? 4);

  // 2. Materials Used (tier, density, slot volume & peak heat)
  const slotCount = Math.max(1, slots.length);
  const avgMatTier =
    slots.reduce((sum, s) => sum + s.material.tier, 0) / slotCount;
  const avgDensity =
    slots.reduce((sum, s) => sum + Math.max(0.4, s.material.density), 0) / slotCount;
  const maxMatHeat = slots.reduce((mx, s) => Math.max(mx, s.material.optimalHeat), 35);
  const totalSlotQty = blueprint.slotQuantities.reduce((sum, q) => sum + q, 0);
  const puritySec = slots.reduce((sum, s) => {
    if (s.purity === 'Pure') return sum + 0.9;
    if (s.purity === 'Radiant') return sum + 1.5;
    if (s.purity === 'Primordial') return sum + 2.4;
    if (s.purity === 'Cracked') return sum + 0.5;
    return sum;
  }, 0);
  const materialsSec =
    (avgMatTier - 1) * 2.4 +
    totalSlotQty * 0.65 +
    Math.max(0, avgDensity - 0.85) * 6 +
    Math.max(0, maxMatHeat - 45) * 0.08 +
    puritySec;

  // 3. Selected Options Count (Flux, Quench, Risk Modifiers, Special Purity slots & consumables)
  let selectedOptionsCount = activeRiskIds.length;
  let optionsSec = activeRiskIds.length * 3.0;
  if (flux) {
    selectedOptionsCount += 1;
    optionsSec += 2.2 + Math.max(0, flux.tier - 1) * 0.4;
    if (fluxPurity !== 'Standard') {
      selectedOptionsCount += 1;
      optionsSec += 0.6;
    }
  }
  if (quench) {
    selectedOptionsCount += 1;
    optionsSec += 2.0 + Math.max(0, quench.tier - 1) * 0.4;
    if (quenchPurity !== 'Standard') {
      selectedOptionsCount += 1;
      optionsSec += 0.6;
    }
  }
  if (fuelPurity !== 'Standard') {
    selectedOptionsCount += 1;
  }
  const specialPuritySlots = slots.filter((s) => s.purity !== 'Standard').length;
  selectedOptionsCount += specialPuritySlots;

  // 4. Fuel Type, Quality & Thermal Match
  const fuelSpec = FUEL_SPEED_FACTOR[fuel.id] ?? {
    mult: Math.max(0.65, 1.08 - fuel.tier * 0.08),
    label: `${fuel.name} (${fuel.optimalHeat}°)`,
  };
  const fuelQualityTimeMult = CONSUMABLE_PURITY_EFFECT[fuelPurity]?.fuelTimeMult ?? 1.0;
  const effectiveFuelHeat = getFuelMaxHeat(fuel, fuelPurity);
  const heatShortfall = Math.max(0, maxMatHeat - effectiveFuelHeat);
  const shortfallPenaltyMult = heatShortfall > 0 ? 1 + Math.min(0.45, heatShortfall * 0.01) : 1;
  const fuelMultiplier = Number(
    (fuelSpec.mult * fuelQualityTimeMult * shortfallPenaltyMult).toFixed(2)
  );
  const fuelLabel =
    heatShortfall > 0
      ? `${fuel.name} (${fuelPurity}, Under-heated +${Math.round((shortfallPenaltyMult - 1) * 100)}%)`
      : `${fuel.name} (${fuelPurity})`;

  // 5. Player Experience in the 3 Ways + Blacksmith Speed + Branch I Craft Time Reduction
  const mainRatio = Math.min(1, Math.max(0, mainXp) / 200);
  const typeRatio = Math.min(1, Math.max(0, typeXp) / 200);
  const bpRatio = Math.min(1, Math.max(0, blueprintXp) / 150);
  const xpSpeedReduction =
    mainRatio * 0.2 +
    typeRatio * 0.22 +
    bpRatio * 0.24 +
    Math.min(0.18, Math.max(0, blacksmithCraftingSpeedPct) / 260) +
    Math.min(0.4, Math.max(0, skillCraftTimeReductionPct) / 100);
  const xpSpeedMultiplier = Math.max(0.28, 1 - xpSpeedReduction);

  // Under-level penalty if tackling blueprint far above player's Main/Type XP
  const mainGap = Math.max(0, blueprint.recommendedMainXp - mainXp);
  const typeGap = Math.max(0, blueprint.recommendedTypeXp - typeXp);
  const readinessSec = Math.min(14, (mainGap * 0.12 + typeGap * 0.14));

  const rawSeconds =
    (blueprintSec + materialsSec + optionsSec + readinessSec) *
    fuelMultiplier *
    xpSpeedMultiplier;

  const totalSeconds = Math.max(5, Math.min(150, Math.round(rawSeconds)));

  return {
    totalSeconds,
    breakdown: {
      blueprintSec: Math.round(blueprintSec),
      materialsSec: Math.round(materialsSec),
      optionsSec: Math.round(optionsSec),
      selectedOptionsCount,
      fuelMultiplier,
      fuelLabel,
      xpSpeedMultiplier: Number(xpSpeedMultiplier.toFixed(2)),
      xpSpeedReductionPct: Math.round((1 - xpSpeedMultiplier) * 100),
      readinessSec: Math.round(readinessSec),
    },
  };
}

export function computeSmeltDurationEstimate(params: {
  recipe: AlloyRecipe;
  fuel: Material | null;
  mainXp: number;
  cruciblePower: number;
}): SmeltDurationEstimate {
  const { recipe, fuel, mainXp, cruciblePower } = params;
  const baseSec =
    8 +
    recipe.minFurnaceTier * 4 +
    recipe.inputRequirements.reduce((s, r) => s + r.qty, 0) * 1.4 +
    (recipe.fluxMaterialId ? 2 : 0) +
    (recipe.heatBand.includes('High') || recipe.heatBand.includes('Extreme') ? 4 : 2);

  const fuelSpec = fuel
    ? FUEL_SPEED_FACTOR[fuel.id] ?? {
        mult: Math.max(0.68, 1.06 - fuel.tier * 0.08),
        label: fuel.name,
      }
    : { mult: 1.0, label: 'Standard Fuel' };

  const xpReduction = Math.min(0.32, (Math.max(0, mainXp) / 200) * 0.32);
  const excessTier = Math.max(0, cruciblePower - recipe.minFurnaceTier);
  const crucibleReduction = Math.min(0.28, excessTier * 0.07);
  const totalMult = fuelSpec.mult * Math.max(0.45, 1 - xpReduction - crucibleReduction);

  return {
    totalSeconds: Math.max(5, Math.min(90, Math.round(baseSec * totalMult))),
    fuelLabel: fuelSpec.label,
    xpSpeedReductionPct: Math.round(xpReduction * 100),
    crucibleSpeedPct: Math.round(crucibleReduction * 100),
  };
}

