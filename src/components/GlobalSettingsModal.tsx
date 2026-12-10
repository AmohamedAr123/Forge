import { useState } from 'react';
import { Download, Flame, FolderOpen, HardDrive, Layers, SlidersHorizontal, Sparkles, Sun, Users, X } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { useGlobalSettings } from '../context/SettingsContext';
import { buildWorldMeta, downloadWorldExport, saveStorage } from '../utils/saveStorage';

interface GlobalSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSettingsModal({ open, onClose }: GlobalSettingsModalProps) {
  const { settings, storageInfo, updateSettings } = useGlobalSettings();
  const { setTextureQuality, activeWorldId, activeWorldMeta, state, saveCurrentWorld } =
    useGameState();
  const [folderStatus, setFolderStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  if (!open) return null;

  const handleOpenFolder = async () => {
    const res = await saveStorage.openSaveFolder();
    setFolderStatus(res.message);
  };

  const handleExportProgress = async () => {
    setExporting(true);
    setExportStatus(null);
    try {
      if (activeWorldId && activeWorldMeta) {
        await saveCurrentWorld();
        const meta = buildWorldMeta(
          activeWorldId,
          activeWorldMeta.name,
          activeWorldMeta.createdAt,
          state
        );
        downloadWorldExport(meta, state);
        setExportStatus(`Exported "${activeWorldMeta.name}" (Day ${state.day}) as JSON.`);
      } else {
        const list = await saveStorage.listWorlds();
        const targetId = settings.lastWorldId ?? list[0]?.id;
        if (!targetId) {
          setExportStatus('No saved forge world available to export.');
          return;
        }
        const record = await saveStorage.loadWorld(targetId);
        downloadWorldExport(record.meta, record.save);
        setExportStatus(`Exported "${record.meta.name}" (Day ${record.meta.day}) as JSON.`);
      }
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Failed to export save file.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090D]/88 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-amber-500/35 bg-[#12151C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-400/15 bg-[#0D1017]">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-[#F3EFE6]">
              Options &amp; Save Storage
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-400/20 bg-[#181C24] text-stone-400 hover:text-stone-100 flex items-center justify-center cursor-pointer"
            aria-label="Close Options"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Camera Look Sensitivity */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-stone-200">Mouse Look Sensitivity</span>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {settings.lookSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={settings.lookSensitivity}
              onChange={(e) => void updateSettings({ lookSensitivity: Number(e.target.value) })}
              className="w-full h-7 accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-stone-500">
              <span>0.20× Slow</span>
              <span>1.00× Standard</span>
              <span>2.50× Fast</span>
            </div>
          </div>

          {/* Invert Y & Cast Shadows */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-400/15">
            <div className="rounded-xl border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-stone-200">Invert Y-Axis</div>
                <div className="text-[11px] text-stone-500">Vertical camera look</div>
              </div>
              <button
                onClick={() => void updateSettings({ invertY: !settings.invertY })}
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  settings.invertY
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {settings.invertY ? 'Inverted' : 'Standard'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-stone-200">Cast Shadows</div>
                  <div className="text-[11px] text-stone-500">Dynamic 3D sun &amp; NPCs</div>
                </div>
              </div>
              <button
                onClick={() => void updateSettings({ castShadows: !settings.castShadows })}
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  settings.castShadows
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {settings.castShadows ? 'On' : 'Off'}
              </button>
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-stone-200">Wandering Town NPCs</div>
                  <div className="text-[11px] text-stone-500">
                    Show or hide roaming villagers in the town plaza
                  </div>
                </div>
              </div>
              <button
                onClick={() =>
                  void updateSettings({ showWanderingNpcs: !settings.showWanderingNpcs })
                }
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  settings.showWanderingNpcs
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {settings.showWanderingNpcs ? 'Visible' : 'Hidden'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-stone-200">Particles</div>
                  <div className="text-[11px] text-stone-500">Sparks, smoke &amp; fireflies</div>
                </div>
              </div>
              <button
                onClick={() => void updateSettings({ showParticles: !settings.showParticles })}
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  settings.showParticles
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {settings.showParticles ? 'On' : 'Off'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-400/15 bg-[#0D1017] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-stone-200">Bloom Glow</div>
                  <div className="text-[11px] text-stone-500">Forge &amp; portal glow</div>
                </div>
              </div>
              <button
                onClick={() => void updateSettings({ enableBloom: !settings.enableBloom })}
                className={`px-3 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  settings.enableBloom
                    ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                    : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {settings.enableBloom ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          {/* 3D & NPC Texture Resolution */}
          <div className="space-y-2 pt-2 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-200">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>3D &amp; NPC Texture Quality</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                {settings.npcTextureQuality}×{settings.npcTextureQuality}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([256, 512, 1024] as const).map((res) => {
                const active = settings.npcTextureQuality === res;
                return (
                  <button
                    key={res}
                    onClick={() => {
                      setTextureQuality(res);
                      void updateSettings({ npcTextureQuality: res });
                    }}
                    className={`min-h-[38px] rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {res === 512 ? '512px (Default)' : `${res}px`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Export Progress */}
          <div className="rounded-xl border border-amber-500/35 bg-[#0D1017] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-medium text-stone-200">Export Progress</div>
                  <div className="text-[11px] text-stone-400">
                    {activeWorldMeta
                      ? `Export current world "${activeWorldMeta.name}" (Day ${state.day}) as a JSON backup file`
                      : 'Download your latest forge progress as an exportable JSON save file'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleExportProgress()}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting ? 'Exporting...' : 'Export Progress (.json)'}</span>
              </button>
            </div>
            {exportStatus && (
              <p className="text-[11px] font-mono text-emerald-300 pt-1 border-t border-slate-400/10">
                ✓ {exportStatus}
              </p>
            )}
          </div>

          {/* Save Folder Backend Info */}
          <div className="rounded-xl border border-slate-400/15 bg-[#0D1017] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-stone-200">
                <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{storageInfo?.label ?? 'Detecting storage...'}</span>
              </div>
              {storageInfo?.canOpenFolder && (
                <button
                  onClick={() => void handleOpenFolder()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-medium text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open Save Folder</span>
                </button>
              )}
            </div>
            {storageInfo?.saveRoot && (
              <div className="font-mono text-[11px] text-stone-400 break-all bg-[#080A0E] border border-slate-400/10 rounded-lg px-2.5 py-2">
                {storageInfo.saveRoot}
              </div>
            )}
            {folderStatus && (
              <p className="text-[11px] text-amber-300">{folderStatus}</p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-400/15 bg-[#0D1017] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
