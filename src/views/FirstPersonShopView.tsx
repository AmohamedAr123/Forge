import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  Backpack,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  FastForward,
  Flame,
  FlaskConical,
  Gamepad2,
  Gavel,
  Gift,
  Hammer,
  Hand,
  Handshake,
  Layers,
  Loader2,
  MessageSquare,
  MousePointerClick,
  Move,
  Package,
  Pause,
  Pickaxe,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Store,
  Swords,
  Timer,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { PurchasedGearItem } from '../App';
import { BiomeIconSvg } from '../components/BiomeIconSvg';
import { DictionaryIcon } from '../components/DictionaryIcon';
import { EncounterIconSvg } from '../components/EncounterIconSvg';
import { EquipmentSvg } from '../components/EquipmentSvg';
import {
  FirstPersonShop3D,
  type RenderPerfStats,
  type ShopInteractableId,
  type ShopInteractableInfo,
} from '../components/FirstPersonShop3D';
import { GemAltarModal } from '../components/GemAltarModal';
import { GemIconSvg } from '../components/GemIconSvg';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { NpcPortraitSvg } from '../components/NpcPortraitSvg';
import { OvergearedItemCard } from '../components/OvergearedItemCard';
import { ResearchTechTree } from '../components/ResearchTechTree';
import { SkillsTechTree } from '../components/SkillsTechTree';
import {
  evaluateCommissionItemMatch,
  formatShopClock,
  PURITY_ORDER,
  useGameState,
  type VaultGearItem,
} from '../context/GameStateContext';
import { useGlobalSettings } from '../context/SettingsContext';
import { WORLD_BIOMES, getWorldBiomeById } from '../data/biomes';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { GAME_DICTIONARY, type DictionaryCategory } from '../data/dictionary';
import {
  aggregateAccessoryGemPctBonuses,
  ENCHANTMENT_GEM_BY_ID,
  formatGemBonus,
  GEM_LEVEL_ROMAN,
  MOB_GEM_DROPS,
  rollMobGemDrops,
} from '../data/enchantmentGems';
import { EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { getRelationshipTierLabel, type GeneratedNpc } from '../data/npcParts';
import {
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
  type CoreStationId,
} from '../data/shopFurnitureCatalog';
import { getGuildXpProgress } from '../engine/expeditionEngine';
import { getDefaultSlotMaterialsForBlueprint } from '../utils/blueprintRegions';
import {
  ALL_PURITY_IDS,
  computeGatheredPurityDistribution,
  computeToolQualityScore,
  PURITY_GRADE_SPECS,
  rollGatheredMaterialPurity,
  type ShopMaterialPurityId,
} from '../utils/materialPurity';
import type {
  BiomeEncounterNode,
  BiomeTierRoman,
  Blueprint,
  EnchantmentGemDropSummary,
  EquipmentSet,
  EquipmentTypeId,
  ExpeditionFocus,
  GemLevel,
  MaterialPurityId,
  QualityClassId,
} from '../types/wiki';
import { QUALITY_CEILING_BREAKTHROUGH, QUALITY_VALUE_MULT, formatCraftDuration } from '../utils/forgeSimulator';
import { getMainXpRequiredForNextLevel } from '../utils/progressionXp';
import { ForgeSandboxView } from './ForgeSandboxView';

export type ShopRouteTarget =
  | 'shop'
  | 'sandbox'
  | 'blueprints'
  | 'materials'
  | 'dictionary'
  | 'planner'
  | 'npcs';

interface FirstPersonShopViewProps {
  gold: number;
  fame: number;
  day: number;
  ownedMaterials: Record<string, number>;
  externalModalOpen?: boolean;
  onBuyMaterial: (
    materialId: string,
    qty: number,
    totalCost: number,
    isRareShop?: boolean,
    purity?: ShopMaterialPurityId
  ) => boolean;
  onBuyGear: (item: Omit<PurchasedGearItem, 'boughtDay'>) => boolean;
  onAdjustStats: (deltaGold: number, deltaFame: number, advanceDay?: boolean) => void;
  onNavigateView: (target: ShopRouteTarget) => void;
  onSendToForge?: (blueprint: Blueprint) => void;
}

const DICT_CATEGORIES: ('All' | DictionaryCategory)[] = [
  'All',
  'Forging & Risk',
  'Materials & Effects',
  'Combat & Weight',
  'Economy & Auctions',
  'NPCs, Staff & Guilds',
  'Progression & Endless',
];

const STORE_CLASSES: QualityClassId[] = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Epic'];

export function FirstPersonShopView({
  gold,
  fame,
  day,
  ownedMaterials,
  externalModalOpen = false,
  onBuyMaterial,
  onBuyGear,
  onNavigateView,
  onSendToForge,
}: FirstPersonShopViewProps) {
  const {
    state,
    synergies,
    skillBonuses,
    activeMarketEventSpec,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    guildTaxDiscountPct,
    dispatch,
    setTimeSpeed,
    advanceDay,
    buyMaterial,
    sellMaterial,
    sellVaultGear,
    repairVaultGear,
    setTextureQuality,
    moveShopObject,
    buyShopFurniture,
    upgradeShopExpansion,
    assignShelfGear,
    refreshHirePool,
    collectForgedItem,
    setHeldGear,
    dismissSmeltNotice,
    saveStatus,
    saveError,
    saveCurrentWorld,
  } = useGameState();
  const { settings, updateSettings } = useGlobalSettings();
  const vaultGear = state.gearVault;
  const heldGear = useMemo(
    () => (state.heldGearId ? vaultGear.find((g) => g.id === state.heldGearId) ?? null : null),
    [state.heldGearId, vaultGear]
  );
  const textureQuality = settings.npcTextureQuality;
  const lookSensitivity = settings.lookSensitivity;
  const invertY = settings.invertY;
  const castShadows = settings.castShadows;
  const showWanderingNpcs = settings.showWanderingNpcs;
  const showParticles = settings.showParticles;
  const enableBloom = settings.enableBloom;

  const isTouchScreen = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  }, []);

  const [hoveredInfo, setHoveredInfo] = useState<ShopInteractableInfo | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  // Lock FPS mouse by default on desktop and keep it enabled when opening windows
  const [pointerLockWanted, setPointerLockWanted] = useState<boolean>(() => !isTouchScreen);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [liveFps, setLiveFps] = useState<number>(60);
  const [telemetryOpen, setTelemetryOpen] = useState<boolean>(false);
  const [perfStats, setPerfStats] = useState<RenderPerfStats | null>(null);
  const [sprintLocked, setSprintLocked] = useState(false);

  const lookSensitivityRef = useRef(lookSensitivity);
  const invertYRef = useRef(invertY);
  const sprintActiveRef = useRef(sprintLocked);
  const jumpRequestRef = useRef(false);
  const relockRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    lookSensitivityRef.current = lookSensitivity;
  }, [lookSensitivity]);

  useEffect(() => {
    invertYRef.current = invertY;
  }, [invertY]);

  useEffect(() => {
    sprintActiveRef.current = sprintLocked;
  }, [sprintLocked]);

  // Virtual touch thumbstick state
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => isTouchScreen);
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  // In-shop & Town interactive modals
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [dictQuery, setDictQuery] = useState('');
  const [dictCat, setDictCat] = useState<'All' | DictionaryCategory>('All');

  const [counterOpen, setCounterOpen] = useState(false);
  const [counterFeedback, setCounterFeedback] = useState<string | null>(null);
  const [researchModalOpen, setResearchModalOpen] = useState(false);
  const [researchFocusTypeId, setResearchFocusTypeId] = useState<EquipmentTypeId>('longswords');
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);

  // Outside Town Store & Storage Chest
  const [outsideStoreOpen, setOutsideStoreOpen] = useState(false);
  const [storeTab, setStoreTab] = useState<'materials' | 'gear' | 'satchel'>('materials');
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedShopPurity, setSelectedShopPurity] = useState<ShopMaterialPurityId>('Impure');
  const [storeFeedback, setStoreFeedback] = useState<string | null>(null);

  // Walking Town NPC Encounter
  const [activeTownNpc, setActiveTownNpc] = useState<GeneratedNpc | null>(null);
  const [townFeedback, setTownFeedback] = useState<string | null>(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  // Move Mode, Furniture/Expansion Shop [B], Display Shelf Modal, Recruitment Hall [H]
  const [moveMode, setMoveMode] = useState(false);
  const [selectedMoveTarget, setSelectedMoveTarget] = useState<{
    id: string;
    isCore: boolean;
  } | null>(null);
  const [furnitureShopOpen, setFurnitureShopOpen] = useState(false);
  const [furnitureShopTab, setFurnitureShopTab] = useState<'display' | 'workstations' | 'expand'>('display');
  const [furnitureFeedback, setFurnitureFeedback] = useState<string | null>(null);
  const [activeShelfId, setActiveShelfId] = useState<string | null>(null);
  const [gemAltarOpen, setGemAltarOpen] = useState(false);
  const [recruitShopOpen, setRecruitShopOpen] = useState(false);
  const [recruitFeedback, setRecruitFeedback] = useState<string | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [forgeInitialTab, setForgeInitialTab] = useState<'bench' | 'crucible'>('bench');
  const [pickupModalOpen, setPickupModalOpen] = useState(false);
  const [pickupFeedback, setPickupFeedback] = useState<string | null>(null);
  const [inspectedGearId, setInspectedGearId] = useState<string | null>(null);
  const furnaceOverlayRef = useRef<HTMLDivElement | null>(null);
  const furnaceFallbackRef = useRef<HTMLDivElement | null>(null);

  // Wayfarer's 16-Biome Travel Store [J]
  const [biomeTravelOpen, setBiomeTravelOpen] = useState(false);
  const [biomeTierFilter, setBiomeTierFilter] = useState<'All' | BiomeTierRoman>('All');
  const [selectedBiomeId, setSelectedBiomeId] = useState<string>(WORLD_BIOMES[0].id);
  const [travelFocus, setTravelFocus] = useState<ExpeditionFocus>('combined');
  const [packHazardSupplies, setPackHazardSupplies] = useState<boolean>(true);
  const [travelFeedback, setTravelFeedback] = useState<string | null>(null);
  const [lastTravelHaul, setLastTravelHaul] = useState<{
    biomeName: string;
    goldGained: number;
    fameGained: number;
    guildXpGained: number;
    travelCost: number;
    durabilityLost: number;
    summary: string;
    loot: { materialId: string; name: string; qty: number; purity: MaterialPurityId }[];
    gems?: EnchantmentGemDropSummary[];
  } | null>(null);

  const activeCustomer = state.activeCustomer;
  const orderFulfilled = activeCustomer.completed;

  const activeShelf = useMemo(
    () => (activeShelfId ? state.shopFurniture.find((f) => f.id === activeShelfId) ?? null : null),
    [activeShelfId, state.shopFurniture]
  );

  const guildProgress = useMemo(() => getGuildXpProgress(state.guildXp), [state.guildXp]);

  const inspectedGear = useMemo(
    () => (inspectedGearId ? vaultGear.find((g) => g.id === inspectedGearId) ?? null : null),
    [inspectedGearId, vaultGear]
  );

  const anyModalOpen =
    dictionaryOpen ||
    counterOpen ||
    outsideStoreOpen ||
    activeTownNpc !== null ||
    settingsOpen ||
    ledgerOpen ||
    researchModalOpen ||
    skillTreeOpen ||
    furnitureShopOpen ||
    activeShelfId !== null ||
    gemAltarOpen ||
    recruitShopOpen ||
    biomeTravelOpen ||
    forgeOpen ||
    pickupModalOpen ||
    inspectedGear !== null ||
    externalModalOpen;

  const hasFurnaceStatus = Boolean(
    state.activeForgeJob ||
      state.completedForgePickup ||
      state.activeSmeltJob ||
      state.completedSmeltNotice
  );

  useEffect(() => {
    setCounterFeedback(null);
  }, [activeCustomer.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (externalModalOpen) return;

      if (e.key === 'Escape') {
        setDictionaryOpen(false);
        setCounterOpen(false);
        setOutsideStoreOpen(false);
        setActiveTownNpc(null);
        setSettingsOpen(false);
        setLedgerOpen(false);
        setResearchModalOpen(false);
        setSkillTreeOpen(false);
        setFurnitureShopOpen(false);
        setActiveShelfId(null);
        setGemAltarOpen(false);
        setRecruitShopOpen(false);
        setBiomeTravelOpen(false);
        setForgeOpen(false);
        setPickupModalOpen(false);
        setPickupFeedback(null);
        setInspectedGearId(null);
        setMoveMode(false);
        setSelectedMoveTarget(null);
        relockRef.current?.();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();

      if (k === 'p') {
        setTimeSpeed(0);
      } else if (k === '1') {
        setTimeSpeed(1);
      } else if (k === '2') {
        setTimeSpeed(2);
      } else if (k === 'c') {
        setCounterOpen((prev) => !prev);
      } else if (k === 'l') {
        setLedgerOpen((prev) => !prev);
      } else if (k === 'v') {
        setStoreTab('satchel');
        setOutsideStoreOpen((prev) => !prev);
      } else if (k === 't') {
        setResearchFocusTypeId(activeCustomer.typeId);
        setResearchModalOpen((prev) => !prev);
      } else if (k === 'k') {
        setSkillTreeOpen((prev) => !prev);
      } else if (k === 'm') {
        setMoveMode((prev) => {
          const next = !prev;
          if (!next) setSelectedMoveTarget(null);
          return next;
        });
      } else if (k === 'b') {
        setFurnitureFeedback(null);
        setFurnitureShopOpen((prev) => !prev);
      } else if (k === 'h') {
        setRecruitFeedback(null);
        setRecruitShopOpen((prev) => !prev);
      } else if (k === 'j') {
        setTravelFeedback(null);
        setBiomeTravelOpen((prev) => !prev);
      } else if (k === 'g') {
        setDictionaryOpen((prev) => !prev);
      } else if (k === 'o') {
        setSettingsOpen((prev) => !prev);
      } else if (k === 'u') {
        setShowTouchPad((prev) => !prev);
      } else if (k === 'x') {
        setPointerLockWanted((prev) => !prev);
      } else if (k === 'q' && heldGear && !anyModalOpen) {
        setHeldGear(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCustomer.typeId, anyModalOpen, externalModalOpen, heldGear, setHeldGear, setTimeSpeed]);

  const filteredDict = useMemo(() => {
    if (!dictionaryOpen) return [];
    const q = dictQuery.trim().toLowerCase();
    return GAME_DICTIONARY.filter((entry) => {
      const catOk = dictCat === 'All' || entry.category === dictCat;
      const qOk =
        !q ||
        entry.term.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.formulaOrRule.toLowerCase().includes(q) ||
        entry.relatedTerms.some((r) => r.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [dictionaryOpen, dictQuery, dictCat]);

  const storeMaterials = useMemo(() => {
    if (!outsideStoreOpen || storeTab !== 'materials') return [];
    const q = storeSearch.trim().toLowerCase();
    const rareSet = new Set(state.activeMarketEvent.rareShopMaterialIds);
    const taxFactor = 1 - guildTaxDiscountPct / 100;
    const skillDiscountFactor = Math.max(0.65, 1 - skillBonuses.shopMaterialDiscountPct / 100);
    const purityCostMult = PURITY_GRADE_SPECS[selectedShopPurity].shopPriceMult;

    return MATERIALS.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !m.family.toLowerCase().includes(q)) {
        return false;
      }
      // Tier 2 only appears when selected in current rare rotation
      if (m.shopTier === 2 && !rareSet.has(m.id)) return false;
      return true;
    }).map((m) => {
      const eventMatMult = activeMarketEventSpec.materialMultipliers[m.id] ?? 1.0;
      const eventFamMult = activeMarketEventSpec.familyMultipliers[m.family] ?? 1.0;
      // Tier 1 has 3.4x markup; Tier 2 has 3.8x markup so self-gathering remains primary
      const tierMarkup = m.shopTier === 1 ? 3.4 : m.shopTier === 2 ? 3.8 : 4.5;
      const unitPrice = Math.max(
        5,
        Math.round(
          m.baseMarketCost *
            tierMarkup *
            purityCostMult *
            eventMatMult *
            eventFamMult *
            taxFactor *
            skillDiscountFactor
        )
      );
      const rareStock =
        m.shopTier === 2 ? state.activeMarketEvent.rareShopStock[m.id] ?? 0 : null;
      return { material: m, unitPrice, rareStock };
    });
  }, [
    outsideStoreOpen,
    storeTab,
    storeSearch,
    selectedShopPurity,
    state.activeMarketEvent.rareShopMaterialIds,
    state.activeMarketEvent.rareShopStock,
    activeMarketEventSpec,
    guildTaxDiscountPct,
    skillBonuses.shopMaterialDiscountPct,
  ]);

  const storeGearStock = useMemo<Omit<PurchasedGearItem, 'boughtDay'>[]>(() => {
    if (!outsideStoreOpen || storeTab !== 'gear') return [];
    const seed = day * 13;
    const picks = [
      ALL_BLUEPRINTS[(seed + 3) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 67) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 135) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 245) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 412) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 580) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 710) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 890) % ALL_BLUEPRINTS.length],
    ];
    return picks.map((bp, i) => {
      const qIdx = Math.min(STORE_CLASSES.length - 1, (day + i) % STORE_CLASSES.length);
      const qClass = STORE_CLASSES[qIdx];
      const valueMult = QUALITY_VALUE_MULT[qClass] ?? 1.0;
      const breakthrough = QUALITY_CEILING_BREAKTHROUGH[qClass] ?? 1.0;
      const baseVal = Math.round((55 + bp.difficulty * 8) * valueMult * 1.12);
      const weightKg = Number((bp.baseVolume * (0.95 + (i % 3) * 0.12)).toFixed(2));
      const power = Math.round(((bp.basePowerMin + bp.basePowerMax) / 2) * breakthrough);
      const defaultMats = getDefaultSlotMaterialsForBlueprint(bp, day + i);
      const defaultColors = defaultMats.map(
        (id) => MATERIALS.find((m) => m.id === id)?.colorHex ?? '#94A3B8'
      );
      return {
        id: `store_gear_${day}_${bp.id}_${i}`,
        blueprintId: bp.id,
        name: `${qClass} ${bp.name}`,
        typeId: bp.typeId,
        silhouette: bp.silhouette,
        tier: bp.tier,
        qualityClass: qClass,
        weightKg,
        attackOrDef: power,
        price: baseVal,
        slotMaterialIds: defaultMats,
        slotColors: defaultColors,
      };
    });
  }, [outsideStoreOpen, storeTab, day]);

  const totalOwnedMaterialCount = useMemo(
    () => Object.values(ownedMaterials).reduce((sum, n) => sum + n, 0),
    [ownedMaterials]
  );

  // Compute Equipment Set bundle matches currently inside Gear Vault
  const activeSetMatches = useMemo(() => {
    if (!outsideStoreOpen || storeTab !== 'satchel') return [];
    return EQUIPMENT_SETS.map((eqSet) => {
      const matchedItems: VaultGearItem[] = [];
      for (const reqType of eqSet.includedTypes) {
        const found = vaultGear.find(
          (g) => g.typeId === reqType && !matchedItems.some((m) => m.id === g.id)
        );
        if (found) matchedItems.push(found);
      }
      const isComplete = matchedItems.length >= eqSet.pieceCount;
      const bonusMultiplier = isComplete ? 1.95 : matchedItems.length >= 2 ? 1.45 : 1;
      const baseSum = matchedItems.reduce((acc, g) => acc + g.estimatedValue, 0);
      const bundleGold = Math.round(
        baseSum * bonusMultiplier * (1 + synergies.shopTrafficPct / 100)
      );
      return { eqSet, matchedItems, isComplete, bonusMultiplier, bundleGold };
    }).filter((entry) => entry.matchedItems.length >= 2);
  }, [outsideStoreOpen, storeTab, vaultGear, synergies.shopTrafficPct]);

  const closeAllModalsAndRelock = () => {
    setDictionaryOpen(false);
    setCounterOpen(false);
    setOutsideStoreOpen(false);
    setActiveTownNpc(null);
    setSettingsOpen(false);
    setLedgerOpen(false);
    setResearchModalOpen(false);
    setSkillTreeOpen(false);
    setFurnitureShopOpen(false);
    setActiveShelfId(null);
    setGemAltarOpen(false);
    setRecruitShopOpen(false);
    setBiomeTravelOpen(false);
    setForgeOpen(false);
    setPickupModalOpen(false);
    setPickupFeedback(null);
    setInspectedGearId(null);
    relockRef.current?.();
  };

  const handleHoldStandGear = useCallback(
    (gearId: string) => {
      setHeldGear(gearId);
    },
    [setHeldGear]
  );

  const handleSelectMoveTarget = useCallback((id: string, isCore: boolean) => {
    setSelectedMoveTarget({ id, isCore });
  }, []);

  const handlePlaceGearOnStand = (item: VaultGearItem) => {
    if (item.assignedToWorkerId) return;
    const fixtures = state.shopFurniture.filter((f) => f.slotCapacity > 0);
    for (const f of fixtures) {
      const idx = f.displayedGearIds.indexOf(item.id);
      if (idx !== -1) {
        assignShelfGear(f.id, idx, null);
        setStoreFeedback(`Removed ${item.name} from ${f.name} back to Gear Vault.`);
        return;
      }
    }
    for (const f of fixtures) {
      const emptyIdx = Array.from({ length: f.slotCapacity }, (_, i) => i).find(
        (i) => !(f.displayedGearIds[i] ?? '')
      );
      if (emptyIdx !== undefined) {
        assignShelfGear(f.id, emptyIdx, item.id);
        setStoreFeedback(`Placed ${item.name} on ${f.name} (Slot #${emptyIdx + 1}).`);
        return;
      }
    }
    dispatch({ type: 'TOGGLE_SHELF_STOCK', gearId: item.id });
    setStoreFeedback(
      item.stockedOnShelf
        ? `Removed ${item.name} from display stock.`
        : `Marked ${item.name} for shop display.`
    );
  };

  const handleEquipGearToWorker = (item: VaultGearItem, workerId: string) => {
    const armorTypes = new Set([
      'helmets',
      'chestplates',
      'light_armor',
      'gauntlets',
      'greaves',
      'cloaks',
      'shields',
    ]);
    const slot = armorTypes.has(item.typeId) ? 'armor' : 'primary';
    const worker = state.workers.find((w) => w.id === workerId);
    dispatch({ type: 'EQUIP_WORKER_GEAR', workerId, slot, gearId: item.id });
    setStoreFeedback(`Equipped ${item.name} onto ${worker?.name ?? 'Crew Member'}.`);
  };

  const placeMoveRef = useRef((_x: number, _z: number) => {});
  placeMoveRef.current = (x: number, z: number) => {
    if (!selectedMoveTarget) return;
    moveShopObject(selectedMoveTarget.id, selectedMoveTarget.isCore, x, z);
  };
  const handlePlaceMoveTarget = useCallback((x: number, z: number) => {
    placeMoveRef.current(x, z);
  }, []);

  const rotateMoveRef = useRef(() => {});
  rotateMoveRef.current = () => {
    if (!selectedMoveTarget) return;
    if (selectedMoveTarget.isCore) {
      const cur = state.coreStationTransforms[selectedMoveTarget.id as CoreStationId];
      if (!cur) return;
      moveShopObject(selectedMoveTarget.id, true, cur.x, cur.z, cur.rotY + Math.PI / 2);
    } else {
      const cur = state.shopFurniture.find((f) => f.id === selectedMoveTarget.id);
      if (!cur) return;
      moveShopObject(cur.id, false, cur.x, cur.z, cur.rotY + Math.PI / 2);
    }
  };
  const handleRotateMoveTarget = useCallback(() => {
    rotateMoveRef.current();
  }, []);

  // NOTE: Never turn off pointerLockWanted when opening a window!
  const stationInteractRef = useRef<(id: ShopInteractableId, townNpc?: GeneratedNpc) => void>(
    () => {}
  );
  stationInteractRef.current = (id: ShopInteractableId, townNpc?: GeneratedNpc) => {
    if (id.startsWith('town_npc_') && townNpc) {
      setActiveTownNpc(townNpc);
      setTownFeedback(null);
    } else if (id === 'outside_store') {
      setOutsideStoreOpen(true);
      setStoreFeedback(null);
    } else if (id === 'furniture_shop') {
      setFurnitureShopOpen(true);
      setFurnitureFeedback(null);
    } else if (id === 'recruit_shop') {
      setRecruitShopOpen(true);
      setRecruitFeedback(null);
    } else if (id === 'biome_travel_store') {
      setTravelFeedback(null);
      setBiomeTravelOpen(true);
    } else if (id.startsWith('furn_')) {
      const furn = state.shopFurniture.find((f) => f.id === id);
      if (furn?.stationType === 'gem_altar') {
        setGemAltarOpen(true);
      } else if (furn && furn.slotCapacity > 0) {
        if (heldGear) {
          const emptyIdx = Array.from({ length: furn.slotCapacity }, (_, i) => i).find(
            (i) => !(furn.displayedGearIds[i] ?? '')
          );
          if (emptyIdx !== undefined) {
            assignShelfGear(furn.id, emptyIdx, heldGear.id);
            relockRef.current?.();
            return;
          }
        }
        setActiveShelfId(furn.id);
      } else {
        onNavigateView('planner');
      }
    } else if (id === 'dictionary_tome') {
      setDictionaryOpen(true);
    } else if (id === 'shop_counter') {
      setCounterOpen(true);
    } else if (id === 'forge_anvil') {
      if (state.completedForgePickup) {
        collectForgedItem('hand');
        relockRef.current?.();
      } else if (state.activeSmeltJob && !state.activeForgeJob) {
        setForgeInitialTab('crucible');
        setForgeOpen(true);
      } else {
        setForgeInitialTab('bench');
        setForgeOpen(true);
      }
    } else if (id === 'drafting_desk') {
      setResearchFocusTypeId(activeCustomer.typeId);
      setResearchModalOpen(true);
    } else if (id === 'material_chest') {
      setStoreTab('satchel');
      setStoreFeedback(null);
      setOutsideStoreOpen(true);
    } else if (id === 'display_pedestal') {
      setStoreTab('satchel');
      setStoreFeedback(null);
      setOutsideStoreOpen(true);
    } else if (id === 'layout_board') {
      onNavigateView('planner');
    }
  };
  const handleStationInteract = useCallback(
    (id: ShopInteractableId, townNpc?: GeneratedNpc) => {
      stationInteractRef.current(id, townNpc);
    },
    []
  );
  const handleRequestCloseForge = useCallback(() => {
    setForgeOpen(false);
    relockRef.current?.();
  }, []);

  const handleDeliverCommissionItem = (item: VaultGearItem) => {
    if (orderFulfilled) return;
    const check = evaluateCommissionItemMatch(item, activeCustomer);
    if (!check.canDeliver) {
      setCounterFeedback(`Cannot deliver ${item.name}: ${check.reasons.join(' · ')}.`);
      return;
    }
    const nextDeliveredCount = activeCustomer.deliveredGearIds.length + 1;
    const willComplete = nextDeliveredCount >= activeCustomer.requiredQty;
    dispatch({ type: 'DELIVER_COMMISSION_ITEM', gearId: item.id });
    setCounterFeedback(
      willComplete
        ? `Commission complete! Delivered ${item.name} (${nextDeliveredCount}/${activeCustomer.requiredQty}) to ${activeCustomer.npc.name} for full payout + ${activeCustomer.bonusGoldOnCompletion}g completion bonus (+${activeCustomer.bonusFame} Fame)!`
        : `Delivered ${item.name} (${nextDeliveredCount}/${activeCustomer.requiredQty}) to ${activeCustomer.npc.name}. Forge ${activeCustomer.requiredQty - nextDeliveredCount} more to earn the +${activeCustomer.bonusGoldOnCompletion}g completion bonus.`
    );
  };

  const handleSellSetBundle = (
    eqSet: EquipmentSet,
    matchedItems: VaultGearItem[],
    bundleGold: number
  ) => {
    const fameGain = matchedItems.length >= eqSet.pieceCount ? 45 : 22;
    matchedItems.forEach((item, idx) => {
      const share = idx === 0 ? bundleGold : 0;
      const shareFame = idx === 0 ? fameGain : 0;
      sellVaultGear(item.id, share, shareFame, idx === 0);
    });
    setStoreFeedback(
      `Sold ${matchedItems.length}-piece ${eqSet.name} Set Pedestal bundle for ${bundleGold}g (+${fameGain} Fame)!`
    );
  };

  const handleSendToGrandAuction = (item: VaultGearItem) => {
    if (!item.auctionEligible || item.assignedToWorkerId) return;
    const qualityMult =
      item.qualityClass === 'Mysterious'
        ? 4.0
        : item.qualityClass === 'Legendary'
        ? 2.85
        : item.qualityClass === 'Unique'
        ? 2.1
        : 1.55;
    const trafficMult = 1 + synergies.shopTrafficPct / 150;
    const marketMult = activeMarketEventSpec.sellTypeMultipliers[item.typeId] ?? 1.0;
    const guildBonus = 1 + guildTaxDiscountPct / 150;
    const skillAuctionMult = 1 + skillBonuses.auctionValuePct / 100;
    const auctionGold = Math.round(
      item.estimatedValue * qualityMult * trafficMult * marketMult * guildBonus * skillAuctionMult
    );
    const baseFame =
      item.qualityClass === 'Mysterious'
        ? 85
        : item.qualityClass === 'Legendary'
        ? 60
        : item.qualityClass === 'Unique'
        ? 40
        : 26;
    const fameGain = Math.round(baseFame * activeMarketEventSpec.auctionFameMult);

    sellVaultGear(item.id, auctionGold, fameGain, true);
    setStoreFeedback(
      `Grand Auction Victory! "${item.name}" hammered down for ${auctionGold}g (+${fameGain} Fame)!`
    );
  };

  const handleChatCustomer = () => {
    if (activeCustomer.chatCount >= 2) {
      setCounterFeedback(
        `${activeCustomer.npc.name} has already chatted twice this visit (2/2 limit). Focus on fulfilling the commission!`
      );
      return;
    }
    dispatch({ type: 'CHAT_CUSTOMER' });
    setCounterFeedback(
      `${activeCustomer.npc.name} enjoyed the conversation (+4 Trust, +5m stay · ${activeCustomer.chatCount + 1}/2 chats used this visit).`
    );
  };

  const handleGiveGift = () => {
    if (activeCustomer.giftGiven) {
      setCounterFeedback(`${activeCustomer.npc.name} already received hospitality this visit.`);
      return;
    }
    if (gold < 30) {
      setCounterFeedback('You need 30g for a whetstone & ale hospitality gift.');
      return;
    }
    dispatch({ type: 'GIFT_CUSTOMER' });
    setCounterFeedback(
      `${activeCustomer.npc.name} appreciated the hospitality (+18 Trust, +5 Fame, +10m stay).`
    );
  };

  const handleNextVisitor = () => {
    dispatch({ type: 'NEXT_CUSTOMER' });
    setCounterFeedback('Welcomed the next guild patron to your counter (1h stay timer reset).');
  };

  const liveTownNpc = useMemo(() => {
    if (!activeTownNpc) return null;
    return state.townNpcs.find((n) => n.id === activeTownNpc.id) ?? activeTownNpc;
  }, [activeTownNpc, state.townNpcs]);

  const townDailyKey = liveTownNpc ? `${day}_${liveTownNpc.id}` : '';
  const townChatsUsed = townDailyKey ? state.dailyNpcChats[townDailyKey] ?? 0 : 0;
  const townGiftsUsed = townDailyKey ? state.dailyNpcGifts[townDailyKey] ?? 0 : 0;
  const townNpcTrustScore = liveTownNpc
    ? state.townNpcTrust[liveTownNpc.id] ?? liveTownNpc.relationshipScore
    : 0;

  const handleTownChat = () => {
    if (!liveTownNpc) return;
    if (townChatsUsed >= 2) {
      setTownFeedback(
        `${liveTownNpc.name} needs to return to town duties (2/2 daily chats reached).`
      );
      return;
    }
    dispatch({
      type: 'TOWN_NPC_CHAT',
      npcKey: townDailyKey,
      npcId: liveTownNpc.id,
      currentScore: townNpcTrustScore,
    });
    setTownFeedback(
      `${liveTownNpc.name} shared news from ${liveTownNpc.guildAffiliation} (+3 Trust · ${townChatsUsed + 1}/2 today).`
    );
  };

  const handleTownGift = () => {
    if (!liveTownNpc) return;
    if (townGiftsUsed >= 1) {
      setTownFeedback(`${liveTownNpc.name} already received a gift from you today (1/1 limit).`);
      return;
    }
    if (gold < 30) {
      setTownFeedback('You need 30g to gift travelers supplies & ale.');
      return;
    }
    dispatch({
      type: 'TOWN_NPC_GIFT',
      npcKey: townDailyKey,
      npcId: liveTownNpc.id,
      currentScore: townNpcTrustScore,
    });
    setTownFeedback(
      `${liveTownNpc.name} warmly accepted your gift (+18 Trust, +5 Fame · 1/1 today).`
    );
  };

  const featuredMaterials = useMemo(() => MATERIALS.slice(0, 6), []);

  // Touch Virtual Joystick Handlers
  const maxStickRadius = 30;
  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    stickOriginRef.current = { x: cx, y: cy, pointerId: e.pointerId };
    updateStick(e.clientX, e.clientY, cx, cy);
  };

  const updateStick = (clientX: number, clientY: number, cx: number, cy: number) => {
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxStickRadius) {
      dx = (dx / dist) * maxStickRadius;
      dy = (dy / dist) * maxStickRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    touchMoveRef.current = {
      x: dx / maxStickRadius,
      y: -dy / maxStickRadius,
    };
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stickOriginRef.current || stickOriginRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY, stickOriginRef.current.x, stickOriginRef.current.y);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stickOriginRef.current || stickOriginRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    stickOriginRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    touchMoveRef.current = { x: 0, y: 0 };
  };

  return (
    <div className="relative w-full h-[calc(100dvh-64px)] sm:h-[calc(100dvh-76px)] min-h-[300px] rounded-xl border border-amber-500/25 bg-[#0B0D11] overflow-hidden select-none">
      {/* Live Seamless Indoor Shop + Outdoor Town World */}
      <FirstPersonShop3D
        resetNonce={resetNonce}
        pointerLockWanted={pointerLockWanted}
        modalOpen={anyModalOpen}
        textureQuality={textureQuality}
        castShadows={castShadows}
        showWanderingNpcs={showWanderingNpcs}
        showParticles={showParticles}
        enableBloom={enableBloom}
        shopExpansionLevel={state.shopExpansionLevel}
        coreStationTransforms={state.coreStationTransforms}
        shopFurniture={state.shopFurniture}
        vaultGear={vaultGear}
        moveMode={moveMode}
        selectedMoveTarget={selectedMoveTarget}
        onSelectMoveTarget={handleSelectMoveTarget}
        onPlaceMoveTarget={handlePlaceMoveTarget}
        onRotateMoveTarget={handleRotateMoveTarget}
        relockRef={relockRef}
        touchMoveRef={touchMoveRef}
        sprintActiveRef={sprintActiveRef}
        jumpRequestRef={jumpRequestRef}
        lookSensitivityRef={lookSensitivityRef}
        invertYRef={invertYRef}
        onPointerLockChange={setPointerLocked}
        onHoverChange={setHoveredInfo}
        onInteract={handleStationInteract}
        onHoldStandGear={handleHoldStandGear}
        npcTraits={activeCustomer.npc.traits}
        townNpcs={state.townNpcs}
        furnaceActive={Boolean(state.activeForgeJob || state.activeSmeltJob)}
        furnaceOverlayRef={furnaceOverlayRef}
        furnaceFallbackRef={furnaceFallbackRef}
        heldGear={heldGear}
        readyPickupGear={state.completedForgePickup?.vaultItem ?? null}
        onFpsUpdate={setLiveFps}
        onPerfStatsUpdate={telemetryOpen ? setPerfStats : undefined}
      />

      {/* Center Reticle Crosshair */}
      {!anyModalOpen && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div
            className={`w-3.5 h-3.5 rounded-full border-2 transition-transform ${
              hoveredInfo
                ? 'border-amber-400 scale-125 bg-amber-400/30'
                : 'border-stone-200/45 scale-100'
            }`}
          />
        </div>
      )}

      {/* Unified Non-Overlapping Top HUD Row */}
      {!anyModalOpen && (
        <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-start justify-between gap-1.5 pointer-events-none">
        {/* Left Group: Gold/Time/Customer/Ledger/Vault/TechTree/Move/Shops */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="rounded-lg border border-slate-400/20 bg-[#12151C] px-2.5 min-h-[34px] flex items-center gap-2 text-[11px] shadow-lg">
            <div
              className="flex items-center gap-1.5 pr-1 border-r border-slate-400/15"
              title={`Main Level ${state.xp.mainXp} (${state.xp.mainProgress}/${getMainXpRequiredForNextLevel(state.xp.mainXp)} XP) · Skill Points Pool: ${state.xp.researchPoints} SP`}
            >
              <span className="font-mono font-bold text-sky-300 tabular-nums">
                Lv {state.xp.mainXp}
              </span>
              <span className="hidden sm:inline-block w-10 h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-500/30">
                <span
                  className="block h-full bg-gradient-to-r from-sky-400 to-amber-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (state.xp.mainProgress /
                          Math.max(1, getMainXpRequiredForNextLevel(state.xp.mainXp))) *
                          100
                      )
                    )}%`,
                  }}
                />
              </span>
              <span className="font-mono font-semibold text-fuchsia-300 tabular-nums">
                {state.xp.researchPoints} SP
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono font-bold text-amber-300 tabular-nums">{gold}g</span>
            </div>
            <span className="text-stone-600">·</span>
            <div className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-mono font-semibold text-[#F3EFE6] tabular-nums">{fame}</span>
            </div>
            <span className="text-stone-600">·</span>
            <div className="font-mono text-[#F3EFE6] tabular-nums whitespace-nowrap">
              D{day} · <span className="text-amber-300">{formatShopClock(state.shopClockMinutes)}</span>
            </div>
          </div>

          {/* Time Speed Controls */}
          <div
            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-400/20 bg-[#12151C] p-0.5 shadow-lg"
            title="Workshop Time Speed: Pause [P], 1× [1], 2× [2]"
          >
            {[
              { speed: 0 as const, label: 'Pause', key: 'P', icon: Pause },
              { speed: 1 as const, label: '1×', key: '1', icon: Play },
              { speed: 2 as const, label: '2×', key: '2', icon: FastForward },
            ].map((ctrl) => {
              const Icon = ctrl.icon;
              const active = state.timeSpeed === ctrl.speed;
              return (
                <button
                  key={ctrl.speed}
                  onClick={() => setTimeSpeed(ctrl.speed)}
                  className={`inline-flex items-center gap-1 px-2 min-h-[30px] rounded text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                    active
                      ? ctrl.speed === 0
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                        : 'bg-amber-500 text-[#0B0D11]'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{ctrl.label}</span>
                  <span className={`text-[9px] ${active ? 'opacity-75' : 'text-stone-500'}`}>
                    [{ctrl.key}]
                  </span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setCounterOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-[#12151C] hover:border-emerald-400 px-2 min-h-[34px] text-[11px] shadow-lg cursor-pointer"
            title="Active Customer Order [C]"
          >
            <Timer className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="font-medium text-[#F3EFE6] hidden xl:inline truncate max-w-[100px]">
              {activeCustomer.npc.name}
            </span>
            <span className="font-mono text-amber-300 truncate max-w-[130px]">
              {activeCustomer.requiredQty}× {activeCustomer.blueprintName}
            </span>
            <span
              className={`font-mono tabular-nums ${
                activeCustomer.remainingMinutes <= 12 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              ({Math.max(1, Math.ceil(activeCustomer.remainingMinutes))}m)
            </span>
            <span className="font-mono text-[9px] text-stone-400">[C]</span>
          </button>

          <button
            onClick={() => setLedgerOpen(true)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium shadow-lg cursor-pointer ${
              gold < dailyWageTotal + dailyHearthUpkeep.goldCost
                ? 'border-rose-500/60 bg-[#231215] text-rose-200'
                : 'border-amber-500/35 bg-[#12151C] hover:border-amber-400 text-amber-200'
            }`}
            title="Daily Upkeep Ledger & Market Event [L]"
          >
            {gold < dailyWageTotal + dailyHearthUpkeep.goldCost ? (
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="font-mono">-{dailyWageTotal + dailyHearthUpkeep.goldCost}g/d</span>
            <span className="font-mono text-[9px] text-stone-400">[L]</span>
          </button>

          <button
            onClick={() => {
              setStoreTab('satchel');
              setOutsideStoreOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 px-2 min-h-[34px] text-[11px] font-medium text-stone-200 shadow-lg cursor-pointer"
            title="Material Storage & Gear Vault [V]"
          >
            <Backpack className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">
              {totalOwnedMaterialCount}m · {vaultGear.length}v
            </span>
            <span className="font-mono text-[9px] text-stone-400">[V]</span>
          </button>

          <button
            onClick={() => {
              setResearchFocusTypeId(activeCustomer.typeId);
              setResearchModalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-[#12151C] hover:border-sky-400 px-2 min-h-[34px] text-[11px] font-medium text-sky-200 shadow-lg cursor-pointer"
            title="Blueprint Tech Tree [T]"
          >
            <FlaskConical className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">Tech</span>
            <span className="font-mono text-[9px] text-sky-300/75">[T]</span>
          </button>

          <button
            onClick={() => setSkillTreeOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-[#12151C] hover:border-fuchsia-400 px-2 min-h-[34px] text-[11px] font-medium text-fuchsia-200 shadow-lg cursor-pointer"
            title="Blacksmith 88-Node Skill Tree [K]"
          >
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
            <span className="hidden lg:inline">Skills</span>
            <span className="font-mono text-[9px] text-fuchsia-300/80">[K]</span>
          </button>

          <button
            onClick={() => {
              setMoveMode((prev) => {
                const next = !prev;
                if (!next) setSelectedMoveTarget(null);
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium shadow-lg cursor-pointer ${
              moveMode
                ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-200'
            }`}
            title="Move Furniture & Stations inside 3D Shop [M]"
          >
            <Move className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{moveMode ? 'Moving' : 'Move'}</span>
            <span className={`font-mono text-[9px] ${moveMode ? 'text-[#0B0D11]' : 'text-stone-400'}`}>
              [M]
            </span>
          </button>

          <button
            onClick={() => {
              setFurnitureFeedback(null);
              setFurnitureShopOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-[#12151C] hover:border-emerald-400 px-2 min-h-[34px] text-[11px] font-medium text-emerald-200 shadow-lg cursor-pointer"
            title="Buy Furniture, Display Shelves, Workstations & Store Expansions [B]"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">Outfitter</span>
            <span className="font-mono text-[9px] text-emerald-300/75">[B]</span>
          </button>

          <button
            onClick={() => {
              setRecruitFeedback(null);
              setRecruitShopOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-[#12151C] hover:border-rose-400 px-2 min-h-[34px] text-[11px] font-medium text-rose-200 shadow-lg cursor-pointer"
            title="Recruit Blacksmiths, Merchants, Miners & Hunters [H]"
          >
            <Users className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden lg:inline">Recruit</span>
            <span className="font-mono text-[9px] text-rose-300/75">[H]</span>
          </button>

          <button
            onClick={() => {
              setTravelFeedback(null);
              setBiomeTravelOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-[#12151C] hover:border-sky-400 px-2 min-h-[34px] text-[11px] font-medium text-sky-200 shadow-lg cursor-pointer"
            title="Wayfarer's Biome Travel Store (16 Realms) [J]"
          >
            <Compass className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden lg:inline">Biomes</span>
            <span className="font-mono text-[9px] text-sky-300/75">[J]</span>
          </button>
        </div>

        {/* Right Group: Save Now, Tex Quality, Live FPS, Dictionary [G], Sensitivity [O], Touch Pad [U], FPS Lock [X] */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => void saveCurrentWorld()}
            disabled={saveStatus === 'saving'}
            title={
              saveError
                ? `Save error: ${saveError} — click to retry`
                : 'Save world progress now'
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
              saveStatus === 'error'
                ? 'border-rose-500/50 bg-rose-950/80 text-rose-200'
                : saveStatus === 'saving'
                  ? 'border-amber-500/50 bg-[#1B160C] text-amber-200'
                  : 'border-emerald-500/35 bg-[#12151C] hover:border-amber-400 text-stone-200'
            }`}
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
            ) : saveStatus === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
            ) : saveStatus === 'saved' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Save className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline">
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'error'
                  ? 'Save Err'
                  : 'Save Now'}
            </span>
          </button>

          <div
            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-400/20 bg-[#12151C] p-0.5 shadow-lg whitespace-nowrap shrink-0"
            title="All 3D Texture Resolutions (256 / 512 Default / 1024)"
          >
            <span className="px-1.5 text-[10px] font-mono text-stone-400">Tex:</span>
            {([256, 512, 1024] as const).map((q) => {
              const active = textureQuality === q;
              return (
                <button
                  key={q}
                  onClick={() => {
                    setTextureQuality(q);
                    void updateSettings({ npcTextureQuality: q });
                  }}
                  className={`px-1.5 min-h-[28px] rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {q}
                </button>
              );
            })}
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setTelemetryOpen((prev) => !prev)}
              className={`rounded-lg border px-2 min-h-[34px] flex items-center gap-1.5 text-[11px] font-mono shadow-lg whitespace-nowrap tabular-nums cursor-pointer transition-colors ${
                telemetryOpen
                  ? 'border-amber-500 bg-[#1B160C]'
                  : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45'
              }`}
              title="Toggle Live 3D Render Telemetry"
            >
              <span
                className={
                  liveFps >= 50
                    ? 'text-emerald-400 font-semibold'
                    : liveFps >= 30
                    ? 'text-amber-300 font-semibold'
                    : 'text-rose-400 font-semibold'
                }
              >
                {liveFps} FPS
              </span>
            </button>

            {telemetryOpen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-full right-0 mt-1.5 z-30 w-72 rounded-xl border border-slate-400/25 bg-[#12151C] p-3 shadow-2xl text-[11px] font-mono tabular-nums space-y-2"
              >
                <div className="flex items-center justify-between border-b border-slate-400/15 pb-1.5">
                  <span className="font-sans font-semibold text-[#F3EFE6]">3D Render Telemetry</span>
                  <div className="flex items-center gap-1.5">
                    {perfStats && (
                      <span className="px-1.5 py-0.5 rounded bg-[#1B2230] text-[10px] uppercase text-sky-300">
                        {perfStats.zone}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setTelemetryOpen(false)}
                      className="w-6 h-6 flex items-center justify-center rounded border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
                      aria-label="Close Telemetry"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {perfStats ? (
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10.5px]">
                    <span className="text-stone-400">Frame Rate</span>
                    <span className="text-right text-emerald-300">
                      {perfStats.fps} FPS ({perfStats.frameMs}ms)
                    </span>

                    <span className="text-stone-400">Draw Calls</span>
                    <span className="text-right text-amber-300">{perfStats.drawCalls}</span>

                    <span className="text-stone-400">Triangles</span>
                    <span className="text-right text-stone-100">
                      {perfStats.triangles.toLocaleString()}
                    </span>

                    <span className="text-stone-400">Shaders / Geo / Tex</span>
                    <span className="text-right text-stone-200">
                      {perfStats.programs} / {perfStats.geometries} / {perfStats.textures}
                    </span>

                    <span className="text-stone-400">Meshes (Vis/Tot)</span>
                    <span className="text-right text-stone-200">
                      {perfStats.visibleMeshes} / {perfStats.totalMeshes}
                    </span>

                    <span className="text-stone-400">Skinned Meshes</span>
                    <span className="text-right text-sky-300">{perfStats.visibleSkinnedMeshes}</span>

                    <span className="text-stone-400">Bones (Render)</span>
                    <span className="text-right text-stone-200">{perfStats.renderedBones}</span>

                    <span className="text-stone-400">Skeletons / Bones</span>
                    <span className="text-right text-stone-200">
                      {perfStats.uniqueVisibleSkeletons} ({perfStats.totalSkeletonBones})
                    </span>

                    <span className="text-stone-400">Visible NPCs</span>
                    <span className="text-right text-emerald-300">{perfStats.visibleNpcs}</span>

                    <span className="text-stone-400">Active Lights</span>
                    <span className="text-right text-amber-200">{perfStats.activeLights}</span>
                  </div>
                ) : (
                  <div className="text-center py-2 text-stone-400">Sampling frame stats...</div>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setDictionaryOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/45 bg-[#12151C] hover:border-amber-400 px-2 min-h-[34px] text-[11px] font-semibold text-amber-200 transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0"
            title="Open Game Dictionary [G]"
          >
            <DictionaryIcon className="w-5 h-5" />
            <span className="hidden sm:inline">Dictionary</span>
            <span className="font-mono text-[9px] text-amber-300/75">[G]</span>
          </button>

          <button
            onClick={() => setSettingsOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
              settingsOpen
                ? 'border-amber-500 bg-[#1B160C] text-amber-300'
                : 'border-slate-400/20 bg-[#12151C] text-stone-200 hover:border-amber-500/45'
            }`}
            title="Camera Sensitivity & Texture Resolution [O]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Options</span>
            <span className="font-mono text-[9px] text-stone-400">[O]</span>
          </button>

          <button
            onClick={() => setShowTouchPad((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
              showTouchPad
                ? 'border-amber-500/60 bg-[#1B160C] text-amber-300'
                : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:border-amber-500/45'
            }`}
            title="Toggle Virtual Touch Pad [U]"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Pad</span>
            <span className="font-mono text-[9px] text-stone-400">[U]</span>
          </button>

          <button
            onClick={() => setPointerLockWanted((prev) => !prev)}
            className={`hidden md:inline-flex items-center gap-1 rounded-lg border px-2.5 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
              pointerLockWanted
                ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-200'
            }`}
            title="Toggle Persistent FPS Mouse Lock [X]"
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>
              {pointerLockWanted
                ? pointerLocked
                  ? 'FPS Locked'
                  : 'FPS: ON'
                : 'FPS: OFF'}
            </span>
            <span className={`font-mono text-[9px] ${pointerLockWanted ? 'text-[#0B0D11]/80' : 'text-stone-400'}`}>
              [X]
            </span>
          </button>
        </div>
      </div>
      )}

      {/* Top-Center Live Notifications (Furnace Completion + Move Mode) */}
      {!anyModalOpen && (moveMode || state.completedForgePickup) && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[95%]">
          {moveMode && (
            <div className="pointer-events-auto rounded-xl border border-amber-400 bg-[#14110B] px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-semibold text-amber-300">
                {selectedMoveTarget
                  ? 'Click Shop Floor to place · Click object again or [R] to Rotate'
                  : 'Move Mode: Click any Station, Shelf, or Furniture in your shop'}
              </span>
              {selectedMoveTarget && (
                <button
                  onClick={handleRotateMoveTarget}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Rotate [R]</span>
                </button>
              )}
              <button
                onClick={() => {
                  setMoveMode(false);
                  setSelectedMoveTarget(null);
                }}
                className="px-2.5 py-1 rounded bg-amber-500 text-[#0B0D11] font-semibold cursor-pointer"
              >
                Done [M]
              </button>
            </div>
          )}

          {state.completedForgePickup && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto rounded-xl border border-emerald-400/60 bg-[#0E1914]/95 px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-3 text-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-emerald-300">Finished Forging: </span>
                <span className="font-semibold text-[#F3EFE6]">
                  {state.completedForgePickup.vaultItem.name}
                </span>
                <span className="text-amber-300 font-mono ml-1.5">
                  ({state.completedForgePickup.vaultItem.qualityClass})
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    collectForgedItem('hand');
                    relockRef.current?.();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Hand className="w-3 h-3" />
                  <span>Grab in Hand</span>
                </button>
                <button
                  onClick={() => {
                    setPickupFeedback(null);
                    setPickupModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-400/30 bg-[#181C24] hover:border-amber-400 text-stone-200 font-medium cursor-pointer whitespace-nowrap"
                >
                  Shelf / Storage
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Camera Sensitivity & Controls Popover */}
      {settingsOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-14 right-2.5 z-30 w-64 sm:w-72 rounded-xl border border-amber-500/35 bg-[#12151C] p-3.5 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-400/15 pb-2">
            <span className="text-xs font-semibold text-[#F3EFE6]">Camera &amp; Movement</span>
            <button
              onClick={closeAllModalsAndRelock}
              className="w-8 h-8 flex items-center justify-center rounded border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-300">Look Sensitivity</span>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {lookSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={lookSensitivity}
              onChange={(e) => void updateSettings({ lookSensitivity: Number(e.target.value) })}
              className="w-full h-7 accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Invert Vertical Look</span>
            <button
              onClick={() => void updateSettings({ invertY: !invertY })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                invertY
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {invertY ? 'Inverted' : 'Standard'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Dynamic Shadows</span>
            <button
              onClick={() => void updateSettings({ castShadows: !castShadows })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                castShadows
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {castShadows ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Wandering NPCs</span>
            <button
              onClick={() => void updateSettings({ showWanderingNpcs: !showWanderingNpcs })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                showWanderingNpcs
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {showWanderingNpcs ? 'Visible' : 'Hidden'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Particles (Sparks &amp; Smoke)</span>
            <button
              onClick={() => void updateSettings({ showParticles: !showParticles })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                showParticles
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {showParticles ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Bloom Glow Effects</span>
            <button
              onClick={() => void updateSettings({ enableBloom: !enableBloom })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                enableBloom
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {enableBloom ? 'On' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-stone-300">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>3D Texture Resolution</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                {textureQuality}×{textureQuality}
                {textureQuality === 512 ? ' (Default)' : ''}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([256, 512, 1024] as const).map((res) => {
                const active = textureQuality === res;
                return (
                  <button
                    key={res}
                    onClick={() => {
                      setTextureQuality(res);
                      void updateSettings({ npcTextureQuality: res });
                    }}
                    className={`min-h-[32px] rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {res === 512 ? '512 (Def)' : `${res}p`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-400/15">
            <button
              onClick={() => setSprintLocked((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-md border text-xs cursor-pointer ${
                sprintLocked
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300 font-semibold'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{sprintLocked ? 'Sprint: On' : 'Sprint: Off'}</span>
            </button>

            <button
              onClick={() => {
                setResetNonce((n) => n + 1);
                closeAllModalsAndRelock();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-md border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Return Inside</span>
            </button>
          </div>
        </div>
      )}

      {/* Virtual Touch Thumbstick (Bottom-Left) + Sprint / Jump Buttons (Bottom-Right) */}
      {showTouchPad && !anyModalOpen && (
        <>
          <div className="absolute left-3 bottom-3 z-20">
            <div
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              className="w-24 h-24 rounded-full border-2 border-amber-500/40 bg-[#12151C]/85 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-xl"
              aria-label="Walk Joystick"
            >
              <div
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
                className="w-10 h-10 rounded-full bg-amber-500 border-2 border-amber-200 shadow-lg pointer-events-none"
              />
            </div>
          </div>

          <div className="absolute right-3 bottom-3 z-20 flex items-end gap-2">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                setSprintLocked((prev) => !prev);
              }}
              className={`inline-flex flex-col items-center justify-center w-12 h-12 rounded-xl border-2 text-[10px] font-semibold shadow-xl cursor-pointer touch-none ${
                sprintLocked
                  ? 'border-amber-400 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/30 bg-[#12151C]/90 text-stone-200'
              }`}
              aria-label="Toggle Sprint"
            >
              <Zap className="w-4 h-4" />
              <span>Sprint</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                jumpRequestRef.current = true;
              }}
              className="inline-flex flex-col items-center justify-center w-14 h-14 rounded-full border-2 border-amber-400/70 bg-[#181C24]/95 active:bg-amber-500 active:text-[#0B0D11] text-amber-300 text-[10px] font-bold shadow-xl cursor-pointer touch-none"
              aria-label="Jump"
            >
              <ArrowUp className="w-5 h-5" />
              <span>Jump</span>
            </button>
          </div>
        </>
      )}

      {/* 3D Projected Furnace Workstation Timer & Finished Pickup Overlay */}
      {hasFurnaceStatus && !anyModalOpen && (
        <>
          <div
            ref={furnaceOverlayRef}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="absolute top-0 left-0 z-20 w-[264px] transition-opacity duration-150"
          >
            <div className="rounded-xl border border-amber-500/45 bg-[#12151C]/95 p-2.5 shadow-2xl space-y-2">
              {state.completedForgePickup && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Finished Forging!</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                      {state.completedForgePickup.vaultItem.qualityClass}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg bg-[#0B0D11]/90 border border-emerald-500/25 p-1.5">
                    <EquipmentSvg
                      typeId={state.completedForgePickup.vaultItem.typeId}
                      silhouette={state.completedForgePickup.vaultItem.silhouette}
                      slotColors={state.completedForgePickup.vaultItem.slotColors}
                      slotMaterialIds={state.completedForgePickup.vaultItem.slotMaterialIds}
                      qualityClass={state.completedForgePickup.vaultItem.qualityClass}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#F3EFE6] truncate">
                        {state.completedForgePickup.vaultItem.name}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 tabular-nums">
                        {state.completedForgePickup.vaultItem.primaryStatLabel}{' '}
                        {state.completedForgePickup.vaultItem.power} ·{' '}
                        {state.completedForgePickup.vaultItem.estimatedValue}g
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        collectForgedItem('hand');
                        relockRef.current?.();
                      }}
                      className="min-h-[30px] px-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Hand className="w-3 h-3" />
                      <span>Grab in Hand</span>
                    </button>
                    <button
                      onClick={() => {
                        setPickupFeedback(null);
                        setPickupModalOpen(true);
                      }}
                      className="min-h-[30px] px-2 rounded-md border border-slate-400/25 bg-[#181C24] hover:border-amber-500/50 text-stone-200 text-[11px] font-medium cursor-pointer"
                    >
                      Shelf / Options
                    </button>
                  </div>
                </div>
              )}

              {state.activeForgeJob && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>Forging Item</span>
                    </span>
                    <span className="font-mono font-bold text-[#F3EFE6] tabular-nums">
                      {formatCraftDuration(state.activeForgeJob.remainingSeconds)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-300 truncate">
                    {state.activeForgeJob.blueprintName}
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-400/15">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            3,
                            Math.round(
                              ((state.activeForgeJob.totalSeconds -
                                state.activeForgeJob.remainingSeconds) /
                                Math.max(1, state.activeForgeJob.totalSeconds)) *
                                100
                            )
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setForgeInitialTab('bench');
                      setForgeOpen(true);
                    }}
                    className="w-full min-h-[26px] rounded bg-[#181C24] hover:bg-[#1E232D] border border-slate-400/20 text-[10px] font-medium text-stone-300 cursor-pointer"
                  >
                    Open Forge Bench
                  </button>
                </div>
              )}

              {state.activeSmeltJob && (
                <div className="space-y-1.5 pt-1 border-t border-slate-400/15 first:pt-0 first:border-t-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-orange-300">
                      <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                      <span>Crucible Smelt</span>
                    </span>
                    <span className="font-mono font-bold text-[#F3EFE6] tabular-nums">
                      {formatCraftDuration(state.activeSmeltJob.remainingSeconds)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-300 truncate">
                    {state.activeSmeltJob.outputQty}× {state.activeSmeltJob.recipeName}
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-400/15">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-orange-300 transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            3,
                            Math.round(
                              ((state.activeSmeltJob.totalSeconds -
                                state.activeSmeltJob.remainingSeconds) /
                                Math.max(1, state.activeSmeltJob.totalSeconds)) *
                                100
                            )
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setForgeInitialTab('crucible');
                      setForgeOpen(true);
                    }}
                    className="w-full min-h-[26px] rounded bg-[#181C24] hover:bg-[#1E232D] border border-slate-400/20 text-[10px] font-medium text-stone-300 cursor-pointer"
                  >
                    Inspect Crucible
                  </button>
                </div>
              )}

              {state.completedSmeltNotice && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-400/15 first:pt-0 first:border-t-0 text-[11px]">
                  <span className="text-emerald-300 truncate">
                    Smelted {state.completedSmeltNotice.outputQty}×{' '}
                    {state.completedSmeltNotice.recipeName}
                  </span>
                  <button
                    onClick={() => dismissSmeltNotice()}
                    className="px-1.5 py-0.5 rounded bg-[#181C24] border border-slate-400/20 text-[10px] text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
                  >
                    Ok
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Off-Screen Compact Furnace Status Fallback (Bottom-Right) */}
          <div
            ref={furnaceFallbackRef}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="absolute right-3 bottom-20 z-20 w-60 rounded-xl border border-amber-500/40 bg-[#12151C]/95 p-2.5 shadow-2xl transition-opacity duration-150 space-y-1.5"
          >
            {state.completedForgePickup ? (
              <>
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-300">
                  <span>Furnace Ready!</span>
                  <span className="font-mono text-amber-300">
                    {state.completedForgePickup.vaultItem.qualityClass}
                  </span>
                </div>
                <div className="text-xs font-medium text-[#F3EFE6] truncate">
                  {state.completedForgePickup.vaultItem.name}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      collectForgedItem('hand');
                      relockRef.current?.();
                    }}
                    className="min-h-[28px] rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Hand className="w-3 h-3" />
                    <span>Grab</span>
                  </button>
                  <button
                    onClick={() => {
                      setPickupFeedback(null);
                      setPickupModalOpen(true);
                    }}
                    className="min-h-[28px] rounded border border-slate-400/25 bg-[#181C24] text-stone-200 text-[10px] cursor-pointer"
                  >
                    Shelf
                  </button>
                </div>
              </>
            ) : state.activeForgeJob ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 truncate">
                  Forging {state.activeForgeJob.blueprintName}
                </span>
                <span className="font-mono font-bold text-[#F3EFE6] tabular-nums shrink-0">
                  {formatCraftDuration(state.activeForgeJob.remainingSeconds)}
                </span>
              </div>
            ) : state.activeSmeltJob ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-orange-300 truncate">
                  Smelting {state.activeSmeltJob.recipeName}
                </span>
                <span className="font-mono font-bold text-[#F3EFE6] tabular-nums shrink-0">
                  {formatCraftDuration(state.activeSmeltJob.remainingSeconds)}
                </span>
              </div>
            ) : state.completedSmeltNotice ? (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-300 truncate">
                  Smelted {state.completedSmeltNotice.outputQty}×{' '}
                  {state.completedSmeltNotice.recipeName}
                </span>
                <button
                  onClick={() => dismissSmeltNotice()}
                  className="px-1.5 py-0.5 rounded bg-[#181C24] border border-slate-400/20 text-[10px] text-stone-200 cursor-pointer"
                >
                  Ok
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* Held Crafted Item HUD (Bottom-Left) */}
      {heldGear && !anyModalOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute left-3 z-20 w-64 sm:w-72 rounded-xl border border-amber-500/45 bg-[#12151C]/95 p-2.5 shadow-2xl space-y-2 ${
            showTouchPad ? 'bottom-32' : 'bottom-3'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <EquipmentSvg
              typeId={heldGear.typeId}
              blueprintId={heldGear.blueprintId}
              name={heldGear.name}
              silhouette={heldGear.silhouette}
              tier={heldGear.tier}
              slotColors={heldGear.slotColors}
              slotMaterialIds={heldGear.slotMaterialIds}
              qualityClass={heldGear.qualityClass}
              socketedGems={heldGear.socketedGems}
              className="w-11 h-11 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-400">
                <Hand className="w-3 h-3 shrink-0" />
                <span>Holding in Hand</span>
              </div>
              <div className="text-xs font-semibold text-[#F3EFE6] truncate">{heldGear.name}</div>
              <div className="text-[10px] font-mono text-stone-400 truncate tabular-nums">
                {heldGear.qualityClass} · {heldGear.primaryStatLabel} {heldGear.power}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-400/15">
            <span className="text-[10px] text-stone-400 truncate">
              [F] Stand · Click Swing · [Q] Put Away
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setInspectedGearId(heldGear.id)}
                className="px-2 min-h-[28px] rounded-md border border-amber-500/35 bg-[#181C24] hover:border-amber-400 text-[10px] font-medium text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Inspect
              </button>
              <button
                onClick={() => {
                  setHeldGear(null);
                  relockRef.current?.();
                }}
                className="px-2.5 min-h-[28px] rounded-md border border-slate-400/25 bg-[#181C24] hover:border-amber-500/50 text-[10px] font-medium text-stone-200 cursor-pointer whitespace-nowrap"
              >
                Put Away [Q]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tappable Gaze Interaction Prompt (No Bottom Dock!) */}
      {hoveredInfo && !anyModalOpen && (() => {
        const hoveredFurn =
          hoveredInfo.id.startsWith('furn_')
            ? state.shopFurniture.find((f) => f.id === hoveredInfo.id) ?? null
            : null;
        const hoveredEmptySlot =
          hoveredFurn && hoveredFurn.slotCapacity > 0
            ? Array.from({ length: hoveredFurn.slotCapacity }, (_, i) => i).find(
                (i) => !(hoveredFurn.displayedGearIds[i] ?? '')
              )
            : undefined;
        let promptTitle = hoveredInfo.title;
        let promptAction = hoveredInfo.actionLabel;
        if (hoveredInfo.standGearId) {
          promptTitle = hoveredInfo.title;
          promptAction = `${hoveredInfo.actionLabel} (${hoveredInfo.subtitle})`;
        } else if (hoveredInfo.id === 'forge_anvil' && state.completedForgePickup) {
          promptTitle = `Ready at Anvil: ${state.completedForgePickup.vaultItem.name}`;
          promptAction = 'Grab in Hand';
        } else if (hoveredInfo.id === 'forge_anvil' && state.activeForgeJob) {
          promptTitle = `Forging ${state.activeForgeJob.blueprintName}`;
          promptAction = `Inspect Bench (${formatCraftDuration(state.activeForgeJob.remainingSeconds)} left)`;
        } else if (heldGear && hoveredFurn && hoveredFurn.slotCapacity > 0) {
          promptTitle = `Place ${heldGear.name} on ${hoveredInfo.title}`;
          promptAction =
            hoveredEmptySlot !== undefined
              ? `Display in Slot #${hoveredEmptySlot + 1}`
              : 'Open Shelf Slots';
        } else if (heldGear && hoveredInfo.id === 'shop_counter') {
          promptAction = `Deliver ${heldGear.name} / Talk`;
        }
        return (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20">
            <button
              onClick={() => {
                if (hoveredInfo.standGearId) {
                  handleHoldStandGear(hoveredInfo.standGearId);
                } else {
                  handleStationInteract(hoveredInfo.id, hoveredInfo.townNpc);
                }
              }}
              className="rounded-lg border border-amber-400 bg-[#12151C] hover:bg-[#1B1E29] px-4 min-h-[44px] py-1.5 text-center shadow-2xl cursor-pointer whitespace-nowrap"
            >
              <div className="text-xs font-semibold text-amber-300">{promptTitle}</div>
              <div className="text-[11px] font-mono text-stone-200">
                Click or Press [F] · {promptAction}
              </div>
            </button>
          </div>
        );
      })()}

      {/* IN-WORLD MODAL: OUTSIDE STORE (Materials + Forged Gear + Satchel) */}
      {outsideStoreOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Store className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Alder&apos;s Guild Armory &amp; Material Exchange
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Purchase ores, woods, monster cores, and ready-forged equipment · Your Gold:{' '}
                    <span className="font-mono text-amber-300 font-semibold">{gold}g</span>
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'materials' as const, label: 'Buy Materials' },
                  { id: 'gear' as const, label: 'Buy Forged Gear' },
                  { id: 'satchel' as const, label: `Storage & Vault (${vaultGear.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setStoreTab(tab.id);
                      setStoreFeedback(null);
                    }}
                    className={`px-3 min-h-[36px] rounded-md text-xs font-medium cursor-pointer ${
                      storeTab === tab.id
                        ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {storeTab === 'materials' && (
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Filter ores, woods, gems..."
                  className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0B0D11] border border-slate-400/20 text-xs text-[#F3EFE6] focus:outline-none focus:border-amber-500 w-full sm:w-56"
                />
              )}
            </div>

            {storeFeedback && (
              <div className="mx-4 mt-3 rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200 shrink-0">
                {storeFeedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              {storeTab === 'materials' && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-amber-500/25 bg-[#181C24] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-amber-300">
                        Market Event: {activeMarketEventSpec.name} ({state.activeMarketEvent.daysRemaining}d left)
                      </span>
                      <span className="text-stone-300 ml-2">{activeMarketEventSpec.effect}</span>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-300">
                      Guild Tax Discount: -{guildTaxDiscountPct}%
                    </span>
                  </div>

                  {/* Shop 2-Grade Quality Limit Banner + Selector */}
                  <div className="rounded-lg border border-sky-500/25 bg-[#0D1017] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-sky-300">
                        Town Shop Stock Quality Limit: Grade 1 &amp; Grade 2 Only
                      </div>
                      <p className="text-[11px] text-stone-400">
                        Shops only sell <strong className="text-stone-200">Q1 Cracked</strong> or{' '}
                        <strong className="text-amber-200">Q2 Impure</strong> grades. Gather in Biomes or send
                        geared Guild Expeditions to obtain <strong className="text-emerald-300">Q3 Standard → Q6 Primordial</strong> yourself.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(['Cracked', 'Impure'] as ShopMaterialPurityId[]).map((qId) => {
                        const active = selectedShopPurity === qId;
                        const spec = PURITY_GRADE_SPECS[qId];
                        return (
                          <button
                            key={qId}
                            onClick={() => setSelectedShopPurity(qId)}
                            className={`px-3 min-h-[34px] rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'border-amber-400 bg-amber-500 text-[#0B0D11]'
                                : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
                            }`}
                          >
                            {spec.shortLabel} ({Math.round(spec.shopPriceMult * 100)}%)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {storeMaterials.map(({ material, unitPrice, rareStock }) => {
                      const owned = ownedMaterials[material.id] ?? 0;
                      const isBlocked = !material.shopAvailable || material.shopTier === 3;
                      const outOfRareStock = rareStock !== null && rareStock <= 0;
                      const chosenSpec = PURITY_GRADE_SPECS[selectedShopPurity];
                      return (
                        <div
                          key={material.id}
                          className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <MaterialIconSvg material={material} className="w-12 h-12" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                                  {material.name}
                                </span>
                                {!isBlocked && (
                                  <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono shrink-0 ${chosenSpec.badgeClass}`}>
                                    {chosenSpec.shortLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {material.shopTier === 1
                                  ? 'Tier 1 · Shop Stock (Q1/Q2)'
                                  : material.shopTier === 2
                                  ? `Tier 2 · Rare Stock: ${rareStock ?? 0}`
                                  : material.isAlloy
                                  ? 'Crucible Smelt Only'
                                  : 'Expedition / Biome Gather Only'}
                              </div>
                              <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                                {isBlocked ? 'Not Sold Here' : `${unitPrice}g / unit`} · Owned: {owned}
                              </div>
                            </div>
                          </div>

                          {isBlocked ? (
                            <div className="text-[11px] text-rose-300/90 bg-[#0B0D11] rounded px-2.5 py-1.5 text-center border border-rose-500/20">
                              {material.isAlloy
                                ? 'Smelt in Workshop Crucible'
                                : 'Earn via Self-Gather / Guild Expeditions'}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  const ok = buyMaterial(
                                    material.id,
                                    1,
                                    unitPrice,
                                    material.shopTier === 2,
                                    selectedShopPurity
                                  );
                                  setStoreFeedback(
                                    ok
                                      ? `Bought 1× ${material.name} [${chosenSpec.shortLabel}] for ${unitPrice}g.`
                                      : `Not enough gold (need ${unitPrice}g).`
                                  );
                                }}
                                disabled={gold < unitPrice || outOfRareStock}
                                className="flex-1 min-h-[36px] rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                              >
                                {outOfRareStock ? 'Sold Out' : `Buy ×1 (${unitPrice}g)`}
                              </button>
                              {material.shopTier === 1 && (
                                <button
                                  onClick={() => {
                                    const bundle = unitPrice * 5;
                                    const ok = onBuyMaterial(
                                      material.id,
                                      5,
                                      bundle,
                                      false,
                                      selectedShopPurity
                                    );
                                    setStoreFeedback(
                                      ok
                                        ? `Bought 5× ${material.name} [${chosenSpec.shortLabel}] for ${bundle}g.`
                                        : `Not enough gold (need ${bundle}g).`
                                    );
                                  }}
                                  disabled={gold < unitPrice * 5}
                                  className="px-3 min-h-[36px] rounded-md border border-amber-500/40 bg-[#12151C] hover:border-amber-400 disabled:opacity-40 text-amber-300 text-xs font-semibold cursor-pointer"
                                >
                                  ×5 ({unitPrice * 5}g)
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {storeTab === 'gear' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {storeGearStock.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <EquipmentSvg
                          typeId={item.typeId}
                          blueprintId={item.blueprintId}
                          name={item.name}
                          silhouette={item.silhouette}
                          tier={item.tier}
                          slotColors={item.slotColors}
                          slotMaterialIds={item.slotMaterialIds}
                          qualityClass={item.qualityClass}
                          className="w-14 h-14"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#F3EFE6] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {item.qualityClass} · {item.weightKg} kg · Power {item.attackOrDef}
                          </div>
                          <div className="text-xs font-mono text-amber-300 mt-0.5 tabular-nums">
                            {item.price}g
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          const ok = onBuyGear(item);
                          setStoreFeedback(
                            ok
                              ? `Purchased ${item.name} for ${item.price}g! Added to your Satchel.`
                              : `Not enough gold (need ${item.price}g).`
                          );
                        }}
                        disabled={gold < item.price}
                        className="px-3.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Buy Gear
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {storeTab === 'satchel' && (
                <div className="space-y-5">
                  {heldGear && (
                    <div className="rounded-xl border border-emerald-500/40 bg-[#102119] p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <EquipmentSvg
                          typeId={heldGear.typeId}
                          blueprintId={heldGear.blueprintId}
                          name={heldGear.name}
                          silhouette={heldGear.silhouette}
                          tier={heldGear.tier}
                          slotColors={heldGear.slotColors}
                          slotMaterialIds={heldGear.slotMaterialIds}
                          qualityClass={heldGear.qualityClass}
                          socketedGems={heldGear.socketedGems}
                          className="w-10 h-10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                            Currently Holding in Hand
                          </div>
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {heldGear.name} ({heldGear.qualityClass})
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setHeldGear(null);
                          setStoreFeedback(`Stored ${heldGear.name} away into your Gear Vault.`);
                        }}
                        className="px-3 min-h-[34px] rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Store Held Item in Vault
                      </button>
                    </div>
                  )}

                  {/* Set Pedestal Bundles */}
                  {activeSetMatches.length > 0 && (
                    <div className="rounded-xl border border-amber-500/40 bg-[#1B160D] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Crown className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-mono uppercase tracking-wider text-amber-300">
                            Set Pedestal Bundle Bonuses Ready
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-stone-300">
                          +{synergies.shopTrafficPct}% 3D Shop Display Traffic
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {activeSetMatches.map(({ eqSet, matchedItems, isComplete, bundleGold }) => (
                          <div
                            key={eqSet.id}
                            className="rounded-lg border border-amber-500/25 bg-[#12151C] p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                {eqSet.name} ({matchedItems.length}/{eqSet.pieceCount})
                              </div>
                              <div className="text-[11px] text-stone-400 truncate">
                                {isComplete ? 'Full Set Bonus (+95%)' : 'Partial Set (+45%)'} ·{' '}
                                {eqSet.preferredGuild}
                              </div>
                            </div>
                            <button
                              onClick={() => handleSellSetBundle(eqSet, matchedItems, bundleGold)}
                              className="px-3 min-h-[34px] rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                            >
                              Sell Bundle ({bundleGold}g)
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Finished Gear Vault */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400">
                        Finished Gear Vault ({vaultGear.length})
                      </h3>
                      <span className="text-[11px] text-stone-400">
                        Hold in Hand · Shelf Stocking · Epic+ Grand Auctions
                      </span>
                    </div>
                    {vaultGear.length === 0 ? (
                      <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-400">
                        <span>
                          Your Gear Vault is empty. Forge weapons or armor on the Forge Bench to stock your shop!
                        </span>
                        <button
                          onClick={() => {
                            closeAllModalsAndRelock();
                            onNavigateView('sandbox');
                          }}
                          className="px-3 min-h-[34px] rounded-md bg-amber-500 text-[#0B0D11] font-semibold cursor-pointer"
                        >
                          Open Forge Bench
                        </button>
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-2 gap-3">
                        {vaultGear.map((g) => {
                          const marketMult = activeMarketEventSpec.sellTypeMultipliers[g.typeId] ?? 1.0;
                          const guildBonus = 1 + guildTaxDiscountPct / 200;
                          const auctionSkillMult = 1 + skillBonuses.auctionValuePct / 100;
                          const auctionEst = Math.round(
                            g.estimatedValue *
                              (g.qualityClass === 'Mysterious'
                                ? 4.0
                                : g.qualityClass === 'Legendary'
                                ? 2.85
                                : g.qualityClass === 'Unique'
                                ? 2.1
                                : 1.55) *
                              (1 + synergies.shopTrafficPct / 150) *
                              marketMult *
                              guildBonus *
                              auctionSkillMult
                          );
                          const isHeld = state.heldGearId === g.id;

                          return (
                            <div
                              key={g.id}
                              className="rounded-lg border border-slate-400/15 hover:border-amber-500/40 bg-[#181C24] p-3 space-y-2.5 transition-colors"
                            >
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => setInspectedGearId(g.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setInspectedGearId(g.id);
                                  }
                                }}
                                className="flex items-start gap-3 cursor-pointer text-left"
                              >
                                <EquipmentSvg
                                  typeId={g.typeId}
                                  blueprintId={g.blueprintId}
                                  name={g.name}
                                  silhouette={g.silhouette}
                                  tier={g.tier}
                                  slotColors={g.slotColors}
                                  slotMaterialIds={g.slotMaterialIds}
                                  qualityClass={g.qualityClass}
                                  socketedGems={g.socketedGems}
                                  className="w-12 h-12 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <div className="text-xs font-semibold text-[#F3EFE6] truncate hover:text-amber-200">
                                      {g.name}
                                    </div>
                                    <span className="px-1.5 py-0.5 rounded bg-[#0B0D11] border border-amber-500/30 font-mono text-[10px] text-amber-300 shrink-0">
                                      {g.qualityClass}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-stone-400 mt-0.5 tabular-nums">
                                    {g.primaryStatLabel} {g.power} · {g.weightKg} kg · Dur{' '}
                                    <span
                                      className={
                                        g.durability < g.maxDurability * 0.4
                                          ? 'text-rose-300'
                                          : 'text-stone-200'
                                      }
                                    >
                                      {g.durability}/{g.maxDurability}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-sky-300 truncate mt-0.5">
                                    {(g.typeId === 'rings' ||
                                      g.typeId === 'bracelets' ||
                                      g.typeId === 'necklaces') &&
                                    g.socketedGems?.some(Boolean)
                                      ? g.socketedGems
                                          .filter((s): s is NonNullable<typeof s> => Boolean(s))
                                          .map((s) => formatGemBonus(s.gemId, s.level))
                                          .join(' · ')
                                      : `${
                                          g.rpgStats.elementalDamage
                                            ? `+${g.rpgStats.elementalDamage.amount} ${g.rpgStats.elementalDamage.type} · `
                                            : ''
                                        }${
                                          g.rpgStats.attackSpeed
                                            ? `Spd ${g.rpgStats.attackSpeed}/s · Crit ${g.rpgStats.critChance}%`
                                            : g.rpgStats.miningPower
                                            ? `Mine ${g.rpgStats.miningPower} · Yield +${g.rpgStats.gatherYieldPct}%`
                                            : g.rpgStats.craftingSpeedPct
                                            ? `Craft +${g.rpgStats.craftingSpeedPct}% · Qual +${g.rpgStats.qualityBonusPct}%`
                                            : g.emergedTraits.slice(0, 2).join(' · ')
                                        }`}
                                  </div>
                                  {g.assignedToWorkerId && (
                                    <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                                      Equipped on Crew Member
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-400/10">
                                <button
                                  onClick={() => setInspectedGearId(g.id)}
                                  className="px-2.5 min-h-[32px] rounded border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  Inspect
                                </button>
                                <button
                                  disabled={Boolean(g.assignedToWorkerId)}
                                  onClick={() => {
                                    if (isHeld) {
                                      setHeldGear(null);
                                      setStoreFeedback(`Stored ${g.name} away into your Gear Vault.`);
                                    } else {
                                      setHeldGear(g.id);
                                      closeAllModalsAndRelock();
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded text-[11px] font-semibold cursor-pointer border disabled:opacity-40 whitespace-nowrap ${
                                    isHeld
                                      ? 'border-emerald-400 bg-emerald-500 text-[#0B0D11]'
                                      : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                                  }`}
                                >
                                  <Hand className="w-3 h-3" />
                                  <span>{isHeld ? 'Put Away' : 'Hold in Hand'}</span>
                                </button>

                                <button
                                  onClick={() =>
                                    dispatch({ type: 'TOGGLE_SHELF_STOCK', gearId: g.id })
                                  }
                                  disabled={Boolean(g.assignedToWorkerId)}
                                  className={`px-2.5 min-h-[32px] rounded text-[11px] font-medium cursor-pointer border disabled:opacity-40 ${
                                    g.stockedOnShelf
                                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                      : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:border-amber-500/40'
                                  }`}
                                >
                                  {g.stockedOnShelf ? 'On Display Shelf' : 'Stock Shelf'}
                                </button>

                                {g.durability < g.maxDurability && (
                                  <button
                                    onClick={() => {
                                      const ok = repairVaultGear(g.id);
                                      setStoreFeedback(
                                        ok
                                          ? `Repaired ${g.name} to full durability.`
                                          : 'Not enough gold to repair.'
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 px-2 min-h-[32px] rounded border border-sky-500/40 bg-sky-500/10 text-sky-200 text-[11px] cursor-pointer"
                                  >
                                    <Wrench className="w-3 h-3" /> Repair
                                  </button>
                                )}

                                {g.auctionEligible && (
                                  <button
                                    disabled={Boolean(g.assignedToWorkerId)}
                                    onClick={() => handleSendToGrandAuction(g)}
                                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded border border-purple-400/50 bg-purple-500/15 hover:bg-purple-500/25 disabled:opacity-40 text-purple-200 text-[11px] font-semibold cursor-pointer"
                                  >
                                    <Gavel className="w-3 h-3" />
                                    <span>Auction (~{auctionEst}g)</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400">
                        Owned Material Storage ({totalOwnedMaterialCount} units in Silo)
                      </h3>
                      <span className="text-[11px] text-stone-400">
                        Showing only materials you currently own
                      </span>
                    </div>
                    {totalOwnedMaterialCount === 0 ? (
                      <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-4 text-xs text-stone-400">
                        Your Material Silo is empty. Run Miner/Hunter expeditions, fight in Biomes, or buy fallback supplies from Alder&apos;s Guild Armory.
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-3 gap-2.5">
                        {MATERIALS.filter((m) => (ownedMaterials[m.id] ?? 0) > 0).map((m) => {
                          const eventMult =
                            (activeMarketEventSpec.materialMultipliers[m.id] ?? 1.0) *
                            (activeMarketEventSpec.familyMultipliers[m.family] ?? 1.0);
                          const sellUnitPrice = Math.max(2, Math.round(m.baseMarketCost * 1.15 * eventMult));
                          const buckets = state.materialPurities[m.id];
                          return (
                            <div
                              key={m.id}
                              className="rounded-lg border border-slate-400/15 bg-[#181C24] p-2.5 flex flex-col justify-between gap-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <MaterialIconSvg material={m} className="w-9 h-9 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                      {m.name}
                                    </div>
                                    <div className="text-xs font-mono text-amber-300">
                                      Owned: {ownedMaterials[m.id]}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  onClick={() => {
                                    const ok = sellMaterial(m.id, 1, sellUnitPrice);
                                    if (ok) {
                                      setStoreFeedback(`Sold 1× ${m.name} for ${sellUnitPrice}g.`);
                                    }
                                  }}
                                  className="px-2 py-1 rounded bg-[#12151C] border border-amber-500/35 hover:border-amber-400 text-[10px] font-mono text-amber-300 shrink-0 cursor-pointer"
                                >
                                  Sell 1 ({sellUnitPrice}g)
                                </button>
                              </div>
                              {buckets && (
                                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-400/10">
                                  {PURITY_ORDER.filter((p) => (buckets[p] ?? 0) > 0).map((p) => (
                                    <span
                                      key={p}
                                      className="px-1.5 py-0.5 rounded bg-[#0D1017] text-[10px] font-mono text-stone-300"
                                    >
                                      {buckets[p]}× {p}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: WALKING TOWN NPC ENCOUNTER */}
      {liveTownNpc && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-amber-400" />
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6]">
                  Town Square Encounter
                </h2>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto overscroll-contain [transform:translateZ(0)]">
              <div className="sm:col-span-5 flex sm:flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3">
                <NpcPortraitSvg traits={liveTownNpc.traits} className="w-24 h-24 sm:w-32 sm:h-32 shrink-0" />
                <div className="sm:text-center space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {liveTownNpc.name}
                  </div>
                  <div className="text-xs text-stone-400">
                    {liveTownNpc.role} · {liveTownNpc.guildAffiliation}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums">
                    Trust: {townNpcTrustScore} ({getRelationshipTierLabel(townNpcTrustScore)})
                  </div>
                </div>
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 space-y-1.5 text-xs">
                  <div className="text-amber-400 font-mono uppercase tracking-wider">
                    {liveTownNpc.personalities.join(' · ')}
                  </div>
                  <p className="text-stone-200 leading-relaxed">
                    {liveTownNpc.storyChapters[0]}
                  </p>
                  <div className="text-stone-400 pt-1">
                    Prefers: <span className="text-stone-200">{liveTownNpc.preferredGear}</span>
                  </div>
                </div>

                {townFeedback && (
                  <div className="rounded-lg border border-amber-500/30 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                    {townFeedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleTownChat}
                    disabled={townChatsUsed >= 2}
                    className="px-3.5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                  >
                    Chat &amp; Greet (+3 Trust · {townChatsUsed}/2)
                  </button>
                  <button
                    onClick={handleTownGift}
                    disabled={townGiftsUsed >= 1 || gold < 30}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Gift Ale (-30g · {townGiftsUsed}/1)</span>
                  </button>
                  <button
                    onClick={() => {
                      closeAllModalsAndRelock();
                      onNavigateView('npcs');
                    }}
                    className="px-3 min-h-[40px] rounded-lg border border-slate-400/20 text-xs text-amber-300 hover:underline cursor-pointer"
                  >
                    Full NPC Studio
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: PERSISTENT VISITING CUSTOMER & DETAILED COMMISSION */}
      {counterOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Handshake className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6] truncate">
                    Shop Counter · {activeCustomer.title}
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Customer stays for 1 hour ({Math.max(1, Math.ceil(activeCustomer.remainingMinutes))}m remaining) across tab changes
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto overscroll-contain [transform:translateZ(0)]">
              {/* Left: Customer Identity & Stay Timer */}
              <div className="sm:col-span-4 flex flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 sm:p-4">
                <NpcPortraitSvg traits={activeCustomer.npc.traits} className="w-24 h-24 sm:w-28 sm:h-28 shrink-0" />
                <div className="text-center space-y-1 min-w-0 w-full">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {activeCustomer.npc.name}
                  </div>
                  <div className="inline-block px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[11px] font-mono text-amber-300">
                    Class: {activeCustomer.expectedClass}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {activeCustomer.npc.guildAffiliation} · {activeCustomer.npc.personalities.join(' / ')}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums pt-0.5">
                    Trust: {activeCustomer.npc.relationshipScore} (
                    {getRelationshipTierLabel(activeCustomer.npc.relationshipScore)})
                  </div>
                </div>

                {/* 1-Hour Stay Countdown Bar */}
                <div className="w-full space-y-1 pt-2 border-t border-slate-400/10">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-stone-400">Stay Timer</span>
                    <span
                      className={
                        activeCustomer.remainingMinutes <= 12 ? 'text-rose-300' : 'text-emerald-300'
                      }
                    >
                      {Math.max(1, Math.ceil(activeCustomer.remainingMinutes))} / {activeCustomer.maxStayMinutes}m
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#181C24] overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        activeCustomer.remainingMinutes <= 12 ? 'bg-rose-400' : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(100, (activeCustomer.remainingMinutes / activeCustomer.maxStayMinutes) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="w-full grid grid-cols-1 gap-1.5 pt-1">
                  <button
                    onClick={handleChatCustomer}
                    disabled={activeCustomer.chatCount >= 2}
                    className="w-full min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    Chat &amp; Greet ({activeCustomer.chatCount}/2)
                  </button>
                  <button
                    onClick={handleGiveGift}
                    disabled={activeCustomer.giftGiven || gold < 30}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeCustomer.giftGiven ? 'Hospitality Given (1/1)' : 'Gift Ale (-30g · 0/1)'}</span>
                  </button>
                  <button
                    onClick={handleNextVisitor}
                    className={`w-full min-h-[36px] rounded-lg border text-xs cursor-pointer ${
                      orderFulfilled
                        ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-300'
                    }`}
                  >
                    {orderFulfilled ? 'Invite Next Customer' : 'Dismiss & Next Visitor'}
                  </button>
                </div>
              </div>

              {/* Right: Detailed Multi-Item Commission Specs + Forge Shortcut + Vault Delivery */}
              <div className="sm:col-span-8 space-y-3">
                <div className="rounded-lg border border-amber-500/25 bg-[#181C24] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                        Detailed Commission Order
                      </div>
                      <div className="text-base font-bold text-[#F3EFE6]">
                        {activeCustomer.requiredQty}× {activeCustomer.blueprintName}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold ${
                        orderFulfilled
                          ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                          : 'bg-[#0D1017] border border-amber-500/35 text-amber-300'
                      }`}
                    >
                      Progress: {activeCustomer.deliveredGearIds.length} / {activeCustomer.requiredQty}
                    </span>
                  </div>

                  <p className="text-xs text-stone-300 leading-relaxed">{activeCustomer.loreNote}</p>

                  {/* Explicit Spec Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Expected Class</span>
                      <span className="font-semibold text-amber-300">{activeCustomer.expectedClass}</span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min Quality</span>
                      <span className="font-semibold text-sky-300">{activeCustomer.minQualityLabel}+</span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min {activeCustomer.primaryStatName}</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        ≥ {activeCustomer.minPrimaryStat}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min Durability</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        ≥ {activeCustomer.minDurability}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Max Weight</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        {activeCustomer.maxWeightKg !== null ? `≤ ${activeCustomer.maxWeightKg} kg` : 'Any Weight'}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Desired Element</span>
                      <span className="font-semibold text-amber-200">
                        {activeCustomer.desiredElement ?? 'Any / Physical'}
                      </span>
                    </div>
                  </div>
                  {activeCustomer.specializedSpecSummary && (
                    <div className="rounded bg-[#141925] px-2.5 py-1.5 border border-sky-500/30 text-[11px] flex items-center justify-between gap-2">
                      <span className="text-sky-300 font-mono uppercase text-[10px]">
                        Patron Specialized Threshold
                      </span>
                      <span className="font-mono font-semibold text-sky-100">
                        {activeCustomer.specializedSpecSummary}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-400/10 text-xs">
                    <div className="text-stone-300">
                      Pay:{' '}
                      <span className="font-mono font-semibold text-amber-300">
                        {activeCustomer.rewardGoldPerItem}g+/ea
                      </span>{' '}
                      · Completion Bonus:{' '}
                      <span className="font-mono font-semibold text-emerald-300">
                        +{activeCustomer.bonusGoldOnCompletion}g &amp; +{activeCustomer.bonusFame} Fame
                      </span>
                    </div>

                    {!orderFulfilled && (
                      <button
                        onClick={() => {
                          const targetBp = ALL_BLUEPRINTS.find(
                            (b) => b.id === activeCustomer.blueprintId
                          );
                          const isUnlocked = targetBp
                            ? state.unlockedBlueprintIds.includes(targetBp.id)
                            : false;
                          if (targetBp && isUnlocked && onSendToForge) {
                            closeAllModalsAndRelock();
                            onSendToForge(targetBp);
                          } else {
                            setCounterOpen(false);
                            setResearchFocusTypeId(activeCustomer.typeId);
                            setResearchModalOpen(true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11px] font-semibold cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          {state.unlockedBlueprintIds.includes(activeCustomer.blueprintId)
                            ? `Forge ${activeCustomer.blueprintName}`
                            : `Research ${activeCustomer.blueprintName}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {counterFeedback && (
                  <div className="rounded-lg border border-amber-500/30 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                    {counterFeedback}
                  </div>
                )}

                {orderFulfilled ? (
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 flex items-center justify-between gap-2 text-xs text-emerald-200">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Order fulfilled ({activeCustomer.requiredQty}/{activeCustomer.requiredQty} delivered)! Invite the next patron whenever you are ready.
                      </span>
                    </div>
                    <button
                      onClick={handleNextVisitor}
                      className="px-3 min-h-[32px] rounded-md bg-emerald-500 text-[#0B0D11] font-semibold cursor-pointer shrink-0"
                    >
                      Next Customer
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {heldGear && (() => {
                      const heldMatch = evaluateCommissionItemMatch(heldGear, activeCustomer);
                      const heldPay = Math.max(
                        activeCustomer.rewardGoldPerItem,
                        Math.round(
                          Math.max(heldGear.estimatedValue, activeCustomer.rewardGoldPerItem) *
                            (1 + synergies.shopTrafficPct / 100) *
                            (1 + Math.max(0, activeCustomer.npc.relationshipScore) / 350) *
                            (activeMarketEventSpec.sellTypeMultipliers[heldGear.typeId] ?? 1.0) *
                            (heldMatch.exactBlueprint ? 1.25 : 1.0)
                        )
                      );
                      return (
                        <div className="rounded-lg border border-emerald-500/45 bg-[#102119] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Hand className="w-4 h-4 text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-emerald-200 truncate">
                                Held in Hand: {heldGear.name}{' '}
                                {heldMatch.exactBlueprint && (
                                  <span className="text-[10px] font-mono text-amber-300">
                                    · Exact Pattern +25%
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-300">
                                {heldGear.qualityClass} · {heldGear.primaryStatLabel} {heldGear.power} ·{' '}
                                {heldGear.weightKg}kg · Dur {heldGear.durability}
                              </div>
                              {!heldMatch.canDeliver && (
                                <div className="text-[10px] text-rose-300 mt-0.5">
                                  Missing: {heldMatch.reasons.join(' · ')}
                                </div>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeliverCommissionItem(heldGear)}
                            disabled={!heldMatch.canDeliver}
                            className="px-3 min-h-[34px] rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-[#0B0D11] text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            Deliver Held Item ({heldPay}g)
                          </button>
                        </div>
                      );
                    })()}

                    <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-wider text-amber-400">
                          Deliver Crafted Gear From Vault ({vaultGear.length})
                        </span>
                        <span className="text-stone-400">
                          Exact Blueprint grants +25% payout
                        </span>
                      </div>
                      {vaultGear.length === 0 ? (
                        <p className="text-xs text-stone-400 py-2">
                          Your Gear Vault has no items yet. Click &ldquo;Forge {activeCustomer.blueprintName}&rdquo; above to craft the order!
                        </p>
                      ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto overscroll-contain [transform:translateZ(0)] pr-1">
                        {vaultGear.map((item) => {
                          const match = evaluateCommissionItemMatch(item, activeCustomer);
                          const estPay = Math.max(
                            activeCustomer.rewardGoldPerItem,
                            Math.round(
                              Math.max(item.estimatedValue, activeCustomer.rewardGoldPerItem) *
                                (1 + synergies.shopTrafficPct / 100) *
                                (1 + Math.max(0, activeCustomer.npc.relationshipScore) / 350) *
                                (activeMarketEventSpec.sellTypeMultipliers[item.typeId] ?? 1.0) *
                                (match.exactBlueprint ? 1.25 : 1.0)
                            )
                          );
                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#181C24] px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-[#F3EFE6] truncate">
                                  {item.name}{' '}
                                  {match.exactBlueprint && (
                                    <span className="text-[10px] font-mono text-emerald-300">
                                      · Exact Pattern +25%
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-stone-400">
                                  {item.qualityClass} · {item.primaryStatLabel} {item.power} · {item.weightKg}kg · Dur {item.durability}
                                  {item.rpgStats.elementalDamage
                                    ? ` · ${item.rpgStats.elementalDamage.type}`
                                    : ''}
                                </div>
                                {!match.canDeliver && (
                                  <div className="text-[10px] text-rose-300 mt-0.5">
                                    Missing: {match.reasons.join(' · ')}
                                  </div>
                                )}
                              </div>
                              <button
                                onClick={() => handleDeliverCommissionItem(item)}
                                disabled={!match.canDeliver}
                                className="px-2.5 min-h-[32px] rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-[#0B0D11] text-[11px] font-semibold cursor-pointer shrink-0"
                              >
                                Deliver ({estPay}g)
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: RESEARCH WORKSTATION & 21-BRANCH TECH TREE */}
      {researchModalOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-5xl max-h-[92dvh] rounded-xl border border-sky-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <FlaskConical className="w-5 h-5 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Research Workstation · Blueprint Tech Tree
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Trace prerequisites across all 6 tiers &amp; 21 equipment branches · +{dailyResearchEffortPerDay} Effort/Day
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              <ResearchTechTree
                initialTypeId={researchFocusTypeId}
                onSendToForge={(bp) => {
                  closeAllModalsAndRelock();
                  if (onSendToForge) {
                    onSendToForge(bp);
                  } else {
                    onNavigateView('sandbox');
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: 88-NODE BLACKSMITH SKILL TREE [K] */}
      {skillTreeOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-6xl max-h-[92dvh] rounded-xl border border-fuchsia-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              <SkillsTechTree onClose={closeAllModalsAndRelock} />
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: GAME DICTIONARY TOME */}
      {dictionaryOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <DictionaryIcon className="w-9 h-9 sm:w-10 sm:h-10" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-xl font-bold text-[#F3EFE6] truncate">
                    Blacksmith&apos;s Game Dictionary
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    {GAME_DICTIONARY.length} core RPG rules · Crafting risk, materials, weight &amp; guilds
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 border-b border-slate-400/10 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between shrink-0">
              <input
                type="text"
                value={dictQuery}
                onChange={(e) => setDictQuery(e.target.value)}
                placeholder="Search any mechanic (e.g. Slag, Auction, Weight, Spear, Orb, Alloy)..."
                className="flex-1 px-3 py-2 min-h-[40px] rounded-lg bg-[#0B0D11] border border-slate-400/20 text-xs text-[#F3EFE6] focus:outline-none focus:border-amber-500"
              />
              <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
                {DICT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setDictCat(cat)}
                    className={`px-2.5 min-h-[36px] rounded text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                      dictCat === cat
                        ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'bg-[#181C24] text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4 space-y-3 sm:space-y-4">
              <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto">
                  {featuredMaterials.map((m) => (
                    <MaterialIconSvg key={m.id} material={m} className="w-10 h-10" />
                  ))}
                </div>
                <button
                  onClick={() => {
                    closeAllModalsAndRelock();
                    onNavigateView('materials');
                  }}
                  className="px-3 min-h-[40px] rounded-lg border border-amber-500/40 bg-[#181C24] hover:border-amber-400 text-xs font-medium text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  Open All {MATERIALS.length} Materials &amp; Sets
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {filteredDict.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-amber-400">{entry.category}</span>
                      <span className="text-stone-400">{entry.shortTag}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#F3EFE6]">
                      {entry.term}
                    </h3>
                    <p className="text-xs text-stone-300 leading-relaxed">{entry.definition}</p>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 font-mono text-[11px] text-amber-300">
                      {entry.formulaOrRule}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: DAILY LEDGER, PAYROLL & MARKET EVENT */}
      {ledgerOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6]">
                    Day {day} Ledger, Upkeep &amp; Market Forecast
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Payroll ({state.workers.length} staff), Hearth Fuel, Research &amp; Refining Progress
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-4 sm:p-5 space-y-4 text-xs">
              {gold < dailyWageTotal + dailyHearthUpkeep.goldCost && (
                <div className="rounded-lg border border-rose-500/45 bg-rose-500/10 p-3 flex items-start gap-2.5 text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    Low Treasury Warning! Your Gold ({gold}g) is below today&apos;s expected wages +
                    hearth fuel ({dailyWageTotal + dailyHearthUpkeep.goldCost}g). Sell gear or ore
                    before ending the day to prevent worker morale loss.
                  </span>
                </div>
              )}

              <div className="rounded-lg border border-amber-500/25 bg-[#181C24] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between font-semibold text-amber-300">
                  <span>Active Market Event: {activeMarketEventSpec.name}</span>
                  <span className="font-mono">{state.activeMarketEvent.daysRemaining}d remaining</span>
                </div>
                <p className="text-stone-200">{activeMarketEventSpec.effect}</p>
                <p className="text-stone-400">Tip: {activeMarketEventSpec.strategy}</p>
              </div>

              <div className="grid sm:grid-cols-3 gap-2.5">
                <div className="rounded-lg bg-[#181C24] p-3">
                  <div className="text-stone-400">Crew Daily Wages</div>
                  <div className="font-mono text-base font-semibold text-rose-300">
                    -{dailyWageTotal}g
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-3">
                  <div className="text-stone-400">Hearth Fuel Upkeep</div>
                  <div className="font-mono text-base font-semibold text-orange-300">
                    -{dailyHearthUpkeep.goldCost}g
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-3">
                  <div className="text-stone-400">Active Research</div>
                  <div className="font-mono text-sm font-semibold text-sky-300 truncate">
                    {state.activeResearch
                      ? `+${dailyResearchEffortPerDay} Effort (${state.activeResearch.accumulatedEffort}/${state.activeResearch.requiredEffort})`
                      : 'None Active'}
                  </div>
                </div>
              </div>

              {state.lastLedger && (
                <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3.5 space-y-1.5">
                  <div className="font-mono uppercase tracking-wider text-amber-400 text-[11px]">
                    Last Settled Day (Day {state.lastLedger.day})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                    <div>
                      <span className="text-stone-400 block text-[10px]">Sales</span>
                      <span className="text-emerald-300">+{state.lastLedger.salesIncome}g</span>
                    </div>
                    <div>
                      <span className="text-stone-400 block text-[10px]">Wages</span>
                      <span className="text-rose-300">-{state.lastLedger.wagesPaid}g</span>
                    </div>
                    <div>
                      <span className="text-stone-400 block text-[10px]">Hearth</span>
                      <span className="text-orange-300">-{state.lastLedger.hearthFuelCost}g</span>
                    </div>
                    <div>
                      <span className="text-stone-400 block text-[10px]">Net</span>
                      <span
                        className={
                          state.lastLedger.netCashflow >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }
                      >
                        {state.lastLedger.netCashflow >= 0 ? '+' : ''}
                        {state.lastLedger.netCashflow}g
                      </span>
                    </div>
                  </div>
                  {state.lastLedger.completedResearchName && (
                    <div className="text-emerald-300 pt-1">
                      Blueprint Unlocked: {state.lastLedger.completedResearchName}!
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => advanceDay()}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-sm cursor-pointer"
              >
                End Day {day} &amp; Settle Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: ARCANE GEMCUTTING & SOCKETING ALTAR */}
      {gemAltarOpen && <GemAltarModal onClose={() => setGemAltarOpen(false)} />}

      {/* IN-WORLD MODAL: BORIN'S JOINERY & WORKSHOP OUTFITTER [B] */}
      {furnitureShopOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-emerald-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Borin&apos;s Joinery &amp; Workshop Outfitter
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Buy 3D Display Shelves, Weapon Racks, Workstations &amp; Store Expansions · Gold:{' '}
                    <span className="font-mono text-amber-300 font-semibold">{gold}g</span>
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'display' as const, label: 'Display Shelves & Racks' },
                  { id: 'workstations' as const, label: 'Forging Workstations' },
                  {
                    id: 'expand' as const,
                    label: `Expand Store (Lv ${state.shopExpansionLevel}/2)`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setFurnitureShopTab(tab.id);
                      setFurnitureFeedback(null);
                    }}
                    className={`px-3 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
                      furnitureShopTab === tab.id
                        ? 'bg-emerald-500 text-[#0B0D11] font-semibold'
                        : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-stone-400">
                Placed Items: {state.shopFurniture.length} · Press [M] to move in 3D
              </span>
            </div>

            {furnitureFeedback && (
              <div className="mx-4 mt-3 rounded-lg border border-emerald-500/35 bg-[#102119] px-3 py-2 text-xs text-emerald-200 shrink-0">
                {furnitureFeedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              {furnitureShopTab !== 'expand' ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  {SHOP_FURNITURE_CATALOG.filter((c) =>
                    furnitureShopTab === 'display'
                      ? c.category === 'Display & Showcase'
                      : c.category === 'Workstations'
                  ).map((item) => {
                    const ownedCount = state.shopFurniture.filter((f) => f.catalogId === item.id).length;
                    return (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#F3EFE6]">{item.name}</span>
                            <span className="font-mono text-xs text-amber-300 font-semibold">
                              {item.costGold}g
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-emerald-300">
                            {item.slotCapacity > 0
                              ? `${item.slotCapacity} 3D Display Slot(s) · +${item.trafficBonusPct}% Traffic`
                              : 'Live 3D Workstation · Synced with Isometric Layout'}
                            {ownedCount > 0 ? ` · Owned: ${ownedCount}` : ''}
                          </div>
                          <p className="text-xs text-stone-300 leading-relaxed">{item.description}</p>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <button
                            onClick={() => {
                              const res = buyShopFurniture(item.id);
                              setFurnitureFeedback(res.message);
                            }}
                            disabled={gold < item.costGold}
                            className="w-full min-h-[36px] rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                          >
                            Buy &amp; Place in Shop ({item.costGold}g)
                          </button>
                          {item.stationType === 'gem_altar' && ownedCount > 0 && (
                            <button
                              onClick={() => {
                                setFurnitureShopOpen(false);
                                setGemAltarOpen(true);
                              }}
                              className="w-full min-h-[32px] rounded-md bg-fuchsia-500/20 border border-fuchsia-500/45 hover:bg-fuchsia-500/30 text-fuchsia-200 text-xs font-semibold cursor-pointer"
                            >
                              Open Placed Gem Altar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  {SHOP_EXPANSION_TIERS.map((tier) => {
                    const built = state.shopExpansionLevel >= tier.level;
                    const lockedPrev = tier.level === 2 && state.shopExpansionLevel < 1;
                    return (
                      <div
                        key={tier.level}
                        className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          built
                            ? 'border-emerald-500/45 bg-[#101F18]'
                            : 'border-slate-400/20 bg-[#181C24]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#0B0D11] text-amber-300">
                              Tier {tier.level}
                            </span>
                            <span className="text-sm font-bold text-[#F3EFE6]">{tier.name}</span>
                            <span className="text-[11px] font-mono text-sky-300">
                              {tier.dimensionsLabel}
                            </span>
                          </div>
                          <p className="text-xs text-stone-300">{tier.description}</p>
                          <div className="text-[11px] font-mono text-emerald-300">
                            Bonuses: +{tier.trafficBonusPct}% Shop Traffic · +{tier.researchBonus} Research Effort/Day
                          </div>
                        </div>

                        {built ? (
                          <span className="px-3 py-1.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold shrink-0 text-center">
                            Built &amp; Open
                          </span>
                        ) : (
                          <button
                            disabled={lockedPrev || gold < tier.costGold}
                            onClick={() => {
                              if (tier.level === 1 || tier.level === 2) {
                                const res = upgradeShopExpansion(tier.level);
                                setFurnitureFeedback(res.message);
                              }
                            }}
                            className="px-4 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            {lockedPrev ? 'Requires Tier 1' : `Construct Wing (${tier.costGold}g)`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: 3D SHELF / RACK / PEDESTAL GEAR SHOWCASE */}
      {activeShelf && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Package className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    {activeShelf.name} · 3D Item Showcase
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Assign crafted items from your Gear Vault to physically display them on this fixture (+6% Shop Traffic each).
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-4 space-y-4">
              {Array.from({ length: activeShelf.slotCapacity }, (_, slotIdx) => {
                const currentId = activeShelf.displayedGearIds[slotIdx] ?? '';
                const currentGear = currentId
                  ? vaultGear.find((g) => g.id === currentId) ?? null
                  : null;
                const availableGear = vaultGear.filter((g) => !g.assignedToWorkerId);

                return (
                  <div
                    key={slotIdx}
                    className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-amber-400">
                        Display Slot #{slotIdx + 1}
                      </span>
                      {currentGear && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setInspectedGearId(currentGear.id)}
                            className="px-2.5 py-1 rounded border border-sky-500/40 text-[11px] text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            onClick={() => assignShelfGear(activeShelf.id, slotIdx, null)}
                            className="px-2.5 py-1 rounded border border-rose-500/40 text-[11px] text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            Remove From Shelf
                          </button>
                        </div>
                      )}
                    </div>

                    {currentGear ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setInspectedGearId(currentGear.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedGearId(currentGear.id);
                          }
                        }}
                        className="flex items-center gap-3 rounded bg-[#0D1017] hover:bg-[#131823] p-2.5 cursor-pointer transition-colors"
                      >
                        <EquipmentSvg
                          typeId={currentGear.typeId}
                          blueprintId={currentGear.blueprintId}
                          name={currentGear.name}
                          silhouette={currentGear.silhouette}
                          tier={currentGear.tier}
                          slotColors={currentGear.slotColors}
                          slotMaterialIds={currentGear.slotMaterialIds}
                          qualityClass={currentGear.qualityClass}
                          socketedGems={currentGear.socketedGems}
                          className="w-11 h-11 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {currentGear.name}
                          </div>
                          <div className="text-[11px] text-stone-400 tabular-nums">
                            {currentGear.qualityClass} · {currentGear.primaryStatLabel}{' '}
                            {currentGear.power} · Value {currentGear.estimatedValue}g
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-stone-400">
                          Slot empty — pick an item below:
                        </span>
                        {heldGear && (
                          <button
                            onClick={() => assignShelfGear(activeShelf.id, slotIdx, heldGear.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Hand className="w-3 h-3" />
                            <span>Place Held ({heldGear.name})</span>
                          </button>
                        )}
                      </div>
                    )}

                    {availableGear.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {availableGear.slice(0, 10).map((g) => {
                          const isSelected = g.id === currentId;
                          return (
                            <button
                              key={g.id}
                              onClick={() => assignShelfGear(activeShelf.id, slotIdx, g.id)}
                              className={`px-2.5 py-1.5 rounded border text-[11px] cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                                  : 'border-slate-400/20 bg-[#12151C] text-stone-200 hover:border-amber-500/50'
                              }`}
                            >
                              {g.name} ({g.qualityClass})
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setActiveShelfId(null);
                          setForgeInitialTab('bench');
                          setForgeOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded bg-amber-500 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>Forge Gear to Display</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: CRIMSON BANNER GUILDHALL RECRUITMENT [H] */}
      {recruitShopOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-rose-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Users className="w-5 h-5 text-rose-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Crimson Banner Guildhall &amp; Employee Recruitment
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Recruit Blacksmiths, Merchants, Miners &amp; Hunters · Treasury: {gold}g · Payroll: -{dailyWageTotal}g/day
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {recruitFeedback && (
              <div className="mx-4 mt-3 rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200 shrink-0">
                {recruitFeedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-4 space-y-5">
              {/* Available Candidates */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400">
                    Guild Roster Candidates ({state.hireCandidates.length})
                  </h3>
                  <button
                    onClick={() => {
                      const ok = refreshHirePool(25);
                      setRecruitFeedback(
                        ok
                          ? 'Posted fresh Guildhall notices (-25g) and gathered new applicants.'
                          : 'Need 25g to refresh the Guild recruitment notice board.'
                      );
                    }}
                    disabled={gold < 25}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-md border border-amber-500/40 bg-[#181C24] hover:border-amber-400 disabled:opacity-40 text-xs text-amber-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Candidates (25g)</span>
                  </button>
                </div>

                {state.hireCandidates.length === 0 ? (
                  <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-4 text-xs text-stone-400">
                    All current applicants hired! Click &ldquo;Refresh Candidates (25g)&rdquo; to summon new recruits.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {state.hireCandidates.map((cand) => (
                      <div
                        key={cand.id}
                        className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <NpcPortraitSvg traits={cand.traits} className="w-14 h-14 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                              {cand.name}
                            </div>
                            <div className="text-[11px] font-mono text-amber-300 capitalize">
                              {cand.role} · Lv {cand.level} · {cand.dailyWage}g/day
                            </div>
                            <div className="text-[10px] text-stone-400 truncate">{cand.specialty}</div>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            if (gold < cand.hireCost) {
                              setRecruitFeedback(`Need ${cand.hireCost}g signing bonus to hire ${cand.name}.`);
                              return;
                            }
                            dispatch({ type: 'HIRE_WORKER', candidateId: cand.id });
                            setRecruitFeedback(`Recruited ${cand.name} (${cand.role}, Lv ${cand.level}) into your workshop!`);
                          }}
                          disabled={gold < cand.hireCost}
                          className="px-3 min-h-[36px] rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Hire ({cand.hireCost}g)
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Employed Crew */}
              <div className="space-y-2.5 pt-2 border-t border-slate-400/15">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                    Active Workshop Crew ({state.workers.length})
                  </h3>
                  <button
                    onClick={() => {
                      closeAllModalsAndRelock();
                      onNavigateView('npcs');
                    }}
                    className="text-xs text-amber-300 hover:underline cursor-pointer"
                  >
                    Open Full Expeditions &amp; Crew Manager →
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {state.workers.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <NpcPortraitSvg traits={w.traits} className="w-12 h-12 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {w.name}
                          </div>
                          <div className="text-[11px] font-mono text-stone-300 capitalize">
                            {w.role} · Lv {w.level} · Wage {w.dailyWage}g/d · Morale {w.morale}%
                          </div>
                          <div className="text-[10px] text-stone-400 truncate">{w.specialty}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          dispatch({ type: 'FIRE_WORKER', workerId: w.id });
                          setRecruitFeedback(`Dismissed ${w.name} from payroll.`);
                        }}
                        className="px-2.5 min-h-[32px] rounded border border-rose-500/35 text-[11px] text-rose-300 hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: WAYFARER'S 16-BIOME TRAVEL STORE [J] */}
      {biomeTravelOpen && (() => {
        const selectedBiome = getWorldBiomeById(selectedBiomeId);
        const filteredBiomes = WORLD_BIOMES.filter(
          (b) => biomeTierFilter === 'All' || b.tier === biomeTierFilter
        );
        const equippedWeapon = vaultGear.find((g) => g.id === state.playerLoadout.weaponId) ?? null;
        const equippedOffhand = vaultGear.find((g) => g.id === state.playerLoadout.offhandId) ?? null;
        const equippedArmor = vaultGear.find((g) => g.id === state.playerLoadout.armorId) ?? null;
        const equippedRing = vaultGear.find((g) => g.id === state.playerLoadout.ringId) ?? null;
        const equippedBracelet = vaultGear.find((g) => g.id === state.playerLoadout.braceletId) ?? null;
        const equippedNecklace = vaultGear.find((g) => g.id === state.playerLoadout.necklaceId) ?? null;
        const equippedPick =
          vaultGear.find(
            (g) =>
              g.typeId === 'pickaxes' &&
              (g.id === state.playerLoadout.weaponId || g.id === state.playerLoadout.offhandId)
          ) ??
          vaultGear
            .filter((g) => g.typeId === 'pickaxes')
            .sort((a, b) => (b.rpgStats.miningPower ?? b.power) - (a.rpgStats.miningPower ?? a.power))[0] ??
          null;
        const accessoryList = [equippedRing, equippedBracelet, equippedNecklace].filter(
          (g): g is VaultGearItem => g !== null && g.durability > 0
        );
        const accPct = aggregateAccessoryGemPctBonuses(accessoryList);
        const accPhysAttack = accessoryList.reduce(
          (sum, g) => sum + (g.rpgStats.attackPower ?? 0),
          0
        );
        const accMagAttack = accessoryList.reduce(
          (sum, g) => sum + (g.rpgStats.magicPower ?? 0) * 0.6,
          0
        );
        const accDefense = accessoryList.reduce((sum, g) => sum + (g.rpgStats.defense ?? 0), 0);
        const accArmorPen = accessoryList.reduce((sum, g) => sum + (g.rpgStats.armorPen ?? 0), 0);
        const accMining = accessoryList.reduce((sum, g) => sum + (g.rpgStats.miningPower ?? 0), 0);
        const accRare = accessoryList.reduce((sum, g) => sum + (g.rpgStats.rareDropChancePct ?? 0), 0);

        const rawPhysAttack =
          12 + (equippedWeapon?.rpgStats.attackPower ?? equippedWeapon?.power ?? 0) + accPhysAttack;
        const rawMagAttack =
          (equippedWeapon?.rpgStats.magicPower ?? 0) * 0.6 + accMagAttack;
        const playerAttack =
          rawPhysAttack * (1 + accPct.attackPower / 100) +
          rawMagAttack * (1 + accPct.magicPower / 100);
        const playerArmorPen =
          (equippedWeapon?.rpgStats.armorPen ?? 0) + accArmorPen + accPct.armorPen;
        const playerDefense =
          (8 +
            (equippedArmor?.rpgStats.defense ?? equippedArmor?.power ?? 0) +
            (equippedOffhand?.rpgStats.defense ?? 0) +
            accDefense) *
          (1 + accPct.defense / 100);
        const playerMining =
          (10 + (equippedPick?.rpgStats.miningPower ?? equippedPick?.power ?? 0) + accMining) *
          (1 + accPct.miningPower / 100);
        const playerRareBonus =
          (equippedWeapon?.rpgStats.rareDropChancePct ?? 0) +
          (equippedPick?.rpgStats.rareDropChancePct ?? 0) +
          accRare +
          accPct.rareDropChancePct +
          skillBonuses.rareDropChancePct;
        const { toolScore: soloToolScore, bestToolLabel: soloBestToolLabel } = computeToolQualityScore(
          [
            equippedPick,
            equippedWeapon,
            equippedOffhand,
            equippedArmor,
            ...accessoryList,
          ].map((g) =>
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
        );
        const soloPurityDist = computeGatheredPurityDistribution({
          guildLevel: guildProgress.level,
          toolScore: soloToolScore,
          rareBonusPct: playerRareBonus + skillBonuses.purityShiftBonus * 1.4,
          biomeTier: selectedBiome.tier,
        });

        const baseTravelFee = 14 + selectedBiome.requiredGuildLevel * 6;
        const hazardFee = packHazardSupplies ? selectedBiome.hazard.consumableCostGold : 0;
        const totalTravelCost = baseTravelFee + hazardFee;
        const guildLocked = guildProgress.level < selectedBiome.requiredGuildLevel;

        const unmetWarnings: string[] = [];
        if (playerAttack < selectedBiome.statThresholds.attackPower) {
          unmetWarnings.push(`Atk ${Math.round(playerAttack)}/${selectedBiome.statThresholds.attackPower}`);
        }
        if (playerDefense < selectedBiome.statThresholds.defense) {
          unmetWarnings.push(`Def ${Math.round(playerDefense)}/${selectedBiome.statThresholds.defense}`);
        }
        if (playerMining < selectedBiome.statThresholds.miningPower) {
          unmetWarnings.push(`Mining ${Math.round(playerMining)}/${selectedBiome.statThresholds.miningPower}`);
        }
        if (playerArmorPen < selectedBiome.statThresholds.armorPenetration) {
          unmetWarnings.push(`Pen ${Math.round(playerArmorPen)}/${selectedBiome.statThresholds.armorPenetration}`);
        }

        const handleLaunchBiomeTravel = () => {
          if (guildLocked) {
            setTravelFeedback(
              `Requires Guild Lv ${selectedBiome.requiredGuildLevel} (currently Lv ${guildProgress.level}). Earn Guild XP in earlier biomes or Squad Expeditions.`
            );
            return;
          }
          if (gold < totalTravelCost) {
            setTravelFeedback(`Need ${totalTravelCost}g for Wayfarer portal fare & supplies.`);
            return;
          }

          const encounterPool: BiomeEncounterNode[] =
            travelFocus === 'hunting'
              ? selectedBiome.huntingPool
              : travelFocus === 'mining'
              ? selectedBiome.miningPool
              : [...selectedBiome.huntingPool, ...selectedBiome.miningPool];

          const totalWeight = Math.max(
            1,
            encounterPool.reduce((s, e) => s + e.spawnWeightPercent, 0)
          );
          const cycles = 4;
          const lootMap = new Map<
            string,
            { materialId: string; name: string; qty: number; purity: MaterialPurityId }
          >();
          const gemLootMap = new Map<string, EnchantmentGemDropSummary>();
          let goldGained = Math.round(12 + selectedBiome.requiredGuildLevel * 4);
          let bossSlain = false;
          const hazardPenalty =
            !packHazardSupplies && selectedBiome.hazard.unmitigatedFailurePenaltyPct > 0;
          const powerRatio = Math.min(
            1.45,
            Math.max(
              0.55,
              ((playerAttack + playerMining) /
                Math.max(
                  20,
                  selectedBiome.statThresholds.attackPower + selectedBiome.statThresholds.miningPower
                )) *
                (hazardPenalty ? 0.78 : 1.0)
            )
          );

          for (let c = 0; c < cycles; c++) {
            let roll = Math.random() * totalWeight;
            let picked = encounterPool[0];
            for (let idx = 0; idx < encounterPool.length; idx++) {
              roll -= encounterPool[idx].spawnWeightPercent;
              if (roll <= 0) {
                picked = encounterPool[idx];
                break;
              }
            }
            if (picked.kind === 'boss') bossSlain = true;
            goldGained += Math.round(picked.level * (picked.kind === 'boss' ? 4.2 : 1.5) * powerRatio);

            for (const d of picked.drops) {
              const effChance = Math.min(98, (d.dropChancePercent + playerRareBonus * 0.5) * powerRatio);
              if (Math.random() * 100 <= effChance) {
                const rawQty =
                  d.minQty + Math.floor(Math.random() * Math.max(1, d.maxQty - d.minQty + 1));
                const qty = Math.max(1, Math.round(rawQty * (1 + skillBonuses.gatherYieldPct / 100)));
                const purity = rollGatheredMaterialPurity({
                  guildLevel: guildProgress.level,
                  toolScore: soloToolScore,
                  rareBonusPct: playerRareBonus + skillBonuses.purityShiftBonus * 1.4,
                  biomeTier: selectedBiome.tier,
                  isBoss: picked.kind === 'boss',
                });
                const lootKey = `${d.itemId}::${purity}`;
                const prev = lootMap.get(lootKey);
                if (prev) {
                  prev.qty += qty;
                } else {
                  lootMap.set(lootKey, {
                    materialId: d.itemId,
                    name: d.itemName,
                    qty,
                    purity,
                  });
                }
              }
            }

            if (picked.kind === 'mob' || picked.kind === 'boss') {
              const mobGems = rollMobGemDrops(
                picked.id,
                playerRareBonus,
                picked.kind === 'boss'
              );
              for (const mg of mobGems) {
                const gk = `${mg.gemId}::${mg.level}`;
                const prevG = gemLootMap.get(gk);
                if (prevG) {
                  prevG.qty += mg.qty;
                } else {
                  gemLootMap.set(gk, {
                    gemId: mg.gemId,
                    gemName: ENCHANTMENT_GEM_BY_ID[mg.gemId]?.name ?? mg.gemId,
                    level: mg.level,
                    qty: mg.qty,
                  });
                }
              }
            }
          }

          const loot = Array.from(lootMap.values());
          const gemsLooted = Array.from(gemLootMap.values());
          const fameGained =
            selectedBiome.tier === 'IV'
              ? 28
              : selectedBiome.tier === 'III'
              ? 18
              : selectedBiome.tier === 'II'
              ? 11
              : 6;
          const guildXpGained = Math.round(
            (32 + selectedBiome.requiredGuildLevel * 12) * (bossSlain ? 1.35 : 1.0)
          );
          const durabilityLost = Math.max(
            1,
            Math.round(
              (3 + selectedBiome.requiredGuildLevel * 0.25) *
                (packHazardSupplies ? 1 : selectedBiome.hazard.durabilityWearMult ?? 1.35) *
                Math.max(0.4, 1 - skillBonuses.gearDurabilityPreservationPct / 100)
            )
          );
          const summary = `Raided ${selectedBiome.name} (${cycles} encounters${
            bossSlain ? ', Boss encountered!' : ''
          }) and hauled ${loot.reduce((s, l) => s + l.qty, 0)} materials${
            gemsLooted.length > 0
              ? ` + ${gemsLooted.reduce((s, g) => s + g.qty, 0)} Rare Gem(s)`
              : ''
          } + ${goldGained}g.`;

          dispatch({
            type: 'COMPLETE_BIOME_RUN',
            biomeId: selectedBiome.id,
            victory: true,
            goldCost: totalTravelCost,
            goldReward: goldGained,
            fameReward: fameGained,
            guildXpGain: guildXpGained,
            lootMaterials: loot.map((l) => ({
              materialId: l.materialId,
              qty: l.qty,
              purity: l.purity,
            })),
            lootGems: gemsLooted.map((g) => ({
              gemId: g.gemId,
              level: g.level,
              qty: g.qty,
            })),
            durabilityLoss: durabilityLost,
          });
          setLastTravelHaul({
            biomeName: selectedBiome.name,
            goldGained,
            fameGained,
            guildXpGained,
            travelCost: totalTravelCost,
            durabilityLost,
            summary,
            loot,
            gems: gemsLooted,
          });
          setTravelFeedback(summary);
        };

        return (
          <div className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4">
            <div className="w-full max-w-5xl max-h-[92dvh] rounded-xl border border-sky-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Compass className="w-5 h-5 text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                      Wayfarer&apos;s Biome Travel Store · 16 Realms
                    </h2>
                    <p className="text-[11px] text-stone-400 truncate">
                      Guild Lv {guildProgress.level} ({guildProgress.rankTitle}) · Treasury{' '}
                      <span className="font-mono text-amber-300">{gold}g</span> · Loadout: Atk{' '}
                      {Math.round(playerAttack)} · Def {Math.round(playerDefense)} · Mining{' '}
                      {Math.round(playerMining)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeAllModalsAndRelock}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-2 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'I', 'II', 'III', 'IV'] as const).map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setBiomeTierFilter(tier)}
                      className={`px-3 min-h-[32px] rounded-md text-xs font-medium cursor-pointer ${
                        biomeTierFilter === tier
                          ? 'bg-sky-500 text-[#0B0D11] font-semibold'
                          : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                      }`}
                    >
                      {tier === 'All' ? 'All 16 Biomes' : `Tier ${tier}`}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    closeAllModalsAndRelock();
                    onNavigateView('npcs');
                  }}
                  className="text-xs text-amber-300 hover:underline cursor-pointer"
                >
                  Open Squad Expeditions Manager →
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4 grid lg:grid-cols-[290px_1fr] gap-4">
                {/* Biome Directory List */}
                <div className="space-y-2 max-h-[60vh] lg:max-h-none overflow-y-auto overscroll-contain [transform:translateZ(0)] pr-1">
                  {filteredBiomes.map((b) => {
                    const isSelected = b.id === selectedBiome.id;
                    const locked = guildProgress.level < b.requiredGuildLevel;
                    return (
                      <button
                        key={b.id}
                        onClick={() => {
                          setSelectedBiomeId(b.id);
                          setTravelFeedback(null);
                        }}
                        className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-sky-400 bg-[#152030]'
                            : 'border-slate-400/15 bg-[#181C24] hover:border-sky-500/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <BiomeIconSvg biomeId={b.id} tier={b.tier} className="w-8 h-8" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                                {b.name}
                              </span>
                              <span
                                className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                                  locked
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                Lv {b.requiredGuildLevel}
                              </span>
                            </div>
                            <div className="text-[10px] text-stone-400 mt-0.5 flex items-center justify-between gap-1">
                              <span className="truncate">
                                Tier {b.tier} · {b.tierName}
                              </span>
                              <span className="text-amber-300/90 font-mono truncate">
                                {b.hazard.name}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Biome Travel Prep & Drop Tables */}
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <BiomeIconSvg
                          biomeId={selectedBiome.id}
                          tier={selectedBiome.tier}
                          className="w-11 h-11 mt-0.5"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
                            Tier {selectedBiome.tier} · {selectedBiome.tierName} ·{' '}
                            {selectedBiome.recommendedGearLabel}
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                            {selectedBiome.name}
                          </h3>
                          <p className="text-xs text-stone-300 mt-0.5">{selectedBiome.flavorNote}</p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md font-mono text-xs border ${
                          guildLocked
                            ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                            : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {guildLocked
                          ? `Requires Guild Lv ${selectedBiome.requiredGuildLevel}`
                          : `Unlocked (Guild Lv ${guildProgress.level})`}
                      </span>
                    </div>

                    {/* Stat Gate Comparison & Hazard Prep */}
                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-lg bg-[#0D1017] border border-slate-400/15 p-3 space-y-1.5">
                        <div className="font-mono text-[10px] uppercase text-amber-400">
                          Biome Gear Benchmarks
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                          <span
                            className={
                              playerAttack >= selectedBiome.statThresholds.attackPower
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            Atk: {Math.round(playerAttack)}/{selectedBiome.statThresholds.attackPower}
                          </span>
                          <span
                            className={
                              playerMining >= selectedBiome.statThresholds.miningPower
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            Mine: {Math.round(playerMining)}/{selectedBiome.statThresholds.miningPower}
                          </span>
                          <span
                            className={
                              playerDefense >= selectedBiome.statThresholds.defense
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            Def: {Math.round(playerDefense)}/{selectedBiome.statThresholds.defense}
                          </span>
                          <span
                            className={
                              playerArmorPen >= selectedBiome.statThresholds.armorPenetration
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            Pen: {Math.round(playerArmorPen)}/{selectedBiome.statThresholds.armorPenetration}
                          </span>
                        </div>
                        {unmetWarnings.length > 0 && (
                          <div className="text-[10px] text-amber-300">
                            Below target ({unmetWarnings.join(' · ')}) — reduced loot yield.
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg bg-[#0D1017] border border-slate-400/15 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase text-rose-300">
                            Hazard: {selectedBiome.hazard.name}
                          </span>
                          <button
                            onClick={() => setPackHazardSupplies((prev) => !prev)}
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                              packHazardSupplies
                                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                                : 'border-slate-400/25 bg-[#181C24] text-stone-300'
                            }`}
                          >
                            {packHazardSupplies
                              ? `Counter Packed (+${selectedBiome.hazard.consumableCostGold}g)`
                              : `Skip Counter (+0g)`}
                          </button>
                        </div>
                        <p className="text-[11px] text-stone-400 leading-snug">
                          {selectedBiome.hazard.description}
                        </p>
                      </div>
                    </div>

                    {/* Guild + Tools -> Material Quality Harvest Forecast */}
                    <div className="rounded-lg bg-[#0D1017] border border-emerald-500/25 p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                          Harvest Material Quality (Guild Lv {guildProgress.level} · Tools {soloToolScore}/100)
                        </span>
                        <span className="text-[10px] font-mono text-stone-400 truncate">
                          Best Tool: {soloBestToolLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {ALL_PURITY_IDS.map((pId) => {
                          const spec = PURITY_GRADE_SPECS[pId];
                          const pct = soloPurityDist.probabilities[pId];
                          return (
                            <div
                              key={pId}
                              className={`rounded border px-2 py-1 text-center font-mono ${spec.badgeClass}`}
                            >
                              <div className="text-[9px] truncate">{spec.shortLabel}</div>
                              <div className="text-[11px] font-bold">{pct}%</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Focus + Launch Action */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {[
                          { id: 'combined' as const, label: 'Balanced Raid', icon: Compass },
                          { id: 'hunting' as const, label: 'Hunting Focus', icon: Swords },
                          { id: 'mining' as const, label: 'Mining Focus', icon: Pickaxe },
                        ].map((f) => {
                          const FIcon = f.icon;
                          const active = travelFocus === f.id;
                          return (
                            <button
                              key={f.id}
                              onClick={() => setTravelFocus(f.id)}
                              className={`inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-md text-xs cursor-pointer ${
                                active
                                  ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                                  : 'bg-[#0D1017] text-stone-300 hover:text-stone-100'
                              }`}
                            >
                              <FIcon className="w-3.5 h-3.5" />
                              <span>{f.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        onClick={handleLaunchBiomeTravel}
                        disabled={guildLocked || gold < totalTravelCost}
                        className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[#0B0D11] text-xs font-bold cursor-pointer"
                      >
                        <Shield className="w-4 h-4" />
                        <span>Travel &amp; Raid Biome ({totalTravelCost}g)</span>
                      </button>
                    </div>
                  </div>

                  {travelFeedback && (
                    <div className="rounded-lg border border-emerald-500/35 bg-[#102119] p-3 space-y-2 text-xs text-emerald-200">
                      <div className="font-semibold">{travelFeedback}</div>
                      {lastTravelHaul && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-amber-300">
                            +{lastTravelHaul.goldGained}g · +{lastTravelHaul.fameGained} Fame · +
                            {lastTravelHaul.guildXpGained} Guild XP · -{lastTravelHaul.durabilityLost} Dur
                          </span>
                          {lastTravelHaul.loot.map((l) => {
                            const matSpec = MATERIALS.find((m) => m.id === l.materialId);
                            const pSpec = PURITY_GRADE_SPECS[l.purity];
                            return (
                              <span
                                key={`${l.materialId}::${l.purity}`}
                                className="inline-flex items-center gap-1.5 rounded bg-[#0B0D11] px-2 py-1 border border-slate-400/20 text-[11px]"
                              >
                                {matSpec && (
                                  <MaterialIconSvg
                                    material={matSpec}
                                    className="w-4 h-4 shrink-0"
                                  />
                                )}
                                <span className="text-[#F3EFE6]">
                                  {l.qty}× {l.name}
                                </span>
                                <span className={`px-1 py-0.2 rounded border text-[9px] font-mono ${pSpec.badgeClass}`}>
                                  {pSpec.shortLabel}
                                </span>
                              </span>
                            );
                          })}
                          {lastTravelHaul.gems &&
                            lastTravelHaul.gems.map((g) => (
                              <span
                                key={`${g.gemId}::${g.level}`}
                                className="inline-flex items-center gap-1.5 rounded bg-[#191224] px-2 py-1 border border-fuchsia-400/45 text-[11px]"
                              >
                                <GemIconSvg gemId={g.gemId} level={g.level} className="w-4 h-4" />
                                <span className="text-fuchsia-200 font-semibold">
                                  {g.qty}× {g.gemName} (Lv {GEM_LEVEL_ROMAN[g.level]})
                                </span>
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mobs/Bosses & Mining Veins with Custom Procedural Icons */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-rose-300">
                        <Swords className="w-3.5 h-3.5" />
                        <span>Hunting Mobs &amp; Bosses</span>
                      </div>
                      <div className="space-y-2">
                        {selectedBiome.huntingPool.map((node) => {
                          const linkedGems = MOB_GEM_DROPS[node.id] ?? [];
                          return (
                            <div
                              key={node.id}
                              className="rounded-lg bg-[#0D1017] p-2.5 flex items-start gap-2.5"
                            >
                              <EncounterIconSvg
                                name={node.name}
                                kind={node.kind === 'boss' ? 'boss' : 'mob'}
                                tier={selectedBiome.tier}
                                rarity={node.rarity}
                                className="w-11 h-11 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                                    {node.name}
                                  </span>
                                  <span className="font-mono text-[10px] text-amber-300 shrink-0">
                                    Lv {node.level} · {node.spawnWeightPercent}%
                                  </span>
                                </div>
                                <div className="text-[10px] text-stone-400 mt-1 space-y-0.5">
                                  {node.drops.map((d) => (
                                    <div key={d.itemId} className="flex justify-between gap-2">
                                      <span className="truncate">{d.itemName}</span>
                                      <span className="font-mono text-emerald-300 shrink-0">
                                        {d.dropChancePercent}% ({d.minQty}-{d.maxQty})
                                      </span>
                                    </div>
                                  ))}
                                  {linkedGems.map((lg) => {
                                    const gSpec = ENCHANTMENT_GEM_BY_ID[lg.gemId];
                                    if (!gSpec) return null;
                                    return (
                                      <div
                                        key={lg.gemId}
                                        className="flex justify-between gap-2 text-fuchsia-300"
                                        title={formatGemBonus(lg.gemId, 1)}
                                      >
                                        <span className="truncate">
                                          ★ {gSpec.name} ({gSpec.statLabel})
                                        </span>
                                        <span className="font-mono shrink-0">
                                          {lg.dropChancePct}% Rare
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-300">
                        <Pickaxe className="w-3.5 h-3.5" />
                        <span>Mining Veins &amp; Deposits</span>
                      </div>
                      <div className="space-y-2">
                        {selectedBiome.miningPool.map((node) => {
                          const isHarvest =
                            node.id.includes('wood') ||
                            node.id.includes('bark') ||
                            node.id.includes('spore') ||
                            node.id.includes('herb') ||
                            node.id.includes('timber');
                          return (
                            <div
                              key={node.id}
                              className="rounded-lg bg-[#0D1017] p-2.5 flex items-start gap-2.5"
                            >
                              <EncounterIconSvg
                                name={node.name}
                                kind={isHarvest ? 'harvest_node' : 'ore_vein'}
                                tier={selectedBiome.tier}
                                rarity={node.rarity}
                                className="w-11 h-11 shrink-0"
                              />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                                  {node.name}
                                </span>
                                <span className="font-mono text-[10px] text-sky-300 shrink-0">
                                  Hardness {node.level} · {node.spawnWeightPercent}%
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-400 mt-1 space-y-0.5">
                                {node.drops.map((d) => (
                                  <div key={d.itemId} className="flex justify-between gap-2">
                                    <span className="truncate">{d.itemName}</span>
                                    <span className="font-mono text-emerald-300 shrink-0">
                                      {d.dropChancePercent}% ({d.minQty}-{d.maxQty})
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* IN-WORLD MODAL: COLLECT FINISHED FORGED ITEM (SHELF OR STORAGE) */}
      {pickupModalOpen && state.completedForgePickup && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] rounded-xl border border-emerald-500/40 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Collect Finished Forged Item
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Choose a display shelf slot inside your shop or send directly to Gear Vault storage.
                  </p>
                </div>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
                aria-label="Close Finished Item Pickup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto overscroll-contain [transform:translateZ(0)] space-y-4">
              {(() => {
                const finishedItem = state.completedForgePickup.vaultItem;
                const displayFixtures = state.shopFurniture.filter((f) => f.slotCapacity > 0);
                return (
                  <>
                    <div className="rounded-xl border border-amber-500/30 bg-[#181C24] p-3.5 flex flex-wrap items-center gap-3.5">
                      <EquipmentSvg
                        typeId={finishedItem.typeId}
                        silhouette={finishedItem.silhouette}
                        slotColors={finishedItem.slotColors}
                        slotMaterialIds={finishedItem.slotMaterialIds}
                        qualityClass={finishedItem.qualityClass}
                        className="w-16 h-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-[#F3EFE6]">
                            {finishedItem.name}
                          </span>
                          <span className="text-xs font-mono text-amber-300">
                            {finishedItem.qualityClass}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-stone-300 tabular-nums">
                          {finishedItem.primaryStatLabel} {finishedItem.power} · Weight{' '}
                          {finishedItem.weightKg}kg · Durability {finishedItem.durability}/
                          {finishedItem.maxDurability} · Est. {finishedItem.estimatedValue}g
                        </div>
                        {finishedItem.emergedTraits.length > 0 && (
                          <div className="text-[11px] text-emerald-300">
                            Traits: {finishedItem.emergedTraits.join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>

                    {pickupFeedback && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        {pickupFeedback}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          collectForgedItem('hand');
                          setPickupModalOpen(false);
                          relockRef.current?.();
                        }}
                        className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Hand className="w-4 h-4" />
                        <span>Grab in Hand</span>
                      </button>
                      <button
                        onClick={() => {
                          collectForgedItem('storage');
                          setPickupModalOpen(false);
                          relockRef.current?.();
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-slate-400/30 bg-[#181C24] hover:border-amber-500/50 text-stone-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Package className="w-4 h-4" />
                        <span>Put in Storage (Vault)</span>
                      </button>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-400/15">
                      <div className="flex items-center justify-between text-xs font-semibold text-stone-200">
                        <span>Or Place Directly on a Shop Display Shelf</span>
                        <span className="font-mono text-[11px] text-stone-400">
                          {displayFixtures.length} Fixture{displayFixtures.length === 1 ? '' : 's'}
                        </span>
                      </div>

                      {displayFixtures.length > 0 ? (
                        <div className="space-y-2">
                          {displayFixtures.map((fixture) => {
                            const catalog = SHOP_FURNITURE_CATALOG.find(
                              (c) => c.kind === fixture.kind
                            );
                            return (
                              <div
                                key={fixture.id}
                                className="rounded-lg border border-slate-400/20 bg-[#181C24] p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#F3EFE6]">
                                    {catalog?.name ?? fixture.kind}
                                  </span>
                                  <span className="font-mono text-[11px] text-amber-300">
                                    {fixture.slotCapacity} Slot{fixture.slotCapacity === 1 ? '' : 's'}
                                  </span>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-1.5">
                                  {Array.from({ length: fixture.slotCapacity }).map((_, slotIdx) => {
                                    const occupiedId = fixture.displayedGearIds[slotIdx];
                                    const occupiedGear = occupiedId
                                      ? vaultGear.find((g) => g.id === occupiedId) ?? null
                                      : null;
                                    return (
                                      <button
                                        key={slotIdx}
                                        onClick={() => {
                                          const res = collectForgedItem('shelf', fixture.id, slotIdx);
                                          if (res.ok) {
                                            setPickupModalOpen(false);
                                            relockRef.current?.();
                                          } else {
                                            setPickupFeedback(res.message);
                                          }
                                        }}
                                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-400 text-left flex items-center justify-between gap-2 text-xs cursor-pointer"
                                      >
                                        <div className="min-w-0">
                                          <div className="font-semibold text-amber-300">
                                            Place in Slot {slotIdx + 1}
                                          </div>
                                          <div className="text-[10px] text-stone-400 truncate">
                                            {occupiedGear
                                              ? `Replaces ${occupiedGear.name} (to Vault)`
                                              : 'Empty display slot'}
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                                          Place
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
                          <span>No display shelves installed in your shop yet.</span>
                          <button
                            onClick={() => {
                              setPickupModalOpen(false);
                              setFurnitureShopTab('display');
                              setFurnitureShopOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-[#12151C] border border-amber-500/40 text-amber-300 hover:text-amber-200 cursor-pointer"
                          >
                            Buy Display Shelf
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: STONE HEARTH & MASTER ANVIL (FORGE BENCH & CRUCIBLE) */}
      {forgeOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4"
        >
          <div className="w-full max-w-6xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#0B0D11] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-2.5 border-b border-slate-400/15 bg-[#12151C] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-display text-sm sm:text-base font-bold text-[#F3EFE6] truncate">
                  Stone Hearth &amp; Master Anvil
                </span>
              </div>
              <button
                onClick={closeAllModalsAndRelock}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
                aria-label="Close Forge Window"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-5">
              <ForgeSandboxView
                initialTab={forgeInitialTab}
                onRequestClose={handleRequestCloseForge}
              />
            </div>
          </div>
        </div>
      )}
      {/* IN-WORLD MODAL: OVERGEARED EQUIPMENT INSPECTION CARD */}
      {inspectedGear && (() => {
        const marketMult = activeMarketEventSpec.sellTypeMultipliers[inspectedGear.typeId] ?? 1.0;
        const guildBonus = 1 + guildTaxDiscountPct / 200;
        const auctionSkillMult = 1 + skillBonuses.auctionValuePct / 100;
        const auctionEst = Math.round(
          inspectedGear.estimatedValue *
            (inspectedGear.qualityClass === 'Mysterious'
              ? 4.0
              : inspectedGear.qualityClass === 'Legendary'
              ? 2.85
              : inspectedGear.qualityClass === 'Unique'
              ? 2.1
              : 1.55) *
            (1 + synergies.shopTrafficPct / 150) *
            marketMult *
            guildBonus *
            auctionSkillMult
        );

        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setInspectedGearId(null)}
            className="absolute inset-0 z-40 bg-[#0B0D11]/95 flex items-center justify-center p-2 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain [transform:translateZ(0)] rounded-xl shadow-2xl"
            >
              <OvergearedItemCard
                item={inspectedGear}
                isHeld={state.heldGearId === inspectedGear.id}
                workers={state.workers}
                auctionEstimate={auctionEst}
                onClose={() => setInspectedGearId(null)}
                onHoldInHand={(item) => {
                  if (state.heldGearId === item.id) {
                    setHeldGear(null);
                    setStoreFeedback(`Put ${item.name} away into Gear Vault.`);
                  } else {
                    setHeldGear(item.id);
                    closeAllModalsAndRelock();
                  }
                }}
                onPlaceOnStand={handlePlaceGearOnStand}
                onEquipWorker={handleEquipGearToWorker}
                onRepair={(item) => {
                  const ok = repairVaultGear(item.id);
                  setStoreFeedback(
                    ok ? `Repaired ${item.name} to full durability.` : 'Not enough gold to repair.'
                  );
                }}
                onAuction={(item) => {
                  handleSendToGrandAuction(item);
                  setInspectedGearId(null);
                }}
              />
            </div>
          </div>
        );
      })()}
    </div>
  );
}
