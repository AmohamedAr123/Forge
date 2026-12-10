import {
  AlertTriangle,
  Gavel,
  Hammer,
  RotateCcw,
  Scale,
  Sparkles,
  Timer,
} from 'lucide-react';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { useGameState } from '../../context/GameStateContext';
import { QUALITY_CLASSES } from '../../data/systemsAndLore';
import type { Blueprint } from '../../types/wiki';
import {
  formatCraftDuration,
  type ForgeDurationEstimate,
  type ForgeProjection,
  type SimulatedForgeOutcome,
} from '../../utils/forgeSimulator';
import { formatRange } from './ForgeVisualPickers';
import { GearVaultPanel } from './GearVaultPanel';

interface ForgeProjectionPanelProps {
  blueprint: Blueprint;
  freeTestMode: boolean;
  isWorkshopForgeBusy: boolean;
  missingMaterials: { name: string; need: number; have: number }[];
  slotColors: string[];
  slotMaterialIds: string[];
  blacksmithBonus: { craftingSpeedPct: number; qualityBonusPct: number };
  projection: ForgeProjection;
  forgeDuration: ForgeDurationEstimate;
  forgeStatusMsg: string | null;
  setForgeStatusMsg: (msg: string | null) => void;
  lastOutcome: SimulatedForgeOutcome | null;
  handleStrikeAnvil: () => void;
  onRequestClose?: () => void;
}

export function ForgeProjectionPanel({
  blueprint,
  freeTestMode,
  isWorkshopForgeBusy,
  missingMaterials,
  slotColors,
  slotMaterialIds,
  blacksmithBonus,
  projection,
  forgeDuration,
  forgeStatusMsg,
  setForgeStatusMsg,
  lastOutcome,
  handleStrikeAnvil,
  onRequestClose,
}: ForgeProjectionPanelProps) {
  const { state, activeMarketEventSpec } = useGameState();
  const outcomeSpec = lastOutcome
    ? QUALITY_CLASSES.find((q) => q.id === lastOutcome.qualityClass)
    : null;

  return (
    <div className="lg:col-span-5 space-y-5 sticky top-20">
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
            Pre-Forge Uncertain Forecast
          </h2>
          <span className="text-xs font-mono text-amber-300">
            {projection.appraisalRank} · ±{projection.appraisalMarginPct}%
          </span>
        </div>

        {projection.heatMatchWarning && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{projection.heatMatchWarning}</span>
          </div>
        )}

        {(projection.difficultyGuidance.length > 0 || projection.dormantSocketWarnings.length > 0) && (
          <div className="rounded-lg border border-amber-500/35 bg-[#19150E] p-3 space-y-1.5 text-xs">
            {projection.difficultyGuidance.map((msg, i) => (
              <div key={`dg-${i}`} className="text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{msg}</span>
              </div>
            ))}
            {projection.dormantSocketWarnings.map((msg, i) => (
              <div key={`dw-${i}`} className="text-purple-300 flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                <span>{msg}</span>
              </div>
            ))}
          </div>
        )}

        {!freeTestMode && missingMaterials.length > 0 && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
            <div className="font-semibold">Missing Silo Materials:</div>
            <div>
              {missingMaterials.map((m) => `${m.name} (${m.have}/${m.need})`).join(' · ')}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#181C24] p-3.5">
            <div className="text-xs text-stone-400">Material + Consumable Value</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-amber-400">
              {projection.materialCost}g
            </div>
          </div>
          <div className="rounded-lg bg-[#181C24] p-3.5">
            <div className="text-xs text-stone-400">Overall {blueprint.primaryStatLabel}</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-stone-100">
              {projection.projectedPowerMin} – {projection.projectedPowerMax}
            </div>
          </div>
          <div className="rounded-lg bg-[#181C24] p-3.5">
            <div className="text-xs text-stone-400 flex items-center gap-1">
              <Scale className="w-3 h-3" />
              <span>Estimated Weight</span>
            </div>
            <div className="font-mono tabular-nums text-base font-semibold text-stone-100">
              {projection.projectedWeightMin} – {projection.projectedWeightMax} kg
            </div>
          </div>
          <div className="rounded-lg bg-[#181C24] p-3.5">
            <div className="text-xs text-stone-400">Slag Failure Risk</div>
            <div
              className={`font-mono tabular-nums text-base font-semibold ${
                projection.slagRiskPercent >= 35
                  ? 'text-rose-400'
                  : projection.slagRiskPercent >= 18
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {projection.slagRiskPercent}% Risk
            </div>
          </div>
        </div>

        {/* 5-Factor Forge Duration Forecast */}
        <div className="rounded-lg bg-[#181C24] border border-amber-500/25 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F3EFE6] flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-amber-400" />
              <span>Est. Furnace Forge Time</span>
            </span>
            <span className="font-mono tabular-nums text-sm font-bold text-amber-300">
              {formatCraftDuration(forgeDuration.totalSeconds)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10.5px] font-mono">
            <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
              <span className="text-stone-400">3-Way XP</span>
              <span className="text-emerald-300">-{forgeDuration.breakdown.xpSpeedReductionPct}%</span>
            </div>
            <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
              <span className="text-stone-400">Blueprint</span>
              <span className="text-stone-200">{forgeDuration.breakdown.blueprintSec}s</span>
            </div>
            <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
              <span className="text-stone-400">Materials</span>
              <span className="text-stone-200">+{forgeDuration.breakdown.materialsSec}s</span>
            </div>
            <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
              <span className="text-stone-400">Fuel Rate</span>
              <span className="text-amber-300">{forgeDuration.breakdown.fuelMultiplier}×</span>
            </div>
            <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1 col-span-2 sm:col-span-2">
              <span className="text-stone-400">Selected Options ({forgeDuration.breakdown.selectedOptionsCount})</span>
              <span className="text-sky-300">+{forgeDuration.breakdown.optionsSec}s</span>
            </div>
          </div>
        </div>

        {/* Smith Appraisal Skill & Class-Dependent Min-Max Forecast */}
        <div className="rounded-lg bg-[#181C24] border border-amber-500/20 p-3.5 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">
                Smith Appraisal Precision (Lv {projection.appraisalSkill}/100)
              </span>
              <span className="font-mono text-amber-300">
                {projection.appraisalRank} (±{projection.appraisalMarginPct}% Error)
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${projection.appraisalSkill}%` }}
              />
            </div>
            <p className="text-[11px] text-stone-400">
              Higher Main, Type &amp; Blueprint XP and Forge Hammers sharpen per-class min–max
              predictions and clear high-tier haze.
            </p>
          </div>

          {/* 5 Quality Drivers Summary */}
          <div className="grid grid-cols-5 gap-1.5 text-[10px]">
            <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
              <div className="text-stone-400">3-Tier XP</div>
              <div className="font-mono font-semibold text-amber-300">{projection.qualityDrivers.xpScore}/100</div>
            </div>
            <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
              <div className="text-stone-400">Tools</div>
              <div className="font-mono font-semibold text-sky-300">{projection.qualityDrivers.toolsScore}/35</div>
            </div>
            <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
              <div className="text-stone-400">Tempering</div>
              <div className="font-mono font-semibold text-cyan-300">{projection.qualityDrivers.temperScore}/35</div>
            </div>
            <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
              <div className="text-stone-400">Risks</div>
              <div className="font-mono font-semibold text-orange-300">{projection.qualityDrivers.riskScore}/32</div>
            </div>
            <div className="rounded-md bg-[#181C24] border border-emerald-500/25 p-2 text-center">
              <div className="text-emerald-300">Luck</div>
              <div className="font-mono font-semibold text-emerald-400">{projection.qualityDrivers.luckScore}/100</div>
            </div>
          </div>

          <div className="rounded-md bg-[#12151C] border border-sky-500/20 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-sky-300">
              Material Quality Avg: Grade {projection.qualityDrivers.avgPurityGrade}/6
            </span>
            <span
              className={
                projection.qualityDrivers.purityClassMultiplier >= 1.4
                  ? 'text-emerald-300 font-semibold'
                  : projection.qualityDrivers.purityClassMultiplier < 0.9
                  ? 'text-rose-300'
                  : 'text-amber-300'
              }
            >
              {projection.qualityDrivers.purityClassMultiplier}× Higher Class Odds
            </span>
          </div>

          <div className="border-t border-slate-400/10 pt-2.5 space-y-1">
            <div className="grid grid-cols-12 text-[10px] font-mono uppercase tracking-wider text-stone-400 pb-1">
              <span className="col-span-4">If Rolled Class</span>
              <span className="col-span-2 text-right">Odds</span>
              <span className="col-span-3 text-right">{blueprint.primaryStatLabel}</span>
              <span className="col-span-3 text-right">Est. Gold</span>
            </div>
            {projection.classForecasts.map((cf) => {
              const qSpec = QUALITY_CLASSES.find((q) => q.id === cf.qualityClass);
              const isMuted = cf.isCapped || cf.probabilityPct <= 0;
              const oddsLabel = cf.isCapped
                ? 'Capped'
                : cf.probabilityPct <= 0
                ? '0%'
                : cf.probabilityPct < 1
                ? `${cf.probabilityPct.toFixed(2)}%`
                : cf.probabilityPct < 10
                ? `${cf.probabilityPct.toFixed(1)}%`
                : `${Math.round(cf.probabilityPct)}%`;
              return (
                <div
                  key={cf.qualityClass}
                  className={`grid grid-cols-12 items-center text-[11px] py-1 rounded px-1.5 ${
                    isMuted
                      ? 'opacity-50'
                      : cf.probabilityPct >= 15
                      ? 'bg-[#0B0D11]/80'
                      : ''
                  }`}
                >
                  <span className={`col-span-4 font-semibold truncate ${qSpec?.colorClass ?? 'text-stone-200'}`}>
                    {cf.qualityClass === 'Ruined' ? 'Ruined / Slag' : cf.qualityClass}
                  </span>
                  <span
                    className={`col-span-2 text-right font-mono tabular-nums ${
                      isMuted
                        ? 'text-stone-500'
                        : cf.qualityClass === 'Legendary' || cf.qualityClass === 'Mysterious'
                        ? 'text-cyan-300'
                        : 'text-stone-300'
                    }`}
                  >
                    {oddsLabel}
                  </span>
                  <span
                    className={`col-span-3 text-right font-mono tabular-nums ${
                      isMuted
                        ? 'text-stone-400'
                        : cf.isHazy
                        ? 'text-stone-400 italic'
                        : 'text-stone-100'
                    }`}
                    title={
                      cf.isCapped
                        ? `Capped at ${projection.maxQualityLabel} for ${blueprint.tier} blueprints (theoretical stat range)`
                        : cf.isHazy
                        ? 'Raise Smith XP & Hammer Tier to narrow this high-tier estimate'
                        : 'Predicted stat bounds for this quality class'
                    }
                  >
                    {`${cf.isHazy ? '~' : ''}${cf.minPower}–${cf.maxPower}`}
                  </span>
                  <span
                    className={`col-span-3 text-right font-mono tabular-nums ${
                      isMuted
                        ? 'text-amber-300/60'
                        : cf.isHazy
                        ? 'text-amber-300/60 italic'
                        : 'text-amber-300'
                    }`}
                  >
                    {`${cf.isHazy ? '~' : ''}${cf.valueEstimateMin}–${cf.valueEstimateMax}g`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Estimated Item Stats Grid */}
        <div className="rounded-lg bg-[#181C24] border border-sky-500/20 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-300">
              Estimated Item Stats
            </span>
            <span className="text-[11px] font-mono text-stone-400 capitalize">
              {projection.projectedStats.isGemVessel
                ? 'Gem Vessel Accessory'
                : `${projection.projectedStats.category} · Active Non-Capped Range`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {projection.projectedStats.category === 'weapon' && (
              <>
                {projection.projectedStats.attackPower && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Attack Power</div>
                    <div className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatRange(projection.projectedStats.attackPower)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.attackSpeed && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Attack Speed</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.attackSpeed, '/s')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.reach !== undefined && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Reach</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {projection.projectedStats.reach}m
                    </div>
                  </div>
                )}
                {projection.projectedStats.critChance && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Crit Chance</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.critChance, '%')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.critDamage && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Crit Damage</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.critDamage, '%')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.armorPen && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Armor Pen</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.armorPen, '%')}
                    </div>
                  </div>
                )}
              </>
            )}

            {projection.projectedStats.category === 'magic' && (
              <>
                {projection.projectedStats.magicPower && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Magic Power</div>
                    <div className="font-mono tabular-nums font-semibold text-sky-300">
                      {formatRange(projection.projectedStats.magicPower)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.castSpeed && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Cast Speed</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.castSpeed, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.manaCapacity && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Mana Capacity</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.manaCapacity, '', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.manaRegen && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Mana Regen</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.manaRegen, '/s', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.rareDropChancePct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Rare Drop</div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-300">
                      {formatRange(projection.projectedStats.rareDropChancePct, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.qualityBonusPct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Quality Bonus</div>
                    <div className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatRange(projection.projectedStats.qualityBonusPct, '%', '+')}
                    </div>
                  </div>
                )}
              </>
            )}

            {(projection.projectedStats.category === 'armor' ||
              projection.projectedStats.category === 'shield') && (
              <>
                {projection.projectedStats.defense && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Defense</div>
                    <div className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatRange(projection.projectedStats.defense)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.magicResist && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Magic Resist</div>
                    <div className="font-mono tabular-nums font-semibold text-sky-300">
                      {formatRange(projection.projectedStats.magicResist)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.maxHealth && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Max Health</div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-300">
                      {formatRange(projection.projectedStats.maxHealth, '', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.dodgeMoveSpeed && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Dodge / Move</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.dodgeMoveSpeed, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.blockChance && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Block Chance</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.blockChance, '%')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.blockPower && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Block Power</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.blockPower)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.castSpeed && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Cast Speed</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.castSpeed, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.craftingSpeedPct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Craft Speed</div>
                    <div className="font-mono tabular-nums font-semibold text-sky-300">
                      {formatRange(projection.projectedStats.craftingSpeedPct, '%', '+')}
                    </div>
                  </div>
                )}
              </>
            )}

            {projection.projectedStats.category === 'pickaxe' && (
              <>
                {projection.projectedStats.miningPower && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Mining Power</div>
                    <div className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatRange(projection.projectedStats.miningPower)}
                    </div>
                  </div>
                )}
                {projection.projectedStats.gatherYieldPct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Gather Yield</div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-300">
                      {formatRange(projection.projectedStats.gatherYieldPct, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.rareDropChancePct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Rare Drop</div>
                    <div className="font-mono tabular-nums font-semibold text-sky-300">
                      {formatRange(projection.projectedStats.rareDropChancePct, '%', '+')}
                    </div>
                  </div>
                )}
              </>
            )}

            {projection.projectedStats.category === 'hammer' && (
              <>
                {projection.projectedStats.craftingSpeedPct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Crafting Speed</div>
                    <div className="font-mono tabular-nums font-semibold text-sky-300">
                      {formatRange(projection.projectedStats.craftingSpeedPct, '%', '+')}
                    </div>
                  </div>
                )}
                {projection.projectedStats.qualityBonusPct && (
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Quality Bonus</div>
                    <div className="font-mono tabular-nums font-semibold text-amber-300">
                      {formatRange(projection.projectedStats.qualityBonusPct, '%', '+')}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="rounded-md bg-[#12151C] p-2">
              <div className="text-[10px] text-stone-400">Est. Durability</div>
              <div className="font-mono tabular-nums font-semibold text-stone-100">
                {formatRange(projection.projectedStats.durability)}
              </div>
            </div>
            <div className="rounded-md bg-[#12151C] p-2">
              <div className="text-[10px] text-stone-400">Est. Weight</div>
              <div className="font-mono tabular-nums font-semibold text-stone-100">
                {formatRange(projection.projectedStats.weight, ' kg')}
              </div>
            </div>
          </div>

          {(projection.projectedStats.elementalDamage ||
            projection.projectedStats.bleedDamage ||
            projection.projectedStats.stunChance ||
            projection.projectedStats.lifestealPct) && (
            <div className="rounded-md bg-[#12151C] border border-amber-500/20 px-2.5 py-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono">
              {projection.projectedStats.elementalDamage && (
                <span className="text-orange-300">
                  +{projection.projectedStats.elementalDamage.min === projection.projectedStats.elementalDamage.max
                    ? projection.projectedStats.elementalDamage.min
                    : `${projection.projectedStats.elementalDamage.min}–${projection.projectedStats.elementalDamage.max}`}{' '}
                  {projection.projectedStats.elementalDamage.type} Dmg
                </span>
              )}
              {projection.projectedStats.bleedDamage && (
                <span className="text-rose-300">
                  {formatRange(projection.projectedStats.bleedDamage, ' Bleed', '+')}
                </span>
              )}
              {projection.projectedStats.stunChance && (
                <span className="text-amber-300">
                  {formatRange(projection.projectedStats.stunChance, '% Stun')}
                </span>
              )}
              {projection.projectedStats.lifestealPct && (
                <span className="text-emerald-300">
                  {formatRange(projection.projectedStats.lifestealPct, '% Lifesteal')}
                </span>
              )}
            </div>
          )}

          <div className="text-[11px] space-y-1 pt-1 border-t border-slate-400/10">
            {projection.projectedStats.activeSocketSources.length > 0 && (
              <div className="flex items-start gap-1.5 text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Active Socket Affixes: {projection.projectedStats.activeSocketSources.join(' · ')}
                </span>
              </div>
            )}
            {projection.dormantSocketWarnings.length > 0 && (
              <div className="flex items-start gap-1.5 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Dormant Affix ({projection.dormantSocketWarnings.length}): Slotted into structural slot; move to a Monster Core / Gemstone / Runic socket to awaken.
                </span>
              </div>
            )}
            {projection.projectedStats.activeSocketSources.length === 0 &&
              projection.dormantSocketWarnings.length === 0 && (
                <div className="text-stone-400">
                  {projection.projectedStats.activeSocketCount > 0
                    ? `${projection.projectedStats.activeSocketCount} specialized socket(s) active`
                    : 'Structural frame only (no specialized core/gem sockets on this blueprint)'}
                </div>
              )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-400/10">
          <span className="text-stone-400">XP Readiness vs. Difficulty</span>
          <span
            className={`font-mono tabular-nums font-medium ${
              projection.readinessDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {projection.readinessDelta >= 0
              ? `+${projection.readinessDelta} Ready`
              : `${projection.readinessDelta} Under-leveled`}
          </span>
        </div>

        {blacksmithBonus.qualityBonusPct > 0 && (
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span>Hired Blacksmith Hammer Assist</span>
            <span className="font-mono">
              +{blacksmithBonus.qualityBonusPct}% Quality · +{blacksmithBonus.craftingSpeedPct}% Speed
            </span>
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-slate-400/10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-stone-200">
              Possible Material Trait Manifestations
            </span>
            <span className="font-mono tabular-nums text-amber-400">
              Epic+ {projection.epicPlusOddsPercent}% · Leg {projection.legendaryOddsPercent}% · Myst {projection.mysteriousOddsPercent}%
            </span>
          </div>
          <div className="space-y-1.5">
            {projection.traitOdds.map((t) => (
              <div
                key={t.trait}
                className={`flex items-center justify-between text-xs ${
                  t.dormant ? 'opacity-55' : ''
                }`}
              >
                <span className="text-stone-300 truncate pr-2">
                  {t.trait}{' '}
                  <span className="text-stone-500">
                    ({t.source}
                    {t.dormant ? ' · Dormant: Needs Specialized Socket' : ''})
                  </span>
                </span>
                <span className="font-mono tabular-nums text-stone-200 shrink-0">
                  {t.dormant ? 'Dormant' : `~${t.probability}%`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {!freeTestMode && state.activeForgeJob && (
          <div className="rounded-lg border border-amber-400/45 bg-[#1B160D] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 animate-pulse" />
                <span>Forging {state.activeForgeJob.blueprintName}</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-amber-200">
                {formatCraftDuration(state.activeForgeJob.remainingSeconds)} left
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      ((state.activeForgeJob.totalSeconds -
                        state.activeForgeJob.remainingSeconds) /
                        Math.max(1, state.activeForgeJob.totalSeconds)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="text-[11px] text-stone-400">
              You can inspect blueprints &amp; recipes, but cannot forge another item until the furnace finishes.
            </div>
          </div>
        )}

        <GearVaultPanel
          freeTestMode={freeTestMode}
          setForgeStatusMsg={setForgeStatusMsg}
          onRequestClose={onRequestClose}
        />

        {forgeStatusMsg && (
          <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
            {forgeStatusMsg}
          </div>
        )}

        <button
          onClick={handleStrikeAnvil}
          disabled={isWorkshopForgeBusy}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm transition-colors ${
            isWorkshopForgeBusy
              ? 'bg-[#181C24] border border-slate-400/20 text-stone-400 cursor-not-allowed'
              : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
          }`}
        >
          <Hammer className="w-4 h-4" />
          <span>
            {freeTestMode
              ? lastOutcome
                ? 'Re-Roll Sandbox Test'
                : 'Strike the Anvil (Free Sandbox Test)'
              : state.activeForgeJob
              ? `Forging on Furnace (${formatCraftDuration(state.activeForgeJob.remainingSeconds)} left)`
              : state.completedForgePickup
              ? 'Collect Finished Item First'
              : `Forge Item (${formatCraftDuration(forgeDuration.totalSeconds)})`}
          </span>
        </button>
      </section>

      {/* Simulated Outcome Card */}
      {lastOutcome && outcomeSpec && (
        <section
          className={`rounded-xl border ${outcomeSpec.borderClass} bg-[#12151C] p-6 space-y-4`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <EquipmentSvg
                typeId={blueprint.typeId}
                blueprint={blueprint}
                name={blueprint.name}
                silhouette={blueprint.silhouette}
                tier={blueprint.tier}
                slotColors={slotColors}
                slotMaterialIds={slotMaterialIds}
                qualityClass={lastOutcome.qualityClass}
                className="w-14 h-14 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs text-stone-400">Rolled Quality Class</div>
                <div className={`font-display text-2xl font-bold ${outcomeSpec.colorClass}`}>
                  {lastOutcome.qualityClass === 'Ruined'
                    ? 'Ruined / Slag'
                    : lastOutcome.qualityClass}
                </div>
              </div>
            </div>
            <button
              onClick={handleStrikeAnvil}
              className="p-2 rounded-lg bg-[#181C24] text-stone-300 hover:text-white cursor-pointer"
              title="Forge again"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-stone-300 leading-relaxed">{lastOutcome.summaryText}</p>

          {/* Classic RPG Stats Sheet */}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-[#181C24] p-2.5">
              <div className="text-stone-400">Weight</div>
              <div className="font-mono tabular-nums font-semibold text-stone-100">
                {lastOutcome.rolledWeight} kg
              </div>
            </div>
            <div className="rounded-lg bg-[#181C24] p-2.5">
              <div className="text-stone-400">Durability</div>
              <div className="font-mono tabular-nums font-semibold text-stone-100">
                {lastOutcome.rolledDurability} / {lastOutcome.maxDurability}
              </div>
            </div>
            <div className="rounded-lg bg-[#181C24] p-2.5">
              <div className="text-stone-400">{blueprint.primaryStatLabel}</div>
              <div className="font-mono tabular-nums font-semibold text-amber-300">
                {lastOutcome.rolledPower}
              </div>
            </div>

            {lastOutcome.rpgStats.category === 'weapon' && (
              <>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Atk Speed</div>
                  <div className="font-mono font-semibold text-stone-100">
                    {lastOutcome.rpgStats.attackSpeed}/s
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Crit / Dmg</div>
                  <div className="font-mono font-semibold text-stone-100">
                    {lastOutcome.rpgStats.critChance}% ({lastOutcome.rpgStats.critDamage}%)
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Armor Pen / Rng</div>
                  <div className="font-mono font-semibold text-stone-100">
                    {lastOutcome.rpgStats.armorPen}% · {lastOutcome.rpgStats.range}m
                  </div>
                </div>
              </>
            )}

            {lastOutcome.rpgStats.category === 'magic' && (
              <>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Cast Speed</div>
                  <div className="font-mono font-semibold text-stone-100">
                    +{lastOutcome.rpgStats.castSpeed}%
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Mana Cap</div>
                  <div className="font-mono font-semibold text-stone-100">
                    +{lastOutcome.rpgStats.manaCapacity}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Mana Regen</div>
                  <div className="font-mono font-semibold text-stone-100">
                    +{lastOutcome.rpgStats.manaRegen}/s
                  </div>
                </div>
              </>
            )}

            {(lastOutcome.rpgStats.category === 'armor' ||
              lastOutcome.rpgStats.category === 'shield') && (
              <>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Magic Res</div>
                  <div className="font-mono font-semibold text-stone-100">
                    {lastOutcome.rpgStats.magicResist}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Max Health</div>
                  <div className="font-mono font-semibold text-emerald-300">
                    +{lastOutcome.rpgStats.maxHealth}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">
                    {lastOutcome.rpgStats.category === 'shield' ? 'Block % / Pwr' : 'Dodge / Move'}
                  </div>
                  <div className="font-mono font-semibold text-stone-100">
                    {lastOutcome.rpgStats.category === 'shield'
                      ? `${lastOutcome.rpgStats.blockChance}% (${lastOutcome.rpgStats.blockPower})`
                      : `${(lastOutcome.rpgStats.dodgeMoveSpeed ?? 0) >= 0 ? '+' : ''}${lastOutcome.rpgStats.dodgeMoveSpeed}%`}
                  </div>
                </div>
              </>
            )}

            {lastOutcome.rpgStats.category === 'pickaxe' && (
              <>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Mining Power</div>
                  <div className="font-mono font-semibold text-amber-300">
                    {lastOutcome.rpgStats.miningPower}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Gather Yield</div>
                  <div className="font-mono font-semibold text-emerald-300">
                    +{lastOutcome.rpgStats.gatherYieldPct}%
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Rare Drop</div>
                  <div className="font-mono font-semibold text-sky-300">
                    +{lastOutcome.rpgStats.rareDropChancePct}%
                  </div>
                </div>
              </>
            )}

            {lastOutcome.rpgStats.category === 'hammer' && (
              <>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Craft Speed</div>
                  <div className="font-mono font-semibold text-sky-300">
                    +{lastOutcome.rpgStats.craftingSpeedPct}%
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5 col-span-2">
                  <div className="text-stone-400">Quality Bonus</div>
                  <div className="font-mono font-semibold text-amber-300">
                    +{lastOutcome.rpgStats.qualityBonusPct}% Quality / -Slag
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Elemental & Status Affixes */}
          {(lastOutcome.rpgStats.elementalDamage ||
            (lastOutcome.rpgStats.bleedDamage ?? 0) > 0 ||
            (lastOutcome.rpgStats.stunChance ?? 0) > 0 ||
            (lastOutcome.rpgStats.lifestealPct ?? 0) > 0) && (
            <div className="rounded-lg bg-[#181C24] border border-amber-500/20 px-3 py-2 flex flex-wrap gap-2 text-[11px] font-mono">
              {lastOutcome.rpgStats.elementalDamage && (
                <span className="text-orange-300">
                  +{lastOutcome.rpgStats.elementalDamage.amount} {lastOutcome.rpgStats.elementalDamage.type} Dmg
                </span>
              )}
              {(lastOutcome.rpgStats.bleedDamage ?? 0) > 0 && (
                <span className="text-rose-300">+{lastOutcome.rpgStats.bleedDamage} Bleed</span>
              )}
              {(lastOutcome.rpgStats.stunChance ?? 0) > 0 && (
                <span className="text-amber-300">{lastOutcome.rpgStats.stunChance}% Stun</span>
              )}
              {(lastOutcome.rpgStats.lifestealPct ?? 0) > 0 && (
                <span className="text-emerald-300">{lastOutcome.rpgStats.lifestealPct}% Lifesteal</span>
              )}
            </div>
          )}

          <div className="text-xs space-y-1">
            <div className="text-stone-400">Emerged Traits:</div>
            <div className="text-amber-300">{lastOutcome.emergedTraits.join(' · ')}</div>
            {lastOutcome.flawNote && (
              <div className="text-rose-400 pt-1">{lastOutcome.flawNote}</div>
            )}
          </div>

          {/* Buyer-Fit Dynamic Valuation */}
          <div className="space-y-2 pt-3 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">
                RPG Archetype Offers ({activeMarketEventSpec.name})
              </span>
              {lastOutcome.fameGain > 0 && (
                <span className="font-mono tabular-nums text-amber-400">
                  +{lastOutcome.fameGain} Fame
                </span>
              )}
            </div>
            <div className="space-y-2">
              {lastOutcome.buyerValuations.map((bv) => {
                const profit = bv.offerGold - lastOutcome.materialCost;
                return (
                  <div
                    key={bv.buyerName}
                    className="rounded-lg bg-[#181C24] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-stone-100">
                        {bv.buyerName}{' '}
                        <span className="text-stone-400 font-normal">· {bv.buyerRole}</span>
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {bv.offerGold}g ({profit >= 0 ? `+${profit}g` : `${profit}g`})
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400">{bv.reason}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {lastOutcome.auctionEligible && lastOutcome.auctionRange && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <Gavel className="w-4 h-4" />
                <span>Epic+ Auction House Eligible</span>
              </div>
              <div className="text-xs text-stone-200">
                Projected Auction Hammer:{' '}
                <span className="font-mono tabular-nums font-semibold text-amber-300">
                  {lastOutcome.auctionRange.min}g – {lastOutcome.auctionRange.max}g
                </span>{' '}
                + major Total Fame surge.
              </div>
            </div>
          )}

          {!lastOutcome.auctionEligible && lastOutcome.qualityClass !== 'Ruined' && (
            <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
              <Sparkles className="w-3.5 h-3.5 text-stone-500" />
              <span>Reach Epic or higher quality to unlock Grand Forge Auction bidding.</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
