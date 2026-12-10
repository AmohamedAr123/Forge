import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FastForward,
  Home,
  Loader2,
  Pause,
  Play,
  Save,
  Search,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { DictionaryIcon } from './components/DictionaryIcon';
import { GlobalSettingsModal } from './components/GlobalSettingsModal';
import { SearchModal } from './components/SearchModal';
import { SkillsTechTree } from './components/SkillsTechTree';
import {
  formatShopClock,
  GameStateProvider,
  synthesizeRpgStatsForItem,
  useGameState,
  type VaultGearItem,
} from './context/GameStateContext';
import { SettingsProvider } from './context/SettingsContext';
import { EQUIPMENT_TYPES } from './data/blueprints';
import type { Blueprint, BlueprintTier, EquipmentTypeId, QualityClassId } from './types/wiki';
import { getMainXpRequiredForNextLevel } from './utils/progressionXp';
import { BlueprintsView } from './views/BlueprintsView';
import { CoreSystemsView } from './views/CoreSystemsView';
import { FirstPersonShopView, type ShopRouteTarget } from './views/FirstPersonShopView';
import { ForgeSandboxView } from './views/ForgeSandboxView';
import { MainMenuView } from './views/MainMenuView';
import { MaterialsAndSetsView } from './views/MaterialsAndSetsView';
import { NpcsWorldView } from './views/NpcsWorldView';
import { WorkshopPlannerView } from './views/WorkshopPlannerView';

export type { VaultGearItem };

export interface PurchasedGearItem {
  id: string;
  blueprintId?: string;
  name: string;
  typeId: EquipmentTypeId;
  silhouette: string;
  tier: BlueprintTier;
  qualityClass: QualityClassId;
  weightKg: number;
  attackOrDef: number;
  price: number;
  boughtDay: number;
  slotMaterialIds?: string[];
  slotColors?: string[];
}

type AppTab =
  | 'shop'
  | 'sandbox'
  | 'blueprints'
  | 'skills'
  | 'materials'
  | 'dictionary'
  | 'planner'
  | 'world'
  | 'systems';

const TOP_NAV_ITEMS: { id: AppTab; label: string; hasDictionaryIcon?: boolean }[] = [
  { id: 'shop', label: '3D Shop' },
  { id: 'sandbox', label: 'Forge Bench' },
  { id: 'blueprints', label: 'Blueprints' },
  { id: 'materials', label: 'Materials' },
  { id: 'dictionary', label: 'Dictionary', hasDictionaryIcon: true },
];

function AppShell() {
  const {
    state,
    activeWorldMeta,
    saveStatus,
    saveError,
    saveCurrentWorld,
    unloadWorld,
    adjustStats,
    buyMaterial,
    buyGear,
    setTimeSpeed,
  } = useGameState();
  const [activeTab, setActiveTab] = useState<AppTab>('shop');
  const [sandboxBlueprint, setSandboxBlueprint] = useState<Blueprint | null>(null);
  const [focusedBlueprintId, setFocusedBlueprintId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [returningToMenu, setReturningToMenu] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleBuyGearFromStore = (item: Omit<PurchasedGearItem, 'boughtDay'>): boolean => {
    const typeMeta = EQUIPMENT_TYPES.find((t) => t.id === item.typeId);
    const synth = synthesizeRpgStatsForItem(
      item.typeId,
      item.attackOrDef,
      item.weightKg,
      item.qualityClass
    );
    return buyGear({
      id: item.id,
      blueprintId: item.blueprintId,
      name: item.name,
      typeId: item.typeId,
      silhouette: item.silhouette,
      tier: item.tier,
      qualityClass: item.qualityClass,
      primaryStatLabel: typeMeta?.primaryStatLabel ?? 'Attack',
      weightKg: item.weightKg,
      power: item.attackOrDef,
      durability: synth.maxDurability,
      maxDurability: synth.maxDurability,
      rpgStats: synth.rpgStats,
      emergedTraits: ['Town Armory Temper'],
      slotMaterialIds: item.slotMaterialIds,
      slotColors: item.slotColors,
      materialCost: Math.round(item.price * 0.65),
      estimatedValue: item.price,
      auctionEligible:
        item.qualityClass === 'Epic' ||
        item.qualityClass === 'Unique' ||
        item.qualityClass === 'Legendary' ||
        item.qualityClass === 'Mysterious',
      setId: null,
    });
  };

  const handleSendToSimulator = (bp: Blueprint) => {
    setSandboxBlueprint(bp);
    setActiveTab('sandbox');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectBlueprintFromSearch = (bp: Blueprint) => {
    setFocusedBlueprintId(bp.id);
    setActiveTab('blueprints');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShopRoute = (target: ShopRouteTarget) => {
    if (target === 'npcs') handleNavigate('world');
    else handleNavigate(target);
  };

  const handleReturnMainMenu = async () => {
    if (returningToMenu) return;
    setReturningToMenu(true);
    await unloadWorld();
    setReturningToMenu(false);
  };

  const worldLabel = activeWorldMeta?.name ?? 'Active Forge';

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#E8E4DC] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-400/15 bg-[#0B0D11]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Single-line Wordmark */}
          <button
            onClick={() => handleNavigate('shop')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F3EFE6] hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] flex items-center"
          >
            Ember &amp; Anvil
          </button>

          {/* Zone 2: 5 Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-3 lg:gap-5 overflow-x-auto">
            {TOP_NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 py-1.5 min-h-[40px] text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-amber-400 border-amber-400'
                      : 'text-stone-400 border-transparent hover:text-stone-100'
                  }`}
                >
                  {item.hasDictionaryIcon && <DictionaryIcon className="w-4 h-4" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: World Save Status + Search + Options + Main Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => void saveCurrentWorld()}
              disabled={saveStatus === 'saving'}
              title={
                saveError
                  ? `Save Error: ${saveError} — Click to retry`
                  : `World: ${worldLabel} — Click to save now`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                saveStatus === 'error'
                  ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                  : saveStatus === 'saving'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-slate-400/20 bg-[#141821] hover:border-amber-500/45 text-stone-200'
              }`}
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
              ) : saveStatus === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ) : saveStatus === 'saved' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span className="hidden xl:inline max-w-[140px] truncate">{worldLabel}</span>
              <span className="font-mono text-[11px] text-stone-300">
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'error'
                    ? 'Retry Save'
                    : 'Save Now'}
              </span>
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-xs font-medium text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Search Codex (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden lg:inline">Search</span>
            </button>

            <button
              onClick={() => setOptionsOpen(true)}
              className="inline-flex items-center justify-center w-9 min-h-[36px] rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-stone-300 hover:text-stone-100 transition-colors shrink-0 cursor-pointer"
              title="Global Options & Save Folder"
              aria-label="Global Options"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            </button>

            <button
              onClick={() => void handleReturnMainMenu()}
              disabled={returningToMenu}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-xs font-medium text-stone-200 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              title="Save and return to Main Menu"
            >
              <Home className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {returningToMenu ? 'Saving...' : 'Main Menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Compact Mobile/Tablet Nav Strip (<768px) */}
        <div className="md:hidden border-t border-slate-400/10 px-3 py-1.5 flex items-center gap-2 overflow-x-auto">
          {TOP_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavigate(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              {item.hasDictionaryIcon && <DictionaryIcon className="w-4 h-4" />}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Viewport */}
      {activeTab === 'shop' ? (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-2 sm:px-4 py-1.5 sm:py-2.5">
          <FirstPersonShopView
            gold={state.gold}
            fame={state.fame}
            day={state.day}
            ownedMaterials={state.materials}
            externalModalOpen={searchOpen || optionsOpen}
            onBuyMaterial={buyMaterial}
            onBuyGear={handleBuyGearFromStore}
            onAdjustStats={adjustStats}
            onNavigateView={handleShopRoute}
            onSendToForge={handleSendToSimulator}
          />
        </main>
      ) : (
        <main className="flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-6 space-y-5 sm:space-y-6">
          {/* Return to First-Person 3D Shop + Time Controls + Secondary Bench Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-xl border border-slate-400/15 bg-[#12151C] px-3 sm:px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleNavigate('shop')}
                className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to 3D Shop</span>
              </button>

              {/* Persistent Time Speed & Customer Countdown Across All Tabs */}
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-400/20 bg-[#0D1017] px-2.5 py-1 text-xs">
                <span className="font-mono text-stone-200 tabular-nums">
                  Day {state.day} ·{' '}
                  <span className="text-amber-300">{formatShopClock(state.shopClockMinutes)}</span>
                </span>
                <span
                  className="hidden md:inline-flex items-center gap-1 border-l border-slate-400/15 pl-2 font-mono text-[11px] text-sky-300 tabular-nums"
                  title={`Main Level XP: ${state.xp.mainProgress}/${getMainXpRequiredForNextLevel(state.xp.mainXp)}`}
                >
                  Lv {state.xp.mainXp}
                  <span className="text-fuchsia-300">· {state.xp.researchPoints} SP</span>
                </span>
                <div className="flex items-center gap-0.5 border-l border-slate-400/15 pl-2">
                  {[
                    { speed: 0 as const, label: 'Pause', icon: Pause },
                    { speed: 1 as const, label: '1×', icon: Play },
                    { speed: 2 as const, label: '2×', icon: FastForward },
                  ].map((ctrl) => {
                    const Icon = ctrl.icon;
                    const active = state.timeSpeed === ctrl.speed;
                    return (
                      <button
                        key={ctrl.speed}
                        onClick={() => setTimeSpeed(ctrl.speed)}
                        className={`inline-flex items-center gap-1 px-2 min-h-[28px] rounded text-[11px] font-mono font-semibold cursor-pointer ${
                          active
                            ? ctrl.speed === 0
                              ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                              : 'bg-amber-500 text-[#0B0D11]'
                            : 'text-stone-400 hover:text-stone-100'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{ctrl.label}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="hidden lg:inline-flex items-center gap-1 border-l border-slate-400/15 pl-2 font-mono text-[11px] text-emerald-300">
                  <Timer className="w-3 h-3" />
                  <span>
                    {state.activeCustomer.requiredQty}× {state.activeCustomer.blueprintName} (
                    {Math.max(1, Math.ceil(state.activeCustomer.remainingMinutes))}m)
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto max-w-full">
              {[
                { id: 'skills' as AppTab, label: `Skill Tree (${state.xp.researchPoints} SP)` },
                { id: 'planner' as AppTab, label: '3D Floor Layout' },
                { id: 'world' as AppTab, label: 'NPCs & Guilds' },
                { id: 'systems' as AppTab, label: 'Core Rules' },
              ].map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => handleNavigate(sub.id)}
                  className={`px-3 py-1.5 min-h-[38px] rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === sub.id
                      ? 'bg-[#262C3A] text-amber-300 border border-amber-500/35'
                      : 'text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>

          {activeTab === 'sandbox' && (
            <ForgeSandboxView
              initialBlueprint={sandboxBlueprint}
              onRequestClose={() => handleNavigate('shop')}
            />
          )}
          {activeTab === 'blueprints' && (
            <BlueprintsView
              onSendToSimulator={handleSendToSimulator}
              initialBlueprintId={focusedBlueprintId}
            />
          )}
          {activeTab === 'skills' && <SkillsTechTree />}
          {activeTab === 'materials' && <MaterialsAndSetsView initialSection="materials" />}
          {activeTab === 'dictionary' && <MaterialsAndSetsView initialSection="dictionary" />}
          {activeTab === 'planner' && <WorkshopPlannerView />}
          {activeTab === 'world' && <NpcsWorldView />}
          {activeTab === 'systems' && <CoreSystemsView onNavigate={handleNavigate} />}
        </main>
      )}

      {activeTab !== 'shop' && (
        <footer className="border-t border-slate-400/10 bg-[#0B0D11]">
          <div className="max-w-[1360px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <span>Ember &amp; Anvil · {worldLabel}</span>
            <span>Press Ctrl+K / ⌘K to search any blueprint, material, dictionary term, or guild</span>
          </div>
        </footer>
      )}

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBlueprint={handleInspectBlueprintFromSearch}
        onNavigateTab={(tab) => handleNavigate(tab)}
      />

      <GlobalSettingsModal open={optionsOpen} onClose={() => setOptionsOpen(false)} />
    </div>
  );
}

function RootRouter() {
  const { activeWorldId } = useGameState();
  if (!activeWorldId) {
    return <MainMenuView />;
  }
  return <AppShell key={activeWorldId} />;
}

export default function App() {
  return (
    <SettingsProvider>
      <GameStateProvider>
        <RootRouter />
      </GameStateProvider>
    </SettingsProvider>
  );
}
