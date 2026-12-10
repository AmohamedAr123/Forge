import {
  applyGemsToStatsAndPower,
  ENCHANTMENT_GEM_BY_ID,
  getMaxGemSlotsForTier,
} from '../../data/enchantmentGems';
import {
  aggregateSkillBonuses,
  getSkillResetGoldCost,
  getSkillSpentSp,
  isSkillNodeUnlocked,
  SKILL_NODE_BY_ID,
} from '../../data/skillsTree';
import { MATERIALS } from '../../data/materials';
import type { GemLevel, SocketedGemEntry } from '../../types/wiki';
import { clampShopPurity } from '../../utils/materialPurity';
import {
  addGemUnits,
  addMaterialUnits,
  advanceSingleDay,
  consumeGemUnits,
  consumeMaterialUnits,
  hydrateVaultItem,
} from '../gameHydration';
import type { GameAction, GameState, PlayerLoadout } from '../gameStateTypes';

export function handleEconomyAction(state: GameState, action: GameAction): GameState | null {
  switch (action.type) {
    case 'HYDRATE_WORLD':
      return action.state;

    case 'ADJUST_STATS': {
      if (action.advanceDay) {
        const salesGain = action.deltaGold > 0 ? action.deltaGold : 0;
        const goldBase = action.deltaGold < 0 ? Math.max(0, state.gold + action.deltaGold) : state.gold;
        const prep: GameState = {
          ...state,
          gold: goldBase,
          fame: Math.max(0, state.fame + action.deltaFame),
        };
        return advanceSingleDay(prep, salesGain);
      }
      return {
        ...state,
        gold: Math.max(0, state.gold + action.deltaGold),
        fame: Math.max(0, state.fame + action.deltaFame),
        dailySalesTrack:
          action.deltaGold > 0 ? state.dailySalesTrack + action.deltaGold : state.dailySalesTrack,
      };
    }

    case 'ADVANCE_DAY':
      return advanceSingleDay(state, 0);

    case 'BUY_MATERIAL': {
      const mat = MATERIALS.find((m) => m.id === action.materialId);
      if (!mat || !mat.shopAvailable || mat.tier !== 1) return state;
      if (state.gold < action.totalCost) return state;
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      // Materials shop strictly sells only Q1 (Cracked) or Q2 (Impure) grades
      const boughtPurity = clampShopPurity(action.purity);
      addMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty, boughtPurity);

      const nextMarket = { ...state.activeMarketEvent };
      if (action.isRareShop && nextMarket.rareShopStock[action.materialId] !== undefined) {
        nextMarket.rareShopStock = {
          ...nextMarket.rareShopStock,
          [action.materialId]: Math.max(0, nextMarket.rareShopStock[action.materialId] - action.qty),
        };
      }

      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalCost),
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeMarketEvent: nextMarket,
      };
    }

    case 'SELL_MATERIAL': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty)) {
        return state;
      }
      return {
        ...state,
        gold: state.gold + action.goldEarned,
        dailySalesTrack: state.dailySalesTrack + action.goldEarned,
        materials: nextMaterials,
        materialPurities: nextPurities,
      };
    }

    case 'BUY_GEAR': {
      if (state.gold < action.item.estimatedValue) return state;
      const newGear = hydrateVaultItem({
        ...action.item,
        source: 'purchased',
        createdDay: state.day,
      });
      return {
        ...state,
        gold: Math.max(0, state.gold - action.item.estimatedValue),
        gearVault: [newGear, ...state.gearVault],
      };
    }

    case 'SELL_VAULT_GEAR': {
      const target = state.gearVault.find((g) => g.id === action.gearId);
      if (!target) return state;

      // Clear any worker, shelf display, or player loadout references
      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === action.gearId ? null : w.equippedArmorId,
      }));
      const nextFurniture = state.shopFurniture.map((f) => ({
        ...f,
        displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
      }));
      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === action.gearId ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === action.gearId ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === action.gearId ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === action.gearId ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === action.gearId ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === action.gearId ? null : state.playerLoadout.necklaceId,
      };

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const effectiveFameGain = Math.round(action.fameGain * (1 + sb.fameGainPct / 100));
      const updated: GameState = {
        ...state,
        fame: Math.max(0, state.fame + effectiveFameGain),
        gearVault: state.gearVault.filter((g) => g.id !== action.gearId),
        heldGearId: state.heldGearId === action.gearId ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: nextFurniture,
        playerLoadout: nextLoadout,
      };

      if (action.advanceDay) {
        return advanceSingleDay(updated, action.saleGold);
      }
      return {
        ...updated,
        gold: Math.max(0, updated.gold + action.saleGold),
        dailySalesTrack: updated.dailySalesTrack + action.saleGold,
      };
    }

    case 'MERGE_ENCHANTMENT_GEMS': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      if (action.level < 1 || action.level > 3) return state;
      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 2)) {
        return state;
      }
      addGemUnits(nextGemInventory, action.gemId, (action.level + 1) as GemLevel, 1);
      return {
        ...state,
        gemInventory: nextGemInventory,
      };
    }

    case 'SOCKET_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (maxSlots <= 0 || action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 1)) {
        return state;
      }

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );

      const previousGem = currentSockets[action.slotIndex];
      if (previousGem) {
        addGemUnits(nextGemInventory, previousGem.gemId, previousGem.level, 1);
      }

      currentSockets[action.slotIndex] = { gemId: action.gemId, level: action.level };
      const compactOrOrdered = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: compactOrOrdered,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'REMOVE_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );
      const removed = currentSockets[action.slotIndex];
      if (!removed) return state;

      const nextGemInventory = { ...state.gemInventory };
      addGemUnits(nextGemInventory, removed.gemId, removed.level, 1);
      currentSockets[action.slotIndex] = null;

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const activeSockets = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: activeSockets,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'ALLOCATE_SKILL_POINT': {
      const node = SKILL_NODE_BY_ID[action.nodeId];
      if (!node) return state;
      const currentRank = Math.max(0, Math.floor(state.playerSkillRanks[node.id] ?? 0));
      if (currentRank >= node.maxRank) return state;
      if (!isSkillNodeUnlocked(node, state.playerSkillRanks)) return state;
      if (state.xp.researchPoints < node.costPerRank) return state;

      return {
        ...state,
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints - node.costPerRank,
        },
        playerSkillRanks: {
          ...state.playerSkillRanks,
          [node.id]: currentRank + 1,
        },
      };
    }

    case 'RESET_PLAYER_SKILLS': {
      const spent = getSkillSpentSp(state.playerSkillRanks);
      if (spent <= 0) return state;
      const goldCost = action.freeTestMode ? 0 : getSkillResetGoldCost(spent);
      if (!action.freeTestMode && state.gold < goldCost) return state;

      return {
        ...state,
        gold: Math.max(0, state.gold - goldCost),
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints + spent,
        },
        playerSkillRanks: {},
      };
    }

    default:
      return null;
  }
}
