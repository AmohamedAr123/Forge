import { useMemo, useState } from 'react';
import { ArrowRight, Gem, Layers, Shield, Sparkles, Swords, Trash2, X } from 'lucide-react';
import {
  ENCHANTMENT_GEMS,
  ENCHANTMENT_GEM_BY_ID,
  formatGemBonus,
  formatMobDisplayName,
  GEM_LEVEL_ROMAN,
  GEM_SOURCE_MOBS_BY_GEM_ID,
  gemStorageKey,
  getGemGoldValue,
  getMaxGemSlotsForTier,
  MOB_GEM_TIER_ODDS,
  parseGemStorageKey,
} from '../data/enchantmentGems';
import { useGameState, type VaultGearItem } from '../context/GameStateContext';
import type { GemLevel } from '../types/wiki';
import { EquipmentSvg } from './EquipmentSvg';
import { GemIconSvg } from './GemIconSvg';

interface GemAltarModalProps {
  onClose: () => void;
}

type AltarTab = 'socket' | 'merge';
type GemCategoryFilter = 'All' | 'Combat' | 'Arcane' | 'Defense' | 'Gathering' | 'Smithing' | 'Affix';

const CATEGORY_FILTERS: GemCategoryFilter[] = [
  'All',
  'Combat',
  'Arcane',
  'Defense',
  'Gathering',
  'Smithing',
  'Affix',
];

function summarizeRpgStats(item: VaultGearItem): string[] {
  const s = item.rpgStats;
  const out: string[] = [];
  if (s.attackPower) out.push(`Atk ${s.attackPower}`);
  if (s.attackSpeed) out.push(`Spd ${s.attackSpeed}/s`);
  if (s.critChance) out.push(`Crit ${s.critChance}%`);
  if (s.critDamage) out.push(`CritDmg ${s.critDamage}%`);
  if (s.armorPen) out.push(`Pen ${s.armorPen}%`);
  if (s.range) out.push(`Range ${s.range}m`);
  if (s.magicPower) out.push(`Mag ${s.magicPower}`);
  if (s.castSpeed) out.push(`Cast +${s.castSpeed}%`);
  if (s.manaCapacity) out.push(`Mana ${s.manaCapacity}`);
  if (s.manaRegen) out.push(`Regen ${s.manaRegen}/s`);
  if (s.defense) out.push(`Def ${s.defense}`);
  if (s.magicResist) out.push(`MRes ${s.magicResist}`);
  if (s.blockChance) out.push(`Blk ${s.blockChance}%`);
  if (s.blockPower) out.push(`BlkPwr ${s.blockPower}`);
  if (s.dodgeMoveSpeed) out.push(`Dodge ${s.dodgeMoveSpeed >= 0 ? `+${s.dodgeMoveSpeed}` : s.dodgeMoveSpeed}%`);
  if (s.maxHealth) out.push(`HP +${s.maxHealth}`);
  if (s.miningPower) out.push(`Mine ${s.miningPower}`);
  if (s.gatherYieldPct) out.push(`Yield +${s.gatherYieldPct}%`);
  if (s.rareDropChancePct) out.push(`Rare +${s.rareDropChancePct}%`);
  if (s.craftingSpeedPct) out.push(`CraftSpd +${s.craftingSpeedPct}%`);
  if (s.qualityBonusPct) out.push(`Qual +${s.qualityBonusPct}%`);
  if (s.elementalDamage) out.push(`${s.elementalDamage.type} +${s.elementalDamage.amount}`);
  if (s.bleedDamage) out.push(`Bleed ${s.bleedDamage}/s`);
  if (s.stunChance) out.push(`Stun ${s.stunChance}%`);
  if (s.lifestealPct) out.push(`Lifesteal ${s.lifestealPct}%`);
  if (item.socketedGems && item.socketedGems.length > 0) {
    const pctMap = new Map<string, { label: string; total: number }>();
    for (const sock of item.socketedGems) {
      if (!sock) continue;
      const gem = ENCHANTMENT_GEM_BY_ID[sock.gemId];
      if (!gem) continue;
      const pct = gem.levelValues[sock.level - 1];
      const prev = pctMap.get(gem.statKey);
      if (prev) {
        prev.total = Number((prev.total + pct).toFixed(2));
      } else {
        pctMap.set(gem.statKey, { label: gem.statLabel, total: pct });
      }
    }
    for (const { label, total } of pctMap.values()) {
      const valStr = Number.isInteger(total) ? String(total) : total.toFixed(1).replace(/\.?0+$/, '');
      out.push(`Gem +${valStr}% ${label}`);
    }
  }
  return out;
}

export function GemAltarModal({ onClose }: GemAltarModalProps) {
  const { state, mergeEnchantmentGems, socketGearGem, removeGearGem } = useGameState();
  const [tab, setTab] = useState<AltarTab>('socket');
  const [catFilter, setCatFilter] = useState<GemCategoryFilter>('All');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const socketableGear = useMemo(
    () => state.gearVault.filter((g) => getMaxGemSlotsForTier(g.tier) > 0),
    [state.gearVault]
  );

  const [selectedGearId, setSelectedGearId] = useState<string>(socketableGear[0]?.id ?? '');
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);

  const activeGear = useMemo(
    () => socketableGear.find((g) => g.id === selectedGearId) ?? socketableGear[0] ?? null,
    [socketableGear, selectedGearId]
  );

  const ownedGemEntries = useMemo(() => {
    const entries: { gemId: string; level: GemLevel; qty: number }[] = [];
    for (const [k, qty] of Object.entries(state.gemInventory)) {
      if (qty <= 0) continue;
      const parsed = parseGemStorageKey(k);
      if (!parsed || !ENCHANTMENT_GEM_BY_ID[parsed.gemId]) continue;
      entries.push({ gemId: parsed.gemId, level: parsed.level, qty });
    }
    entries.sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      return (ENCHANTMENT_GEM_BY_ID[a.gemId]?.name ?? '').localeCompare(
        ENCHANTMENT_GEM_BY_ID[b.gemId]?.name ?? ''
      );
    });
    return entries;
  }, [state.gemInventory]);

  const totalOwnedGems = useMemo(
    () => ownedGemEntries.reduce((sum, e) => sum + e.qty, 0),
    [ownedGemEntries]
  );

  const filteredGemCodex = useMemo(
    () =>
      ENCHANTMENT_GEMS.filter((g) => catFilter === 'All' || g.categoryGroup === catFilter),
    [catFilter]
  );

  const maxSlots = activeGear ? getMaxGemSlotsForTier(activeGear.tier) : 0;
  const safeSlotIdx = Math.min(Math.max(0, selectedSlotIdx), Math.max(0, maxSlots - 1));

  return (
    <div className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92dvh] rounded-xl border border-fuchsia-500/40 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0 bg-[#151822]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Gem className="w-5 h-5 text-fuchsia-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                Arcane Gemcutting &amp; Socketing Altar
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Veteran (2 Slots) · Master (4 Slots) · Mythic (6 Slots) · All 25 Gems grant % stat bonuses (Lv I–IV)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0B0D11] border border-fuchsia-500/30 font-mono text-xs text-fuchsia-300">
              <Gem className="w-3.5 h-3.5" />
              {totalOwnedGems} Gems Owned
            </span>
            <button
              onClick={onClose}
              className="px-2.5 min-h-[34px] rounded-md bg-[#181C24] border border-slate-400/20 text-xs text-stone-200 hover:border-amber-500/50 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-2 bg-[#0E1117] shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setTab('socket');
                setFeedback(null);
              }}
              className={`px-3.5 min-h-[34px] rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'socket'
                  ? 'bg-fuchsia-500 text-[#0B0D11]'
                  : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Socket Veteran+ Gear ({socketableGear.length})</span>
            </button>
            <button
              onClick={() => {
                setTab('merge');
                setFeedback(null);
              }}
              className={`px-3.5 min-h-[34px] rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'merge'
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Merge Identical Gems (2 → +1 Lv)</span>
            </button>
          </div>
          <span className="text-[11px] font-mono text-stone-400">
            Rare Mob-Only Drops · Mobs ({MOB_GEM_TIER_ODDS.mob.lv1}% / {MOB_GEM_TIER_ODDS.mob.lv2}% /{' '}
            {MOB_GEM_TIER_ODDS.mob.lv3}% / {MOB_GEM_TIER_ODDS.mob.lv4}% Lv I–IV) · Bosses (
            {MOB_GEM_TIER_ODDS.boss.lv1}% / {MOB_GEM_TIER_ODDS.boss.lv2}% /{' '}
            {MOB_GEM_TIER_ODDS.boss.lv3}% / {MOB_GEM_TIER_ODDS.boss.lv4}%)
          </span>
        </div>
        <div className="px-4 py-1.5 bg-[#121622] border-b border-fuchsia-500/15 text-[11px] text-stone-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            <strong className="text-fuchsia-300">Tip:</strong> Forge{' '}
            <strong className="text-stone-100">Rings, Bracelets, &amp; Necklaces</strong> (start at
            Veteran) and socket Enchantment Gems to stack percentage (%) stat boosts across your loadout.
          </span>
          <span className="font-mono text-[10px] text-amber-300">2 Identical Gems → +1 Level</span>
        </div>

        {feedback && (
          <div
            className={`mx-4 mt-3 rounded-lg border px-3 py-2 text-xs shrink-0 ${
              feedback.ok
                ? 'border-emerald-500/40 bg-[#102119] text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {tab === 'socket' ? (
            socketableGear.length === 0 ? (
              <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-6 text-center space-y-2.5">
                <Shield className="w-8 h-8 text-stone-400 mx-auto" />
                <div className="text-sm font-semibold text-[#F3EFE6]">
                  No Veteran, Master, or Mythic Gear in Vault
                </div>
                <p className="text-xs text-stone-400 max-w-lg mx-auto">
                  Starter, Apprentice, and Journeyman blueprints have 0 Enchantment Gem sockets.
                  Research and forge a <strong className="text-sky-300">Veteran (2 slots)</strong>,{' '}
                  <strong className="text-fuchsia-300">Master (4 slots)</strong>, or{' '}
                  <strong className="text-amber-300">Mythic (6 slots)</strong> blueprint to socket
                  gems onto your gear.
                </p>
              </div>
            ) : (
              <div className="grid lg:grid-cols-12 gap-4 items-start">
                {/* Left: Eligible Vault Gear List */}
                <div className="lg:col-span-5 space-y-2 max-h-[56dvh] overflow-y-auto pr-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400 px-1">
                    Eligible Vault Gear ({socketableGear.length})
                  </div>
                  {socketableGear.map((item) => {
                    const slotsMax = getMaxGemSlotsForTier(item.tier);
                    const filledCount = (item.socketedGems ?? []).filter(Boolean).length;
                    const selected = activeGear?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setSelectedGearId(item.id);
                          setSelectedSlotIdx(0);
                          setFeedback(null);
                        }}
                        className={`w-full text-left rounded-lg border p-2.5 flex items-center gap-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-fuchsia-400 bg-[#1B1424]'
                            : 'border-slate-400/15 bg-[#181C24] hover:border-fuchsia-500/40'
                        }`}
                      >
                        <EquipmentSvg
                          typeId={item.typeId}
                          blueprintId={item.blueprintId}
                          name={item.name}
                          silhouette={item.silhouette}
                          tier={item.tier}
                          slotColors={item.slotColors}
                          slotMaterialIds={item.slotMaterialIds}
                          qualityClass={item.qualityClass}
                          socketedGems={item.socketedGems}
                          className="w-11 h-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] font-mono text-stone-400">
                            {item.tier} · {item.primaryStatLabel} {item.power} · {item.estimatedValue}g
                          </div>
                          <div className="mt-1 flex items-center gap-1">
                            {Array.from({ length: slotsMax }, (_, idx) => {
                              const sock = item.socketedGems?.[idx];
                              const gSpec = sock ? ENCHANTMENT_GEM_BY_ID[sock.gemId] : null;
                              return (
                                <span
                                  key={idx}
                                  className="w-3.5 h-3.5 rounded-full border border-slate-400/40 inline-flex items-center justify-center text-[8px] font-mono"
                                  style={{
                                    backgroundColor: gSpec ? gSpec.colorHex : '#0B0D11',
                                    color: '#0B0D11',
                                  }}
                                  title={
                                    sock && gSpec
                                      ? `Lv ${GEM_LEVEL_ROMAN[sock.level]} ${gSpec.name}`
                                      : 'Empty Socket'
                                  }
                                />
                              );
                            })}
                            <span className="ml-1 text-[10px] font-mono text-fuchsia-300">
                              {filledCount}/{slotsMax} Gems
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right: Active Gear Sockets & Gem Picker */}
                {activeGear && (
                  <div className="lg:col-span-7 space-y-4 rounded-xl border border-fuchsia-500/25 bg-[#181C24] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <EquipmentSvg
                          typeId={activeGear.typeId}
                          blueprintId={activeGear.blueprintId}
                          name={activeGear.name}
                          silhouette={activeGear.silhouette}
                          tier={activeGear.tier}
                          slotColors={activeGear.slotColors}
                          slotMaterialIds={activeGear.slotMaterialIds}
                          qualityClass={activeGear.qualityClass}
                          socketedGems={activeGear.socketedGems}
                          className="w-14 h-14 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#F3EFE6] truncate">
                            {activeGear.name}
                          </div>
                          <div className="text-xs font-mono text-amber-300">
                            {activeGear.tier} ({maxSlots} Gem Slots) · {activeGear.primaryStatLabel}{' '}
                            {activeGear.power} · Value {activeGear.estimatedValue}g
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Full RPG Stat Readout */}
                    <div className="flex flex-wrap gap-1.5">
                      {summarizeRpgStats(activeGear).map((statStr, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-[#0B0D11] border border-slate-400/15 text-[10px] font-mono text-emerald-300"
                        >
                          {statStr}
                        </span>
                      ))}
                    </div>

                    {/* Socket Slots Grid */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono uppercase text-fuchsia-300">
                        Select Socket Slot (#1–#{maxSlots})
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {Array.from({ length: maxSlots }, (_, idx) => {
                          const sock = activeGear.socketedGems?.[idx];
                          const gSpec = sock ? ENCHANTMENT_GEM_BY_ID[sock.gemId] : null;
                          const isSelectedSlot = safeSlotIdx === idx;
                          return (
                            <div
                              key={idx}
                              onClick={() => setSelectedSlotIdx(idx)}
                              className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isSelectedSlot
                                  ? 'border-fuchsia-400 bg-[#21182E]'
                                  : 'border-slate-400/20 bg-[#0D1017] hover:border-fuchsia-500/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {sock && gSpec ? (
                                  <GemIconSvg
                                    gemId={sock.gemId}
                                    level={sock.level}
                                    className="w-8 h-8"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full border border-dashed border-slate-500/50 bg-[#12151C] flex items-center justify-center text-[10px] font-mono text-stone-500">
                                    #{idx + 1}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                    {sock && gSpec
                                      ? `${gSpec.name} (Lv ${GEM_LEVEL_ROMAN[sock.level]})`
                                      : `Empty Socket #${idx + 1}`}
                                  </div>
                                  <div className="text-[10px] font-mono text-emerald-300 truncate">
                                    {sock ? formatGemBonus(sock.gemId, sock.level) : 'Click below to insert a gem'}
                                  </div>
                                </div>
                              </div>
                              {sock && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const res = removeGearGem(activeGear.id, idx);
                                    setFeedback({ ok: res.ok, text: res.message });
                                  }}
                                  className="p-1.5 rounded bg-[#181C24] border border-slate-400/20 text-stone-400 hover:text-rose-300 hover:border-rose-500/40 cursor-pointer shrink-0"
                                  title="Extract gem back into satchel"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Owned Gems to Insert */}
                    <div className="space-y-2 pt-2 border-t border-slate-400/15">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-amber-300 uppercase">
                          Insert Owned Gem into Socket #{safeSlotIdx + 1}
                        </span>
                        <span className="text-stone-400">Replaces &amp; refunds existing gem</span>
                      </div>

                      {ownedGemEntries.length === 0 ? (
                        <div className="rounded-lg bg-[#0B0D11] border border-slate-400/15 p-3 text-xs text-stone-400">
                          Your gem satchel is empty. Hunt biome mobs and bosses (via Wayfarer Portal or
                          Worker Squad Expeditions) to collect rare Enchantment Gems.
                        </div>
                      ) : (
                        <div className="grid sm:grid-cols-2 gap-2 max-h-[220px] overflow-y-auto pr-1">
                          {ownedGemEntries.map((entry) => {
                            const gem = ENCHANTMENT_GEM_BY_ID[entry.gemId]!;
                            return (
                              <button
                                key={`${entry.gemId}::${entry.level}`}
                                onClick={() => {
                                  const res = socketGearGem(
                                    activeGear.id,
                                    safeSlotIdx,
                                    entry.gemId,
                                    entry.level
                                  );
                                  setFeedback({ ok: res.ok, text: res.message });
                                }}
                                className="rounded-lg border border-slate-400/20 bg-[#0D1017] hover:border-fuchsia-400 p-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <GemIconSvg
                                    gemId={entry.gemId}
                                    level={entry.level}
                                    className="w-8 h-8"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                      {gem.name}
                                    </div>
                                    <div className="text-[10px] font-mono text-emerald-300 truncate">
                                      {formatGemBonus(entry.gemId, entry.level)}
                                    </div>
                                  </div>
                                </div>
                                <span className="px-1.5 py-0.5 rounded bg-[#181C24] font-mono text-[10px] text-amber-300 shrink-0">
                                  ×{entry.qty}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="space-y-4">
              {/* Merge Bench: Owned Gems */}
              <div className="rounded-xl border border-amber-500/25 bg-[#181C24] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#F3EFE6] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Your Gem Satchel &amp; 2-to-1 Merging Bench</span>
                    </h3>
                    <p className="text-xs text-stone-400">
                      Fuse 2 identical gems (same stat &amp; level) to forge 1 gem of the next tier
                      up to Level IV.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-amber-300">
                    {totalOwnedGems} Total Gems
                  </span>
                </div>

                {ownedGemEntries.length === 0 ? (
                  <div className="rounded-lg bg-[#0B0D11] border border-slate-400/15 p-4 text-xs text-stone-400">
                    No gems in satchel yet. Slay biome mobs and bosses to recover rare Enchantment
                    Gems, then bring pairs here to merge them up to Lv IV.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ownedGemEntries.map((entry) => {
                      const gem = ENCHANTMENT_GEM_BY_ID[entry.gemId]!;
                      const canMerge = entry.level < 4 && entry.qty >= 2;
                      const nextLevel = (entry.level + 1) as GemLevel;
                      return (
                        <div
                          key={`${entry.gemId}::${entry.level}`}
                          className="rounded-lg border border-slate-400/20 bg-[#0D1017] p-3 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <GemIconSvg
                                gemId={entry.gemId}
                                level={entry.level}
                                className="w-9 h-9"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#F3EFE6] truncate">
                                  {gem.name}
                                </div>
                                <div className="text-[10px] font-mono text-fuchsia-300">
                                  Level {GEM_LEVEL_ROMAN[entry.level]} · Owned: ×{entry.qty}
                                </div>
                                <div className="text-[11px] font-mono text-emerald-300">
                                  {formatGemBonus(entry.gemId, entry.level)}
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-stone-400 shrink-0">
                              ~{getGemGoldValue(entry.gemId, entry.level)}g
                            </span>
                          </div>

                          {entry.level < 4 ? (
                            <button
                              disabled={!canMerge}
                              onClick={() => {
                                const res = mergeEnchantmentGems(
                                  entry.gemId,
                                  entry.level as 1 | 2 | 3
                                );
                                setFeedback({ ok: res.ok, text: res.message });
                              }}
                              className="w-full py-1.5 px-2.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-[#181C24] disabled:text-stone-500 disabled:border disabled:border-slate-400/15 text-[#0B0D11] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {canMerge ? (
                                <>
                                  <span>Merge 2× Lv {GEM_LEVEL_ROMAN[entry.level]}</span>
                                  <ArrowRight className="w-3 h-3" />
                                  <span>
                                    Lv {GEM_LEVEL_ROMAN[nextLevel]} ({formatGemBonus(entry.gemId, nextLevel)})
                                  </span>
                                </>
                              ) : (
                                <span>
                                  Need 2× Lv {GEM_LEVEL_ROMAN[entry.level]} to merge (have {entry.qty})
                                </span>
                              )}
                            </button>
                          ) : (
                            <div className="text-center py-1 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                              Max Tier (Level IV)
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* All 25 RPG Enchantment Gem Directory */}
              <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono uppercase tracking-wider text-stone-300 font-semibold">
                    All {ENCHANTMENT_GEMS.length} RPG Enchantment Gems &amp; Mob Drop Sources
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {CATEGORY_FILTERS.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCatFilter(cat)}
                        className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer ${
                          catFilter === cat
                            ? 'bg-fuchsia-500 text-[#0B0D11] font-bold'
                            : 'bg-[#0D1017] text-stone-400 hover:text-stone-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {filteredGemCodex.map((gem) => {
                    const sources = GEM_SOURCE_MOBS_BY_GEM_ID[gem.id] ?? [];
                    const ownedCounts = ([1, 2, 3, 4] as GemLevel[]).map(
                      (lv) => state.gemInventory[gemStorageKey(gem.id, lv)] ?? 0
                    );
                    return (
                      <div
                        key={gem.id}
                        className="rounded-lg bg-[#0D1017] border border-slate-400/15 p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <GemIconSvg gemId={gem.id} level={1} className="w-8 h-8" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                              {gem.name}
                            </div>
                            <div className="text-[10px] font-mono text-stone-400">
                              {gem.categoryGroup} · {gem.statLabel}
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center font-mono text-[9px]">
                          {([1, 2, 3, 4] as GemLevel[]).map((lv) => (
                            <div
                              key={lv}
                              className="rounded bg-[#181C24] px-1 py-1 border border-slate-400/10"
                            >
                              <div className="text-stone-400">Lv {GEM_LEVEL_ROMAN[lv]}</div>
                              <div className="text-emerald-300 font-bold">
                                +{gem.levelValues[lv - 1]}
                                {gem.unitSuffix}
                              </div>
                              {ownedCounts[lv - 1] > 0 && (
                                <div className="text-amber-300">×{ownedCounts[lv - 1]}</div>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="text-[10px] text-stone-400 leading-snug">
                          Drops from:{' '}
                          <span className="text-rose-300">
                            {sources
                              .map((s) => `${formatMobDisplayName(s.mobId)} (${s.dropChancePct}%)`)
                              .join(', ')}
                          </span>
                        </div>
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
  );
}
