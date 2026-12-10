import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PurchasedGearItem } from '../App';
import {
  FirstPersonShop3D,
  type RenderPerfStats,
  type ShopInteractableId,
  type ShopInteractableInfo,
} from '../components/FirstPersonShop3D';
import { useGameState, type VaultGearItem } from '../context/GameStateContext';
import { useGlobalSettings } from '../context/SettingsContext';
import type { GeneratedNpc } from '../data/npcParts';
import type { CoreStationId } from '../data/shopFurnitureCatalog';
import type { Blueprint, EquipmentTypeId } from '../types/wiki';
import type { ShopMaterialPurityId } from '../utils/materialPurity';
import { BiomeTravelModal } from './shop/BiomeTravelModal';
import { CustomerHaggleModal } from './shop/CustomerHaggleModal';
import { FurnitureCatalogModal } from './shop/FurnitureCatalogModal';
import { MerchantStoreModal } from './shop/MerchantStoreModal';
import { ShopHudOverlay } from './shop/ShopHudOverlay';
import { ShopUtilityModals } from './shop/ShopUtilityModals';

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
    guildTaxDiscountPct,
    dispatch,
    setTimeSpeed,
    sellVaultGear,
    moveShopObject,
    assignShelfGear,
    collectForgedItem,
    setHeldGear,
  } = useGameState();
  const { settings } = useGlobalSettings();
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
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterFeedback, setCounterFeedback] = useState<string | null>(null);
  const [researchModalOpen, setResearchModalOpen] = useState(false);
  const [researchFocusTypeId, setResearchFocusTypeId] = useState<EquipmentTypeId>('longswords');
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);

  // Outside Town Store & Storage Chest
  const [outsideStoreOpen, setOutsideStoreOpen] = useState(false);
  const [storeTab, setStoreTab] = useState<'materials' | 'gear' | 'satchel'>('materials');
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
  const [travelFeedback, setTravelFeedback] = useState<string | null>(null);

  const activeCustomer = state.activeCustomer;

  const activeShelf = useMemo(
    () => (activeShelfId ? state.shopFurniture.find((f) => f.id === activeShelfId) ?? null : null),
    [activeShelfId, state.shopFurniture]
  );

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

  const totalOwnedMaterialCount = useMemo(
    () => Object.values(ownedMaterials).reduce((sum, n) => sum + n, 0),
    [ownedMaterials]
  );

  const closeAllModalsAndRelock = useCallback(() => {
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
  }, []);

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

  const liveTownNpc = useMemo(() => {
    if (!activeTownNpc) return null;
    return state.townNpcs.find((n) => n.id === activeTownNpc.id) ?? activeTownNpc;
  }, [activeTownNpc, state.townNpcs]);

  // Touch Virtual Joystick Handlers
  const maxStickRadius = 30;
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

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    stickOriginRef.current = { x: cx, y: cy, pointerId: e.pointerId };
    updateStick(e.clientX, e.clientY, cx, cy);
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

      <ShopHudOverlay
        gold={gold}
        fame={fame}
        day={day}
        totalOwnedMaterialCount={totalOwnedMaterialCount}
        anyModalOpen={anyModalOpen}
        hoveredInfo={hoveredInfo}
        heldGear={heldGear}
        moveMode={moveMode}
        selectedMoveTarget={selectedMoveTarget}
        hasFurnaceStatus={hasFurnaceStatus}
        settingsOpen={settingsOpen}
        telemetryOpen={telemetryOpen}
        perfStats={perfStats}
        liveFps={liveFps}
        showTouchPad={showTouchPad}
        sprintLocked={sprintLocked}
        pointerLockWanted={pointerLockWanted}
        pointerLocked={pointerLocked}
        knobOffset={knobOffset}
        relockRef={relockRef}
        jumpRequestRef={jumpRequestRef}
        furnaceOverlayRef={furnaceOverlayRef}
        furnaceFallbackRef={furnaceFallbackRef}
        setCounterOpen={setCounterOpen}
        setLedgerOpen={setLedgerOpen}
        setStoreTab={setStoreTab}
        setOutsideStoreOpen={setOutsideStoreOpen}
        setResearchFocusTypeId={setResearchFocusTypeId}
        setResearchModalOpen={setResearchModalOpen}
        setSkillTreeOpen={setSkillTreeOpen}
        setMoveMode={setMoveMode}
        setSelectedMoveTarget={setSelectedMoveTarget}
        setFurnitureFeedback={setFurnitureFeedback}
        setFurnitureShopOpen={setFurnitureShopOpen}
        setRecruitFeedback={setRecruitFeedback}
        setRecruitShopOpen={setRecruitShopOpen}
        setTravelFeedback={setTravelFeedback}
        setBiomeTravelOpen={setBiomeTravelOpen}
        setTelemetryOpen={setTelemetryOpen}
        setDictionaryOpen={setDictionaryOpen}
        setSettingsOpen={setSettingsOpen}
        setShowTouchPad={setShowTouchPad}
        setPointerLockWanted={setPointerLockWanted}
        setSprintLocked={setSprintLocked}
        setResetNonce={setResetNonce}
        setPickupFeedback={setPickupFeedback}
        setPickupModalOpen={setPickupModalOpen}
        setForgeInitialTab={setForgeInitialTab}
        setForgeOpen={setForgeOpen}
        setInspectedGearId={setInspectedGearId}
        handleRotateMoveTarget={handleRotateMoveTarget}
        handleHoldStandGear={handleHoldStandGear}
        handleStationInteract={handleStationInteract}
        closeAllModalsAndRelock={closeAllModalsAndRelock}
        handleStickDown={handleStickDown}
        handleStickMove={handleStickMove}
        handleStickUp={handleStickUp}
      />

      {outsideStoreOpen && (
        <MerchantStoreModal
          gold={gold}
          day={day}
          ownedMaterials={ownedMaterials}
          totalOwnedMaterialCount={totalOwnedMaterialCount}
          heldGear={heldGear}
          storeTab={storeTab}
          setStoreTab={setStoreTab}
          storeFeedback={storeFeedback}
          setStoreFeedback={setStoreFeedback}
          setInspectedGearId={setInspectedGearId}
          onBuyMaterial={onBuyMaterial}
          onBuyGear={onBuyGear}
          onSendToGrandAuction={handleSendToGrandAuction}
          onNavigateSandbox={() => {
            closeAllModalsAndRelock();
            onNavigateView('sandbox');
          }}
          onClose={closeAllModalsAndRelock}
        />
      )}

      <CustomerHaggleModal
        gold={gold}
        day={day}
        heldGear={heldGear}
        liveTownNpc={liveTownNpc}
        townFeedback={townFeedback}
        setTownFeedback={setTownFeedback}
        counterOpen={counterOpen}
        counterFeedback={counterFeedback}
        setCounterFeedback={setCounterFeedback}
        setCounterOpen={setCounterOpen}
        setResearchFocusTypeId={setResearchFocusTypeId}
        setResearchModalOpen={setResearchModalOpen}
        onSendToForge={onSendToForge}
        onNavigateNpcs={() => {
          closeAllModalsAndRelock();
          onNavigateView('npcs');
        }}
        onClose={closeAllModalsAndRelock}
      />

      <FurnitureCatalogModal
        gold={gold}
        heldGear={heldGear}
        furnitureShopOpen={furnitureShopOpen}
        furnitureShopTab={furnitureShopTab}
        furnitureFeedback={furnitureFeedback}
        activeShelf={activeShelf}
        setFurnitureShopOpen={setFurnitureShopOpen}
        setFurnitureShopTab={setFurnitureShopTab}
        setFurnitureFeedback={setFurnitureFeedback}
        setGemAltarOpen={setGemAltarOpen}
        setActiveShelfId={setActiveShelfId}
        setInspectedGearId={setInspectedGearId}
        setForgeInitialTab={setForgeInitialTab}
        setForgeOpen={setForgeOpen}
        onClose={closeAllModalsAndRelock}
      />

      {biomeTravelOpen && (
        <BiomeTravelModal
          gold={gold}
          travelFeedback={travelFeedback}
          setTravelFeedback={setTravelFeedback}
          onNavigateNpcs={() => {
            closeAllModalsAndRelock();
            onNavigateView('npcs');
          }}
          onClose={closeAllModalsAndRelock}
        />
      )}

      <ShopUtilityModals
        gold={gold}
        day={day}
        researchModalOpen={researchModalOpen}
        researchFocusTypeId={researchFocusTypeId}
        skillTreeOpen={skillTreeOpen}
        dictionaryOpen={dictionaryOpen}
        ledgerOpen={ledgerOpen}
        gemAltarOpen={gemAltarOpen}
        setGemAltarOpen={setGemAltarOpen}
        recruitShopOpen={recruitShopOpen}
        recruitFeedback={recruitFeedback}
        setRecruitFeedback={setRecruitFeedback}
        pickupModalOpen={pickupModalOpen}
        setPickupModalOpen={setPickupModalOpen}
        pickupFeedback={pickupFeedback}
        setPickupFeedback={setPickupFeedback}
        forgeOpen={forgeOpen}
        forgeInitialTab={forgeInitialTab}
        inspectedGear={inspectedGear}
        setInspectedGearId={setInspectedGearId}
        setStoreFeedback={setStoreFeedback}
        setFurnitureShopTab={setFurnitureShopTab}
        setFurnitureShopOpen={setFurnitureShopOpen}
        relockRef={relockRef}
        onSendToForge={onSendToForge}
        onNavigateView={(target) => onNavigateView(target)}
        onRequestCloseForge={handleRequestCloseForge}
        onPlaceGearOnStand={handlePlaceGearOnStand}
        onEquipGearToWorker={handleEquipGearToWorker}
        onSendToGrandAuction={handleSendToGrandAuction}
        onClose={closeAllModalsAndRelock}
      />
    </div>
  );
}
