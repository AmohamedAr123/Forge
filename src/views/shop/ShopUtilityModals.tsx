import { useMemo, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Flame,
  FlaskConical,
  Hand,
  Package,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { DictionaryIcon } from '../../components/DictionaryIcon';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { GemAltarModal } from '../../components/GemAltarModal';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import { NpcPortraitSvg } from '../../components/NpcPortraitSvg';
import { OvergearedItemCard } from '../../components/OvergearedItemCard';
import { ResearchTechTree } from '../../components/ResearchTechTree';
import { SkillsTechTree } from '../../components/SkillsTechTree';
import { useGameState, type VaultGearItem } from '../../context/GameStateContext';
import { GAME_DICTIONARY, type DictionaryCategory } from '../../data/dictionary';
import { MATERIALS } from '../../data/materials';
import { SHOP_FURNITURE_CATALOG } from '../../data/shopFurnitureCatalog';
import type { Blueprint, EquipmentTypeId } from '../../types/wiki';
import { ForgeSandboxView } from '../ForgeSandboxView';

const DICT_CATEGORIES: ('All' | DictionaryCategory)[] = [
  'All',
  'Forging & Risk',
  'Materials & Effects',
  'Combat & Weight',
  'Economy & Auctions',
  'NPCs, Staff & Guilds',
  'Progression & Endless',
];

interface ShopUtilityModalsProps {
  gold: number;
  day: number;
  researchModalOpen: boolean;
  researchFocusTypeId: EquipmentTypeId;
  skillTreeOpen: boolean;
  dictionaryOpen: boolean;
  ledgerOpen: boolean;
  gemAltarOpen: boolean;
  setGemAltarOpen: (open: boolean) => void;
  recruitShopOpen: boolean;
  recruitFeedback: string | null;
  setRecruitFeedback: (msg: string | null) => void;
  pickupModalOpen: boolean;
  setPickupModalOpen: (open: boolean) => void;
  pickupFeedback: string | null;
  setPickupFeedback: (msg: string | null) => void;
  forgeOpen: boolean;
  forgeInitialTab: 'bench' | 'crucible';
  inspectedGear: VaultGearItem | null;
  setInspectedGearId: (id: string | null) => void;
  setStoreFeedback: (msg: string | null) => void;
  setFurnitureShopTab: (tab: 'display' | 'workstations' | 'expand') => void;
  setFurnitureShopOpen: (open: boolean) => void;
  relockRef: MutableRefObject<(() => void) | null>;
  onSendToForge?: (blueprint: Blueprint) => void;
  onNavigateView: (target: 'sandbox' | 'materials' | 'npcs') => void;
  onRequestCloseForge: () => void;
  onPlaceGearOnStand: (item: VaultGearItem) => void;
  onEquipGearToWorker: (item: VaultGearItem, workerId: string) => void;
  onSendToGrandAuction: (item: VaultGearItem) => void;
  onClose: () => void;
}

export function ShopUtilityModals({
  gold,
  day,
  researchModalOpen,
  researchFocusTypeId,
  skillTreeOpen,
  dictionaryOpen,
  ledgerOpen,
  gemAltarOpen,
  setGemAltarOpen,
  recruitShopOpen,
  recruitFeedback,
  setRecruitFeedback,
  pickupModalOpen,
  setPickupModalOpen,
  pickupFeedback,
  setPickupFeedback,
  forgeOpen,
  forgeInitialTab,
  inspectedGear,
  setInspectedGearId,
  setStoreFeedback,
  setFurnitureShopTab,
  setFurnitureShopOpen,
  relockRef,
  onSendToForge,
  onNavigateView,
  onRequestCloseForge,
  onPlaceGearOnStand,
  onEquipGearToWorker,
  onSendToGrandAuction,
  onClose,
}: ShopUtilityModalsProps) {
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
    advanceDay,
    repairVaultGear,
    refreshHirePool,
    collectForgedItem,
    setHeldGear,
  } = useGameState();

  const [dictQuery, setDictQuery] = useState('');
  const [dictCat, setDictCat] = useState<'All' | DictionaryCategory>('All');
  const vaultGear = state.gearVault;
  const featuredMaterials = useMemo(() => MATERIALS.slice(0, 6), []);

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

  return (
    <>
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
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              <ResearchTechTree
                initialTypeId={researchFocusTypeId}
                onSendToForge={(bp) => {
                  onClose();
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
              <SkillsTechTree onClose={onClose} />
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
                onClick={onClose}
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
                    onClose();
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
                onClick={onClose}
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
                onClick={onClose}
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
                      onClose();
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
                onClick={onClose}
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
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
                aria-label="Close Forge Window"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-5">
              <ForgeSandboxView
                initialTab={forgeInitialTab}
                onRequestClose={onRequestCloseForge}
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
                    onClose();
                  }
                }}
                onPlaceOnStand={onPlaceGearOnStand}
                onEquipWorker={onEquipGearToWorker}
                onRepair={(item) => {
                  const ok = repairVaultGear(item.id);
                  setStoreFeedback(
                    ok ? `Repaired ${item.name} to full durability.` : 'Not enough gold to repair.'
                  );
                }}
                onAuction={(item) => {
                  onSendToGrandAuction(item);
                  setInspectedGearId(null);
                }}
              />
            </div>
          </div>
        );
      })()}
    </>
  );
}
