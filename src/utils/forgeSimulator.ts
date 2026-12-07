import { PURITY_TIERS, QUALITY_CLASSES, RISK_MODIFIERS } from '../data/systemsAndLore';
import type {
  Blueprint,
  Material,
  MaterialPurityId,
  QualityClassId,
} from '../types/wiki';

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
  flux?: Material | null;
  quench?: Material | null;
  workshopSynergies?: ForgeSynergyModifiers;
  mainXp: number;
  typeXp: number;
  blueprintXp: number;
  hammerTier: number; // 1 to 10
  activeRiskIds: string[];
  executionSkill: number; // 0 to 100 simulated heat & hammer timing
}

export interface ForgeProjection {
  materialCost: number;
  projectedPowerMin: number;
  projectedPowerMax: number;
  projectedWeightMin: number;
  projectedWeightMax: number;
  slagRiskPercent: number;
  epicPlusOddsPercent: number;
  readinessDelta: number;
  traitOdds: { trait: string; probability: number; source: string }[];
  heatMatchWarning: string | null;
}

export interface BuyerValuation {
  buyerName: string;
  buyerRole: string;
  offerGold: number;
  reason: string;
}

export interface SimulatedForgeOutcome {
  qualityClass: QualityClassId;
  rolledPower: number;
  rolledWeight: number;
  rolledDurability: number;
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

// Documented multipliers matching QUALITY_CLASSES in systemsAndLore.ts
const QUALITY_POWER_BANDS: Record<QualityClassId, [number, number]> = {
  Ruined: [0.45, 0.65], // -35% to -55% below baseline
  Common: [1.0, 1.08],
  Uncommon: [1.1, 1.18],
  Rare: [1.22, 1.38],
  'Very Rare': [1.4, 1.6],
  Epic: [1.65, 1.9],
  Unique: [1.95, 2.3],
  Legendary: [2.4, 2.95],
  Mysterious: [3.0, 3.45],
};

function getFuelMaxHeat(fuel: Material): number {
  if (fuel.id === 'wood_charcoal') return 55;
  if (fuel.id === 'deep_coal') return 82;
  if (fuel.id === 'dragon_coke') return 100;
  return 78;
}

function getFluxMitigation(flux?: Material | null): { slagReduction: number; instabilityScale: number } {
  if (!flux) return { slagReduction: 0, instabilityScale: 1.0 };
  if (flux.id === 'borax_flux') return { slagReduction: 12, instabilityScale: 0.72 };
  if (flux.id === 'limestone_flux') return { slagReduction: 5, instabilityScale: 0.88 };
  return { slagReduction: Math.max(0, -flux.instability), instabilityScale: 0.85 };
}

function getQuenchModifiers(quench?: Material | null): {
  crackMitigation: number;
  traitAwakenBonus: number;
  preventsObsidianChip: boolean;
} {
  if (!quench) {
    return { crackMitigation: 0, traitAwakenBonus: 0, preventsObsidianChip: false };
  }
  if (quench.id === 'star_tallow') {
    return { crackMitigation: 15, traitAwakenBonus: 16, preventsObsidianChip: true };
  }
  if (quench.id === 'tempering_oil') {
    return { crackMitigation: 9, traitAwakenBonus: 9, preventsObsidianChip: true };
  }
  if (quench.id === 'cold_brine') {
    return { crackMitigation: 4, traitAwakenBonus: 5, preventsObsidianChip: false };
  }
  return {
    crackMitigation: Math.max(0, -quench.instability),
    traitAwakenBonus: 6,
    preventsObsidianChip: false,
  };
}

export function computeForgeProjection(input: ForgeSimInputs): ForgeProjection {
  const {
    blueprint,
    slots,
    fuel,
    flux = null,
    quench = null,
    workshopSynergies,
    mainXp,
    typeXp,
    blueprintXp,
    hammerTier,
    activeRiskIds,
  } = input;

  const consumableUnits = Math.max(1, Math.ceil(blueprint.difficulty / 28));
  let materialCost =
    fuel.baseMarketCost * consumableUnits +
    (flux ? flux.baseMarketCost : 0) +
    (quench ? quench.baseMarketCost : 0);

  let avgStatFactor = 0;
  let totalWeightRaw = 0;
  let avgInstability = 0;
  let maxMaterialHeat = 0;
  let totalUnits = 0;

  const quenchMod = getQuenchModifiers(quench);
  const fluxMod = getFluxMitigation(flux);
  const heatSyn = workshopSynergies?.heatRetentionPct ?? 0;
  const temperSyn = workshopSynergies?.temperPrecisionPct ?? 0;

  const traitMap = new Map<string, { score: number; source: string }>();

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

    slot.material.specialEffects.forEach((fx) => {
      const baseChance =
        34 +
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
        traitMap.set(fx, { score: baseChance, source: slot.material.name });
      }
    });
  });

  const denom = Math.max(1, totalUnits);
  const normalizedStatFactor = avgStatFactor / denom;
  const meanInstability = avgInstability / denom;

  // Risk modifiers
  const activeRisks = RISK_MODIFIERS.filter((r) => activeRiskIds.includes(r.id));
  const riskCeiling = activeRisks.reduce((acc, r) => acc + r.ceilingBonus, 0);
  const riskSlag = activeRisks.reduce((acc, r) => acc + r.slagRiskPenalty, 0);
  const riskTrait = activeRisks.reduce((acc, r) => acc + r.traitBonusChance, 0);
  const riskWeightShift = activeRisks.reduce((acc, r) => acc + r.weightShift, 0);

  // Readiness vs Difficulty (spatial heat + temper improve effective workshop control)
  const effectiveReadiness =
    mainXp * 0.55 +
    typeXp * 0.75 +
    blueprintXp * 0.45 +
    hammerTier * 4.5 +
    heatSyn * 0.15 +
    temperSyn * 0.15;
  const readinessDelta = Math.round(effectiveReadiness - blueprint.difficulty);

  // Heat match check (spatial heat retention extends effective furnace reach slightly)
  const fuelMaxHeat = Math.min(100, getFuelMaxHeat(fuel) + Math.floor(heatSyn * 0.18));

  let heatMatchWarning: string | null = null;
  let heatPenalty = 0;
  if (maxMaterialHeat > fuelMaxHeat + 8) {
    heatMatchWarning = `${fuel.name} (cap ${fuelMaxHeat}°) struggles to reach ${maxMaterialHeat}° needed for slotted materials (+22% Slag risk).`;
    heatPenalty = 22;
  }

  // Volatile core/obsidian brittle stress mitigated by quench choice + temper synergy
  const volatileStress = slots.some(
    (s) => s.material.id === 'obsidian_iron' || s.material.family === 'Monster Cores'
  )
    ? 6
    : 0;

  const rawSlagRisk =
    11 +
    meanInstability * 0.85 +
    fuel.instability +
    riskSlag +
    heatPenalty +
    volatileStress -
    fluxMod.slagReduction -
    quenchMod.crackMitigation * 0.85 -
    temperSyn * 0.35 -
    heatSyn * 0.25 -
    readinessDelta * 0.62 -
    hammerTier * 1.4;

  const slagRiskPercent = Math.max(2, Math.min(92, Math.round(rawSlagRisk)));

  // Power projection strictly aligned with QUALITY_POWER_BANDS (Common 1.00× up to Mysterious 3.00–3.45×)
  const spatialPowerBoost = heatSyn * 0.004 + temperSyn * 0.004;
  const projectedPowerMin = Math.max(
    2,
    Math.round(blueprint.basePowerMin * normalizedStatFactor * (1 + spatialPowerBoost * 0.5))
  );
  const maxCeilingMult = Math.min(
    3.45,
    2.45 + riskCeiling / 110 + hammerTier * 0.045 + spatialPowerBoost
  );
  const projectedPowerMax = Math.max(
    projectedPowerMin + 4,
    Math.round(blueprint.basePowerMax * normalizedStatFactor * maxCeilingMult)
  );

  // Weight projection
  const baseWeight = Math.max(
    0.1,
    totalWeightRaw * (0.24 + blueprint.baseVolume * 0.08) * (1 + riskWeightShift)
  );
  const projectedWeightMin = Number((baseWeight * 0.91).toFixed(2));
  const projectedWeightMax = Number((baseWeight * 1.11).toFixed(2));

  // Epic+ odds
  const rawEpicOdds =
    8 +
    readinessDelta * 0.55 +
    hammerTier * 3.5 +
    riskCeiling * 0.8 +
    temperSyn * 0.25 +
    quenchMod.traitAwakenBonus * 0.35 -
    slagRiskPercent * 0.45;
  const epicPlusOddsPercent = Math.max(1, Math.min(82, Math.round(rawEpicOdds)));

  const traitOdds = Array.from(traitMap.entries()).map(([trait, info]) => ({
    trait,
    probability: Math.max(
      12,
      Math.min(95, Math.round(info.score + riskTrait * 0.65 + blueprintXp * 0.4 + temperSyn * 0.2))
    ),
    source: info.source,
  }));

  return {
    materialCost,
    projectedPowerMin,
    projectedPowerMax,
    projectedWeightMin,
    projectedWeightMax,
    slagRiskPercent,
    epicPlusOddsPercent,
    readinessDelta,
    traitOdds,
    heatMatchWarning,
  };
}

export function executeSimulatedForge(input: ForgeSimInputs): SimulatedForgeOutcome {
  const proj = computeForgeProjection(input);
  const {
    blueprint,
    slots,
    quench = null,
    executionSkill,
    activeRiskIds,
    hammerTier,
    blueprintXp,
    workshopSynergies,
  } = input;

  const activeRisks = RISK_MODIFIERS.filter((r) => activeRiskIds.includes(r.id));
  const riskCeiling = activeRisks.reduce((acc, r) => acc + r.ceilingBonus, 0);
  const quenchMod = getQuenchModifiers(quench);
  const temperSyn = workshopSynergies?.temperPrecisionPct ?? 0;

  // Fate roll (non-deterministic!)
  const fateRoll = Math.random() * 100;
  const adjustedSlagThreshold = Math.max(
    1,
    Math.min(95, proj.slagRiskPercent + (55 - executionSkill) * 0.42)
  );

  let qualityClass: QualityClassId;

  if (fateRoll < adjustedSlagThreshold) {
    qualityClass = 'Ruined';
  } else {
    const skillPart = executionSkill * 0.55;
    const readinessPart = Math.max(-15, Math.min(35, proj.readinessDelta * 0.45));
    const hammerPart = hammerTier * 3.2;
    const bpMasteryPart = Math.min(18, blueprintXp * 0.35);
    const quenchPart = quenchMod.traitAwakenBonus * 0.25 + temperSyn * 0.15;
    const randomSwing = (Math.random() - 0.38) * 34;

    const qualityScore = Math.round(
      24 +
        skillPart +
        readinessPart +
        hammerPart +
        bpMasteryPart +
        quenchPart +
        riskCeiling * 0.65 +
        randomSwing
    );

    if (qualityScore >= 122 && Math.random() < 0.35) {
      qualityClass = 'Mysterious';
    } else if (qualityScore >= 112) {
      qualityClass = 'Legendary';
    } else if (qualityScore >= 98) {
      qualityClass = 'Unique';
    } else if (qualityScore >= 84) {
      qualityClass = 'Epic';
    } else if (qualityScore >= 68) {
      qualityClass = 'Very Rare';
    } else if (qualityScore >= 52) {
      qualityClass = 'Rare';
    } else if (qualityScore >= 36) {
      qualityClass = 'Uncommon';
    } else {
      qualityClass = 'Common';
    }
  }

  const classSpec = QUALITY_CLASSES.find((q) => q.id === qualityClass)!;
  const [bandMin, bandMax] = QUALITY_POWER_BANDS[qualityClass];
  const rollMult = bandMin + Math.random() * (bandMax - bandMin);

  // Compute rolledPower strictly respecting [projectedPowerMin, projectedPowerMax] for all non-Ruined items,
  // while Ruined yields -35% to -55% below baseline projectedPowerMin.
  let rolledPower: number;
  if (qualityClass === 'Ruined') {
    rolledPower = Math.max(1, Math.round(proj.projectedPowerMin * rollMult));
  } else {
    const skillFactor = 0.2 + (executionSkill / 100) * 0.55 + Math.random() * 0.25;
    const baselineMix =
      proj.projectedPowerMin +
      (blueprint.basePowerMax / Math.max(1, blueprint.basePowerMin) - 1) *
        proj.projectedPowerMin *
        0.55 *
        skillFactor;
    const scaled = Math.round(baselineMix * rollMult);
    rolledPower = Math.max(proj.projectedPowerMin, Math.min(proj.projectedPowerMax, scaled));
  }

  const rolledWeight = Number(
    (
      proj.projectedWeightMin +
      Math.random() * (proj.projectedWeightMax - proj.projectedWeightMin)
    ).toFixed(2)
  );

  const rolledDurability =
    qualityClass === 'Ruined'
      ? Math.round(25 + Math.random() * 20)
      : Math.round(70 + classSpec.tierOrder * 14 + Math.random() * 18);

  // Emerged traits
  const emergedTraits: string[] = [];
  if (qualityClass !== 'Ruined') {
    proj.traitOdds.forEach((t) => {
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

  const auctionEligible = classSpec.auctionEligible;
  const fameGain =
    qualityClass === 'Ruined'
      ? 0
      : Math.round(Math.pow(classSpec.tierOrder, 1.7) * (auctionEligible ? 4.5 : 1.5));

  // Characteristic & Buyer-driven valuation (NO fixed class gold multiplier!)
  const isHeavy = rolledWeight > 3.6;
  const isLight = rolledWeight < 2.2;
  const hasArcane =
    blueprint.primaryStatLabel === 'Arcane Power' ||
    slots.some((s) => s.material.family === 'Monster Cores' || s.material.family === 'Gemstones & Runes');
  const hasFireOrHeavy = slots.some(
    (s) => s.material.id === 'embersteel' || s.material.id === 'adamant' || s.material.id === 'obsidian_iron'
  );

  const intrinsicScore =
    rolledPower * 2.1 +
    emergedTraits.length * 42 +
    slots.reduce((a, s) => a + s.material.tier * 18, 0) +
    (qualityClass === 'Ruined' ? -proj.materialCost * 0.55 : proj.materialCost * 0.95);

  const rogueFit =
    (isLight ? 1.38 : isHeavy ? 0.62 : 1.0) *
    (emergedTraits.some(
      (t) =>
        t.toLowerCase().includes('bleed') ||
        t.toLowerCase().includes('toxic') ||
        t.toLowerCase().includes('feather')
    )
      ? 1.25
      : 0.95);
  const vanguardFit =
    (isHeavy ? 1.35 : isLight ? 0.78 : 1.1) *
    (hasFireOrHeavy || blueprint.primaryStatLabel === 'Defense' ? 1.24 : 0.96);
  const arcanistFit = (hasArcane ? 1.44 : 0.72) * (isLight ? 1.15 : 0.9);

  const calcOffer = (fit: number) =>
    qualityClass === 'Ruined'
      ? Math.max(4, Math.round(proj.materialCost * (0.32 + Math.random() * 0.22)))
      : Math.max(12, Math.round(intrinsicScore * fit));

  const buyerValuations: BuyerValuation[] = [
    {
      buyerName: 'Vespera Vance',
      buyerRole: 'Shadow Syndicate Rogue (Trusted)',
      offerGold: calcOffer(rogueFit),
      reason: isLight
        ? 'Loves the low weight and lethal trait profile (+fit bonus).'
        : 'Penalizes heavy weight; prefers nimble blades or light coats.',
    },
    {
      buyerName: 'Commander Garrick',
      buyerRole: 'Iron Vanguard Knight (Friendly)',
      offerGold: calcOffer(vanguardFit),
      reason:
        isHeavy || hasFireOrHeavy
          ? 'Values poise, armor-piercing/fire weight, and sturdy construction.'
          : 'Finds this piece slightly too light for frontline siege combat.',
    },
    {
      buyerName: 'Magister Lyra',
      buyerRole: 'Crimson Arcanum Envoy (Acquainted)',
      offerGold: calcOffer(arcanistFit),
      reason: hasArcane
        ? 'Pays high premium for monster cores, gemstones, and arcane channeling.'
        : 'Little use for purely mundane iron without magical conduits.',
    },
  ];

  const topBuyer = Math.max(...buyerValuations.map((b) => b.offerGold));
  const auctionRange = auctionEligible
    ? {
        min: Math.round(topBuyer * 1.22),
        max: Math.round(topBuyer * (1.58 + classSpec.tierOrder * 0.12)),
      }
    : null;

  const summaryText =
    qualityClass === 'Ruined'
      ? `The ingot fractured during quench! Sells for less than the ${proj.materialCost}g material cost.`
      : `Forged a ${qualityClass} ${blueprint.name} (${rolledWeight} kg) with ${emergedTraits.length} active trait(s).`;

  return {
    qualityClass,
    rolledPower,
    rolledWeight,
    rolledDurability,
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
