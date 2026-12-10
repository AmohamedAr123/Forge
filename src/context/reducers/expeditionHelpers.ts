import { getWorldBiomeById } from '../../data/biomes';
import { ENCHANTMENT_GEM_BY_ID, rollMobGemDrops } from '../../data/enchantmentGems';
import { MATERIALS } from '../../data/materials';
import { aggregateSkillBonuses } from '../../data/skillsTree';
import { DYNAMIC_MARKET_EVENTS, EXPEDITION_ZONES } from '../../data/systemsAndLore';
import { simulateSquadExpedition } from '../../engine/expeditionEngine';
import type {
  EnchantmentGemDropSummary,
  ExpeditionDispatchMode,
} from '../../types/wiki';
import { computeToolQualityScore, rollGatheredMaterialPurity } from '../../utils/materialPurity';
import {
  addGemUnits,
  addMaterialUnits,
  applyGuildXpWithSp,
  evaluateExpeditionForecast,
} from '../gameHydration';
import type { ExpeditionResultReport, GameState } from '../gameStateTypes';

export function executeWorkerExpedition(
  state: GameState,
  workerId: string,
  zoneId: string,
  stance: 'cautious' | 'deep'
): GameState {
  const worker = state.workers.find((w) => w.id === workerId);
  const zone = EXPEDITION_ZONES.find((z) => z.id === zoneId);
  if (!worker || !zone || state.gold < zone.feeGold) return state;

  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const marketSpec =
    DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
  const pityBonus = state.expeditionPity[zone.id] ?? 0;

  const forecast = evaluateExpeditionForecast(
    worker,
    zone,
    stance,
    state.gearVault,
    marketSpec,
    pityBonus
  );

  const effectiveSuccessChance = Math.min(
    98,
    forecast.successChance + Math.round(sb.hazardResistPct * 0.25)
  );
  const effectiveRareChance = Math.min(95, forecast.rareDropChance + sb.rareDropChancePct);
  const rollSuccess = Math.random() * 100 <= effectiveSuccessChance;
  const rollRare = rollSuccess && Math.random() * 100 <= effectiveRareChance;

  const primaryGear = worker.equippedPrimaryId
    ? state.gearVault.find((g) => g.id === worker.equippedPrimaryId)
    : null;
  const yieldMult = 1 + ((primaryGear?.rpgStats.gatherYieldPct ?? 0) + sb.gatherYieldPct) / 100;
  const stanceYieldMult = stance === 'deep' ? 1.35 : 1.0;

  const nextMaterials = { ...state.materials };
  const nextPurities = { ...state.materialPurities };
  const gainedMaterials: ExpeditionResultReport['gainedMaterials'] = [];

  const rawDurLoss = stance === 'deep' ? 14 : 8;
  const durabilityLost = Math.max(
    2,
    Math.round(rawDurLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
  );
  const nextVault = state.gearVault.map((g) => {
    if (g.id === worker.equippedPrimaryId || g.id === worker.equippedArmorId) {
      return { ...g, durability: Math.max(0, g.durability - durabilityLost) };
    }
    return g;
  });

  const armorGear = worker.equippedArmorId
    ? state.gearVault.find((g) => g.id === worker.equippedArmorId)
    : null;
  const { toolScore: workerToolScore } = computeToolQualityScore([
    primaryGear
      ? {
          name: primaryGear.name,
          tier: primaryGear.tier,
          qualityClass: primaryGear.qualityClass,
          power: primaryGear.power,
          miningPower: primaryGear.rpgStats.miningPower,
          rareDropChancePct: primaryGear.rpgStats.rareDropChancePct,
          durability: primaryGear.durability,
        }
      : null,
    armorGear
      ? {
          name: armorGear.name,
          tier: armorGear.tier,
          qualityClass: armorGear.qualityClass,
          power: armorGear.power,
          durability: armorGear.durability,
        }
      : null,
  ]);
  const zoneBiomeTier =
    zone.difficulty >= 75
      ? 'IV'
      : zone.difficulty >= 50
      ? 'III'
      : zone.difficulty >= 28
      ? 'II'
      : 'I';
  const workerPurityParams = {
    guildLevel: state.guildLevel,
    toolScore: workerToolScore,
    rareBonusPct: effectiveRareChance + sb.purityShiftBonus * 1.4,
    biomeTier: zoneBiomeTier as 'I' | 'II' | 'III' | 'IV',
    stanceBonus: stance === 'deep' ? 8 : -3,
  };

  let rareItemName: string | null = null;
  if (rollSuccess) {
    const secondaryCount = Math.max(
      2,
      Math.round((2 + Math.random() * 2.5) * yieldMult * stanceYieldMult)
    );
    for (let i = 0; i < 2; i++) {
      const matId =
        zone.secondaryDropIds[Math.floor(Math.random() * zone.secondaryDropIds.length)];
      const mat = MATERIALS.find((m) => m.id === matId);
      const qty = i === 0 ? secondaryCount : Math.max(1, Math.floor(secondaryCount / 2));
      const purity = rollGatheredMaterialPurity(workerPurityParams);
      addMaterialUnits(nextMaterials, nextPurities, matId, qty, purity);
      gainedMaterials.push({
        materialId: matId,
        name: mat?.name ?? matId,
        qty,
        purity,
      });
    }

    if (rollRare) {
      const rareMat = MATERIALS.find((m) => m.id === zone.rareDropTargetId);
      const rareQty = stance === 'deep' && Math.random() < 0.3 ? 2 : 1;
      const rarePurity = rollGatheredMaterialPurity({
        ...workerPurityParams,
        isBoss: true,
      });
      addMaterialUnits(nextMaterials, nextPurities, zone.rareDropTargetId, rareQty, rarePurity);
      rareItemName = rareMat?.name ?? zone.rareDropTargetId;
      gainedMaterials.unshift({
        materialId: zone.rareDropTargetId,
        name: rareItemName,
        qty: rareQty,
        purity: rarePurity,
      });
    } else {
      // Softening consolation drop on rare miss
      const bonusMatId = zone.secondaryDropIds[0];
      const bonusMat = MATERIALS.find((m) => m.id === bonusMatId);
      const consolationPurity = rollGatheredMaterialPurity(workerPurityParams);
      addMaterialUnits(nextMaterials, nextPurities, bonusMatId, 2, consolationPurity);
      gainedMaterials.push({
        materialId: bonusMatId,
        name: bonusMat?.name ?? bonusMatId,
        qty: 2,
        purity: consolationPurity,
      });
    }
  } else {
    // Failed / ambushed trip: minor salvage if cautious
    if (stance === 'cautious') {
      const salvageId = zone.secondaryDropIds[0];
      const salvageMat = MATERIALS.find((m) => m.id === salvageId);
      addMaterialUnits(nextMaterials, nextPurities, salvageId, 1, 'Cracked');
      gainedMaterials.push({
        materialId: salvageId,
        name: salvageMat?.name ?? salvageId,
        qty: 1,
        purity: 'Cracked',
      });
    }
  }

  const nextGemInventory = { ...state.gemInventory };
  const gainedGems: EnchantmentGemDropSummary[] = [];
  if (rollSuccess && zone.workerRole === 'hunter' && zone.entityIds.length > 0) {
    for (const entId of zone.entityIds) {
      const drops = rollMobGemDrops(entId, effectiveRareChance);
      for (const d of drops) {
        addGemUnits(nextGemInventory, d.gemId, d.level, d.qty);
        gainedGems.push({
          gemId: d.gemId,
          gemName: ENCHANTMENT_GEM_BY_ID[d.gemId]?.name ?? d.gemId,
          level: d.level,
          qty: d.qty,
        });
      }
    }
  }

  const newPityBonus = rollRare ? 0 : Math.min(60, pityBonus + 5);
  const xpGained = rollSuccess ? (stance === 'deep' ? 35 : 24) : 12;
  const totalXp = worker.xp + xpGained;
  const leveledUp = totalXp >= 100;

  const nextWorkers = state.workers.map((w) => {
    if (w.id !== worker.id) return w;
    return {
      ...w,
      level: leveledUp ? w.level + 1 : w.level,
      xp: totalXp % 100,
      dailyWage: leveledUp ? w.dailyWage + 4 : w.dailyWage,
      morale: rollSuccess ? Math.min(100, w.morale + 3) : Math.max(20, w.morale - 8),
    };
  });

  const summary = rollRare
    ? `${worker.name} triumphed in ${zone.name} and secured ${rareItemName}! Tracking Pity reset to 0%.`
    : rollSuccess
    ? `${worker.name} returned from ${zone.name} with secondary haul (rare miss; Tracking Pity +5% -> +${newPityBonus}%).`
    : `${worker.name} encountered heavy hazard in ${zone.name}! Gear took -${durabilityLost} Durability; Pity +5% -> +${newPityBonus}%.`;

  const guildSp = applyGuildXpWithSp(
    state.guildXp,
    rollRare ? 55 : rollSuccess ? 35 : 12,
    state.xp.researchPoints
  );
  const fameAdd = Math.round((rollRare ? 12 : rollSuccess ? 4 : 0) * (1 + sb.fameGainPct / 100));
  return {
    ...state,
    gold: Math.max(0, state.gold - zone.feeGold),
    fame: state.fame + fameAdd,
    guildXp: guildSp.nextGuildXp,
    guildLevel: guildSp.nextGuildLevel,
    xp:
      guildSp.guildSpGained > 0
        ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
        : state.xp,
    materials: nextMaterials,
    materialPurities: nextPurities,
    gemInventory: nextGemInventory,
    gearVault: nextVault,
    workers: nextWorkers,
    expeditionPity: { ...state.expeditionPity, [zone.id]: newPityBonus },
    lastExpeditionReport: {
      id: `exp_${Date.now().toString(36)}`,
      day: state.day,
      zoneName: zone.name,
      workerName: worker.name,
      stance,
      success: rollSuccess,
      rareDropped: rollRare,
      rareItemName,
      gainedMaterials,
      gainedGems: gainedGems.length > 0 ? gainedGems : undefined,
      durabilityLost,
      xpGained,
      leveledUp,
      newPityBonus,
      summary,
    },
  };
}

export function executeSquadResolution(
  state: GameState,
  expeditionId: string,
  isRecall: boolean
): GameState {
  const exp = state.activeExpeditions.find((e) => e.id === expeditionId);
  if (!exp) return state;
  if (!isRecall && exp.hoursRemaining > 0) return state;

  const mode: ExpeditionDispatchMode = exp.dispatchMode ?? 'own_guild';
  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const squad =
    mode === 'external_charter'
      ? []
      : state.workers.filter((w) => exp.workerIds.includes(w.id));
  const marketSpec =
    DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
  const charterStanding =
    mode === 'external_charter' && exp.externalGuildId
      ? state.guildStandings[exp.externalGuildId] ?? 0
      : 0;

  let recallProgressRatio: number | undefined;
  if (isRecall) {
    const biomeSpec = getWorldBiomeById(exp.biomeId);
    const travelHrs = exp.travelHoursRoundTrip ?? biomeSpec.travelHoursRoundTrip;
    const huntHrs = exp.onSiteDurationHours ?? Math.max(4, exp.durationHours - travelHrs);
    const outboundHrs = travelHrs * 0.5;
    const elapsedHrs = Math.max(0, exp.durationHours - exp.hoursRemaining);
    if (elapsedHrs <= outboundHrs) {
      recallProgressRatio = 0;
    } else {
      const onSiteProgress = Math.max(
        0,
        Math.min(1, (elapsedHrs - outboundHrs) / Math.max(1, huntHrs))
      );
      recallProgressRatio = Math.min(0.2, onSiteProgress * 0.2);
    }
  }

  const report = simulateSquadExpedition({
    day: state.day,
    biomeId: exp.biomeId,
    squad,
    gearVault: state.gearVault,
    focus: exp.focus,
    provisionTierId: exp.provisionTierId,
    withHazardSupplies: exp.withHazardSupplies,
    guildLevel: state.guildLevel,
    marketRiskDelta: marketSpec?.minerRiskDelta ?? 0,
    skillBonuses: sb,
    dispatchMode: mode,
    externalGuildId: exp.externalGuildId,
    guildStanding: charterStanding,
    recallProgressRatio,
    customOnSiteHours: exp.onSiteDurationHours,
  });
  report.totalGoldSpent = exp.totalGoldPaid;
  report.netProfitGold = report.estimatedLootValueGold - exp.totalGoldPaid;

  const nextMaterials = { ...state.materials };
  const nextPurities = { ...state.materialPurities };
  for (const drop of report.totalLoot) {
    addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
  }
  const nextGemInventory = { ...state.gemInventory };
  if (report.totalGems) {
    for (const gDrop of report.totalGems) {
      addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
    }
  }

  let nextVault = state.gearVault;
  let nextWorkers = state.workers;

  if (mode === 'own_guild' && (report.durabilityLost > 0 || report.workerXpGained > 0)) {
    if (report.durabilityLost > 0) {
      const squadGearIds = new Set<string>();
      squad.forEach((w) => {
        if (w.equippedPrimaryId) squadGearIds.add(w.equippedPrimaryId);
        if (w.equippedArmorId) squadGearIds.add(w.equippedArmorId);
      });
      nextVault = state.gearVault.map((g) =>
        squadGearIds.has(g.id)
          ? { ...g, durability: Math.max(0, g.durability - report.durabilityLost) }
          : g
      );
    }

    const injuryMap = new Map(report.injuredWorkers.map((i) => [i.workerId, i.daysLeft]));
    const leveledNames: string[] = [];
    nextWorkers = state.workers.map((w) => {
      if (!exp.workerIds.includes(w.id)) return w;
      const totalXp = w.xp + report.workerXpGained;
      const levelsGained = Math.floor(totalXp / 100);
      if (levelsGained > 0) leveledNames.push(w.name);
      return {
        ...w,
        level: w.level + levelsGained,
        xp: totalXp % 100,
        dailyWage: w.dailyWage + levelsGained * 4,
        morale:
          report.outcomeTier === 'critical_failure'
            ? Math.max(15, w.morale - 10)
            : isRecall
            ? w.morale
            : Math.min(100, w.morale + 3),
        injuredDaysLeft: Math.max(w.injuredDaysLeft ?? 0, injuryMap.get(w.id) ?? 0),
      };
    });
    report.leveledUpWorkerNames = leveledNames;
  }

  const guildSp = applyGuildXpWithSp(
    state.guildXp,
    report.guildXpGained,
    state.xp.researchPoints
  );
  const garrisonMult =
    mode === 'external_charter' && exp.externalGuildId === 'crown_garrison' ? 1.25 : 1.0;
  const fameGain = isRecall
    ? 0
    : Math.round(
        (report.outcomeTier === 'triumphant' ? 14 : report.outcomeTier === 'completed' ? 6 : 0) *
          garrisonMult *
          (1 + sb.fameGainPct / 100)
      );
  const nextStandings =
    !isRecall &&
    mode === 'external_charter' &&
    exp.externalGuildId &&
    report.outcomeTier !== 'critical_failure'
      ? {
          ...state.guildStandings,
          [exp.externalGuildId]: Math.min(
            150,
            (state.guildStandings[exp.externalGuildId] ?? 0) + 2
          ),
        }
      : state.guildStandings;

  return {
    ...state,
    fame: state.fame + fameGain,
    guildXp: guildSp.nextGuildXp,
    guildLevel: guildSp.nextGuildLevel,
    guildStandings: nextStandings,
    xp:
      guildSp.guildSpGained > 0
        ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
        : state.xp,
    materials: nextMaterials,
    materialPurities: nextPurities,
    gemInventory: nextGemInventory,
    gearVault: nextVault,
    workers: nextWorkers,
    activeExpeditions: state.activeExpeditions.filter((e) => e.id !== exp.id),
    lastDetailedExpeditionReport: report,
    detailedExpeditionHistory: [report, ...state.detailedExpeditionHistory].slice(0, 10),
  };
}
