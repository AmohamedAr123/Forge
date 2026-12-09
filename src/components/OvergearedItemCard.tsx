import { useMemo, useState } from 'react';
import {
  Crown,
  Flame,
  Gavel,
  Hand,
  Hammer,
  Package,
  Pickaxe,
  Shield,
  Sparkles,
  Swords,
  UserCheck,
  Weight,
  Wrench,
  X,
} from 'lucide-react';
import type { HiredWorker, VaultGearItem } from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import {
  ENCHANTMENT_GEM_BY_ID,
  formatGemBonus,
  GEM_LEVEL_ROMAN,
} from '../data/enchantmentGems';
import { MATERIALS } from '../data/materials';
import type { Blueprint, QualityClassId, SocketedGemEntry } from '../types/wiki';
import { EquipmentSvg } from './EquipmentSvg';
import { GemIconSvg } from './GemIconSvg';
import { MaterialIconSvg } from './MaterialIconSvg';

interface OvergearedItemCardProps {
  item: VaultGearItem;
  isHeld?: boolean;
  onHoldInHand?: (item: VaultGearItem) => void;
  onPlaceOnStand?: (item: VaultGearItem) => void;
  onEquipWorker?: (item: VaultGearItem, workerId: string) => void;
  workers?: HiredWorker[];
  onRepair?: (item: VaultGearItem) => void;
  onAuction?: (item: VaultGearItem) => void;
  auctionEstimate?: number;
  onClose?: () => void;
}

interface QualityTheme {
  frameClass: string;
  headerGlowClass: string;
  badgeClass: string;
  titleClass: string;
  accentBarClass: string;
  tierHint: string;
}

const QUALITY_THEMES: Record<QualityClassId, QualityTheme> = {
  Ruined: {
    frameClass: 'border-stone-600/70 shadow-[0_0_24px_rgba(87,83,78,0.18)]',
    headerGlowClass: 'bg-gradient-to-b from-stone-800/45 via-[#13161E] to-[#11141B]',
    badgeClass: 'border-stone-500/50 bg-stone-800/80 text-stone-300',
    titleClass: 'text-stone-300',
    accentBarClass: 'bg-stone-500',
    tierHint: 'Fractured Slag',
  },
  Common: {
    frameClass: 'border-slate-400/40 shadow-[0_0_24px_rgba(148,163,184,0.12)]',
    headerGlowClass: 'bg-gradient-to-b from-slate-700/25 via-[#131720] to-[#11141B]',
    badgeClass: 'border-slate-400/40 bg-slate-700/40 text-slate-200',
    titleClass: 'text-[#F3EFE6]',
    accentBarClass: 'bg-slate-400',
    tierHint: 'Standard Issue',
  },
  Uncommon: {
    frameClass: 'border-emerald-500/55 shadow-[0_0_28px_rgba(16,185,129,0.16)]',
    headerGlowClass: 'bg-gradient-to-b from-emerald-900/35 via-[#11191A] to-[#11141B]',
    badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
    titleClass: 'text-emerald-200',
    accentBarClass: 'bg-emerald-400',
    tierHint: 'Tempered Grade',
  },
  Rare: {
    frameClass: 'border-sky-500/65 shadow-[0_0_30px_rgba(56,189,248,0.2)]',
    headerGlowClass: 'bg-gradient-to-b from-sky-900/40 via-[#111822] to-[#11141B]',
    badgeClass: 'border-sky-400/55 bg-sky-500/15 text-sky-300',
    titleClass: 'text-sky-200',
    accentBarClass: 'bg-sky-400',
    tierHint: 'Guild-Caliber',
  },
  'Very Rare': {
    frameClass: 'border-indigo-400/70 shadow-[0_0_32px_rgba(129,140,248,0.24)]',
    headerGlowClass: 'bg-gradient-to-b from-indigo-900/45 via-[#131726] to-[#11141B]',
    badgeClass: 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200',
    titleClass: 'text-indigo-200',
    accentBarClass: 'bg-indigo-400',
    tierHint: 'Veteran Masterwork',
  },
  Epic: {
    frameClass: 'border-fuchsia-400/75 shadow-[0_0_36px_rgba(232,121,249,0.26)]',
    headerGlowClass: 'bg-gradient-to-b from-fuchsia-950/50 via-[#1A1322] to-[#11141B]',
    badgeClass: 'border-fuchsia-400/65 bg-fuchsia-500/20 text-fuchsia-200',
    titleClass: 'text-fuchsia-200',
    accentBarClass: 'bg-fuchsia-400',
    tierHint: 'Heroic Tier',
  },
  Unique: {
    frameClass: 'border-amber-400/80 shadow-[0_0_40px_rgba(251,191,36,0.28)]',
    headerGlowClass: 'bg-gradient-to-b from-amber-900/45 via-[#1D1811] to-[#11141B]',
    badgeClass: 'border-amber-400/70 bg-amber-500/20 text-amber-200',
    titleClass: 'text-amber-200',
    accentBarClass: 'bg-amber-400',
    tierHint: 'One-of-a-Kind',
  },
  Legendary: {
    frameClass: 'border-orange-400/90 shadow-[0_0_46px_rgba(251,146,60,0.34)]',
    headerGlowClass: 'bg-gradient-to-b from-orange-900/50 via-[#1F1510] to-[#11141B]',
    badgeClass: 'border-orange-400/80 bg-orange-500/20 text-orange-200',
    titleClass: 'text-orange-200',
    accentBarClass: 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400',
    tierHint: 'Mythic Forging',
  },
  Mysterious: {
    frameClass: 'border-cyan-300/90 shadow-[0_0_52px_rgba(34,211,238,0.38)]',
    headerGlowClass: 'bg-gradient-to-b from-cyan-950/60 via-[#0F1B24] to-[#11141B]',
    badgeClass: 'border-cyan-300/80 bg-cyan-500/20 text-cyan-200',
    titleClass: 'text-cyan-200',
    accentBarClass: 'bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400',
    tierHint: 'Transcendent Relic',
  },
};

const QUALITY_PREFIX_RE =
  /^(?:ruined|slag|common|uncommon|very\s+rare|rare|epic|unique|legendary|mysterious)\s+/i;

const MATERIAL_BY_ID = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
const BLUEPRINT_BY_ID: Record<string, Blueprint> = Object.fromEntries(
  ALL_BLUEPRINTS.map((b) => [b.id, b])
);
const TYPE_META_BY_ID = Object.fromEntries(EQUIPMENT_TYPES.map((t) => [t.id, t]));

interface StatCell {
  label: string;
  value: string;
  tone: string;
}

export function OvergearedItemCard({
  item,
  isHeld = false,
  onHoldInHand,
  onPlaceOnStand,
  onEquipWorker,
  workers = [],
  onRepair,
  onAuction,
  auctionEstimate,
  onClose,
}: OvergearedItemCardProps) {
  const [workerPickerOpen, setWorkerPickerOpen] = useState(false);

  const theme = QUALITY_THEMES[item.qualityClass] ?? QUALITY_THEMES.Common;
  const typeMeta = TYPE_META_BY_ID[item.typeId];

  const blueprint = useMemo(() => {
    if (item.blueprintId && BLUEPRINT_BY_ID[item.blueprintId]) {
      return BLUEPRINT_BY_ID[item.blueprintId];
    }
    const clean = item.name.trim().replace(QUALITY_PREFIX_RE, '').trim().toLowerCase();
    return ALL_BLUEPRINTS.find(
      (bp) => bp.typeId === item.typeId && bp.name.toLowerCase() === clean
    );
  }, [item.blueprintId, item.name, item.typeId]);

  const durabilityPct = Math.max(
    0,
    Math.min(100, Math.round((item.durability / Math.max(1, item.maxDurability)) * 100))
  );
  const durabilityBarColor =
    durabilityPct >= 65
      ? 'bg-emerald-400'
      : durabilityPct >= 35
      ? 'bg-amber-400'
      : 'bg-rose-400';

  const statCells = useMemo<StatCell[]>(() => {
    const s = item.rpgStats;
    const rows: StatCell[] = [];
    const pushIf = (cond: unknown, label: string, value: string, tone = 'text-[#F3EFE6]') => {
      if (cond) rows.push({ label, value, tone });
    };

    pushIf(s.attackPower, 'Attack Power', `${s.attackPower}`, 'text-amber-200');
    if (s.attackSpeed) {
      rows.push({ label: 'Attack Speed', value: `${s.attackSpeed.toFixed(2)}/s`, tone: 'text-sky-200' });
    }
    pushIf(s.critChance, 'Crit Chance', `${s.critChance}%`, 'text-amber-300');
    pushIf(s.critDamage, 'Crit Damage', `${s.critDamage}%`, 'text-orange-300');
    pushIf(s.armorPen, 'Armor Pen', `${s.armorPen}%`, 'text-rose-300');
    if (s.range) {
      rows.push({ label: 'Reach', value: `${s.range.toFixed(1)}m`, tone: 'text-stone-200' });
    }

    pushIf(s.magicPower, 'Magic Power', `${s.magicPower}`, 'text-fuchsia-300');
    pushIf(s.castSpeed, 'Cast Speed', `+${s.castSpeed}%`, 'text-cyan-300');
    pushIf(s.manaCapacity, 'Mana Cap', `+${s.manaCapacity}`, 'text-sky-300');
    pushIf(s.manaRegen, 'Mana Regen', `+${s.manaRegen}/s`, 'text-sky-200');

    pushIf(s.defense, 'Defense', `${s.defense}`, 'text-emerald-300');
    pushIf(s.magicResist, 'Magic Resist', `${s.magicResist}`, 'text-indigo-300');
    pushIf(s.blockChance, 'Block Chance', `${s.blockChance}%`, 'text-sky-300');
    pushIf(s.blockPower, 'Block Power', `${s.blockPower}`, 'text-sky-200');
    if (s.dodgeMoveSpeed !== undefined && s.dodgeMoveSpeed !== 0) {
      rows.push({
        label: 'Mobility / Dodge',
        value: `${s.dodgeMoveSpeed > 0 ? '+' : ''}${s.dodgeMoveSpeed}%`,
        tone: s.dodgeMoveSpeed > 0 ? 'text-emerald-300' : 'text-amber-300',
      });
    }
    pushIf(s.maxHealth, 'Max Health', `+${s.maxHealth}`, 'text-emerald-300');

    pushIf(s.miningPower, 'Mining Power', `${s.miningPower}`, 'text-sky-300');
    pushIf(s.gatherYieldPct, 'Gather Yield', `+${s.gatherYieldPct}%`, 'text-emerald-300');
    pushIf(s.rareDropChancePct, 'Rare Drop', `+${s.rareDropChancePct}%`, 'text-fuchsia-300');

    pushIf(s.craftingSpeedPct, 'Craft Speed', `+${s.craftingSpeedPct}%`, 'text-amber-300');
    pushIf(s.qualityBonusPct, 'Quality Bonus', `+${s.qualityBonusPct}%`, 'text-amber-200');

    if (s.elementalDamage && s.elementalDamage.amount > 0) {
      rows.push({
        label: `${s.elementalDamage.type} Affinity`,
        value: `+${s.elementalDamage.amount}`,
        tone: 'text-orange-300',
      });
    }
    pushIf(s.bleedDamage, 'Bleed Damage', `${s.bleedDamage}`, 'text-rose-300');
    pushIf(s.stunChance, 'Stun Chance', `${s.stunChance}%`, 'text-amber-300');
    pushIf(s.lifestealPct, 'Lifesteal', `${s.lifestealPct}%`, 'text-rose-200');

    return rows;
  }, [item.rpgStats]);

  const forgedMaterials = useMemo(() => {
    const count = Math.max(
      item.slotMaterialIds?.length ?? 0,
      item.slotColors?.length ?? 0,
      blueprint?.slotSpecs.length ?? 0
    );
    const list: Array<{
      idx: number;
      slotLabel: string;
      material: (typeof MATERIALS)[number] | null;
      colorHex: string;
    }> = [];
    for (let i = 0; i < count; i++) {
      const matId = item.slotMaterialIds?.[i];
      const mat = matId ? MATERIAL_BY_ID[matId] ?? null : null;
      const specLabel =
        blueprint?.slotSpecs[i]?.label ??
        (i === 0 ? 'Primary Forge Slot' : i === 1 ? 'Secondary Fitting' : `Accent Slot ${i + 1}`);
      const colorHex = mat?.colorHex ?? item.slotColors?.[i] ?? '#64748B';
      if (mat || item.slotColors?.[i]) {
        list.push({
          idx: i,
          slotLabel: specLabel,
          material: mat,
          colorHex,
        });
      }
    }
    return list;
  }, [item.slotMaterialIds, item.slotColors, blueprint]);

  const activeGems = useMemo(
    () => (item.socketedGems ?? []).filter((g): g is SocketedGemEntry => Boolean(g)),
    [item.socketedGems]
  );

  const assignedWorker = useMemo(
    () =>
      item.assignedToWorkerId
        ? workers.find((w) => w.id === item.assignedToWorkerId) ?? null
        : null,
    [item.assignedToWorkerId, workers]
  );

  const primaryIcon =
    item.primaryStatLabel === 'Defense' ? (
      <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
    ) : item.primaryStatLabel === 'Mining Power' ? (
      <Pickaxe className="w-4 h-4 text-sky-400 shrink-0" />
    ) : item.primaryStatLabel === 'Forge Precision' ? (
      <Hammer className="w-4 h-4 text-amber-400 shrink-0" />
    ) : item.primaryStatLabel === 'Arcane Power' ? (
      <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
    ) : (
      <Swords className="w-4 h-4 text-amber-400 shrink-0" />
    );

  return (
    <div
      className={`w-full rounded-xl border bg-[#11141B] overflow-hidden ${theme.frameClass}`}
    >
      <div className={`h-1 w-full ${theme.accentBarClass}`} />

      {/* Top Header Banner */}
      <div className={`px-4 py-3.5 border-b border-slate-400/15 ${theme.headerGlowClass}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono font-bold uppercase tracking-wider ${theme.badgeClass}`}
              >
                {item.qualityClass === 'Legendary' || item.qualityClass === 'Mysterious' ? (
                  <Crown className="w-3 h-3" />
                ) : item.qualityClass === 'Epic' || item.qualityClass === 'Unique' ? (
                  <Flame className="w-3 h-3" />
                ) : null}
                <span>[{item.qualityClass}]</span>
              </span>
              <span className="text-[11px] font-mono text-stone-400">
                {theme.tierHint}
              </span>
            </div>

            <h3 className={`font-display text-lg sm:text-xl font-bold leading-tight ${theme.titleClass}`}>
              {item.name}
            </h3>

            <div className="text-xs text-stone-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{item.tier} Tier</span>
              <span className="text-stone-600">·</span>
              <span>{typeMeta?.name ?? item.typeId}</span>
              <span className="text-stone-600">·</span>
              <span className="text-stone-400">{item.silhouette}</span>
              <span className="text-stone-600">·</span>
              <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                {item.source === 'forged' ? 'Forged' : 'Acquired'} Day {item.createdDay}
              </span>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
              aria-label="Close Equipment Card"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Portrait + Hero Stat + Durability + Weight */}
        <div className="grid sm:grid-cols-[auto_1fr] gap-4 items-center rounded-xl border border-slate-400/15 bg-[#0B0E14] p-3.5">
          <div className="flex justify-center">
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
              className="w-24 h-24 shrink-0"
            />
          </div>

          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                {primaryIcon}
                <span className="text-xs font-mono uppercase tracking-wider text-stone-400">
                  {item.primaryStatLabel}
                </span>
              </div>
              <span className="font-mono text-3xl font-bold text-[#F3EFE6] tabular-nums">
                {item.power}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-stone-400">Durability</span>
                <span
                  className={`tabular-nums font-semibold ${
                    durabilityPct < 35 ? 'text-rose-300' : 'text-stone-200'
                  }`}
                >
                  {item.durability} / {item.maxDurability} ({durabilityPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#181C24] border border-slate-400/15 overflow-hidden">
                <div
                  className={`h-full transition-all ${durabilityBarColor}`}
                  style={{ width: `${durabilityPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
              <span className="inline-flex items-center gap-1.5 text-stone-300 font-mono tabular-nums">
                <Weight className="w-3.5 h-3.5 text-stone-400" />
                <span>{item.weightKg.toFixed(2)} kg</span>
              </span>
              {assignedWorker ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Equipped on {assignedWorker.name}</span>
                </span>
              ) : item.stockedOnShelf ? (
                <span className="text-[11px] font-mono text-sky-300">
                  On Shop Display Stand
                </span>
              ) : isHeld ? (
                <span className="text-[11px] font-mono text-amber-300">
                  Held in Your Hand
                </span>
              ) : (
                <span className="text-[11px] font-mono text-stone-400">
                  Stored in Gear Vault
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Itemized RPG Stats Grid */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
            Combat &amp; Craft Attributes
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {statCells.map((cell) => (
              <div
                key={cell.label}
                className="rounded-lg border border-slate-400/15 bg-[#161A23] px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <span className="text-[11px] text-stone-400 truncate">{cell.label}</span>
                <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${cell.tone}`}>
                  {cell.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Forged Materials Breakdown */}
        {forgedMaterials.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              Forged Components &amp; Materials
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {forgedMaterials.map((entry) => (
                <div
                  key={`${entry.idx}-${entry.slotLabel}`}
                  className="rounded-lg border border-slate-400/15 bg-[#161A23] px-2.5 py-2 flex items-center gap-2.5"
                >
                  {entry.material ? (
                    <MaterialIconSvg material={entry.material} className="w-8 h-8 shrink-0" />
                  ) : (
                    <span
                      className="w-8 h-8 rounded-md border border-slate-400/30 shrink-0"
                      style={{ backgroundColor: entry.colorHex }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                      {entry.material ? entry.material.name : 'Alloy Composite'}
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">{entry.slotLabel}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Socketed Gems & Emerged Traits */}
        {(activeGems.length > 0 || item.emergedTraits.length > 0) && (
          <div className="grid sm:grid-cols-2 gap-3">
            {activeGems.length > 0 && (
              <div className="rounded-lg border border-fuchsia-500/25 bg-[#171320] p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-fuchsia-300">
                  Socketed Gems ({activeGems.length})
                </div>
                <div className="space-y-1">
                  {activeGems.map((g, idx) => {
                    const spec = ENCHANTMENT_GEM_BY_ID[g.gemId];
                    return (
                      <div key={`${g.gemId}-${idx}`} className="flex items-center gap-2 text-xs">
                        <GemIconSvg gemId={g.gemId} level={g.level} className="w-5 h-5 shrink-0" />
                        <span className="font-semibold text-fuchsia-200 truncate">
                          {spec?.name ?? g.gemId} {GEM_LEVEL_ROMAN[g.level]}
                        </span>
                        <span className="font-mono text-[10px] text-stone-300 ml-auto shrink-0">
                          {formatGemBonus(g.gemId, g.level)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {item.emergedTraits.length > 0 && (
              <div className="rounded-lg border border-emerald-500/25 bg-[#111B17] p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                  Emerged Forge Traits
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.emergedTraits.map((trait) => (
                    <span
                      key={trait}
                      className="px-2 py-0.5 rounded bg-[#0B0E14] border border-emerald-500/30 text-[11px] text-emerald-200"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Worker Equip Picker (when toggled) */}
        {workerPickerOpen && onEquipWorker && workers.length > 0 && (
          <div className="rounded-lg border border-sky-500/35 bg-[#101824] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                Assign to Crew Member
              </span>
              <button
                type="button"
                onClick={() => setWorkerPickerOpen(false)}
                className="text-[11px] text-stone-400 hover:text-stone-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-1.5">
              {workers.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    onEquipWorker(item, w.id);
                    setWorkerPickerOpen(false);
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-400/20 bg-[#161C28] hover:border-sky-400 text-left flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#F3EFE6] truncate">{w.name}</span>
                  <span className="font-mono text-[10px] text-sky-300 capitalize shrink-0">
                    {w.role} Lv {w.level}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Value + Action Controls */}
        <div className="pt-3 border-t border-slate-400/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                Estimated Value
              </div>
              <div className="font-mono text-base font-bold text-amber-300 tabular-nums">
                {item.estimatedValue.toLocaleString()}g
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md border text-[11px] font-mono ${
                item.auctionEligible
                  ? 'border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200'
                  : 'border-slate-400/20 bg-[#161A23] text-stone-400'
              }`}
            >
              {item.auctionEligible ? 'Grand Auction Eligible' : 'Counter / Stand Stock'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onHoldInHand && (
              <button
                type="button"
                disabled={Boolean(item.assignedToWorkerId)}
                onClick={() => onHoldInHand(item)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  isHeld
                    ? 'border-emerald-400 bg-emerald-500 text-[#0B0D11]'
                    : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>{isHeld ? 'Put Away' : 'Hold in Hand'}</span>
              </button>
            )}

            {onPlaceOnStand && (
              <button
                type="button"
                disabled={Boolean(item.assignedToWorkerId)}
                onClick={() => onPlaceOnStand(item)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  item.stockedOnShelf
                    ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-400/25 bg-[#181C24] text-stone-200 hover:border-amber-500/50'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>{item.stockedOnShelf ? 'On Stand' : 'Place on Stand'}</span>
              </button>
            )}

            {onEquipWorker && workers.length > 0 && (
              <button
                type="button"
                onClick={() => setWorkerPickerOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Equip to Worker</span>
              </button>
            )}

            {onRepair && item.durability < item.maxDurability && (
              <button
                type="button"
                onClick={() => onRepair(item)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Repair</span>
              </button>
            )}

            {onAuction && item.auctionEligible && (
              <button
                type="button"
                disabled={Boolean(item.assignedToWorkerId)}
                onClick={() => onAuction(item)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 disabled:opacity-40 text-fuchsia-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>
                  Auction{auctionEstimate ? ` (~${auctionEstimate.toLocaleString()}g)` : ''}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
