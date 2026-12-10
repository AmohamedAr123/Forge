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
  | 'rings'
  | 'bracelets'
  | 'necklaces'
  | 'forge_hammers'
  | 'pickaxes';

export type BlueprintTier =
  | 'Starter'
  | 'Apprentice'
  | 'Journeyman'
  | 'Veteran'
  | 'Master'
  | 'Mythic';

export type BlueprintSlotKind =
  | 'metal'
  | 'wood'
  | 'hide'
  | 'structural'
  | 'monster_core'
  | 'gemstone'
  | 'runic';

export interface BlueprintSlotSpec {
  slotIndex: number;
  label: string;
  kind: BlueprintSlotKind;
  quantity: number;
  description: string;
}

export type BlueprintDifficultyBand =
  | 'Beginner'
  | 'Intermediate'
  | 'Veteran'
  | 'Master & Mythic';

export interface BlueprintStatProfile {
  powerMult: number;
  attackSpeedMult?: number;
  critChanceBonus?: number;
  critDmgBonus?: number;
  armorPenBonus?: number;
  stunBonus?: number;
  bleedBonus?: number;
  rangeOverride?: number;
  defenseMult?: number;
  dodgeBonus?: number;
  weightMult?: number;
  durabilityMult?: number;
  magicPowerMult?: number;
  castSpeedBonus?: number;
  manaRegenBonus?: number;
  miningPowerMult?: number;
  gatherYieldBonus?: number;
  rareDropBonus?: number;
  craftSpeedBonus?: number;
  qualityBonus?: number;
}

export interface BlueprintStatCeilings {
  primaryStatMax: number;
  attackPowerMax?: number;
  magicPowerMax?: number;
  defenseMax?: number;
  miningPowerMax?: number;
  craftingSpeedMax?: number;
  armorPenMax?: number;
  critChanceMax?: number;
}

export interface ResearchCost {
  effort: number;
  days: number;
  gold: number;
  xpPoints: number;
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
  slotSpecs: BlueprintSlotSpec[];
  difficulty: number;
  archetypeDifficultyBand: BlueprintDifficultyBand;
  recommendedMainXp: number;
  recommendedTypeXp: number;
  requiredMainXpLevel: number;
  requiredTypeXpLevel: number;
  requiredParentQuality: QualityClassId | null;
  maxQualityClass: QualityClassId;
  exceptionalQualityClass?: QualityClassId;
  statCeilings: BlueprintStatCeilings;
  statProfile: BlueprintStatProfile;
  mechanicalNotes: string;
  baseVolume: number;
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision' | 'Mining Power';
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
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision' | 'Mining Power';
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

export type MaterialRarityLabel =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Very Rare'
  | 'Super Rare'
  | 'Mythic Artifact';

export type WorldEntityType = 'ore_vein' | 'mob' | 'boss' | 'harvest_node';

export interface WorldEntitySpec {
  id: string;
  name: string;
  entityType: WorldEntityType;
  biomeId: string;
  expeditionZoneId?: string;
  tier: number;
  difficulty: number;
  requiredRole: 'Miner' | 'Hunter' | 'Adventurer';
  requiredPower: number;
  requirementText: string;
  dropMaterialIds: string[];
  rareDropMaterialId?: string;
  behaviors: string;
  lore: string;
}

export interface Material {
  id: string;
  name: string;
  family: MaterialFamily;
  forgeRole?: 'fuel' | 'flux' | 'quench';
  tier: number;
  shopTier: 1 | 2 | 3; // 1 = Basic (3x-4x markup), 2 = Rare/Limited, 3 = Expedition/Crucible Only
  shopAvailable: boolean;
  isAlloy?: boolean;
  rarityLabel: MaterialRarityLabel;
  obtainDifficulty: number; // 1 to 100 scale
  requirements: string;
  sourceEntityIds: string[];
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
  outputMaterialId: string;
  outputQty: number;
  inputs: string[];
  inputRequirements: { materialId: string; qty: number }[];
  fluxRequired: string;
  fluxMaterialId?: string;
  fuelMaterialId: string;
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
  id: WorkerRole;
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
  entityIds: string[];
  bossCore: string;
}

export type ElementType = 'Fire' | 'Ice' | 'Lightning' | 'Poison' | 'Arcane';

export interface ElementalDamageAffix {
  type: ElementType;
  amount: number;
}

export interface RpgItemStats {
  category: 'weapon' | 'magic' | 'armor' | 'shield' | 'pickaxe' | 'hammer';
  // Physical weapon
  attackPower?: number;
  attackSpeed?: number; // strikes per second
  critChance?: number; // %
  critDamage?: number; // %
  armorPen?: number; // %
  range?: number; // meters / reach
  // Magic weapon / focus
  magicPower?: number;
  castSpeed?: number; // %
  manaCapacity?: number;
  manaRegen?: number;
  // Armor & shield
  defense?: number;
  magicResist?: number;
  blockChance?: number; // %
  blockPower?: number;
  dodgeMoveSpeed?: number; // % (negative for heavy armor)
  maxHealth?: number;
  // Pickaxes
  miningPower?: number;
  gatherYieldPct?: number;
  rareDropChancePct?: number;
  // Blacksmith Hammers
  craftingSpeedPct?: number;
  qualityBonusPct?: number;
  // Elemental & Status Affixes
  elementalDamage?: ElementalDamageAffix | null;
  bleedDamage?: number;
  stunChance?: number; // %
  lifestealPct?: number; // %
}

export type WorkerRole = 'blacksmith' | 'merchant' | 'miner' | 'hunter';

export interface MarketEventSpec {
  id: string;
  name: string;
  durationDays: number;
  effect: string;
  strategy: string;
  familyMultipliers: Partial<Record<MaterialFamily, number>>;
  materialMultipliers: Record<string, number>;
  sellTypeMultipliers: Partial<Record<EquipmentTypeId, number>>;
  minerRiskDelta: number;
  auctionFameMult: number;
}

export interface ExpeditionZoneSpec {
  id: string;
  name: string;
  workerRole: 'miner' | 'hunter';
  biomeId: string;
  tierLabel: string;
  difficulty: number;
  hardnessOrDangerReq: number;
  minMiningPower?: number;
  minAttackPower?: number;
  minArmorPen?: number;
  minDefense?: number;
  feeGold: number;
  rareDropTargetId: string;
  rareDropBaseRate: number; // percentage e.g. 12 = 12%
  secondaryDropIds: string[];
  entityIds: string[];
  summary: string;
}

export interface GuildContractSpec {
  id: string;
  guildId: string;
  title: string;
  requiredTypeIds: EquipmentTypeId[];
  minQualityTier: number; // index from QUALITY_CLASSES
  maxWeightKg?: number;
  minDurability?: number;
  rewardGold: number;
  rewardReputation: number;
  rewardFame: number;
  unlockNote: string;
}

export type BiomeTierRoman = 'I' | 'II' | 'III' | 'IV';
export type BiomeEncounterRarity = 'common' | 'uncommon' | 'elite' | 'boss';
export type ExpeditionFocus = 'hunting' | 'mining' | 'combined';
export type ExpeditionDispatchMode = 'own_guild' | 'external_charter';
export type ExternalGuildId =
  | 'iron_vanguard'
  | 'crimson_arcanum'
  | 'gilded_cartel'
  | 'crown_garrison'
  | 'shadow_syndicate';
export type EmployeeRankId = 'rookie' | 'seasoned' | 'veteran' | 'guild_master';
export type ProvisionTierId = 'light_scout' | 'standard_kit' | 'extended_caravan' | 'grand_siege';
export type ExpeditionOutcomeTier =
  | 'critical_failure'
  | 'early_retreat'
  | 'completed'
  | 'triumphant';

export interface BiomeDropEntry {
  itemId: string;
  itemName: string;
  dropChancePercent: number;
  minQty: number;
  maxQty: number;
}

export interface BiomeEncounterNode {
  id: string;
  name: string;
  kind: 'mob' | 'boss' | 'vein';
  level: number;
  rarity: BiomeEncounterRarity;
  spawnWeightPercent: number;
  minDepthCycle: number;
  drops: BiomeDropEntry[];
}

export interface BiomeHazardSpec {
  id: string;
  name: string;
  description: string;
  requiredConsumableId: string;
  consumableName: string;
  consumableCostGold: number;
  unmitigatedFailurePenaltyPct: number;
  unmitigatedInjuryPenaltyPct: number;
  durabilityWearMult?: number;
  supplyBurnMult?: number;
  attackSpeedPenaltyPct?: number;
  doubleYieldOnHighMiningPower?: boolean;
  bonusGemRunicChanceMult?: number;
  miningSpeedBonusPct?: number;
  injuryRiskDeltaPct?: number;
}

export interface BiomeStatThresholds {
  miningPower: number;
  attackPower: number;
  armorPenetration: number;
  defense: number;
}

export interface WorldBiomeSpec {
  id: string;
  name: string;
  tier: BiomeTierRoman;
  tierName: string;
  recommendedGearLabel: string;
  requiredGuildLevel: number;
  recommendedMemberLevel: number;
  travelHoursRoundTrip: number;
  biomeCostMultiplier: number;
  hazard: BiomeHazardSpec;
  statThresholds: BiomeStatThresholds;
  huntingPool: BiomeEncounterNode[];
  miningPool: BiomeEncounterNode[];
  flavorNote: string;
}

export interface ProvisionTierSpec {
  id: ProvisionTierId;
  name: string;
  durationHours: number;
  cyclesCount: number;
  baseCostGold: number;
  maxDepthCycle: number;
  canReachBosses: boolean;
  bossAndRareWeightMult: number;
  lootCarryCapacityMult: number;
  durabilityWearMult: number;
  description: string;
}

export interface EmployeeRankSpec {
  id: EmployeeRankId;
  label: string;
  minLevel: number;
  maxLevel: number;
  wageMultiplier: number;
  supplyBurnMultiplier: number;
  speedMultiplier: number;
  yieldBonusPct: number;
  rareDropBonusPct: number;
  hazardResistPct: number;
  maxCleanGearTier: BlueprintTier;
  description: string;
}

export interface ExpeditionMemberDiagnostic {
  workerId: string;
  workerName: string;
  role: WorkerRole;
  level: number;
  rank: EmployeeRankSpec;
  expeditionWage: number;
  supplyBurnGold: number;
  gearTierPenalty: boolean;
  gearTierNote: string | null;
  attackPower: number;
  armorPenetration: number;
  defense: number;
  miningPower: number;
  gatherYieldPct: number;
  rareDropChancePct: number;
  hasBrokenGear: boolean;
}

export interface ExpeditionSquadForecast {
  biomeId: string;
  focus: ExpeditionFocus;
  dispatchMode: ExpeditionDispatchMode;
  externalGuildId?: ExternalGuildId;
  externalGuildName?: string;
  provisionTierId: ProvisionTierId;
  withHazardSupplies: boolean;
  failureRiskPercent: number;
  injuryRiskPercent: number;
  successChancePercent: number;
  travelHoursRoundTrip: number;
  onSiteDurationHours: number;
  expectedDurationHours: number;
  totalCycles: number;
  squadWageGold: number;
  travelLogisticsGold: number;
  provisionGold: number;
  hazardSupplyGold: number;
  ownGuildEquivalentGold: number;
  charterMultiplier: number;
  standingDiscountPct: number;
  charterRawGold: number;
  charterDiscountGold: number;
  totalGoldCost: number;
  costPerExpectedDropGold: number;
  estimatedExpectedValueGold: number;
  economicWarning: string | null;
  levelDeficitPenaltyPct: number;
  gearDeficitPenaltyPct: number;
  unmitigatedHazardPenaltyPct: number;
  underStaffedPenaltyPct: number;
  vanguardProtectionBonusPct: number;
  unmetThresholds: string[];
  memberDiagnostics: ExpeditionMemberDiagnostic[];
  combinedStats: {
    avgMemberLevel: number;
    miningPower: number;
    attackPower: number;
    armorPenetration: number;
    defense: number;
    gatherYieldPct: number;
    rareDropChancePct: number;
  };
  expectedPurityOdds: Record<MaterialPurityId, number>;
  guildToolPuritySummary: string;
}

export type GemLevel = 1 | 2 | 3 | 4;

export interface SocketedGemEntry {
  gemId: string;
  level: GemLevel;
}

export interface EnchantmentGemDropSummary {
  gemId: string;
  gemName: string;
  level: GemLevel;
  qty: number;
}

export interface ExpeditionCycleEvent {
  cycle: number;
  hourMark: number;
  encounterName: string;
  encounterKind: 'mob' | 'boss' | 'vein' | 'hazard' | 'retreat';
  encounterLevel: number;
  outcome: 'success' | 'glancing' | 'hazard_hit' | 'retreat';
  detail: string;
  lootEarned: { itemId: string; itemName: string; qty: number; purity: MaterialPurityId }[];
  gemsEarned?: EnchantmentGemDropSummary[];
}

export interface DetailedExpeditionReport {
  id: string;
  day: number;
  biomeId: string;
  biomeName: string;
  tier: BiomeTierRoman;
  focus: ExpeditionFocus;
  dispatchMode?: ExpeditionDispatchMode;
  externalGuildId?: ExternalGuildId;
  externalGuildName?: string;
  provisionName: string;
  withHazardSupplies: boolean;
  outcomeTier: ExpeditionOutcomeTier;
  outcomeLabel: string;
  totalGoldSpent: number;
  estimatedLootValueGold: number;
  netProfitGold: number;
  cyclesCompleted: number;
  totalPlannedCycles: number;
  travelHoursRoundTrip?: number;
  onSiteDurationHours?: number;
  durationHoursSpent: number;
  durabilityLost: number;
  guildXpGained: number;
  workerXpGained: number;
  leveledUpWorkerNames: string[];
  injuredWorkers: { workerId: string; workerName: string; daysLeft: number }[];
  totalLoot: { materialId: string; name: string; qty: number; purity: MaterialPurityId }[];
  totalGems?: EnchantmentGemDropSummary[];
  cycleLogs: ExpeditionCycleEvent[];
  summary: string;
}

export type VisualRegionKey = 'primary' | 'secondary' | 'tertiary' | 'gem' | 'rune';

export interface ResolvedRegionMaterial {
  materialId: string | null;
  colorHex: string;
}

export interface ResolvedBlueprintRegions {
  primary: ResolvedRegionMaterial;
  secondary: ResolvedRegionMaterial;
  tertiary: ResolvedRegionMaterial;
  gem: ResolvedRegionMaterial;
  rune: ResolvedRegionMaterial | null;
}
