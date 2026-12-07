import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Backpack,
  CalendarClock,
  CheckCircle2,
  Coins,
  Crown,
  Gamepad2,
  Gavel,
  Gift,
  Handshake,
  Layers,
  MessageSquare,
  MousePointerClick,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Store,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { PurchasedGearItem } from '../App';
import { DictionaryIcon } from '../components/DictionaryIcon';
import { EquipmentSvg } from '../components/EquipmentSvg';
import {
  FirstPersonShop3D,
  type ShopInteractableId,
  type ShopInteractableInfo,
} from '../components/FirstPersonShop3D';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { NpcPortraitSvg } from '../components/NpcPortraitSvg';
import { useGameState, type VaultGearItem } from '../context/GameStateContext';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { GAME_DICTIONARY, type DictionaryCategory } from '../data/dictionary';
import { EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { generateRandomNpc, getRelationshipTierLabel, type GeneratedNpc } from '../data/npcParts';
import type { EquipmentSet, QualityClassId } from '../types/wiki';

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
  onBuyMaterial: (materialId: string, qty: number, totalCost: number) => boolean;
  onBuyGear: (item: Omit<PurchasedGearItem, 'boughtDay'>) => boolean;
  onAdjustStats: (deltaGold: number, deltaFame: number, advanceDay?: boolean) => void;
  onNavigateView: (target: ShopRouteTarget) => void;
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

const VISITOR_REQUESTS = [
  { item: 'High-Carbon Longsword', typeHint: 'longswords', baseOffer: 145, note: 'Wants reliable edge sharpness for Frostpeak patrols.' },
  { item: 'Embersteel Spear', typeHint: 'spears', baseOffer: 265, note: 'Seeking fire affinity and balanced reach for Cinder Rift.' },
  { item: 'Astrolabe Arcane Orb', typeHint: 'orbs', baseOffer: 340, note: 'Requests low instability and resonant sapphire/quartz weave.' },
  { item: 'Ironbark Kite Shield', typeHint: 'shields', baseOffer: 175, note: 'Needs splinter-proof poise for front-line vanguard duty.' },
  { item: 'Mithril Shadow Dagger', typeHint: 'daggers', baseOffer: 310, note: 'Demands featherweight craft under 0.9 kg for silent strikes.' },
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
  onAdjustStats,
  onNavigateView,
}: FirstPersonShopViewProps) {
  const {
    state,
    synergies,
    activeMarketEventSpec,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    guildTaxDiscountPct,
    dispatch,
    advanceDay,
    buyMaterial,
    sellMaterial,
    sellVaultGear,
    repairVaultGear,
    setTextureQuality,
  } = useGameState();
  const vaultGear = state.gearVault;
  const textureQuality = state.textureQuality;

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

  // Camera sensitivity & Invert Y (persisted)
  const [lookSensitivity, setLookSensitivity] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ember_anvil_look_sens_v1');
      if (saved) {
        const val = Number(saved);
        if (Number.isFinite(val) && val >= 0.4 && val <= 2.5) return val;
      }
    } catch {
      // ignore storage errors
    }
    return 1.0;
  });
  const [invertY, setInvertY] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ember_anvil_invert_y_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [sprintLocked, setSprintLocked] = useState(false);

  const lookSensitivityRef = useRef(lookSensitivity);
  const invertYRef = useRef(invertY);
  const sprintActiveRef = useRef(sprintLocked);
  const jumpRequestRef = useRef(false);
  const relockRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    lookSensitivityRef.current = lookSensitivity;
    try {
      localStorage.setItem('ember_anvil_look_sens_v1', String(lookSensitivity));
    } catch {
      // ignore
    }
  }, [lookSensitivity]);

  useEffect(() => {
    invertYRef.current = invertY;
    try {
      localStorage.setItem('ember_anvil_invert_y_v1', String(invertY));
    } catch {
      // ignore
    }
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
  const [visitorSeed, setVisitorSeed] = useState(101);
  const [visitorNpc, setVisitorNpc] = useState<GeneratedNpc>(() =>
    generateRandomNpc('Customer / Adventurer')
  );
  const [askPrice, setAskPrice] = useState(150);
  const [orderFulfilled, setOrderFulfilled] = useState(false);
  const [counterFeedback, setCounterFeedback] = useState<string | null>(null);

  // Outside Town Store & Satchel
  const [outsideStoreOpen, setOutsideStoreOpen] = useState(false);
  const [storeTab, setStoreTab] = useState<'materials' | 'gear' | 'satchel'>('materials');
  const [storeSearch, setStoreSearch] = useState('');
  const [storeFeedback, setStoreFeedback] = useState<string | null>(null);

  // Walking Town NPC Encounter
  const [activeTownNpc, setActiveTownNpc] = useState<GeneratedNpc | null>(null);
  const [townFeedback, setTownFeedback] = useState<string | null>(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const anyModalOpen =
    dictionaryOpen ||
    counterOpen ||
    outsideStoreOpen ||
    activeTownNpc !== null ||
    settingsOpen ||
    ledgerOpen ||
    externalModalOpen;

  const currentRequest = VISITOR_REQUESTS[visitorSeed % VISITOR_REQUESTS.length];

  useEffect(() => {
    setAskPrice(currentRequest.baseOffer);
    setOrderFulfilled(false);
    setCounterFeedback(null);
  }, [visitorSeed, currentRequest.baseOffer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setDictionaryOpen(false);
        setCounterOpen(false);
        setOutsideStoreOpen(false);
        setActiveTownNpc(null);
        setSettingsOpen(false);
        relockRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredDict = useMemo(() => {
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
  }, [dictQuery, dictCat]);

  const storeMaterials = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    const rareSet = new Set(state.activeMarketEvent.rareShopMaterialIds);
    const taxFactor = 1 - guildTaxDiscountPct / 100;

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
      // Tier 1 has 3.4x markup; Tier 2 has 3.8x markup so expeditions remain primary
      const tierMarkup = m.shopTier === 1 ? 3.4 : m.shopTier === 2 ? 3.8 : 4.5;
      const unitPrice = Math.max(
        6,
        Math.round(m.baseMarketCost * tierMarkup * eventMatMult * eventFamMult * taxFactor)
      );
      const rareStock =
        m.shopTier === 2 ? state.activeMarketEvent.rareShopStock[m.id] ?? 0 : null;
      return { material: m, unitPrice, rareStock };
    });
  }, [
    storeSearch,
    state.activeMarketEvent.rareShopMaterialIds,
    state.activeMarketEvent.rareShopStock,
    activeMarketEventSpec,
    guildTaxDiscountPct,
  ]);

  const storeGearStock = useMemo<Omit<PurchasedGearItem, 'boughtDay'>[]>(() => {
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
      const baseVal = 65 + bp.difficulty * 9 + qIdx * 45;
      const weightKg = Number((bp.baseVolume * (0.95 + (i % 3) * 0.12)).toFixed(2));
      const power = Math.round(((bp.basePowerMin + bp.basePowerMax) / 2) * (1 + qIdx * 0.18));
      return {
        id: `store_gear_${day}_${bp.id}_${i}`,
        name: `${qClass} ${bp.name}`,
        typeId: bp.typeId,
        silhouette: bp.silhouette,
        tier: bp.tier,
        qualityClass: qClass,
        weightKg,
        attackOrDef: power,
        price: baseVal,
      };
    });
  }, [day]);

  const totalOwnedMaterialCount = useMemo(
    () => Object.values(ownedMaterials).reduce((sum, n) => sum + n, 0),
    [ownedMaterials]
  );

  // Compute Equipment Set bundle matches currently inside Gear Vault
  const activeSetMatches = useMemo(() => {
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
  }, [vaultGear, synergies.shopTrafficPct]);

  const closeAllModalsAndRelock = () => {
    setDictionaryOpen(false);
    setCounterOpen(false);
    setOutsideStoreOpen(false);
    setActiveTownNpc(null);
    setSettingsOpen(false);
    setLedgerOpen(false);
    relockRef.current?.();
  };

  // NOTE: Never turn off pointerLockWanted when opening a window!
  const handleStationInteract = (id: ShopInteractableId, townNpc?: GeneratedNpc) => {
    if (id.startsWith('town_npc_') && townNpc) {
      setActiveTownNpc(townNpc);
      setTownFeedback(null);
    } else if (id === 'outside_store') {
      setOutsideStoreOpen(true);
      setStoreFeedback(null);
    } else if (id === 'dictionary_tome') {
      setDictionaryOpen(true);
    } else if (id === 'shop_counter') {
      setCounterOpen(true);
    } else if (id === 'forge_anvil') {
      onNavigateView('sandbox');
    } else if (id === 'drafting_desk') {
      onNavigateView('blueprints');
    } else if (id === 'material_chest') {
      onNavigateView('materials');
    } else if (id === 'display_pedestal') {
      setStoreTab('satchel');
      setStoreFeedback(null);
      setOutsideStoreOpen(true);
    } else if (id === 'layout_board') {
      onNavigateView('planner');
    }
  };

  const handleHaggleSell = () => {
    if (orderFulfilled) {
      setCounterFeedback(
        `${visitorNpc.name}'s commission is already fulfilled. Invite the Next Visitor to continue trading.`
      );
      return;
    }

    const ratio = askPrice / currentRequest.baseOffer;
    const relBonus = Math.max(0, visitorNpc.relationshipScore) / 200;
    const maxWilling = 1.15 + relBonus;

    if (ratio <= maxWilling) {
      const gainedFame = ratio <= 1.0 ? 14 : 7;
      setOrderFulfilled(true);
      onAdjustStats(askPrice, gainedFame, true);
      setVisitorNpc((prev) => ({
        ...prev,
        relationshipScore: Math.min(100, prev.relationshipScore + (ratio <= 0.95 ? 16 : 8)),
      }));
      setCounterFeedback(
        `Deal struck! Sold ${currentRequest.item} for ${askPrice}g (+${gainedFame} Fame). Click "Next Visitor" to welcome the next patron.`
      );
    } else {
      setVisitorNpc((prev) => ({
        ...prev,
        relationshipScore: Math.max(-100, prev.relationshipScore - 12),
      }));
      setCounterFeedback(
        `${visitorNpc.name} scoffed at ${askPrice}g (-12 Trust). Lower your asking price or offer a gift.`
      );
    }
  };

  const handleSellVaultItemToVisitor = (item: VaultGearItem) => {
    if (orderFulfilled || item.assignedToWorkerId) return;
    const matchesRequest = item.typeId === currentRequest.typeHint;
    const trafficBonus = 1 + synergies.shopTrafficPct / 100;
    const trustBonus = 1 + Math.max(0, visitorNpc.relationshipScore) / 400;
    const marketMult = activeMarketEventSpec.sellTypeMultipliers[item.typeId] ?? 1.0;
    const guildBonus = 1 + guildTaxDiscountPct / 200;
    const matchMult = matchesRequest ? 1.25 : 1.0;
    const saleGold = Math.max(
      12,
      Math.round(item.estimatedValue * trafficBonus * trustBonus * matchMult * marketMult * guildBonus)
    );
    const fameGain = item.auctionEligible ? 18 : matchesRequest ? 12 : 6;

    sellVaultGear(item.id, saleGold, fameGain, true);
    setOrderFulfilled(true);
    setVisitorNpc((prev) => ({
      ...prev,
      relationshipScore: Math.min(100, prev.relationshipScore + (matchesRequest ? 15 : 8)),
    }));
    setCounterFeedback(
      `Delivered ${item.name} to ${visitorNpc.name} for ${saleGold}g (+${fameGain} Fame · ${activeMarketEventSpec.name}) and settled Day ${day}!`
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
        ? 1.95
        : item.qualityClass === 'Legendary'
        ? 1.75
        : item.qualityClass === 'Unique'
        ? 1.6
        : 1.45;
    const trafficMult = 1 + synergies.shopTrafficPct / 150;
    const marketMult = activeMarketEventSpec.sellTypeMultipliers[item.typeId] ?? 1.0;
    const guildBonus = 1 + guildTaxDiscountPct / 150;
    const auctionGold = Math.round(
      item.estimatedValue * qualityMult * trafficMult * marketMult * guildBonus
    );
    const baseFame =
      item.qualityClass === 'Mysterious'
        ? 60
        : item.qualityClass === 'Legendary'
        ? 45
        : item.qualityClass === 'Unique'
        ? 34
        : 24;
    const fameGain = Math.round(baseFame * activeMarketEventSpec.auctionFameMult);

    sellVaultGear(item.id, auctionGold, fameGain, true);
    setStoreFeedback(
      `Grand Auction Victory! "${item.name}" hammered down for ${auctionGold}g (+${fameGain} Fame)!`
    );
  };

  const handleGiveGift = () => {
    if (gold < 30) {
      setCounterFeedback('You need 30g for a whetstone & ale hospitality gift.');
      return;
    }
    onAdjustStats(-30, 5, false);
    setVisitorNpc((prev) => ({
      ...prev,
      relationshipScore: Math.min(100, prev.relationshipScore + 18),
    }));
    setCounterFeedback(`${visitorNpc.name} appreciated the hospitality (+18 Trust, +5 Fame).`);
  };

  const handleNextVisitor = () => {
    const nextSeed = visitorSeed + 37;
    setVisitorSeed(nextSeed);
    setOrderFulfilled(false);
    setVisitorNpc(generateRandomNpc('Customer / Adventurer'));
  };

  const handleTownChat = () => {
    if (!activeTownNpc) return;
    setActiveTownNpc((prev) =>
      prev ? { ...prev, relationshipScore: Math.min(100, prev.relationshipScore + 3) } : null
    );
    setTownFeedback(
      `${activeTownNpc.name} shared news from ${activeTownNpc.guildAffiliation} (+3 Trust).`
    );
  };

  const handleTownGift = () => {
    if (!activeTownNpc) return;
    if (gold < 30) {
      setTownFeedback('You need 30g to gift travelers supplies & ale.');
      return;
    }
    onAdjustStats(-30, 5, false);
    setActiveTownNpc((prev) =>
      prev ? { ...prev, relationshipScore: Math.min(100, prev.relationshipScore + 18) } : null
    );
    setTownFeedback(`${activeTownNpc.name} warmly accepted your gift (+18 Trust, +5 Fame).`);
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
        relockRef={relockRef}
        touchMoveRef={touchMoveRef}
        sprintActiveRef={sprintActiveRef}
        jumpRequestRef={jumpRequestRef}
        lookSensitivityRef={lookSensitivityRef}
        invertYRef={invertYRef}
        onPointerLockChange={(locked) => {
          setPointerLocked(locked);
        }}
        onHoverChange={setHoveredInfo}
        onInteract={handleStationInteract}
        npcTraits={visitorNpc.traits}
      />

      {/* Center Reticle Crosshair */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
        <div
          className={`w-3.5 h-3.5 rounded-full border-2 transition-transform ${
            hoveredInfo
              ? 'border-amber-400 scale-125 bg-amber-400/30'
              : 'border-stone-200/45 scale-100'
          }`}
        />
      </div>

      {/* Top-Left Player Status HUD + Ledger + Satchel Trigger */}
      <div className="absolute top-2.5 left-2.5 z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
        <div className="rounded-lg border border-slate-400/20 bg-[#12151C] px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-3 text-xs shadow-lg">
          <div className="flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono font-bold text-amber-300 tabular-nums">{gold}g</span>
          </div>
          <span className="text-stone-600">·</span>
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline text-stone-400">Fame</span>
            <span className="font-mono font-semibold text-[#F3EFE6] tabular-nums">{fame}</span>
          </div>
          <span className="text-stone-600">·</span>
          <div>
            <span className="text-stone-400">Day</span>{' '}
            <span className="font-mono font-semibold text-[#F3EFE6] tabular-nums">{day}</span>
          </div>
        </div>

        <button
          onClick={() => setLedgerOpen(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 min-h-[38px] text-xs font-medium shadow-lg cursor-pointer ${
            gold < dailyWageTotal + dailyHearthUpkeep.goldCost
              ? 'border-rose-500/60 bg-[#231215] text-rose-200'
              : 'border-amber-500/35 bg-[#12151C] hover:border-amber-400 text-amber-200'
          }`}
          title="View Active Market Event, Daily Upkeep Ledger & End Day"
        >
          {gold < dailyWageTotal + dailyHearthUpkeep.goldCost ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden sm:inline">{activeMarketEventSpec.name}</span>
          <span className="font-mono text-[11px] text-stone-300">
            (-{dailyWageTotal + dailyHearthUpkeep.goldCost}g/d)
          </span>
        </button>

        <button
          onClick={() => {
            setStoreTab('satchel');
            setOutsideStoreOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 px-2.5 min-h-[38px] text-xs font-medium text-stone-200 shadow-lg cursor-pointer"
          title="Inspect Material Silo, Finished Gear Vault, Set Pedestal & Auctions"
        >
          <Backpack className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-mono tabular-nums">
            {totalOwnedMaterialCount} Mat · {vaultGear.length} Vault
          </span>
        </button>

        <div className="hidden xl:block rounded-lg border border-slate-400/15 bg-[#12151C] px-3 py-2 text-[11px] text-stone-300">
          <span className="font-mono text-amber-300">WASD</span> Move ·{' '}
          <span className="font-mono text-amber-300">Click / F</span> Interact
        </div>
      </div>

      {/* Top-Right Controls: Dictionary, Sensitivity, Touch Pad, Persistent FPS Lock */}
      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
        <button
          onClick={() => setDictionaryOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-[#12151C] hover:border-amber-400 px-2.5 min-h-[40px] sm:min-h-[42px] text-xs font-semibold text-amber-200 transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0"
          title="Open Game Dictionary"
        >
          <DictionaryIcon className="w-6 h-6" />
          <span className="hidden xs:inline sm:inline">Dictionary</span>
        </button>

        <button
          onClick={() => setSettingsOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 min-h-[40px] sm:min-h-[42px] text-xs font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
            settingsOpen
              ? 'border-amber-500 bg-[#1B160C] text-amber-300'
              : 'border-slate-400/20 bg-[#12151C] text-stone-200 hover:border-amber-500/45'
          }`}
          title="Camera Sensitivity & Movement Controls"
        >
          <SlidersHorizontal className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">Sensitivity</span>
        </button>

        <button
          onClick={() => setShowTouchPad((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 min-h-[40px] sm:min-h-[42px] text-xs font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
            showTouchPad
              ? 'border-amber-500/60 bg-[#1B160C] text-amber-300'
              : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:border-amber-500/45'
          }`}
          title="Toggle Touch Walking Joystick & Action Buttons"
        >
          <Gamepad2 className="w-4 h-4" />
          <span className="hidden md:inline">Touch Pad</span>
        </button>

        <button
          onClick={() => setPointerLockWanted((prev) => !prev)}
          className={`hidden md:inline-flex items-center gap-1.5 rounded-lg border px-3 min-h-[42px] text-xs font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
            pointerLockWanted
              ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
              : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-200'
          }`}
          title="Toggle Persistent FPS Mouse Lock (stays enabled across windows)"
        >
          <MousePointerClick className="w-3.5 h-3.5" />
          <span>
            {pointerLockWanted
              ? pointerLocked
                ? 'FPS Locked (ESC)'
                : 'FPS Lock: ON'
              : 'FPS Lock: OFF'}
          </span>
        </button>
      </div>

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
              min={0.4}
              max={2.5}
              step={0.05}
              value={lookSensitivity}
              onChange={(e) => setLookSensitivity(Number(e.target.value))}
              className="w-full h-7 accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Invert Vertical Look</span>
            <button
              onClick={() => setInvertY((prev) => !prev)}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                invertY
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {invertY ? 'Inverted' : 'Standard'}
            </button>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-stone-300">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>3D Texture Resolution</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300">
                {textureQuality === 'high' ? '1024p PBR' : '512p Fast'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setTextureQuality('high')}
                className={`min-h-[32px] rounded-md border text-[11px] font-medium cursor-pointer ${
                  textureQuality === 'high'
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                High (1024p)
              </button>
              <button
                onClick={() => setTextureQuality('performance')}
                className={`min-h-[32px] rounded-md border text-[11px] font-medium cursor-pointer ${
                  textureQuality === 'performance'
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                Perf (512p)
              </button>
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

      {/* Tappable Gaze Interaction Prompt (No Bottom Dock!) */}
      {hoveredInfo && !anyModalOpen && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20">
          <button
            onClick={() => handleStationInteract(hoveredInfo.id, hoveredInfo.townNpc)}
            className="rounded-lg border border-amber-400 bg-[#12151C] hover:bg-[#1B1E29] px-4 min-h-[44px] py-1.5 text-center shadow-2xl cursor-pointer whitespace-nowrap"
          >
            <div className="text-xs font-semibold text-amber-300">{hoveredInfo.title}</div>
            <div className="text-[11px] font-mono text-stone-200">
              Click or Press [F] · {hoveredInfo.actionLabel}
            </div>
          </button>
        </div>
      )}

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
                  { id: 'satchel' as const, label: `Vault & Auctions (${vaultGear.length})` },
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

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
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

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {storeMaterials.map(({ material, unitPrice, rareStock }) => {
                      const owned = ownedMaterials[material.id] ?? 0;
                      const isBlocked = !material.shopAvailable || material.shopTier === 3;
                      const outOfRareStock = rareStock !== null && rareStock <= 0;
                      return (
                        <div
                          key={material.id}
                          className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <MaterialIconSvg material={material} className="w-12 h-12" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                {material.name}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {material.shopTier === 1
                                  ? 'Tier 1 · 3.4× Shop Markup'
                                  : material.shopTier === 2
                                  ? `Tier 2 · Rare Stock: ${rareStock ?? 0}`
                                  : material.isAlloy
                                  ? 'Crucible Smelt Only'
                                  : 'Expedition / Boss Only'}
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
                                : 'Earn via Miner/Hunter Expeditions'}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  const ok = buyMaterial(
                                    material.id,
                                    1,
                                    unitPrice,
                                    material.shopTier === 2
                                  );
                                  setStoreFeedback(
                                    ok
                                      ? `Bought 1× ${material.name} for ${unitPrice}g.`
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
                                    const ok = onBuyMaterial(material.id, 5, bundle);
                                    setStoreFeedback(
                                      ok
                                        ? `Bought 5× ${material.name} for ${bundle}g.`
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
                          name={item.name}
                          silhouette={item.silhouette}
                          tier={item.tier}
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
                        Shelf Stocking · Counter Sales · Epic+ Grand Auctions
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
                          const shelfMult = 1 + synergies.shopTrafficPct / 100;
                          const marketMult = activeMarketEventSpec.sellTypeMultipliers[g.typeId] ?? 1.0;
                          const guildBonus = 1 + guildTaxDiscountPct / 200;
                          const quickPrice = Math.max(
                            10,
                            Math.round(g.estimatedValue * shelfMult * marketMult * guildBonus)
                          );
                          const auctionEst = Math.round(
                            g.estimatedValue *
                              (g.qualityClass === 'Mysterious'
                                ? 1.95
                                : g.qualityClass === 'Legendary'
                                ? 1.75
                                : g.qualityClass === 'Unique'
                                ? 1.6
                                : 1.45) *
                              (1 + synergies.shopTrafficPct / 150) *
                              marketMult *
                              guildBonus
                          );

                          return (
                            <div
                              key={g.id}
                              className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 space-y-2.5"
                            >
                              <div className="flex items-start gap-3">
                                <EquipmentSvg
                                  typeId={g.typeId}
                                  name={g.name}
                                  silhouette={g.silhouette}
                                  tier={g.tier}
                                  className="w-12 h-12 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                      {g.name}
                                    </div>
                                    <span className="px-1.5 py-0.5 rounded bg-[#0B0D11] border border-amber-500/30 font-mono text-[10px] text-amber-300 shrink-0">
                                      {g.qualityClass}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-stone-400 mt-0.5">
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
                                    {g.rpgStats.elementalDamage
                                      ? `+${g.rpgStats.elementalDamage.amount} ${g.rpgStats.elementalDamage.type} · `
                                      : ''}
                                    {g.rpgStats.attackSpeed
                                      ? `Spd ${g.rpgStats.attackSpeed}/s · Crit ${g.rpgStats.critChance}%`
                                      : g.rpgStats.miningPower
                                      ? `Mine ${g.rpgStats.miningPower} · Yield +${g.rpgStats.gatherYieldPct}%`
                                      : g.rpgStats.craftingSpeedPct
                                      ? `Craft +${g.rpgStats.craftingSpeedPct}% · Qual +${g.rpgStats.qualityBonusPct}%`
                                      : g.emergedTraits.slice(0, 2).join(' · ')}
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

                                <button
                                  disabled={Boolean(g.assignedToWorkerId)}
                                  onClick={() => {
                                    sellVaultGear(g.id, quickPrice, g.tier === 'Mythic' ? 16 : 6, false);
                                    setStoreFeedback(`Sold ${g.name} at Counter for ${quickPrice}g.`);
                                  }}
                                  className="px-2.5 min-h-[32px] rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-[11px] font-semibold cursor-pointer"
                                >
                                  Sell ({quickPrice}g)
                                </button>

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
                    <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400 mb-2">
                      Material Silo ({totalOwnedMaterialCount} units · Sell Excess Stock at Market Rates)
                    </h3>
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {MATERIALS.filter((m) => (ownedMaterials[m.id] ?? 0) > 0).map((m) => {
                        const eventMult =
                          (activeMarketEventSpec.materialMultipliers[m.id] ?? 1.0) *
                          (activeMarketEventSpec.familyMultipliers[m.family] ?? 1.0);
                        const sellUnitPrice = Math.max(2, Math.round(m.baseMarketCost * 1.15 * eventMult));
                        return (
                          <div
                            key={m.id}
                            className="rounded-lg border border-slate-400/15 bg-[#181C24] p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <MaterialIconSvg material={m} className="w-9 h-9 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                  {m.name}
                                </div>
                                <div className="text-xs font-mono text-amber-300">
                                  Qty: {ownedMaterials[m.id]}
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
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-WORLD MODAL: WALKING TOWN NPC ENCOUNTER */}
      {activeTownNpc && (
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

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto">
              <div className="sm:col-span-5 flex sm:flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3">
                <NpcPortraitSvg traits={activeTownNpc.traits} className="w-24 h-24 sm:w-32 sm:h-32 shrink-0" />
                <div className="sm:text-center space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {activeTownNpc.name}
                  </div>
                  <div className="text-xs text-stone-400">
                    {activeTownNpc.role} · {activeTownNpc.guildAffiliation}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums">
                    Trust: {activeTownNpc.relationshipScore} (
                    {getRelationshipTierLabel(activeTownNpc.relationshipScore)})
                  </div>
                </div>
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 space-y-1.5 text-xs">
                  <div className="text-amber-400 font-mono uppercase tracking-wider">
                    {activeTownNpc.personalities.join(' · ')}
                  </div>
                  <p className="text-stone-200 leading-relaxed">
                    {activeTownNpc.storyChapters[0]}
                  </p>
                  <div className="text-stone-400 pt-1">
                    Prefers: <span className="text-stone-200">{activeTownNpc.preferredGear}</span>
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
                    className="px-3.5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                  >
                    Chat &amp; Greet (+3 Trust)
                  </button>
                  <button
                    onClick={handleTownGift}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Gift Ale (-30g)</span>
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

      {/* IN-SHOP MODAL: VISITING CUSTOMER NPC & NEGOTIATION */}
      {counterOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Handshake className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6]">
                    Shop Counter Encounter
                  </h2>
                  <p className="text-[11px] text-stone-400 hidden sm:block">
                    Negotiate prices, gift hospitality, or invite the next guild traveler.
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

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto">
              <div className="sm:col-span-5 flex sm:flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 sm:p-4">
                <NpcPortraitSvg traits={visitorNpc.traits} className="w-20 h-20 sm:w-32 sm:h-32 shrink-0" />
                <div className="sm:text-center space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {visitorNpc.name}
                  </div>
                  <div className="text-xs text-stone-400">
                    {visitorNpc.guildAffiliation} · {visitorNpc.personalities.join(' / ')}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums">
                    Trust: {visitorNpc.relationshipScore} (
                    {getRelationshipTierLabel(visitorNpc.relationshipScore)})
                  </div>
                </div>
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 space-y-1">
                  <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
                    Commission Request
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#F3EFE6]">
                    {currentRequest.item}
                  </div>
                  <p className="text-xs text-stone-300">{currentRequest.note}</p>
                  <div className="text-xs text-stone-400 pt-1">
                    Buyer Fair Valuation:{' '}
                    <span className="font-mono font-semibold text-amber-300 tabular-nums">
                      {currentRequest.baseOffer}g
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-300">Your Asking Price</span>
                    <span className="font-mono font-bold text-amber-400 tabular-nums">
                      {askPrice}g
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.round(currentRequest.baseOffer * 0.75)}
                    max={Math.round(currentRequest.baseOffer * 1.45)}
                    value={askPrice}
                    disabled={orderFulfilled}
                    onChange={(e) => setAskPrice(Number(e.target.value))}
                    className="w-full h-8 accent-amber-500 cursor-pointer disabled:opacity-45"
                  />
                </div>

                {counterFeedback && (
                  <div className="rounded-lg border border-amber-500/30 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                    {counterFeedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={handleHaggleSell}
                    disabled={orderFulfilled}
                    className={`inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                      orderFulfilled
                        ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
                    }`}
                  >
                    {orderFulfilled && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{orderFulfilled ? 'Order Fulfilled' : `Pitch ${askPrice}g Offer`}</span>
                  </button>
                  <button
                    onClick={handleGiveGift}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Gift Ale (-30g)</span>
                  </button>
                  <button
                    onClick={handleNextVisitor}
                    className={`px-3 min-h-[42px] rounded-lg border text-xs cursor-pointer ${
                      orderFulfilled
                        ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-stone-300'
                    }`}
                  >
                    {orderFulfilled ? 'Next Customer' : 'Next Visitor'}
                  </button>
                  <button
                    onClick={() => {
                      closeAllModalsAndRelock();
                      onNavigateView('npcs');
                    }}
                    className="px-3 min-h-[42px] rounded-lg border border-slate-400/20 text-xs text-amber-300 hover:underline cursor-pointer"
                  >
                    Full NPC Studio
                  </button>
                </div>

                {!orderFulfilled && vaultGear.length > 0 && (
                  <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono uppercase tracking-wider text-amber-400">
                        Deliver From Finished Gear Vault
                      </span>
                      <span className="text-stone-400">
                        +{synergies.shopTrafficPct}% Display Synergy
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {vaultGear.slice(0, 6).map((item) => {
                        const isMatch = item.typeId === currentRequest.typeHint;
                        const offerGold = Math.max(
                          12,
                          Math.round(
                            item.estimatedValue *
                              (1 + synergies.shopTrafficPct / 100) *
                              (1 + Math.max(0, visitorNpc.relationshipScore) / 400) *
                              (isMatch ? 1.25 : 1.0)
                          )
                        );
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded bg-[#181C24] px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#F3EFE6] truncate">
                                {item.name}{' '}
                                {isMatch && (
                                  <span className="text-[10px] font-mono text-emerald-300">
                                    · Match +25%
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-400">
                                {item.qualityClass} · {item.primaryStatLabel} {item.power}
                              </div>
                            </div>
                            <button
                              onClick={() => handleSellVaultItemToVisitor(item)}
                              className="px-2.5 min-h-[30px] rounded bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11px] font-semibold cursor-pointer shrink-0"
                            >
                              Deliver ({offerGold}g)
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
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

            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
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

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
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
    </div>
  );
}
