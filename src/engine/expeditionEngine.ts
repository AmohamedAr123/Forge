import { getProvisionTierById, getWorldBiomeById } from '../data/biomes';
import {
  ENCHANTMENT_GEM_BY_ID,
  getGemGoldValue,
  rollMobGemDrops,
} from '../data/enchantmentGems';
import { MATERIALS } from '../data/materials';
import type { AggregatedSkillBonuses } from '../data/skillsTree';
import type {
  BiomeTierRoman,
  BlueprintTier,
  DetailedExpeditionReport,
  EmployeeRankId,
  EmployeeRankSpec,
  EnchantmentGemDropSummary,
  ExpeditionCycleEvent,
  ExpeditionDispatchMode,
  ExpeditionFocus,
  ExpeditionMemberDiagnostic,
  ExpeditionOutcomeTier,
  ExpeditionSquadForecast,
  ExternalGuildId,
  GemLevel,
  MaterialPurityId,
  ProvisionTierId,
  QualityClassId,
  WorkerRole,
  WorldBiomeSpec,
} from '../types/wiki';
import {
  computeGatheredPurityDistribution,
  computeToolQualityScore,
  PURITY_GRADE_SPECS,
  rollGatheredMaterialPurity,
} from '../utils/materialPurity';

export interface SquadWorkerSnapshot {
  id: string;
  name: string;
  role: WorkerRole;
  level: number;
  dailyWage: number;
  morale: number;
  equippedPrimaryId: string | null;
  equippedArmorId: string | null;
  injuredDaysLeft?: number;
}

export interface SquadGearSnapshot {
  id: string;
  name: string;
  typeId: string;
  tier: BlueprintTier;
  qualityClass: QualityClassId;
  power: number;
  durability: number;
  maxDurability: number;
  emergedTraits: string[];
  rpgStats: {
    category: string;
    attackPower?: number;
    attackSpeed?: number;
    critChance?: number;
    armorPen?: number;
    magicPower?: number;
    defense?: number;
    magicResist?: number;
    maxHealth?: number;
    miningPower?: number;
    gatherYieldPct?: number;
    rareDropChancePct?: number;
    elementalDamage?: { type: string; amount: number } | null;
    lifestealPct?: number;
  };
}

export interface ExternalGuildCharterSpec {
  id: ExternalGuildId;
  name: string;
  shortTag: string;
  charterCostMultiplier: number; // 2.20x - 2.50x upfront benchmark
  specialtySummary: string;
  failureRiskBonusPct: number;
  yieldBonusPct: number;
  rareDropBonusPct: number;
  purityShiftBonus: number;
  fameBonusPct: number;
}

export const EXTERNAL_GUILD_CHARTERS: ExternalGuildCharterSpec[] = [
  {
    id: 'iron_vanguard',
    name: 'The Iron Vanguard',
    shortTag: 'Siege & Boss Guard',
    charterCostMultiplier: 2.35,
    specialtySummary: 'Heavy frontline mercenaries. -5% Fail Risk & +6% Haul Yield; keeps 100% of loot.',
    failureRiskBonusPct: 5,
    yieldBonusPct: 6,
    rareDropBonusPct: 4,
    purityShiftBonus: 0.2,
    fameBonusPct: 0,
  },
  {
    id: 'crimson_arcanum',
    name: 'Crimson Arcanum',
    shortTag: 'Gems & Purity',
    charterCostMultiplier: 2.45,
    specialtySummary: 'Battlemage & crystal specialists. +14% Rare/Gem Drops & +1 Purity shift; keeps 100% of loot.',
    failureRiskBonusPct: 2,
    yieldBonusPct: 4,
    rareDropBonusPct: 14,
    purityShiftBonus: 1.0,
    fameBonusPct: 0,
  },
  {
    id: 'gilded_cartel',
    name: 'The Gilded Cartel',
    shortTag: 'Lowest Rate · +Haul',
    charterCostMultiplier: 2.2,
    specialtySummary: 'Bulk caravan contractors. Lowest 2.20× Charter fee & +15% Haul Yield; keeps 100% of loot.',
    failureRiskBonusPct: 1,
    yieldBonusPct: 15,
    rareDropBonusPct: 5,
    purityShiftBonus: 0.2,
    fameBonusPct: 0,
  },
  {
    id: 'crown_garrison',
    name: 'Crown Garrison',
    shortTag: 'Safest · +25% Fame',
    charterCostMultiplier: 2.3,
    specialtySummary: 'Disciplined royal regulars. -7% Fail Risk & +25% Realm Fame; keeps 100% of loot.',
    failureRiskBonusPct: 7,
    yieldBonusPct: 4,
    rareDropBonusPct: 4,
    purityShiftBonus: 0.4,
    fameBonusPct: 25,
  },
  {
    id: 'shadow_syndicate',
    name: 'The Shadow Syndicate',
    shortTag: 'Apex Rare & Boss Loot',
    charterCostMultiplier: 2.5,
    specialtySummary: 'Nightblade extraction crews. +20% Rare/Boss Drop rate & +0.7 Purity; keeps 100% of loot.',
    failureRiskBonusPct: 3,
    yieldBonusPct: 8,
    rareDropBonusPct: 20,
    purityShiftBonus: 0.7,
    fameBonusPct: 0,
  },
];

export function getExternalGuildCharterSpec(
  guildId?: ExternalGuildId | string
): ExternalGuildCharterSpec {
  return (
    EXTERNAL_GUILD_CHARTERS.find((g) => g.id === guildId) ?? EXTERNAL_GUILD_CHARTERS[0]
  );
}

export function getExternalGuildStandingDiscountPct(standing: number): number {
  return Math.min(30, Math.max(0, Math.round((Math.max(0, standing) / 100) * 30)));
}

export const EMPLOYEE_RANKS: Record<EmployeeRankId, EmployeeRankSpec> = {
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    minLevel: 1,
    maxLevel: 10,
    wageMultiplier: 1.0,
    supplyBurnMultiplier: 1.0,
    speedMultiplier: 1.0,
    yieldBonusPct: 0,
    rareDropBonusPct: 0,
    hazardResistPct: 0,
    maxCleanGearTier: 'Apprentice',
    description: 'Low-cost apprentice recruits (Lv 1–10). Ideal for Tier I Borderlands without burning treasury.',
  },
  seasoned: {
    id: 'seasoned',
    label: 'Seasoned',
    minLevel: 11,
    maxLevel: 22,
    wageMultiplier: 2.2,
    supplyBurnMultiplier: 1.4,
    speedMultiplier: 1.35,
    yieldBonusPct: 15,
    rareDropBonusPct: 10,
    hazardResistPct: 12,
    maxCleanGearTier: 'Journeyman',
    description: 'Reliable mid-tier hands (Lv 11–22). Unlocks clean Journeyman gear mastery & +15% yield.',
  },
  veteran: {
    id: 'veteran',
    label: 'Veteran',
    minLevel: 23,
    maxLevel: 35,
    wageMultiplier: 4.5,
    supplyBurnMultiplier: 1.9,
    speedMultiplier: 1.75,
    yieldBonusPct: 30,
    rareDropBonusPct: 22,
    hazardResistPct: 24,
    maxCleanGearTier: 'Veteran',
    description: 'Battle-hardened specialists (Lv 23–35). Wields Veteran socketed gear at full power.',
  },
  guild_master: {
    id: 'guild_master',
    label: 'Guild Master',
    minLevel: 36,
    maxLevel: 99,
    wageMultiplier: 9.0,
    supplyBurnMultiplier: 2.5,
    speedMultiplier: 2.3,
    yieldBonusPct: 50,
    rareDropBonusPct: 38,
    hazardResistPct: 38,
    maxCleanGearTier: 'Mythic',
    description: 'Apex realm legends (Lv 36+). Expensive upkeep—loses gold in low tiers, shines in Tier III–IV.',
  },
};

const TIER_ORDER: Record<BlueprintTier, number> = {
  Starter: 1,
  Apprentice: 2,
  Journeyman: 3,
  Veteran: 4,
  Master: 5,
  Mythic: 6,
};

function getRecommendedSquadBaseline(tier: BiomeTierRoman): {
  crewCount: number;
  rank: EmployeeRankSpec;
  toolScore: number;
} {
  if (tier === 'IV') return { crewCount: 6, rank: EMPLOYEE_RANKS.guild_master, toolScore: 82 };
  if (tier === 'III') return { crewCount: 4, rank: EMPLOYEE_RANKS.veteran, toolScore: 64 };
  if (tier === 'II') return { crewCount: 2, rank: EMPLOYEE_RANKS.seasoned, toolScore: 42 };
  return { crewCount: 1, rank: EMPLOYEE_RANKS.rookie, toolScore: 22 };
}

export function getEmployeeRank(level: number): EmployeeRankSpec {
  if (level >= 36) return EMPLOYEE_RANKS.guild_master;
  if (level >= 23) return EMPLOYEE_RANKS.veteran;
  if (level >= 11) return EMPLOYEE_RANKS.seasoned;
  return EMPLOYEE_RANKS.rookie;
}

export function xpRequiredForGuildLevel(level: number): number {
  if (level <= 1) return 0;
  const lv = level - 1;
  return Math.round(70 * lv + 24 * lv * lv);
}

export function getGuildLevelFromXp(guildXp: number): number {
  let lv = 1;
  while (lv < 60 && guildXp >= xpRequiredForGuildLevel(lv + 1)) {
    lv += 1;
  }
  return lv;
}

export function getGuildXpProgress(guildXp: number): {
  level: number;
  rankTitle: string;
  maxPartySize: number;
  maxConcurrentExpeditions: number;
  canCombineFocus: boolean;
  currentIntoLevel: number;
  neededForNext: number;
  progressPct: number;
} {
  const level = getGuildLevelFromXp(guildXp);
  const floorXp = xpRequiredForGuildLevel(level);
  const nextXp = xpRequiredForGuildLevel(level + 1);
  const span = Math.max(1, nextXp - floorXp);
  const currentIntoLevel = Math.max(0, guildXp - floorXp);
  const progressPct = Math.min(100, Math.round((currentIntoLevel / span) * 100));

  return {
    level,
    rankTitle: getGuildRankTitle(level),
    maxPartySize: getMaxPartySizeForGuildLevel(level),
    maxConcurrentExpeditions: getMaxConcurrentExpeditions(level),
    canCombineFocus: canCombineExpeditionFocus(level),
    currentIntoLevel,
    neededForNext: span,
    progressPct,
  };
}

export function getMaxPartySizeForGuildLevel(guildLevel: number): number {
  if (guildLevel >= 33) return 12;
  if (guildLevel >= 21) return 8;
  if (guildLevel >= 12) return 5;
  if (guildLevel >= 5) return 3;
  return 1;
}

export function getGuildRankTitle(guildLevel: number): string {
  if (guildLevel >= 33) return 'Grand Guild Raid';
  if (guildLevel >= 21) return 'Vanguard Chapter';
  if (guildLevel >= 12) return 'Mercenary Company';
  if (guildLevel >= 5) return 'Scouting Party';
  return 'Lone Scout Charter';
}

export function getMaxConcurrentExpeditions(guildLevel: number): number {
  if (guildLevel >= 21) return 3;
  if (guildLevel >= 5) return 2;
  return 1;
}

export function canCombineExpeditionFocus(guildLevel: number): boolean {
  return guildLevel >= 21;
}

function diagnoseSquadMember(
  worker: SquadWorkerSnapshot,
  gearVault: SquadGearSnapshot[],
  totalExpeditionHours: number
): ExpeditionMemberDiagnostic {
  const rank = getEmployeeRank(worker.level);
  const primary = worker.equippedPrimaryId
    ? gearVault.find((g) => g.id === worker.equippedPrimaryId) ?? null
    : null;
  const armor = worker.equippedArmorId
    ? gearVault.find((g) => g.id === worker.equippedArmorId) ?? null
    : null;

  const primaryBroken = primary ? primary.durability <= 0 : false;
  const armorBroken = armor ? armor.durability <= 0 : false;

  const rankTierCap = TIER_ORDER[rank.maxCleanGearTier];
  const primaryTooHigh = primary ? TIER_ORDER[primary.tier] > rankTierCap : false;
  const armorTooHigh = armor ? TIER_ORDER[armor.tier] > rankTierCap : false;
  const gearTierPenalty = primaryTooHigh || armorTooHigh;

  const primaryEff = primary && !primaryBroken ? (primaryTooHigh ? 0.75 : 1.0) : 0;
  const armorEff = armor && !armorBroken ? (armorTooHigh ? 0.75 : 1.0) : 0;

  const baseAtk =
    primary && primaryEff > 0
      ? Math.round(
          Math.max(
            primary.rpgStats.attackPower ?? 0,
            primary.rpgStats.magicPower ?? 0,
            worker.role === 'hunter' ? 12 : 8
          ) * primaryEff
        )
      : Math.round(6 + worker.level * 1.4);

  const basePen =
    primary && primaryEff > 0 ? Math.round((primary.rpgStats.armorPen ?? 0) * primaryEff) : 0;

  const baseDef =
    armor && armorEff > 0
      ? Math.round((armor.rpgStats.defense ?? 0) * armorEff)
      : Math.round(2 + worker.level * 0.6);

  const baseMine =
    primary && primaryEff > 0 && primary.typeId === 'pickaxes'
      ? Math.round((primary.rpgStats.miningPower ?? primary.power) * primaryEff)
      : Math.round(6 + worker.level * 0.9);

  const yieldPct =
    rank.yieldBonusPct +
    (primary && primaryEff > 0 ? Math.round((primary.rpgStats.gatherYieldPct ?? 0) * primaryEff) : 0);

  const rarePct =
    rank.rareDropBonusPct +
    (primary && primaryEff > 0
      ? Math.round(
          ((primary.rpgStats.rareDropChancePct ?? 0) + (primary.rpgStats.critChance ?? 0) * 0.25) *
            primaryEff
        )
      : 0);

  const expeditionWage = Math.max(
    4,
    Math.round(worker.dailyWage * rank.wageMultiplier * (totalExpeditionHours / 24))
  );
  const supplyBurnGold = Math.round(12 * rank.supplyBurnMultiplier * (totalExpeditionHours / 24));

  let gearTierNote: string | null = null;
  if (primaryBroken || armorBroken) {
    gearTierNote = 'Broken gear (0 Dur) — counts as unarmed!';
  } else if (gearTierPenalty) {
    gearTierNote = `${rank.label} exceeds clean tier (${rank.maxCleanGearTier}) → -25% gear power`;
  }

  return {
    workerId: worker.id,
    workerName: worker.name,
    role: worker.role,
    level: worker.level,
    rank,
    expeditionWage,
    supplyBurnGold,
    gearTierPenalty,
    gearTierNote,
    attackPower: baseAtk,
    armorPenetration: basePen,
    defense: baseDef,
    miningPower: baseMine,
    gatherYieldPct: yieldPct,
    rareDropChancePct: rarePct,
    hasBrokenGear: primaryBroken || armorBroken,
  };
}

function estimateBiomeAverageLootValue(biome: WorldBiomeSpec, focus: ExpeditionFocus): number {
  const nodes =
    focus === 'hunting'
      ? biome.huntingPool
      : focus === 'mining'
      ? biome.miningPool
      : [...biome.huntingPool, ...biome.miningPool];
  if (nodes.length === 0) return 50;

  let weightedVal = 0;
  let totalW = 0;
  for (const n of nodes) {
    let nodeVal = 0;
    for (const d of n.drops) {
      const mat = MATERIALS.find((m) => m.id === d.itemId);
      const unitVal = mat ? mat.baseMarketCost : 18;
      const avgQty = (d.minQty + d.maxQty) / 2;
      nodeVal += unitVal * avgQty * (d.dropChancePercent / 100);
    }
    weightedVal += nodeVal * n.spawnWeightPercent;
    totalW += n.spawnWeightPercent;
  }
  return Math.max(20, Math.round(weightedVal / Math.max(1, totalW)));
}

function computeRaidCostBreakdown(params: {
  biome: WorldBiomeSpec;
  provisionBaseCost: number;
  onSiteDurationHours: number;
  crewCount: number;
  avgRankWageMult: number;
  avgRankBurnMult: number;
  totalDailyWageSum: number;
  withHazardSupplies: boolean;
  supplyBurnReductionPct: number;
}): {
  travelLogisticsGold: number;
  provisionGold: number;
  hazardSupplyGold: number;
  squadWageGold: number;
  ownGuildTotalGold: number;
} {
  const { biome } = params;
  const supplyBurnSkillMult = Math.max(0.45, 1 - params.supplyBurnReductionPct / 100);
  const hazardBurnMult =
    biome.hazard.supplyBurnMult && !params.withHazardSupplies ? biome.hazard.supplyBurnMult : 1;

  const travelLogisticsGold = Math.round(
    biome.biomeCostMultiplier *
      (14 + Math.pow(biome.travelHoursRoundTrip, 0.85) * 2.15) *
      (0.88 + params.crewCount * 0.05)
  );
  const provisionGold = Math.round(
    params.provisionBaseCost *
      Math.pow(biome.biomeCostMultiplier, 0.56) *
      (0.86 + params.crewCount * 0.1) *
      (0.8 + params.avgRankBurnMult * 0.2) *
      hazardBurnMult *
      supplyBurnSkillMult
  );
  const hazardSupplyGold = params.withHazardSupplies
    ? Math.round(
        biome.hazard.consumableCostGold *
          (0.8 + params.crewCount * 0.08) *
          Math.pow(biome.biomeCostMultiplier, 0.25)
      )
    : 0;
  const squadWageGold = Math.max(
    4,
    Math.round(
      params.totalDailyWageSum *
        params.avgRankWageMult *
        ((biome.travelHoursRoundTrip * 0.22 + params.onSiteDurationHours) / 24)
    )
  );

  return {
    travelLogisticsGold,
    provisionGold,
    hazardSupplyGold,
    squadWageGold,
    ownGuildTotalGold: travelLogisticsGold + provisionGold + hazardSupplyGold + squadWageGold,
  };
}

export function evaluateSquadExpeditionForecast(params: {
  biomeId: string;
  squad: SquadWorkerSnapshot[];
  gearVault: SquadGearSnapshot[];
  focus: ExpeditionFocus;
  provisionTierId: ProvisionTierId;
  withHazardSupplies: boolean;
  guildLevel: number;
  marketRiskDelta?: number;
  skillBonuses?: Partial<AggregatedSkillBonuses>;
  dispatchMode?: ExpeditionDispatchMode;
  externalGuildId?: ExternalGuildId;
  guildStanding?: number;
  customOnSiteHours?: number;
}): ExpeditionSquadForecast {
  const biome = getWorldBiomeById(params.biomeId);
  const provision = getProvisionTierById(params.provisionTierId);
  const dispatchMode: ExpeditionDispatchMode = params.dispatchMode ?? 'own_guild';
  const charterSpec =
    dispatchMode === 'external_charter'
      ? getExternalGuildCharterSpec(params.externalGuildId)
      : null;
  const sb = params.skillBonuses;

  const travelHoursRoundTrip = biome.travelHoursRoundTrip;
  const onSiteDurationHours = Math.max(
    2,
    Math.min(72, Math.round(params.customOnSiteHours ?? provision.durationHours))
  );
  const cyclesCount = onSiteDurationHours;
  const scaledProvisionBaseCost = Math.round(
    provision.baseCostGold * (onSiteDurationHours / Math.max(1, provision.durationHours))
  );
  const expectedDurationHours = travelHoursRoundTrip + onSiteDurationHours;
  const effectiveBillingHours = travelHoursRoundTrip * 0.22 + onSiteDurationHours;

  if (dispatchMode === 'external_charter' && charterSpec) {
    const baseline = getRecommendedSquadBaseline(biome.tier);
    const baseCostBreakdown = computeRaidCostBreakdown({
      biome,
      provisionBaseCost: scaledProvisionBaseCost,
      onSiteDurationHours,
      crewCount: baseline.crewCount,
      avgRankWageMult: baseline.rank.wageMultiplier,
      avgRankBurnMult: baseline.rank.supplyBurnMultiplier,
      totalDailyWageSum: baseline.crewCount * 16,
      withHazardSupplies: params.withHazardSupplies,
      supplyBurnReductionPct: sb?.supplyBurnReductionPct ?? 0,
    });

    const ownGuildEquivalentGold = baseCostBreakdown.ownGuildTotalGold;
    const standingDiscountPct = getExternalGuildStandingDiscountPct(params.guildStanding ?? 0);
    const charterRawGold = Math.round(
      ownGuildEquivalentGold * charterSpec.charterCostMultiplier
    );
    const totalGoldCost = Math.round(charterRawGold * (1 - standingDiscountPct / 100));
    const charterDiscountGold = Math.max(0, charterRawGold - totalGoldCost);

    const combinedMiningPower = Math.round(biome.statThresholds.miningPower * 1.12);
    const combinedAttackPower = Math.round(biome.statThresholds.attackPower * 1.12);
    const maxPen = Math.max(biome.statThresholds.armorPenetration, Math.round(biome.statThresholds.armorPenetration * 1.1));
    const avgDef = Math.round(biome.statThresholds.defense * 1.1);
    const combinedYieldPct = Math.round(
      baseline.rank.yieldBonusPct * 0.6 +
        charterSpec.yieldBonusPct +
        (sb?.gatherYieldPct ?? 0) * 0.5
    );
    const combinedRarePct = Math.round(
      baseline.rank.rareDropBonusPct * 0.5 +
        charterSpec.rareDropBonusPct +
        (sb?.rareDropChancePct ?? 0) * 0.5
    );

    const unmitigatedHazardPenaltyPct = params.withHazardSupplies
      ? 0
      : Math.max(0, Math.round(biome.hazard.unmitigatedFailurePenaltyPct * 0.65));
    const marketDelta = params.focus !== 'hunting' ? params.marketRiskDelta ?? 0 : 0;
    const guildLevelGapPenalty = params.guildLevel < biome.requiredGuildLevel ? 10 : 0;

    const failureRiskPercent = Math.max(
      3,
      Math.min(
        65,
        Math.round(
          7 +
            unmitigatedHazardPenaltyPct +
            marketDelta +
            guildLevelGapPenalty -
            charterSpec.failureRiskBonusPct
        )
      )
    );
    const injuryRiskPercent = 0; // External guilds absorb all crew casualties & gear wear
    const successChancePercent = Math.max(35, 100 - failureRiskPercent);

    const purityDist = computeGatheredPurityDistribution({
      guildLevel: Math.max(params.guildLevel, biome.requiredGuildLevel),
      toolScore: baseline.toolScore,
      rareBonusPct:
        combinedRarePct +
        (sb?.purityShiftBonus ?? 0) +
        charterSpec.purityShiftBonus * 1.5,
      biomeTier: biome.tier,
    });

    const avgPurityValueMult = (Object.keys(purityDist.probabilities) as MaterialPurityId[]).reduce(
      (sum, pId) =>
        sum + (purityDist.probabilities[pId] / 100) * (PURITY_GRADE_SPECS[pId]?.lootValueMult ?? 1),
      0
    );

    const perCycleVal = estimateBiomeAverageLootValue(biome, params.focus) * avgPurityValueMult;
    const expectedSuccessfulCycles = cyclesCount * (1 - failureRiskPercent / 140);
    const estimatedExpectedValueGold = Math.round(
      perCycleVal *
        expectedSuccessfulCycles *
        (1 + combinedYieldPct / 100) *
        provision.lootCarryCapacityMult *
        (0.7 + Math.min(1.1, baseline.crewCount * 0.14))
    );

    const expectedDropsFactor = Math.max(1, cyclesCount * provision.lootCarryCapacityMult);
    const costPerExpectedDropGold = Number(
      (baseCostBreakdown.provisionGold / expectedDropsFactor).toFixed(2)
    );

    return {
      biomeId: biome.id,
      focus: params.focus,
      dispatchMode: 'external_charter',
      externalGuildId: charterSpec.id,
      externalGuildName: charterSpec.name,
      provisionTierId: provision.id,
      withHazardSupplies: params.withHazardSupplies,
      failureRiskPercent,
      injuryRiskPercent,
      successChancePercent,
      travelHoursRoundTrip,
      onSiteDurationHours,
      expectedDurationHours,
      totalCycles: cyclesCount,
      squadWageGold: 0,
      travelLogisticsGold: baseCostBreakdown.travelLogisticsGold,
      provisionGold: baseCostBreakdown.provisionGold,
      hazardSupplyGold: baseCostBreakdown.hazardSupplyGold,
      ownGuildEquivalentGold,
      charterMultiplier: charterSpec.charterCostMultiplier,
      standingDiscountPct,
      charterRawGold,
      charterDiscountGold,
      totalGoldCost,
      costPerExpectedDropGold,
      estimatedExpectedValueGold,
      economicWarning: null,
      levelDeficitPenaltyPct: guildLevelGapPenalty,
      gearDeficitPenaltyPct: 0,
      unmitigatedHazardPenaltyPct,
      underStaffedPenaltyPct: 0,
      vanguardProtectionBonusPct: charterSpec.failureRiskBonusPct,
      unmetThresholds: [],
      memberDiagnostics: [],
      combinedStats: {
        avgMemberLevel: biome.recommendedMemberLevel,
        miningPower: combinedMiningPower,
        attackPower: combinedAttackPower,
        armorPenetration: maxPen,
        defense: avgDef,
        gatherYieldPct: combinedYieldPct,
        rareDropChancePct: combinedRarePct,
      },
      expectedPurityOdds: purityDist.probabilities,
      guildToolPuritySummary: `${charterSpec.name} Charter · Tools (${baseline.toolScore}/100) -> ${purityDist.expectedBestNote}`,
    };
  }

  // Own Guild Squad evaluation
  const squad = params.squad;
  const memberDiagnostics = squad.map((w) =>
    diagnoseSquadMember(w, params.gearVault, effectiveBillingHours)
  );

  const count = Math.max(1, memberDiagnostics.length);
  const avgLevel = memberDiagnostics.reduce((s, m) => s + m.level, 0) / count;

  const maxMine = Math.max(0, ...memberDiagnostics.map((m) => m.miningPower));
  const sumOtherMine = memberDiagnostics.reduce((s, m) => s + m.miningPower, 0) - maxMine;
  const combinedMiningPower = Math.round(maxMine + sumOtherMine * 0.35);

  const maxAtk = Math.max(0, ...memberDiagnostics.map((m) => m.attackPower));
  const sumOtherAtk = memberDiagnostics.reduce((s, m) => s + m.attackPower, 0) - maxAtk;
  const combinedAttackPower = Math.round(maxAtk + sumOtherAtk * 0.42);

  const maxPen = Math.max(0, ...memberDiagnostics.map((m) => m.armorPenetration));
  const avgDef = Math.round(
    memberDiagnostics.reduce((s, m) => s + m.defense, 0) / count +
      Math.max(0, count - 1) * 3
  );
  const combinedYieldPct = Math.round(
    memberDiagnostics.reduce((s, m) => s + m.gatherYieldPct, 0) / count +
      Math.min(35, (count - 1) * 5) +
      (sb?.gatherYieldPct ?? 0)
  );
  const combinedRarePct = Math.round(
    Math.max(0, ...memberDiagnostics.map((m) => m.rareDropChancePct)) +
      Math.min(18, (count - 1) * 2.5) +
      (sb?.rareDropChancePct ?? 0)
  );

  const avgRankWageMult =
    memberDiagnostics.reduce((s, m) => s + m.rank.wageMultiplier, 0) / count || 1;
  const avgHazardResist =
    (memberDiagnostics.reduce((s, m) => s + m.rank.hazardResistPct, 0) / count || 0) +
    (sb?.hazardResistPct ?? 0);
  const avgRankBurnMult =
    memberDiagnostics.reduce((s, m) => s + m.rank.supplyBurnMultiplier, 0) / count || 1;
  const totalDailyWageSum =
    squad.length > 0 ? squad.reduce((s, w) => s + w.dailyWage, 0) : 16;

  const costs = computeRaidCostBreakdown({
    biome,
    provisionBaseCost: scaledProvisionBaseCost,
    onSiteDurationHours,
    crewCount: count,
    avgRankWageMult,
    avgRankBurnMult,
    totalDailyWageSum,
    withHazardSupplies: params.withHazardSupplies,
    supplyBurnReductionPct: sb?.supplyBurnReductionPct ?? 0,
  });

  const expectedDropsFactor = Math.max(1, cyclesCount * provision.lootCarryCapacityMult);
  const costPerExpectedDropGold = Number(
    (costs.provisionGold / expectedDropsFactor).toFixed(2)
  );

  // Risk calculation
  const unmetThresholds: string[] = [];
  let gearDeficitPenaltyPct = 0;

  if (params.focus !== 'hunting' && combinedMiningPower < biome.statThresholds.miningPower) {
    const gap = biome.statThresholds.miningPower - combinedMiningPower;
    unmetThresholds.push(
      `Mining Power ${combinedMiningPower} / ${biome.statThresholds.miningPower}`
    );
    gearDeficitPenaltyPct += Math.min(34, Math.round(gap * 0.75 + 6));
  }
  if (params.focus !== 'mining' && combinedAttackPower < biome.statThresholds.attackPower) {
    const gap = biome.statThresholds.attackPower - combinedAttackPower;
    unmetThresholds.push(
      `Attack Power ${combinedAttackPower} / ${biome.statThresholds.attackPower}`
    );
    gearDeficitPenaltyPct += Math.min(34, Math.round(gap * 0.75 + 6));
  }
  if (
    params.focus !== 'mining' &&
    biome.statThresholds.armorPenetration > 0 &&
    maxPen < biome.statThresholds.armorPenetration
  ) {
    const gap = biome.statThresholds.armorPenetration - maxPen;
    unmetThresholds.push(
      `Armor Pen ${maxPen}% / ${biome.statThresholds.armorPenetration}%`
    );
    gearDeficitPenaltyPct += Math.min(18, Math.round(gap * 0.7));
  }
  if (biome.statThresholds.defense > 0 && avgDef < biome.statThresholds.defense) {
    const gap = biome.statThresholds.defense - avgDef;
    unmetThresholds.push(`Defense ${avgDef} / ${biome.statThresholds.defense}`);
    gearDeficitPenaltyPct += Math.min(22, Math.round(gap * 0.55));
  }

  const levelGap = Math.max(0, biome.recommendedMemberLevel - avgLevel);
  const rookieInLateTier =
    (biome.tier === 'III' || biome.tier === 'IV') &&
    memberDiagnostics.some((m) => m.rank.id === 'rookie');
  const levelDeficitPenaltyPct = Math.min(
    45,
    Math.round(levelGap * 9 + (rookieInLateTier ? 12 : 0))
  );

  const heavyPlateRisk =
    biome.id === 'stormspire_crags' &&
    !params.withHazardSupplies &&
    squad.some((w) => {
      const armor = params.gearVault.find((g) => g.id === w.equippedArmorId);
      return armor && (armor.typeId === 'chestplates' || armor.typeId === 'shields');
    })
      ? 12
      : 0;

  const unmitigatedHazardPenaltyPct = params.withHazardSupplies
    ? 0
    : Math.max(
        0,
        Math.round(
          biome.hazard.unmitigatedFailurePenaltyPct + heavyPlateRisk - avgHazardResist * 0.45
        )
      );

  const recommendedSquadCount =
    biome.tier === 'IV' ? 5 : biome.tier === 'III' ? 3 : biome.tier === 'II' ? 2 : 1;
  const underStaffedPenaltyPct =
    squad.length < recommendedSquadCount
      ? (recommendedSquadCount - squad.length) * 10
      : 0;

  const vanguardProtectionBonusPct =
    params.guildLevel >= 12 && squad.length >= 4
      ? 18
      : squad.length >= 3
      ? 9
      : 0;

  const overLevelRelief = Math.min(
    14,
    Math.max(0, Math.round((avgLevel - biome.recommendedMemberLevel) * 1.4))
  );
  const marketDelta = params.focus !== 'hunting' ? params.marketRiskDelta ?? 0 : 0;

  const rawFailure =
    6 +
    levelDeficitPenaltyPct +
    gearDeficitPenaltyPct +
    unmitigatedHazardPenaltyPct +
    underStaffedPenaltyPct +
    marketDelta -
    overLevelRelief -
    Math.min(10, Math.floor(squad.length * 1.5)) +
    (params.guildLevel < biome.requiredGuildLevel ? 22 : 0);

  const failureRiskPercent =
    squad.length === 0 ? 100 : Math.max(3, Math.min(96, Math.round(rawFailure)));

  const rawInjury =
    5 +
    Math.round(levelDeficitPenaltyPct * 0.65) +
    Math.round(gearDeficitPenaltyPct * 0.5) +
    (params.withHazardSupplies
      ? 0
      : Math.round(biome.hazard.unmitigatedInjuryPenaltyPct + heavyPlateRisk * 0.6)) +
    (biome.hazard.injuryRiskDeltaPct ?? 0) -
    vanguardProtectionBonusPct -
    Math.round(avgHazardResist * 0.3) -
    Math.round(sb?.injuryRiskReductionPct ?? 0);

  const injuryRiskPercent =
    squad.length === 0 ? 100 : Math.max(2, Math.min(92, Math.round(rawInjury)));

  const successChancePercent = Math.max(4, 100 - failureRiskPercent);

  const equippedSquadTools = params.squad.flatMap((w) => {
    const primary = w.equippedPrimaryId
      ? params.gearVault.find((g) => g.id === w.equippedPrimaryId)
      : null;
    const armor = w.equippedArmorId
      ? params.gearVault.find((g) => g.id === w.equippedArmorId)
      : null;
    return [primary, armor]
      .filter((g): g is SquadGearSnapshot => Boolean(g))
      .map((g) => ({
        name: g.name,
        tier: g.tier,
        qualityClass: g.qualityClass,
        power: g.power,
        miningPower: g.rpgStats.miningPower,
        rareDropChancePct: g.rpgStats.rareDropChancePct,
        durability: g.durability,
      }));
  });
  const { toolScore, bestToolLabel } = computeToolQualityScore(equippedSquadTools);
  const purityDist = computeGatheredPurityDistribution({
    guildLevel: params.guildLevel,
    toolScore,
    rareBonusPct: combinedRarePct + (sb?.purityShiftBonus ?? 0) * 1.4,
    biomeTier: biome.tier,
  });

  const avgPurityValueMult = (Object.keys(purityDist.probabilities) as MaterialPurityId[]).reduce(
    (sum, pId) =>
      sum + (purityDist.probabilities[pId] / 100) * (PURITY_GRADE_SPECS[pId]?.lootValueMult ?? 1),
    0
  );

  const perCycleVal = estimateBiomeAverageLootValue(biome, params.focus) * avgPurityValueMult;
  const expectedSuccessfulCycles = cyclesCount * (1 - failureRiskPercent / 140);
  const estimatedExpectedValueGold = Math.round(
    perCycleVal *
      expectedSuccessfulCycles *
      (1 + combinedYieldPct / 100) *
      provision.lootCarryCapacityMult *
      (0.7 + Math.min(1.1, count * 0.14))
  );

  let economicWarning: string | null = null;
  if (squad.length > 0) {
    if (
      biome.tier === 'I' &&
      memberDiagnostics.some((m) => m.rank.id === 'guild_master' || m.rank.id === 'veteran')
    ) {
      if (costs.ownGuildTotalGold > estimatedExpectedValueGold) {
        economicWarning = `Economic Loss Warning: High-rank wages & supply burn (${costs.ownGuildTotalGold}g) exceed ${biome.name} Tier I returns (~${estimatedExpectedValueGold}g). Send Rookies instead!`;
      }
    } else if (costs.ownGuildTotalGold > estimatedExpectedValueGold * 1.35) {
      economicWarning = `Low Margin Warning: Expedition cost (${costs.ownGuildTotalGold.toLocaleString()}g) outweighs expected Tier ${biome.tier} haul (~${estimatedExpectedValueGold.toLocaleString()}g). Longer siege provisions lower travel overhead per drop.`;
    }
  }

  return {
    biomeId: biome.id,
    focus: params.focus,
    dispatchMode: 'own_guild',
    provisionTierId: provision.id,
    withHazardSupplies: params.withHazardSupplies,
    failureRiskPercent,
    injuryRiskPercent,
    successChancePercent,
    travelHoursRoundTrip,
    onSiteDurationHours,
    expectedDurationHours,
    totalCycles: cyclesCount,
    squadWageGold: costs.squadWageGold,
    travelLogisticsGold: costs.travelLogisticsGold,
    provisionGold: costs.provisionGold,
    hazardSupplyGold: costs.hazardSupplyGold,
    ownGuildEquivalentGold: costs.ownGuildTotalGold,
    charterMultiplier: 1.0,
    standingDiscountPct: 0,
    charterRawGold: costs.ownGuildTotalGold,
    charterDiscountGold: 0,
    totalGoldCost: costs.ownGuildTotalGold,
    costPerExpectedDropGold,
    estimatedExpectedValueGold,
    economicWarning,
    levelDeficitPenaltyPct,
    gearDeficitPenaltyPct,
    unmitigatedHazardPenaltyPct,
    underStaffedPenaltyPct,
    vanguardProtectionBonusPct,
    unmetThresholds,
    memberDiagnostics,
    combinedStats: {
      avgMemberLevel: Number(avgLevel.toFixed(1)),
      miningPower: combinedMiningPower,
      attackPower: combinedAttackPower,
      armorPenetration: maxPen,
      defense: avgDef,
      gatherYieldPct: combinedYieldPct,
      rareDropChancePct: combinedRarePct,
    },
    expectedPurityOdds: purityDist.probabilities,
    guildToolPuritySummary: `Guild Lv ${params.guildLevel} + Tools (${toolScore}/100 · ${bestToolLabel}) -> ${purityDist.expectedBestNote}`,
  };
}

function rollWeightedEncounter(
  biome: WorldBiomeSpec,
  focus: ExpeditionFocus,
  depthCycle: number,
  canReachBosses: boolean,
  bossAndRareMult: number
) {
  const rawPool =
    focus === 'hunting'
      ? biome.huntingPool
      : focus === 'mining'
      ? biome.miningPool
      : [...biome.huntingPool, ...biome.miningPool];

  const eligible = rawPool.filter((node) => {
    if (node.kind === 'boss' && !canReachBosses) return false;
    return node.minDepthCycle <= depthCycle;
  });

  const pool = eligible.length > 0 ? eligible : rawPool.filter((n) => n.kind !== 'boss');
  const weighted = pool.map((n) => ({
    node: n,
    w:
      n.rarity === 'boss' || n.rarity === 'elite'
        ? n.spawnWeightPercent * bossAndRareMult
        : n.spawnWeightPercent,
  }));

  const totalW = weighted.reduce((s, item) => s + item.w, 0);
  let r = Math.random() * Math.max(1, totalW);
  for (const item of weighted) {
    r -= item.w;
    if (r <= 0) return item.node;
  }
  return weighted[0].node;
}

export function simulateSquadExpedition(params: {
  day: number;
  biomeId: string;
  squad: SquadWorkerSnapshot[];
  gearVault: SquadGearSnapshot[];
  focus: ExpeditionFocus;
  provisionTierId: ProvisionTierId;
  withHazardSupplies: boolean;
  guildLevel: number;
  marketRiskDelta?: number;
  skillBonuses?: Partial<AggregatedSkillBonuses>;
  dispatchMode?: ExpeditionDispatchMode;
  externalGuildId?: ExternalGuildId;
  guildStanding?: number;
  recallProgressRatio?: number;
  customOnSiteHours?: number;
}): DetailedExpeditionReport {
  const biome = getWorldBiomeById(params.biomeId);
  const provision = getProvisionTierById(params.provisionTierId);
  const dispatchMode: ExpeditionDispatchMode = params.dispatchMode ?? 'own_guild';
  const charterSpec =
    dispatchMode === 'external_charter'
      ? getExternalGuildCharterSpec(params.externalGuildId)
      : null;
  const forecast = evaluateSquadExpeditionForecast(params);
  const onSiteDurationHours = forecast.onSiteDurationHours;
  const totalCycles = forecast.totalCycles;
  const effectiveMaxDepthCycle = Math.max(
    provision.maxDepthCycle,
    Math.round(totalCycles * 0.7)
  );
  const sb = params.skillBonuses;
  const isEarlyRecall = params.recallProgressRatio !== undefined;
  const cappedRecallRatio = isEarlyRecall
    ? Math.max(0, Math.min(0.2, params.recallProgressRatio ?? 0))
    : 1;
  const plannedCyclesToRun = isEarlyRecall
    ? cappedRecallRatio <= 0
      ? 0
      : Math.max(1, Math.min(totalCycles, Math.floor(totalCycles * cappedRecallRatio)))
    : totalCycles;

  const squadToolScore =
    dispatchMode === 'external_charter'
      ? getRecommendedSquadBaseline(biome.tier).toolScore
      : computeToolQualityScore(
          params.squad
            .flatMap((w) => [
              w.equippedPrimaryId
                ? params.gearVault.find((g) => g.id === w.equippedPrimaryId)
                : null,
              w.equippedArmorId
                ? params.gearVault.find((g) => g.id === w.equippedArmorId)
                : null,
            ])
            .map((g) =>
              g
                ? {
                    name: g.name,
                    tier: g.tier,
                    qualityClass: g.qualityClass,
                    power: g.power,
                    miningPower: g.rpgStats.miningPower,
                    rareDropChancePct: g.rpgStats.rareDropChancePct,
                    durability: g.durability,
                  }
                : null
            )
        ).toolScore;

  const hasBluntOrRunic =
    dispatchMode === 'external_charter'
      ? charterSpec?.id === 'crimson_arcanum' || charterSpec?.id === 'iron_vanguard'
      : params.squad.some((w) => {
          const g = params.gearVault.find((item) => item.id === w.equippedPrimaryId);
          if (!g) return false;
          return (
            g.typeId === 'warhammers' ||
            g.typeId === 'forge_hammers' ||
            g.typeId === 'staves' ||
            g.typeId === 'orbs' ||
            Boolean(g.rpgStats.elementalDamage)
          );
        });
  const catacombBonus = biome.id === 'blighted_catacombs' && hasBluntOrRunic ? 14 : 0;

  const highMiningDoubleOre =
    Boolean(biome.hazard.doubleYieldOnHighMiningPower) &&
    forecast.combinedStats.miningPower >= Math.round(biome.statThresholds.miningPower * 1.25);

  let squadHp = 100;
  let remainingSupplies = 100;
  const supplyBurnSkillMult = Math.max(0.45, 1 - (sb?.supplyBurnReductionPct ?? 0) / 100);
  const supplyDrainPerCycle =
    (100 / Math.max(1, totalCycles)) *
    (biome.hazard.supplyBurnMult && !params.withHazardSupplies ? biome.hazard.supplyBurnMult : 0.92) *
    (dispatchMode === 'external_charter' ? 0.85 : supplyBurnSkillMult);

  // Normalize per-cycle HP attrition so 48h–72h sieges reward longevity without auto-wiping
  const cycleHpScale = Math.min(1.15, 10 / Math.max(4, totalCycles));

  const cycleLogs: ExpeditionCycleEvent[] = [];
  const lootAccumulator = new Map<
    string,
    { materialId: string; name: string; qty: number; purity: MaterialPurityId }
  >();
  const gemAccumulator = new Map<
    string,
    { gemId: string; gemName: string; level: GemLevel; qty: number }
  >();

  let bossSlain = false;
  let earlyRetreatTriggered = false;
  let criticalWipe = false;
  let cyclesCompleted = 0;

  const outboundHours = biome.travelHoursRoundTrip * 0.5;

  for (let cycle = 1; cycle <= plannedCyclesToRun; cycle++) {
    const depthCycle = Math.min(effectiveMaxDepthCycle, cycle);
    const hourMark = Number(
      (outboundHours + (cycle / Math.max(1, totalCycles)) * onSiteDurationHours).toFixed(1)
    );
    const enc = rollWeightedEncounter(
      biome,
      params.focus,
      depthCycle,
      isEarlyRecall ? false : provision.canReachBosses,
      isEarlyRecall ? Math.min(1, provision.bossAndRareWeightMult) : provision.bossAndRareWeightMult
    );

    const encDifficultyOffset = (enc.level - forecast.combinedStats.avgMemberLevel) * 3.5;
    const baseCycleWinChance = Math.max(
      14,
      Math.min(
        96,
        forecast.successChancePercent +
          catacombBonus -
          encDifficultyOffset -
          (enc.kind === 'boss' ? 12 : 0)
      )
    );

    const roll = Math.random() * 100;
    const cycleWon = roll <= baseCycleWinChance;
    const glancing = !cycleWon && roll <= baseCycleWinChance + 18;

    const cycleLoot: { itemId: string; itemName: string; qty: number; purity: MaterialPurityId }[] = [];

    if (cycleWon || glancing) {
      if (enc.kind === 'boss' && cycleWon) bossSlain = true;
      const dropScale = glancing ? 0.6 : 1.0;

      for (const drop of enc.drops) {
        const mat = MATERIALS.find((m) => m.id === drop.itemId);
        const isGemOrRunic = mat?.family === 'Gemstones & Runes';
        const gemMult =
          isGemOrRunic && biome.hazard.bonusGemRunicChanceMult
            ? biome.hazard.bonusGemRunicChanceMult
            : 1.0;
        const rareBoost = 1 + forecast.combinedStats.rareDropChancePct / 100;
        const effectiveDropChance = Math.min(
          98,
          drop.dropChancePercent * dropScale * rareBoost * gemMult
        );

        if (Math.random() * 100 <= effectiveDropChance) {
          const baseQty =
            drop.minQty + Math.floor(Math.random() * (drop.maxQty - drop.minQty + 1));
          const yieldScale =
            (1 + forecast.combinedStats.gatherYieldPct / 140) *
            provision.lootCarryCapacityMult *
            (enc.kind === 'vein' && highMiningDoubleOre ? 2 : 1);
          const finalQty = Math.max(1, Math.round(baseQty * yieldScale));
          const purity = rollGatheredMaterialPurity({
            guildLevel:
              dispatchMode === 'external_charter'
                ? Math.max(params.guildLevel, biome.requiredGuildLevel)
                : params.guildLevel,
            toolScore: squadToolScore,
            rareBonusPct:
              forecast.combinedStats.rareDropChancePct +
              (sb?.purityShiftBonus ?? 0) * 1.4 +
              (charterSpec?.purityShiftBonus ?? 0) * 1.5,
            biomeTier: biome.tier,
            isBoss: enc.kind === 'boss',
          });

          cycleLoot.push({
            itemId: drop.itemId,
            itemName: drop.itemName,
            qty: finalQty,
            purity,
          });

          const key = `${drop.itemId}::${purity}`;
          const prev = lootAccumulator.get(key);
          if (prev) {
            prev.qty += finalQty;
          } else {
            lootAccumulator.set(key, {
              materialId: drop.itemId,
              name: drop.itemName,
              qty: finalQty,
              purity,
            });
          }
        }
      }

      const cycleGems: EnchantmentGemDropSummary[] = [];
      if (!isEarlyRecall && cycleWon && (enc.kind === 'mob' || enc.kind === 'boss')) {
        const rolledGems = rollMobGemDrops(
          enc.id,
          forecast.combinedStats.rareDropChancePct,
          enc.kind === 'boss'
        );
        for (const rg of rolledGems) {
          const gemSpec = ENCHANTMENT_GEM_BY_ID[rg.gemId];
          const gName = gemSpec?.name ?? rg.gemId;
          cycleGems.push({ gemId: rg.gemId, gemName: gName, level: rg.level, qty: rg.qty });
          const gKey = `${rg.gemId}::${rg.level}`;
          const prevG = gemAccumulator.get(gKey);
          if (prevG) {
            prevG.qty += rg.qty;
          } else {
            gemAccumulator.set(gKey, {
              gemId: rg.gemId,
              gemName: gName,
              level: rg.level,
              qty: rg.qty,
            });
          }
        }
      }

      const rawHpLoss = cycleWon
        ? enc.kind === 'boss'
          ? 8 + Math.random() * 8
          : 2 + Math.random() * 4
        : 10 + Math.random() * 10;
      const hpLoss = Math.max(1, Math.round(rawHpLoss * cycleHpScale));

      const unmitigatedDrain = !params.withHazardSupplies
        ? Math.round(biome.hazard.unmitigatedInjuryPenaltyPct * 0.28 * cycleHpScale)
        : 0;

      squadHp = Math.max(0, squadHp - hpLoss - unmitigatedDrain);
      remainingSupplies = Math.max(0, remainingSupplies - supplyDrainPerCycle);
      cyclesCompleted = cycle;

      cycleLogs.push({
        cycle,
        hourMark,
        encounterName: enc.name,
        encounterKind: enc.kind,
        encounterLevel: enc.level,
        outcome: cycleWon ? 'success' : 'glancing',
        detail: cycleWon
          ? `${enc.kind === 'vein' ? 'Excavated' : 'Defeated'} ${enc.name} (Lv ${enc.level})${
              enc.kind === 'vein' && highMiningDoubleOre ? ' [2× High Mining Bonus]' : ''
            }. Cohesion ${squadHp}%.`
          : `Tough skirmish with ${enc.name} (Lv ${enc.level})—glancing clear (-${hpLoss + unmitigatedDrain}% HP).`,
        lootEarned: cycleLoot,
        gemsEarned: cycleGems.length > 0 ? cycleGems : undefined,
      });
    } else {
      const hpCrash = Math.max(
        3,
        Math.round((18 + Math.random() * 16 + (enc.kind === 'boss' ? 12 : 0)) * cycleHpScale)
      );
      squadHp = Math.max(0, squadHp - hpCrash);
      remainingSupplies = Math.max(0, remainingSupplies - supplyDrainPerCycle * 1.25);
      cyclesCompleted = cycle;

      cycleLogs.push({
        cycle,
        hourMark,
        encounterName: enc.name,
        encounterKind: 'hazard',
        encounterLevel: enc.level,
        outcome: 'hazard_hit',
        detail: `${enc.name} (Lv ${enc.level}) & ${biome.hazard.name} overwhelmed the vanguard (-${hpCrash}% Cohesion).`,
        lootEarned: [],
      });
    }

    if (squadHp <= 0) {
      criticalWipe = true;
      cycleLogs.push({
        cycle,
        hourMark,
        encounterName: 'Squad Collapse',
        encounterKind: 'retreat',
        encounterLevel: enc.level,
        outcome: 'retreat',
        detail: `Force collapsed at Cycle ${cycle}! Forced emergency extraction; unstored loot was lost in ${biome.name}.`,
        lootEarned: [],
      });
      break;
    }

    if ((squadHp <= 18 || remainingSupplies <= 0) && cycle < totalCycles) {
      earlyRetreatTriggered = true;
      cycleLogs.push({
        cycle,
        hourMark,
        encounterName: 'Tactical Early Retreat',
        encounterKind: 'retreat',
        encounterLevel: enc.level,
        outcome: 'retreat',
        detail:
          remainingSupplies <= 0
            ? `Provisions exhausted at Cycle ${cycle}. Captain ordered early retreat to safeguard haul.`
            : `Cohesion critical (${squadHp}%) at Cycle ${cycle}. Captain ordered early retreat with partial loot.`,
        lootEarned: [],
      });
      break;
    }
  }

  if (isEarlyRecall) {
    cycleLogs.push({
      cycle: cyclesCompleted + 1,
      hourMark: Number(
        (
          outboundHours +
          (cyclesCompleted / Math.max(1, totalCycles)) * onSiteDurationHours
        ).toFixed(1)
      ),
      encounterName: 'Emergency Recall Order',
      encounterKind: 'retreat',
      encounterLevel: biome.recommendedMemberLevel,
      outcome: 'retreat',
      detail:
        plannedCyclesToRun === 0
          ? `Recalled during outbound transit before reaching ${biome.name} (0% loot recovered, 0 casualties).`
          : `Recalled early after ${cyclesCompleted}/${totalCycles} cycles (capped <=20% haul; no bosses or rare gems).`,
      lootEarned: [],
    });
  }

  let outcomeTier: ExpeditionOutcomeTier = 'completed';
  let outcomeLabel = 'Completed Expedition';

  if (criticalWipe) {
    outcomeTier = 'critical_failure';
    outcomeLabel = 'Critical Failure / Wipe';
    lootAccumulator.clear();
    gemAccumulator.clear();
  } else if (isEarlyRecall) {
    outcomeTier = 'early_retreat';
    outcomeLabel =
      plannedCyclesToRun === 0 ? 'Early Recall (In Transit · 0% Loot)' : 'Early Recall (Partial Haul)';
  } else if (earlyRetreatTriggered) {
    outcomeTier = 'early_retreat';
    outcomeLabel = 'Early Retreat (Partial Haul)';
  } else if (bossSlain || lootAccumulator.size >= 4) {
    outcomeTier = 'triumphant';
    outcomeLabel = 'Triumphant / Jackpot Run';
  }

  const totalLoot = Array.from(lootAccumulator.values());
  const totalGems = Array.from(gemAccumulator.values());
  const estimatedLootValueGold =
    totalLoot.reduce((sum, item) => {
      const mat = MATERIALS.find((m) => m.id === item.materialId);
      const mult = PURITY_GRADE_SPECS[item.purity]?.lootValueMult ?? 1.0;
      return sum + Math.round((mat?.baseMarketCost ?? 18) * mult * item.qty);
    }, 0) +
    totalGems.reduce((sum, g) => sum + getGemGoldValue(g.gemId, g.level) * g.qty, 0);

  let durabilityLost = 0;
  const injuredWorkers: { workerId: string; workerName: string; daysLeft: number }[] = [];

  if (dispatchMode === 'own_guild' && !(isEarlyRecall && plannedCyclesToRun === 0)) {
    const gearKeepMult = Math.max(0.4, 1 - (sb?.gearDurabilityPreservationPct ?? 0) / 100);
    const rawDurability =
      (6 + Math.min(28, cyclesCompleted * 0.58)) *
      provision.durabilityWearMult *
      (biome.hazard.durabilityWearMult && !params.withHazardSupplies
        ? biome.hazard.durabilityWearMult
        : 1.0) *
      (outcomeTier === 'critical_failure' ? 1.45 : 1.0) *
      gearKeepMult;
    durabilityLost = Math.max(isEarlyRecall ? 1 : 3, Math.round(rawDurability * (isEarlyRecall ? 0.5 : 1)));

    const effectiveInjuryChance =
      outcomeTier === 'critical_failure'
        ? Math.min(95, forecast.injuryRiskPercent + 40)
        : outcomeTier === 'early_retreat'
        ? isEarlyRecall
          ? Math.max(1, Math.round(forecast.injuryRiskPercent * 0.35))
          : Math.min(80, forecast.injuryRiskPercent + 15)
        : outcomeTier === 'triumphant'
        ? Math.max(2, Math.round(forecast.injuryRiskPercent * 0.45))
        : forecast.injuryRiskPercent;

    for (const w of params.squad) {
      if (Math.random() * 100 <= effectiveInjuryChance) {
        const daysLeft = outcomeTier === 'critical_failure' ? 2 : 1;
        injuredWorkers.push({ workerId: w.id, workerName: w.name, daysLeft });
      }
    }
  }

  const tierNumber = biome.tier === 'IV' ? 4 : biome.tier === 'III' ? 3 : biome.tier === 'II' ? 2 : 1;
  const durationScaleXp = 0.65 + (cyclesCompleted / 12) * 0.35;
  const workerXpGained =
    dispatchMode === 'external_charter' || (isEarlyRecall && plannedCyclesToRun === 0)
      ? 0
      : outcomeTier === 'critical_failure'
      ? 14 + tierNumber * 4
      : outcomeTier === 'early_retreat'
      ? isEarlyRecall
        ? Math.max(4, Math.round(cyclesCompleted * 2.5))
        : 24 + Math.round(cyclesCompleted * 1.8)
      : outcomeTier === 'triumphant'
      ? Math.round((48 + tierNumber * 16 + Math.min(48, cyclesCompleted * 1.8)) * durationScaleXp)
      : Math.round((34 + tierNumber * 12 + Math.min(36, cyclesCompleted * 1.4)) * durationScaleXp);

  const rawGuildXp =
    isEarlyRecall && plannedCyclesToRun === 0
      ? 0
      : outcomeTier === 'critical_failure'
      ? 18
      : outcomeTier === 'early_retreat'
      ? isEarlyRecall
        ? Math.max(6, Math.round(cyclesCompleted * 4 + tierNumber * 4))
        : Math.round(35 + tierNumber * 18)
      : outcomeTier === 'triumphant'
      ? Math.round((95 + tierNumber * 65 + (bossSlain ? 45 : 0)) * (0.8 + cyclesCompleted / 48))
      : Math.round((60 + tierNumber * 42) * (0.8 + cyclesCompleted / 48));
  const guildXpGained =
    dispatchMode === 'external_charter' ? Math.round(rawGuildXp * 0.65) : rawGuildXp;

  const onSiteHoursSpent = Number(
    ((cyclesCompleted / Math.max(1, totalCycles)) * onSiteDurationHours).toFixed(1)
  );
  const durationHoursSpent = Number(
    ((isEarlyRecall && plannedCyclesToRun === 0 ? outboundHours : biome.travelHoursRoundTrip) + onSiteHoursSpent).toFixed(1)
  );
  const netProfitGold = estimatedLootValueGold - forecast.totalGoldCost;

  const forceLabel =
    dispatchMode === 'external_charter' && charterSpec ? charterSpec.name : 'Squad';

  const summary =
    outcomeTier === 'critical_failure'
      ? `${forceLabel} wiped in ${biome.name} at Cycle ${cyclesCompleted}/${totalCycles}. Paid ${forecast.totalGoldCost.toLocaleString()}g; ${
          dispatchMode === 'external_charter'
            ? '0 workshop crew injured, 0 gear wear.'
            : `${injuredWorkers.length} member(s) injured.`
        }`
      : isEarlyRecall
      ? plannedCyclesToRun === 0
        ? `${forceLabel} recalled mid-transit before reaching ${biome.name} (0% loot, 0 casualties).`
        : `${forceLabel} recalled early from ${biome.name} after ${cyclesCompleted}/${totalCycles} cycles, salvaging ${totalLoot.reduce(
            (s, i) => s + i.qty,
            0
          )} material units (~${estimatedLootValueGold.toLocaleString()}g).`
      : outcomeTier === 'early_retreat'
      ? `${forceLabel} retreated early from ${biome.name} after ${cyclesCompleted}/${totalCycles} cycles, saving ${totalLoot.reduce(
          (s, i) => s + i.qty,
          0
        )} material units (~${estimatedLootValueGold.toLocaleString()}g value).`
      : outcomeTier === 'triumphant'
      ? `Triumphant ${provision.name} in ${biome.name} (${forceLabel})! ${
          bossSlain ? 'Biome Boss slain! ' : ''
        }Recovered ~${estimatedLootValueGold.toLocaleString()}g in materials (100% kept · Net ${
          netProfitGold >= 0 ? `+${netProfitGold.toLocaleString()}` : netProfitGold.toLocaleString()
        }g).`
      : `Completed ${biome.name} expedition (${forceLabel} · ${cyclesCompleted}/${totalCycles} cycles). Hauled ~${estimatedLootValueGold.toLocaleString()}g in materials (Net ${
          netProfitGold >= 0 ? `+${netProfitGold.toLocaleString()}` : netProfitGold.toLocaleString()
        }g).`;

  return {
    id: `exp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    day: params.day,
    biomeId: biome.id,
    biomeName: biome.name,
    tier: biome.tier,
    focus: params.focus,
    dispatchMode,
    externalGuildId: charterSpec?.id,
    externalGuildName: charterSpec?.name,
    provisionName: provision.name,
    withHazardSupplies: params.withHazardSupplies,
    outcomeTier,
    outcomeLabel,
    totalGoldSpent: forecast.totalGoldCost,
    estimatedLootValueGold,
    netProfitGold,
    cyclesCompleted,
    totalPlannedCycles: totalCycles,
    travelHoursRoundTrip: biome.travelHoursRoundTrip,
    onSiteDurationHours: onSiteHoursSpent,
    durationHoursSpent,
    durabilityLost,
    guildXpGained,
    workerXpGained,
    leveledUpWorkerNames: [],
    injuredWorkers,
    totalLoot,
    totalGems: totalGems.length > 0 ? totalGems : undefined,
    cycleLogs,
    summary,
  };
}
