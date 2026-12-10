import { getProvisionTierById, getWorldBiomeById } from '../../data/biomes';
import { aggregateSkillBonuses } from '../../data/skillsTree';
import { GUILD_CONTRACTS, QUALITY_CLASSES } from '../../data/systemsAndLore';
import {
  getMaxConcurrentExpeditions,
  getMaxPartySizeForGuildLevel,
} from '../../engine/expeditionEngine';
import type { ExpeditionDispatchMode } from '../../types/wiki';
import { applyProgressionXpGain } from '../../utils/progressionXp';
import {
  addGemUnits,
  addMaterialUnits,
  applyGuildXpWithSp,
  generateHirePool,
} from '../gameHydration';
import type {
  ActiveExpeditionSlot,
  GameAction,
  GameState,
  HiredWorker,
  PlayerLoadout,
} from '../gameStateTypes';
import { executeSquadResolution, executeWorkerExpedition } from './expeditionHelpers';

export function handleExpeditionAction(state: GameState, action: GameAction): GameState | null {
  switch (action.type) {
    case 'HIRE_WORKER': {
      const cand = state.hireCandidates.find((c) => c.id === action.candidateId);
      if (!cand || state.gold < cand.hireCost) return state;
      const hired: HiredWorker = {
        id: `worker_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: cand.name,
        role: cand.role,
        level: cand.level,
        xp: 0,
        dailyWage: cand.dailyWage,
        morale: 85,
        traits: cand.traits,
        equippedPrimaryId: null,
        equippedArmorId: null,
        specialty: cand.specialty,
      };
      return {
        ...state,
        gold: Math.max(0, state.gold - cand.hireCost),
        workers: [...state.workers, hired],
        hireCandidates: state.hireCandidates.filter((c) => c.id !== cand.id),
      };
    }

    case 'FIRE_WORKER': {
      const target = state.workers.find((w) => w.id === action.workerId);
      if (!target) return state;
      return {
        ...state,
        workers: state.workers.filter((w) => w.id !== action.workerId),
        gearVault: state.gearVault.map((g) =>
          g.assignedToWorkerId === action.workerId ? { ...g, assignedToWorkerId: null } : g
        ),
      };
    }

    case 'EQUIP_WORKER_GEAR': {
      const worker = state.workers.find((w) => w.id === action.workerId);
      if (!worker) return state;

      const prevGearId =
        action.slot === 'primary' ? worker.equippedPrimaryId : worker.equippedArmorId;

      const nextWorkers = state.workers.map((w) => {
        // Detach the newly equipped gear from any other worker if needed
        let primary = w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId;
        let armor = w.equippedArmorId === action.gearId ? null : w.equippedArmorId;
        if (w.id === action.workerId) {
          if (action.slot === 'primary') primary = action.gearId;
          else armor = action.gearId;
        }
        return { ...w, equippedPrimaryId: primary, equippedArmorId: armor };
      });

      const nextVault = state.gearVault.map((g) => {
        if (g.id === prevGearId) return { ...g, assignedToWorkerId: null };
        if (action.gearId && g.id === action.gearId) {
          return { ...g, assignedToWorkerId: action.workerId, stockedOnShelf: false };
        }
        return g;
      });

      const nextFurniture = action.gearId
        ? state.shopFurniture.map((f) => ({
            ...f,
            displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
          }))
        : state.shopFurniture;

      return {
        ...state,
        workers: nextWorkers,
        gearVault: nextVault,
        shopFurniture: nextFurniture,
        heldGearId:
          action.gearId && state.heldGearId === action.gearId ? null : state.heldGearId,
      };
    }

    case 'RUN_WORKER_EXPEDITION':
      return executeWorkerExpedition(state, action.workerId, action.zoneId, action.stance);

    case 'DISPATCH_SQUAD_EXPEDITION': {
      const maxSlots = getMaxConcurrentExpeditions(state.guildLevel);
      const maxParty = getMaxPartySizeForGuildLevel(state.guildLevel);
      const mode: ExpeditionDispatchMode = action.dispatchMode ?? 'own_guild';
      if (state.gold < action.totalGoldCost) return state;

      let squad: HiredWorker[] = [];
      if (mode === 'own_guild') {
        if (action.workerIds.length === 0 || action.workerIds.length > maxParty) return state;
        const busyIds = new Set(state.activeExpeditions.flatMap((e) => e.workerIds));
        squad = state.workers.filter(
          (w) => action.workerIds.includes(w.id) && !busyIds.has(w.id) && (w.injuredDaysLeft ?? 0) <= 0
        );
        if (squad.length === 0) return state;
      }

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const biome = getWorldBiomeById(action.biomeId);
      const provision = getProvisionTierById(action.provisionTierId);
      if (state.activeExpeditions.length >= maxSlots) return state;

      const slot: ActiveExpeditionSlot = {
        id: `aexp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        biomeId: biome.id,
        biomeName: biome.name,
        focus: action.focus,
        dispatchMode: mode,
        externalGuildId: mode === 'external_charter' ? action.externalGuildId : undefined,
        provisionTierId: provision.id,
        provisionName: provision.name,
        withHazardSupplies: action.withHazardSupplies,
        workerIds: mode === 'external_charter' ? [] : squad.map((w) => w.id),
        launchedDay: state.day,
        travelHoursRoundTrip: biome.travelHoursRoundTrip,
        onSiteDurationHours: action.onSiteDurationHours ?? provision.durationHours,
        durationHours: action.durationHours,
        hoursRemaining: action.durationHours,
        totalGoldPaid: action.totalGoldCost,
      };

      void sb;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalGoldCost),
        activeExpeditions: [...state.activeExpeditions, slot],
      };
    }

    case 'RESOLVE_ACTIVE_EXPEDITION':
    case 'RECALL_ACTIVE_EXPEDITION':
      return executeSquadResolution(
        state,
        action.expeditionId,
        action.type === 'RECALL_ACTIVE_EXPEDITION'
      );

    case 'HEAL_WORKER': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.costGold),
        workers: state.workers.map((w) =>
          w.id === action.workerId
            ? { ...w, injuredDaysLeft: 0, morale: Math.min(100, w.morale + 6) }
            : w
        ),
      };
    }

    case 'FULFILL_GUILD_CONTRACT': {
      const contract = GUILD_CONTRACTS.find((c) => c.id === action.contractId);
      const gear = state.gearVault.find((g) => g.id === action.gearId);
      if (!contract || !gear) return state;

      const qSpec = QUALITY_CLASSES.find((q) => q.id === gear.qualityClass);
      const qOrder = qSpec?.tierOrder ?? 0;
      if (!contract.requiredTypeIds.includes(gear.typeId)) return state;
      if (qOrder < contract.minQualityTier) return state;
      if (contract.maxWeightKg && gear.weightKg > contract.maxWeightKg) return state;
      if (contract.minDurability && gear.durability < contract.minDurability) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const standingBonusMult = 1 + (state.guildStandings[contract.guildId] ?? 0) / 150;
      const rewardGold = Math.round(
        (contract.rewardGold + gear.estimatedValue * 0.45) *
          standingBonusMult *
          (1 + sb.commissionBonusGoldPct / 100)
      );

      const repGain = Math.round(contract.rewardReputation * (1 + sb.guildRepBonusPct / 100));
      const nextStandings = { ...state.guildStandings };
      nextStandings[contract.guildId] = Math.min(
        100,
        (nextStandings[contract.guildId] ?? 0) + repGain
      );
      if (contract.guildId === 'iron_vanguard' || contract.guildId === 'crown_garrison') {
        nextStandings['shadow_syndicate'] = Math.max(0, (nextStandings['shadow_syndicate'] ?? 0) - 4);
      } else if (contract.guildId === 'shadow_syndicate') {
        nextStandings['crown_garrison'] = Math.max(0, (nextStandings['crown_garrison'] ?? 0) - 4);
      }

      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === gear.id ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === gear.id ? null : w.equippedArmorId,
      }));

      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === gear.id ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === gear.id ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === gear.id ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === gear.id ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === gear.id ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === gear.id ? null : state.playerLoadout.necklaceId,
      };

      const xpContract = applyProgressionXpGain(state.xp, {
        typeId: gear.typeId,
        blueprintId: gear.blueprintId,
        mainRawXp: 24,
        typeRawXp: 12,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        90 + contract.minQualityTier * 28,
        xpContract.nextXp.researchPoints
      );
      const contractFame = Math.round(contract.rewardFame * (1 + sb.fameGainPct / 100));
      return {
        ...state,
        gold: state.gold + rewardGold,
        dailySalesTrack: state.dailySalesTrack + rewardGold,
        fame: state.fame + contractFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpContract.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        guildStandings: nextStandings,
        completedContractIds: state.completedContractIds.includes(contract.id)
          ? state.completedContractIds
          : [...state.completedContractIds, contract.id],
        gearVault: state.gearVault.filter((g) => g.id !== gear.id),
        heldGearId: state.heldGearId === gear.id ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: state.shopFurniture.map((f) => ({
          ...f,
          displayedGearIds: f.displayedGearIds.map((id) => (id === gear.id ? '' : id)),
        })),
        playerLoadout: nextLoadout,
      };
    }

    case 'EQUIP_PLAYER_LOADOUT': {
      return {
        ...state,
        playerLoadout: {
          ...state.playerLoadout,
          [action.slot]: action.gearId,
        },
      };
    }

    case 'COMPLETE_BIOME_RUN': {
      const supplyCost = action.goldCost ?? 0;
      if (supplyCost > 0 && state.gold < supplyCost) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const nextGemInventory = { ...state.gemInventory };
      if (action.victory) {
        for (const drop of action.lootMaterials) {
          addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
        }
        if (action.lootGems) {
          for (const gDrop of action.lootGems) {
            addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
          }
        }
      }

      const equippedIds = new Set(
        Object.values(state.playerLoadout).filter((id): id is string => Boolean(id))
      );
      const adjDurLoss = Math.max(
        1,
        Math.round(action.durabilityLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
      );
      const nextVault = state.gearVault.map((g) =>
        equippedIds.has(g.id)
          ? { ...g, durability: Math.max(0, g.durability - adjDurLoss) }
          : g
      );
      const xpApplied = action.victory
        ? applyProgressionXpGain(state.xp, {
            mainRawXp: 22,
            xpMultiplier: 1 + sb.xpGainPct / 100,
          })
        : { nextXp: state.xp };
      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        action.guildXpGain ?? (action.victory ? 32 : 8),
        xpApplied.nextXp.researchPoints
      );
      const biomeFame = Math.round(action.fameReward * (1 + sb.fameGainPct / 100));

      return {
        ...state,
        gold: Math.max(0, state.gold - supplyCost + action.goldReward),
        fame: state.fame + biomeFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        endlessDepthUnlocked: action.advanceEndless
          ? state.endlessDepthUnlocked + 1
          : state.endlessDepthUnlocked,
      };
    }

    case 'REFRESH_HIRE_POOL': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: state.gold - action.costGold,
        hireCandidates: generateHirePool(
          state.day + Math.floor(Math.random() * 500) + 1,
          state.guildLevel
        ),
      };
    }

    default:
      return null;
  }
}
