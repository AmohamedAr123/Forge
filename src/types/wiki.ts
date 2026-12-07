export type QualityClassId =
  | 'Ruined'
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Very Rare'
  | 'Epic'
  | 'Unique'
  | 'Legendary'
  | 'Mysterious';

export type EquipmentTypeId =
  | 'daggers'
  | 'shortswords'
  | 'longswords'
  | 'greatswords'
  | 'axes'
  | 'warhammers'
  | 'spears'
  | 'bows'
  | 'crossbows'
  | 'staves'
  | 'orbs'
  | 'shields'
  | 'helmets'
  | 'chestplates'
  | 'light_armor'
  | 'gauntlets'
  | 'greaves'
  | 'cloaks'
  | 'jewelry'
  | 'forge_hammers';

export type BlueprintTier =
  | 'Starter'
  | 'Apprentice'
  | 'Journeyman'
  | 'Veteran'
  | 'Master'
  | 'Mythic';

export interface ResearchCost {
  effort: number;
  days: number;
  gold: number;
  prerequisiteName: string | null;
}

export interface Blueprint {
  id: string;
  name: string;
  typeId: EquipmentTypeId;
  typeName: string;
  tier: BlueprintTier;
  silhouette: string;
  lore: string;
  maxMaterialSlots: number;
  slotQuantities: number[];
  difficulty: number;
  recommendedMainXp: number;
  recommendedTypeXp: number;
  baseVolume: number;
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision';
  basePowerMin: number;
  basePowerMax: number;
  isStarter: boolean;
  researchCost: ResearchCost;
  setId: string | null;
  unlockSource: string;
}

export interface EquipmentTypeMeta {
  id: EquipmentTypeId;
  name: string;
  group:
    | 'Bladed Weapons'
    | 'Impact & Polearms'
    | 'Ranged & Arcane'
    | 'Defense & Armor'
    | 'Trinkets & Forge Tools';
  summary: string;
  weightBehavior: string;
  preferredBy: string[];
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision';
}

export type MaterialFamily =
  | 'Metals & Alloys'
  | 'Hardwoods & Shafts'
  | 'Hides & Scales'
  | 'Monster Cores'
  | 'Gemstones & Runes'
  | 'Forge Fuels & Fluxes';

export type MaterialPurityId =
  | 'Cracked'
  | 'Impure'
  | 'Standard'
  | 'Pure'
  | 'Radiant'
  | 'Primordial';

export interface Material {
  id: string;
  name: string;
  family: MaterialFamily;
  forgeRole?: 'fuel' | 'flux' | 'quench';
  tier: number;
  density: number; // kg per unit volume
  baseMarketCost: number;
  optimalHeat: number; // 1-100
  instability: number; // 0-40 adds variance & slag risk
  colorHex: string;
  statBiases: string[];
  specialEffects: string[];
  buyerAppeals: string[];
  sourceHint: string;
  lore: string;
}

export interface AlloyRecipe {
  id: string;
  name: string;
  inputs: string[];
  fluxRequired: string;
  minFurnaceTier: number;
  heatBand: string;
  inheritedEffects: string[];
  riskNote: string;
}

export interface EquipmentSet {
  id: string;
  name: string;
  theme: string;
  pieceCount: number;
  includedTypes: EquipmentTypeId[];
  combatBonuses: { threshold: string; effect: string }[];
  shopPedestalEffect: string;
  preferredGuild: string;
}

export interface QualityClassSpec {
  id: QualityClassId;
  tierOrder: number;
  isFailure: boolean;
  auctionEligible: boolean;
  colorClass: string;
  borderClass: string;
  statProfile: string;
  howItHappens: string;
  valuationNote: string;
}

export interface RiskModifierSpec {
  id: string;
  name: string;
  description: string;
  ceilingBonus: number;
  slagRiskPenalty: number;
  traitBonusChance: number;
  weightShift: number;
}

export interface EmployeeClassSpec {
  id: string;
  title: string;
  roleSummary: string;
  tracksThreeTierXp: boolean;
  equipsPlayerCraftedGear: string;
  wageRange: string;
  trainingFocus: string[];
  riskAndLoyalty: string;
}

export interface GuildSpec {
  id: string;
  name: string;
  alignment: string;
  calibrationAxes: string[];
  preferredCharacteristics: string[];
  rivalryNote: string;
  tierUnlocks: string[];
}

export interface BiomeSpec {
  id: string;
  name: string;
  tierRange: string;
  dangerRating: number;
  recommendedWeightClass: string;
  keyHazards: string[];
  harvestableMaterials: string[];
  bossCore: string;
}
