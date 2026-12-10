import type {
  BiomeTierRoman,
  BlueprintTier,
  MaterialPurityId,
  QualityClassId,
} from '../types/wiki';

export type ShopMaterialPurityId = 'Cracked' | 'Impure';

export interface PurityGradeSpec {
  id: MaterialPurityId;
  grade: 1 | 2 | 3 | 4 | 5 | 6;
  shortLabel: string;
  shopPurchasable: boolean;
  shopPriceMult: number;
  lootValueMult: number;
  statMult: number;
  masteryBonus: number;
  classBreakthroughMult: number;
  bellCurveShift: number;
  badgeClass: string;
  textClass: string;
}

export const PURITY_GRADE_SPECS: Record<MaterialPurityId, PurityGradeSpec> = {
  Cracked: {
    id: 'Cracked',
    grade: 1,
    shortLabel: 'Q1 Cracked',
    shopPurchasable: true,
    shopPriceMult: 0.68,
    lootValueMult: 0.62,
    statMult: 0.8,
    masteryBonus: -10,
    classBreakthroughMult: 0.4,
    bellCurveShift: -12,
    badgeClass: 'border-stone-500/40 bg-stone-800/60 text-stone-300',
    textClass: 'text-stone-400',
  },
  Impure: {
    id: 'Impure',
    grade: 2,
    shortLabel: 'Q2 Impure',
    shopPurchasable: true,
    shopPriceMult: 0.86,
    lootValueMult: 0.82,
    statMult: 0.9,
    masteryBonus: -4,
    classBreakthroughMult: 0.7,
    bellCurveShift: -5,
    badgeClass: 'border-amber-700/50 bg-amber-950/50 text-amber-200',
    textClass: 'text-amber-300/90',
  },
  Standard: {
    id: 'Standard',
    grade: 3,
    shortLabel: 'Q3 Standard',
    shopPurchasable: false,
    shopPriceMult: 1.0,
    lootValueMult: 1.0,
    statMult: 1.0,
    masteryBonus: 0,
    classBreakthroughMult: 1.0,
    bellCurveShift: 0,
    badgeClass: 'border-slate-400/35 bg-slate-800/50 text-slate-200',
    textClass: 'text-slate-200',
  },
  Pure: {
    id: 'Pure',
    grade: 4,
    shortLabel: 'Q4 Pure',
    shopPurchasable: false,
    shopPriceMult: 1.45,
    lootValueMult: 1.32,
    statMult: 1.15,
    masteryBonus: 8,
    classBreakthroughMult: 1.48,
    bellCurveShift: 9,
    badgeClass: 'border-emerald-500/45 bg-emerald-950/50 text-emerald-300',
    textClass: 'text-emerald-300',
  },
  Radiant: {
    id: 'Radiant',
    grade: 5,
    shortLabel: 'Q5 Radiant',
    shopPurchasable: false,
    shopPriceMult: 2.35,
    lootValueMult: 1.8,
    statMult: 1.35,
    masteryBonus: 16,
    classBreakthroughMult: 2.25,
    bellCurveShift: 18,
    badgeClass: 'border-sky-400/50 bg-sky-950/55 text-sky-300',
    textClass: 'text-sky-300',
  },
  Primordial: {
    id: 'Primordial',
    grade: 6,
    shortLabel: 'Q6 Primordial',
    shopPurchasable: false,
    shopPriceMult: 4.2,
    lootValueMult: 2.65,
    statMult: 1.6,
    masteryBonus: 25,
    classBreakthroughMult: 3.4,
    bellCurveShift: 28,
    badgeClass: 'border-cyan-400/60 bg-cyan-950/60 text-cyan-200',
    textClass: 'text-cyan-300',
  },
};

export const ALL_PURITY_IDS: MaterialPurityId[] = [
  'Cracked',
  'Impure',
  'Standard',
  'Pure',
  'Radiant',
  'Primordial',
];

export const CONSUME_DRAW_ORDER: MaterialPurityId[] = [
  'Standard',
  'Impure',
  'Cracked',
  'Pure',
  'Radiant',
  'Primordial',
];

export function clampShopPurity(purity?: MaterialPurityId | null): ShopMaterialPurityId {
  return purity === 'Cracked' ? 'Cracked' : 'Impure';
}

export function getPurityGradeNumber(purity: MaterialPurityId): number {
  return PURITY_GRADE_SPECS[purity]?.grade ?? 3;
}

export function computeWeightedAveragePurity(
  counts: Partial<Record<MaterialPurityId, number>>
): MaterialPurityId {
  let weightedSum = 0;
  let totalUnits = 0;
  ALL_PURITY_IDS.forEach((pId, idx) => {
    const qty = Math.max(0, counts[pId] ?? 0);
    if (qty > 0) {
      weightedSum += idx * qty;
      totalUnits += qty;
    }
  });
  if (totalUnits <= 0) return 'Standard';
  const avgIdx = Math.max(
    0,
    Math.min(ALL_PURITY_IDS.length - 1, Math.round(weightedSum / totalUnits))
  );
  return ALL_PURITY_IDS[avgIdx];
}

export function getNextSellPurity(
  buckets: Partial<Record<MaterialPurityId, number>> | undefined,
  totalOwned: number
): MaterialPurityId {
  if (!buckets) return totalOwned > 0 ? 'Standard' : 'Standard';
  for (const pId of CONSUME_DRAW_ORDER) {
    if ((buckets[pId] ?? 0) > 0) return pId;
  }
  return 'Standard';
}

export function estimateSmeltInheritedPurity(
  requirements: { materialId: string; qty: number }[],
  materialPurities: Record<string, Partial<Record<MaterialPurityId, number>> | undefined>,
  materials: Record<string, number>
): MaterialPurityId {
  const virtualBuckets: Record<string, Partial<Record<MaterialPurityId, number>>> = {};
  const consumedCounts: Partial<Record<MaterialPurityId, number>> = {};

  for (const req of requirements) {
    if (req.qty <= 0) continue;
    if (!virtualBuckets[req.materialId]) {
      const existing = materialPurities[req.materialId];
      virtualBuckets[req.materialId] = existing
        ? { ...existing }
        : { Standard: materials[req.materialId] ?? 0 };
    }
    const buckets = virtualBuckets[req.materialId];
    let remaining = req.qty;
    for (const pId of CONSUME_DRAW_ORDER) {
      if (remaining <= 0) break;
      const avail = buckets[pId] ?? 0;
      if (avail > 0) {
        const take = Math.min(remaining, avail);
        buckets[pId] = avail - take;
        consumedCounts[pId] = (consumedCounts[pId] ?? 0) + take;
        remaining -= take;
      }
    }
  }

  return computeWeightedAveragePurity(consumedCounts);
}

export interface ToolSnapshotForPurity {
  name?: string;
  tier?: BlueprintTier;
  qualityClass?: QualityClassId;
  power?: number;
  miningPower?: number;
  rareDropChancePct?: number;
  durability?: number;
}

const TOOL_TIER_SCORE: Record<BlueprintTier, number> = {
  Starter: 6,
  Apprentice: 15,
  Journeyman: 25,
  Veteran: 36,
  Master: 47,
  Mythic: 56,
};

const TOOL_CLASS_SCORE: Record<QualityClassId, number> = {
  Ruined: 0,
  Common: 5,
  Uncommon: 10,
  Rare: 16,
  'Very Rare': 22,
  Epic: 29,
  Unique: 35,
  Legendary: 41,
  Mysterious: 46,
};

export function computeToolQualityScore(
  tools: (ToolSnapshotForPurity | null | undefined)[]
): { toolScore: number; bestToolLabel: string } {
  const validTools = tools.filter((t): t is ToolSnapshotForPurity => Boolean(t));
  if (validTools.length === 0) {
    return { toolScore: 0, bestToolLabel: 'Bare Hands / Basic Kit (0 Tool Score)' };
  }

  let bestScore = 0;
  let totalWeighted = 0;
  let bestLabel = 'Workshop Gear';

  validTools.forEach((tool) => {
    const tierPts = tool.tier ? TOOL_TIER_SCORE[tool.tier] ?? 6 : 8;
    const classPts = tool.qualityClass ? TOOL_CLASS_SCORE[tool.qualityClass] ?? 5 : 5;
    const statPts = Math.min(
      14,
      (tool.miningPower ?? tool.power ?? 0) * 0.08 + (tool.rareDropChancePct ?? 0) * 0.28
    );
    const brokenFactor = tool.durability !== undefined && tool.durability <= 0 ? 0.35 : 1.0;
    const singleScore = Math.min(100, Math.round((tierPts + classPts + statPts) * brokenFactor));
    totalWeighted += singleScore;
    if (singleScore >= bestScore) {
      bestScore = singleScore;
      bestLabel = `${tool.name ?? 'Equipped Gear'} (${tool.qualityClass ?? 'Common'})`;
    }
  });

  const avgScore = totalWeighted / validTools.length;
  const combined = Math.min(100, Math.round(bestScore * 0.68 + avgScore * 0.32));
  return { toolScore: combined, bestToolLabel: bestLabel };
}

export interface GatheredPurityInput {
  guildLevel: number;
  toolScore: number; // 0..100 from computeToolQualityScore
  rareBonusPct?: number;
  biomeTier?: BiomeTierRoman;
  isBoss?: boolean;
  endlessDepth?: number;
  stanceBonus?: number;
}

export interface GatheredPurityDistribution {
  probabilities: Record<MaterialPurityId, number>;
  combinedQualityScore: number;
  expectedBestNote: string;
}

export function computeGatheredPurityDistribution(
  input: GatheredPurityInput
): GatheredPurityDistribution {
  const guildFactor = Math.min(1, Math.max(0, (input.guildLevel - 1) / 36));
  const toolFactor = Math.min(1, Math.max(0, input.toolScore / 100));
  const biomeShift =
    input.biomeTier === 'IV'
      ? 22
      : input.biomeTier === 'III'
      ? 14
      : input.biomeTier === 'II'
      ? 7
      : 0;
  const bossShift = input.isBoss ? 10 : 0;
  const endlessShift = Math.min(16, (input.endlessDepth ?? 0) * 2.5);
  const rareShift = Math.min(14, (input.rareBonusPct ?? 0) * 0.32);

  // 0..135 quality index driven primarily by Guild Level + Tool Quality
  const qualityIndex = Math.max(
    0,
    Math.min(
      135,
      guildFactor * 42 +
        toolFactor * 44 +
        rareShift +
        biomeShift +
        bossShift +
        endlessShift +
        (input.stanceBonus ?? 0)
    )
  );

  // Target centers along qualityIndex for each of the 6 tiers
  const rawWeights: Record<MaterialPurityId, number> = {
    Cracked: Math.max(0, 42 - qualityIndex * 0.85),
    Impure: Math.max(1, 38 - Math.max(0, qualityIndex - 10) * 0.48),
    Standard: Math.max(6, 44 - Math.abs(qualityIndex - 42) * 0.45),
    Pure:
      qualityIndex < 6
        ? 2
        : Math.max(2, 4 + Math.min(40, qualityIndex * 0.62) - Math.max(0, qualityIndex - 85) * 0.25),
    Radiant:
      qualityIndex < 22
        ? 0
        : Math.max(0, (qualityIndex - 22) * 0.56),
    Primordial:
      qualityIndex < 46
        ? 0
        : Math.max(0, Math.pow((qualityIndex - 46) / 14, 1.38) * 3.8),
  };

  const sumW = Object.values(rawWeights).reduce((s, v) => s + v, 0) || 1;
  const probabilities: Record<MaterialPurityId, number> = {
    Cracked: Number(((rawWeights.Cracked / sumW) * 100).toFixed(1)),
    Impure: Number(((rawWeights.Impure / sumW) * 100).toFixed(1)),
    Standard: Number(((rawWeights.Standard / sumW) * 100).toFixed(1)),
    Pure: Number(((rawWeights.Pure / sumW) * 100).toFixed(1)),
    Radiant: Number(((rawWeights.Radiant / sumW) * 100).toFixed(1)),
    Primordial: Number(((rawWeights.Primordial / sumW) * 100).toFixed(1)),
  };

  // Fix rounding drift onto dominant tier
  const totalPct = ALL_PURITY_IDS.reduce((s, id) => s + probabilities[id], 0);
  if (Math.abs(totalPct - 100) > 0.05) {
    let bestId: MaterialPurityId = 'Standard';
    let bestVal = -1;
    ALL_PURITY_IDS.forEach((id) => {
      if (probabilities[id] > bestVal) {
        bestVal = probabilities[id];
        bestId = id;
      }
    });
    probabilities[bestId] = Number(
      Math.max(0, probabilities[bestId] + (100 - totalPct)).toFixed(1)
    );
  }

  let expectedBestNote = 'Mostly Q1–Q3 (upgrade Guild & Tools for Q4–Q6)';
  if (probabilities.Primordial >= 12) {
    expectedBestNote = `High Guild & Tools: up to ${probabilities.Primordial}% Q6 Primordial`;
  } else if (probabilities.Radiant >= 18) {
    expectedBestNote = `Strong Guild & Tools: ${probabilities.Radiant}% Q5 Radiant`;
  } else if (probabilities.Pure >= 25) {
    expectedBestNote = `Solid Guild & Tools: ${probabilities.Pure}% Q4 Pure`;
  }

  return {
    probabilities,
    combinedQualityScore: Math.round(qualityIndex),
    expectedBestNote,
  };
}

export function rollGatheredMaterialPurity(input: GatheredPurityInput): MaterialPurityId {
  const dist = computeGatheredPurityDistribution(input);
  let r = Math.random() * 100;
  for (const id of ALL_PURITY_IDS) {
    r -= dist.probabilities[id];
    if (r <= 0) return id;
  }
  return 'Standard';
}
