import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { PlacedStation } from '../components/IsometricWorkshop3D';
import { STARTER_BLUEPRINTS } from '../data/blueprints';
import type { BlueprintTier, EquipmentTypeId, QualityClassId } from '../types/wiki';

export type TextureQuality = 'high' | 'performance';

export interface VaultGearItem {
  id: string;
  blueprintId?: string;
  name: string;
  typeId: EquipmentTypeId;
  silhouette: string;
  tier: BlueprintTier;
  qualityClass: QualityClassId;
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision';
  weightKg: number;
  power: number;
  durability: number;
  emergedTraits: string[];
  materialCost: number;
  estimatedValue: number;
  auctionEligible: boolean;
  setId: string | null;
  source: 'forged' | 'purchased';
  createdDay: number;
  stockedOnShelf?: boolean;
}

export interface PlayerXpState {
  mainXp: number;
  typeXp: Partial<Record<EquipmentTypeId, number>>;
  blueprintXp: Record<string, number>;
  hammerTier: number;
}

export interface WorkshopSynergies {
  hotAnvils: number;
  quenchedAnvils: number;
  fedFurnaces: number;
  southDisplays: number;
  quietDesks: number;
  noisyDesks: number;
  heatRetentionPct: number;
  temperPrecisionPct: number;
  haulingSavingsPct: number;
  shopTrafficPct: number;
  researchBonusPct: number;
}

export interface GameState {
  gold: number;
  fame: number;
  day: number;
  xp: PlayerXpState;
  materials: Record<string, number>;
  unlockedBlueprintIds: string[];
  gearVault: VaultGearItem[];
  workshopStations: PlacedStation[];
  textureQuality: TextureQuality;
}

export const DEFAULT_WORKSHOP_STATIONS: PlacedStation[] = [
  { id: 'bg-1', type: 'furnace', gx: 1, gz: 1, rotation: 0 },
  { id: 'bg-2', type: 'anvil', gx: 2, gz: 1, rotation: 0 },
  { id: 'bg-3', type: 'quench', gx: 3, gz: 1, rotation: 0 },
  { id: 'bg-4', type: 'crucible', gx: 1, gz: 2, rotation: 0 },
  { id: 'bg-5', type: 'silo', gx: 0, gz: 2, rotation: 1 },
  { id: 'bg-6', type: 'desk', gx: 6, gz: 1, rotation: 3 },
  { id: 'bg-7', type: 'shelf', gx: 2, gz: 6, rotation: 0 },
  { id: 'bg-8', type: 'pedestal', gx: 4, gz: 6, rotation: 0 },
  { id: 'bg-9', type: 'shelf', gx: 6, gz: 6, rotation: 0 },
];

const DEFAULT_STARTER_MATERIALS: Record<string, number> = {
  bog_iron: 14,
  bronze: 10,
  ashwood: 10,
  boarhide: 8,
  carbon_steel: 6,
  ironbark: 4,
  wood_charcoal: 12,
  deep_coal: 5,
  limestone_flux: 6,
  cold_brine: 6,
};

function stationDistance(a: PlacedStation, b: PlacedStation): number {
  return Math.hypot(a.gx - b.gx, a.gz - b.gz);
}

export function computeWorkshopSynergies(stations: PlacedStation[]): WorkshopSynergies {
  const furnaces = stations.filter((s) => s.type === 'furnace');
  const anvils = stations.filter((s) => s.type === 'anvil');
  const quenches = stations.filter((s) => s.type === 'quench');
  const crucibles = stations.filter((s) => s.type === 'crucible');
  const silos = stations.filter((s) => s.type === 'silo');
  const desks = stations.filter((s) => s.type === 'desk');
  const shopItems = stations.filter((s) => s.type === 'shelf' || s.type === 'pedestal');

  const hotAnvils = anvils.filter((a) => furnaces.some((f) => stationDistance(a, f) <= 1.5)).length;
  const quenchedAnvils = anvils.filter((a) =>
    quenches.some((q) => stationDistance(a, q) <= 1.5)
  ).length;
  const fedFurnaces = [...furnaces, ...crucibles].filter((h) =>
    silos.some((s) => stationDistance(h, s) <= 2.1)
  ).length;
  const southDisplays = shopItems.filter((d) => d.gz >= 5).length;

  let quietDesks = 0;
  let noisyDesks = 0;
  desks.forEach((d) => {
    const nearAnvil = anvils.some((a) => stationDistance(a, d) < 2.5);
    if (nearAnvil) noisyDesks += 1;
    else quietDesks += 1;
  });

  return {
    hotAnvils,
    quenchedAnvils,
    fedFurnaces,
    southDisplays,
    quietDesks,
    noisyDesks,
    heatRetentionPct: hotAnvils * 12,
    temperPrecisionPct: quenchedAnvils * 10,
    haulingSavingsPct: Math.min(45, fedFurnaces * 15),
    shopTrafficPct: southDisplays * 18,
    researchBonusPct: quietDesks * 15 - noisyDesks * 10,
  };
}

const UNIFIED_STORAGE_KEY = 'ember_anvil_gamestate_v1';
const LEGACY_PLAYER_KEY = 'ember_anvil_player_v1';
const LEGACY_INVENTORY_KEY = 'ember_anvil_inventory_v1';
const LEGACY_LAYOUT_KEY = 'ember_anvil_workshop_layout_v1';

const STARTER_IDS = STARTER_BLUEPRINTS.map((b) => b.id);

function loadInitialGameState(): GameState {
  const baseState: GameState = {
    gold: 480,
    fame: 120,
    day: 1,
    xp: {
      mainXp: 14,
      typeXp: {
        daggers: 10,
        shortswords: 10,
        shields: 8,
        forge_hammers: 10,
      },
      blueprintXp: {},
      hammerTier: 2,
    },
    materials: { ...DEFAULT_STARTER_MATERIALS },
    unlockedBlueprintIds: [...STARTER_IDS],
    gearVault: [],
    workshopStations: DEFAULT_WORKSHOP_STATIONS.map((s) => ({ ...s })),
    textureQuality: 'high',
  };

  try {
    const unifiedRaw = localStorage.getItem(UNIFIED_STORAGE_KEY);
    if (unifiedRaw) {
      const parsed = JSON.parse(unifiedRaw) as Partial<GameState>;
      if (parsed && typeof parsed.gold === 'number') {
        const mergedUnlocked = Array.from(
          new Set([...STARTER_IDS, ...(Array.isArray(parsed.unlockedBlueprintIds) ? parsed.unlockedBlueprintIds : [])])
        );
        return {
          gold: Math.max(0, parsed.gold),
          fame: Math.max(0, typeof parsed.fame === 'number' ? parsed.fame : baseState.fame),
          day: Math.max(1, typeof parsed.day === 'number' ? parsed.day : baseState.day),
          xp: {
            mainXp: parsed.xp?.mainXp ?? baseState.xp.mainXp,
            typeXp: parsed.xp?.typeXp ?? baseState.xp.typeXp,
            blueprintXp: parsed.xp?.blueprintXp ?? {},
            hammerTier: Math.max(1, Math.min(10, parsed.xp?.hammerTier ?? baseState.xp.hammerTier)),
          },
          materials:
            parsed.materials && typeof parsed.materials === 'object'
              ? parsed.materials
              : baseState.materials,
          unlockedBlueprintIds: mergedUnlocked,
          gearVault: Array.isArray(parsed.gearVault) ? parsed.gearVault : [],
          workshopStations:
            Array.isArray(parsed.workshopStations) && parsed.workshopStations.length > 0
              ? parsed.workshopStations
              : baseState.workshopStations,
          textureQuality: parsed.textureQuality === 'performance' ? 'performance' : 'high',
        };
      }
    }

    // Safe migration from pre-unified saves
    const legacyPlayerRaw = localStorage.getItem(LEGACY_PLAYER_KEY);
    if (legacyPlayerRaw) {
      const lp = JSON.parse(legacyPlayerRaw);
      if (typeof lp.gold === 'number') baseState.gold = Math.max(0, lp.gold);
      if (typeof lp.fame === 'number') baseState.fame = Math.max(0, lp.fame);
      if (typeof lp.day === 'number') baseState.day = Math.max(1, lp.day);
    }

    const legacyInvRaw = localStorage.getItem(LEGACY_INVENTORY_KEY);
    if (legacyInvRaw) {
      const li = JSON.parse(legacyInvRaw);
      if (li && typeof li.materials === 'object') {
        baseState.materials = { ...DEFAULT_STARTER_MATERIALS, ...li.materials };
      }
      if (li && Array.isArray(li.gear)) {
        baseState.gearVault = li.gear.map((g: Record<string, unknown>, idx: number) => ({
          id: typeof g.id === 'string' ? g.id : `mig_${idx}`,
          name: typeof g.name === 'string' ? g.name : 'Forged Piece',
          typeId: (g.typeId as EquipmentTypeId) ?? 'shortswords',
          silhouette: typeof g.silhouette === 'string' ? g.silhouette : 'Gladius',
          tier: (g.tier as BlueprintTier) ?? 'Apprentice',
          qualityClass: (g.qualityClass as QualityClassId) ?? 'Common',
          primaryStatLabel: 'Attack',
          weightKg: typeof g.weightKg === 'number' ? g.weightKg : 1.8,
          power: typeof g.attackOrDef === 'number' ? g.attackOrDef : 20,
          durability: 85,
          emergedTraits: ['Guild Armory Temper'],
          materialCost: typeof g.price === 'number' ? Math.round(g.price * 0.65) : 30,
          estimatedValue: typeof g.price === 'number' ? g.price : 45,
          auctionEligible:
            g.qualityClass === 'Epic' ||
            g.qualityClass === 'Unique' ||
            g.qualityClass === 'Legendary' ||
            g.qualityClass === 'Mysterious',
          setId: null,
          source: 'purchased',
          createdDay: typeof g.boughtDay === 'number' ? g.boughtDay : 1,
        }));
      }
    }

    const legacyLayoutRaw = localStorage.getItem(LEGACY_LAYOUT_KEY);
    if (legacyLayoutRaw) {
      const ll = JSON.parse(legacyLayoutRaw);
      if (Array.isArray(ll) && ll.length > 0) {
        baseState.workshopStations = ll;
      }
    }
  } catch {
    // ignore storage errors and fall back safely
  }

  return baseState;
}

export type GameAction =
  | { type: 'ADJUST_STATS'; deltaGold: number; deltaFame: number; advanceDay?: boolean }
  | { type: 'BUY_MATERIAL'; materialId: string; qty: number; totalCost: number }
  | { type: 'BUY_GEAR'; item: Omit<VaultGearItem, 'createdDay' | 'source'> }
  | { type: 'UNLOCK_BLUEPRINT'; blueprintId: string; goldCost: number; daysCost: number }
  | {
      type: 'RECORD_FORGE';
      blueprintId: string;
      typeId: EquipmentTypeId;
      consumedMaterials: Record<string, number>;
      vaultItem: VaultGearItem;
      fameGain: number;
      mainXpGain: number;
      typeXpGain: number;
      blueprintXpGain: number;
      newHammerTier?: number;
      freeTestMode: boolean;
    }
  | { type: 'SELL_VAULT_GEAR'; gearId: string; saleGold: number; fameGain: number; advanceDay?: boolean }
  | { type: 'TOGGLE_SHELF_STOCK'; gearId: string }
  | { type: 'SET_WORKSHOP_STATIONS'; stations: PlacedStation[] }
  | { type: 'SET_TEXTURE_QUALITY'; quality: TextureQuality };

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ADJUST_STATS':
      return {
        ...state,
        gold: Math.max(0, state.gold + action.deltaGold),
        fame: Math.max(0, state.fame + action.deltaFame),
        day: action.advanceDay ? state.day + 1 : state.day,
      };

    case 'BUY_MATERIAL': {
      if (state.gold < action.totalCost) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalCost),
        materials: {
          ...state.materials,
          [action.materialId]: (state.materials[action.materialId] ?? 0) + action.qty,
        },
      };
    }

    case 'BUY_GEAR': {
      if (state.gold < action.item.estimatedValue) return state;
      const newGear: VaultGearItem = {
        ...action.item,
        source: 'purchased',
        createdDay: state.day,
      };
      return {
        ...state,
        gold: Math.max(0, state.gold - action.item.estimatedValue),
        gearVault: [newGear, ...state.gearVault],
      };
    }

    case 'UNLOCK_BLUEPRINT': {
      if (state.unlockedBlueprintIds.includes(action.blueprintId)) return state;
      if (state.gold < action.goldCost) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.goldCost),
        day: state.day + Math.max(0, action.daysCost),
        unlockedBlueprintIds: [...state.unlockedBlueprintIds, action.blueprintId],
      };
    }

    case 'RECORD_FORGE': {
      const nextMaterials = { ...state.materials };
      if (!action.freeTestMode) {
        for (const [matId, qty] of Object.entries(action.consumedMaterials)) {
          if (qty <= 0) continue;
          const owned = nextMaterials[matId] ?? 0;
          if (owned < qty) return state; // insufficient materials
          nextMaterials[matId] = Math.max(0, owned - qty);
        }
      }

      const prevTypeXp = state.xp.typeXp[action.typeId] ?? 0;
      const prevBpXp = state.xp.blueprintXp[action.blueprintId] ?? 0;

      return {
        ...state,
        fame: state.fame + action.fameGain,
        materials: nextMaterials,
        gearVault: [action.vaultItem, ...state.gearVault],
        xp: {
          mainXp: Math.min(200, state.xp.mainXp + action.mainXpGain),
          typeXp: {
            ...state.xp.typeXp,
            [action.typeId]: Math.min(200, prevTypeXp + action.typeXpGain),
          },
          blueprintXp: {
            ...state.xp.blueprintXp,
            [action.blueprintId]: Math.min(150, prevBpXp + action.blueprintXpGain),
          },
          hammerTier: Math.max(
            state.xp.hammerTier,
            action.newHammerTier ? Math.min(10, action.newHammerTier) : state.xp.hammerTier
          ),
        },
      };
    }

    case 'SELL_VAULT_GEAR': {
      const exists = state.gearVault.some((g) => g.id === action.gearId);
      if (!exists) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold + action.saleGold),
        fame: Math.max(0, state.fame + action.fameGain),
        day: action.advanceDay ? state.day + 1 : state.day,
        gearVault: state.gearVault.filter((g) => g.id !== action.gearId),
      };
    }

    case 'TOGGLE_SHELF_STOCK':
      return {
        ...state,
        gearVault: state.gearVault.map((g) =>
          g.id === action.gearId ? { ...g, stockedOnShelf: !g.stockedOnShelf } : g
        ),
      };

    case 'SET_WORKSHOP_STATIONS':
      return {
        ...state,
        workshopStations: action.stations,
      };

    case 'SET_TEXTURE_QUALITY':
      return {
        ...state,
        textureQuality: action.quality,
      };

    default:
      return state;
  }
}

interface GameStateContextValue {
  state: GameState;
  synergies: WorkshopSynergies;
  dispatch: React.Dispatch<GameAction>;
  adjustStats: (deltaGold: number, deltaFame: number, advanceDay?: boolean) => void;
  buyMaterial: (materialId: string, qty: number, totalCost: number) => boolean;
  buyGear: (item: Omit<VaultGearItem, 'createdDay' | 'source'>) => boolean;
  unlockBlueprint: (blueprintId: string, goldCost: number, daysCost: number) => boolean;
  sellVaultGear: (gearId: string, saleGold: number, fameGain: number, advanceDay?: boolean) => void;
  setTextureQuality: (quality: TextureQuality) => void;
}

const GameStateContext = createContext<GameStateContextValue | null>(null);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadInitialGameState);

  useEffect(() => {
    try {
      localStorage.setItem(UNIFIED_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const synergies = useMemo(
    () => computeWorkshopSynergies(state.workshopStations),
    [state.workshopStations]
  );

  const value = useMemo<GameStateContextValue>(() => {
    return {
      state,
      synergies,
      dispatch,
      adjustStats: (deltaGold, deltaFame, advanceDay) =>
        dispatch({ type: 'ADJUST_STATS', deltaGold, deltaFame, advanceDay }),
      buyMaterial: (materialId, qty, totalCost) => {
        if (state.gold < totalCost) return false;
        dispatch({ type: 'BUY_MATERIAL', materialId, qty, totalCost });
        return true;
      },
      buyGear: (item) => {
        if (state.gold < item.estimatedValue) return false;
        dispatch({ type: 'BUY_GEAR', item });
        return true;
      },
      unlockBlueprint: (blueprintId, goldCost, daysCost) => {
        if (state.gold < goldCost || state.unlockedBlueprintIds.includes(blueprintId)) {
          return false;
        }
        dispatch({ type: 'UNLOCK_BLUEPRINT', blueprintId, goldCost, daysCost });
        return true;
      },
      sellVaultGear: (gearId, saleGold, fameGain, advanceDay) =>
        dispatch({ type: 'SELL_VAULT_GEAR', gearId, saleGold, fameGain, advanceDay }),
      setTextureQuality: (quality) => dispatch({ type: 'SET_TEXTURE_QUALITY', quality }),
    };
  }, [state, synergies]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used inside GameStateProvider');
  }
  return ctx;
}
