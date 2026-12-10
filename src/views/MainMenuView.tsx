import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  Flame,
  FolderOpen,
  Hammer,
  Pencil,
  Play,
  Plus,
  Power,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GlobalSettingsModal } from '../components/GlobalSettingsModal';
import { migrateLegacySaveIfEmpty, useGameState, type GameState } from '../context/GameStateContext';
import { useGlobalSettings } from '../context/SettingsContext';
import type { WorldMeta } from '../types/save';
import {
  downloadWorldExport,
  parseImportedWorldFile,
  saveStorage,
} from '../utils/saveStorage';

type MenuScreen = 'home' | 'worlds';

function formatPlayedTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Recently';
  const diffMs = Date.now() - dt.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return dt.toLocaleDateString();
}

export function MainMenuView() {
  const { loadWorld, createWorld, importWorld, saveCurrentWorld } = useGameState();
  const { settings, settingsLoaded, storageInfo, updateSettings } = useGlobalSettings();

  const [screen, setScreen] = useState<MenuScreen>('home');
  const [worlds, setWorlds] = useState<WorldMeta[]>([]);
  const [loadingWorlds, setLoadingWorlds] = useState(true);
  const [busyWorldId, setBusyWorldId] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);

  // New World modal state
  const [newWorldOpen, setNewWorldOpen] = useState(false);
  const [newWorldName, setNewWorldName] = useState('');
  const [creatingWorld, setCreatingWorld] = useState(false);

  // Rename inline state
  const [renamingWorldId, setRenamingWorldId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<WorldMeta | null>(null);

  // Feedback / Quit banner
  const [notice, setNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [quitNotice, setQuitNotice] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const refreshWorlds = useCallback(async () => {
    setLoadingWorlds(true);
    try {
      let list = await saveStorage.listWorlds();
      if (list.length === 0) {
        const migrated = await migrateLegacySaveIfEmpty(list);
        if (migrated) {
          list = await saveStorage.listWorlds();
          setNotice({
            kind: 'info',
            text: `Recovered your previous workshop as "${migrated.name}".`,
          });
        }
      }
      setWorlds(list);
    } catch {
      setNotice({ kind: 'error', text: 'Could not read saved worlds from storage.' });
    } finally {
      setLoadingWorlds(false);
    }
  }, []);

  useEffect(() => {
    void refreshWorlds();
  }, [refreshWorlds]);

  const continueWorld = useMemo(() => {
    if (!settingsLoaded || !settings.lastWorldId) return null;
    return worlds.find((w) => w.id === settings.lastWorldId) ?? null;
  }, [worlds, settings.lastWorldId, settingsLoaded]);

  const handlePlayWorld = async (world: WorldMeta) => {
    setBusyWorldId(world.id);
    setNotice(null);
    const res = await loadWorld(world.id);
    setBusyWorldId(null);
    if (!res.ok) {
      setNotice({ kind: 'error', text: res.error ?? 'Failed to open world.' });
      return;
    }
    if (res.restoredFromBackup) {
      setNotice({
        kind: 'info',
        text: `Restored "${world.name}" from backup snapshot.`,
      });
    }
    void updateSettings({ lastWorldId: world.id });
  };

  const handleCreateWorldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newWorldName.trim();
    if (!clean || creatingWorld) return;
    setCreatingWorld(true);
    setNotice(null);
    try {
      const created = await createWorld(clean);
      setNewWorldOpen(false);
      setNewWorldName('');
      void updateSettings({ lastWorldId: created.id });
    } catch {
      setNotice({ kind: 'error', text: 'Failed to create new world.' });
    } finally {
      setCreatingWorld(false);
    }
  };

  const handleCommitRename = async (worldId: string) => {
    const clean = renameDraft.trim();
    if (!clean) {
      setRenamingWorldId(null);
      return;
    }
    try {
      const updated = await saveStorage.renameWorld(worldId, clean);
      setWorlds((prev) => prev.map((w) => (w.id === worldId ? updated : w)));
      setRenamingWorldId(null);
    } catch {
      setNotice({ kind: 'error', text: 'Failed to rename world.' });
    }
  };

  const handleExportWorld = async (world: WorldMeta) => {
    try {
      const record = await saveStorage.loadWorld(world.id);
      downloadWorldExport(record.meta, record.save);
    } catch {
      setNotice({ kind: 'error', text: `Failed to export "${world.name}".` });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await saveStorage.deleteWorld(target.id);
      setWorlds((prev) => prev.filter((w) => w.id !== target.id));
      if (settings.lastWorldId === target.id) {
        void updateSettings({ lastWorldId: null });
      }
      setNotice({ kind: 'info', text: `Deleted "${target.name}".` });
    } catch {
      setNotice({ kind: 'error', text: `Failed to delete "${target.name}".` });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedWorldFile(text);
      const importedMeta = await importWorld(
        parsed.name,
        parsed.save as Partial<GameState>
      );
      setWorlds((prev) => [importedMeta, ...prev]);
      setNotice({ kind: 'info', text: `Imported "${importedMeta.name}" into your saved worlds.` });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to import world file.',
      });
    }
  };

  const handleQuitGame = async () => {
    await saveCurrentWorld();
    const res = await saveStorage.quitApp();
    if (!res.closed) {
      setQuitNotice(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#E8E4DC] relative overflow-hidden flex flex-col">
      {/* Subtle Forge Atmosphere */}
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 12%, rgba(245, 158, 11, 0.14), rgba(11, 13, 17, 0) 70%), radial-gradient(45% 40% at 85% 85%, rgba(234, 88, 12, 0.08), rgba(11, 13, 17, 0) 70%)',
        }}
      />

      <main className="relative z-10 flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex flex-col justify-between gap-8">
        {/* Top Wordmark + Save Location Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-center justify-center">
              <Hammer className="w-4.5 h-4.5 text-amber-400" />
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-wide text-[#F3EFE6]">
              EMBER &amp; ANVIL
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-400">
            <span className="font-mono text-[11px] truncate max-w-[260px] sm:max-w-[380px]">
              {storageInfo?.label ?? 'Checking storage...'}
            </span>
            {storageInfo?.canOpenFolder && (
              <button
                onClick={() => void saveStorage.openSaveFolder()}
                className="inline-flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-[11px] text-stone-200 cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>Saves</span>
              </button>
            )}
          </div>
        </div>

        {/* Status / Quit Notice */}
        {(notice || quitNotice) && (
          <div
            className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
              quitNotice
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : notice?.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            <span>{quitNotice ?? notice?.text}</span>
            <button
              onClick={() => {
                setQuitNotice(null);
                setNotice(null);
              }}
              className="w-7 h-7 rounded flex items-center justify-center text-current/70 hover:text-current cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {screen === 'home' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto py-4">
            {/* Left Hero + Primary Menu Actions */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-amber-400">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Masterwork Blacksmith RPG</span>
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F3EFE6] leading-[1.08]">
                  Ember &amp; Anvil
                </h1>
                <p className="text-sm sm:text-base text-stone-400 max-w-md leading-relaxed">
                  Forge legendary arms across 1,040 blueprints, equip expedition squads across 16 realms, and build your first-person smithy.
                </p>
              </div>

              <div className="space-y-2.5 max-w-sm">
                {/* Continue */}
                {continueWorld ? (
                  <button
                    onClick={() => void handlePlayWorld(continueWorld)}
                    disabled={busyWorldId !== null}
                    className="w-full rounded-xl border border-amber-400/60 bg-amber-500 hover:bg-amber-400 text-[#0B0D11] px-4 py-3.5 min-h-[56px] flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 text-left shadow-lg"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold flex items-center gap-2 whitespace-nowrap">
                        <Play className="w-4 h-4 fill-current shrink-0" />
                        <span>Continue</span>
                      </div>
                      <div className="text-xs font-medium text-[#0B0D11]/85 truncate mt-0.5 tabular-nums">
                        {continueWorld.name} · Day {continueWorld.day} · Lv {continueWorld.mainLevel}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold whitespace-nowrap shrink-0">
                      {busyWorldId === continueWorld.id ? 'Loading...' : 'Resume'}
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setNewWorldName(
                        worlds.length === 0 ? 'Ironhearth Forge' : `Forge #${worlds.length + 1}`
                      );
                      setNewWorldOpen(true);
                    }}
                    className="w-full rounded-xl border border-amber-400/60 bg-amber-500 hover:bg-amber-400 text-[#0B0D11] px-4 py-3.5 min-h-[52px] flex items-center justify-between gap-3 transition-colors cursor-pointer text-left shadow-lg"
                  >
                    <div className="flex items-center gap-2.5 text-sm font-bold whitespace-nowrap">
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>Start New Forge</span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold">Day 1</span>
                  </button>
                )}

                {/* Play (Choose World) */}
                <button
                  onClick={() => setScreen('worlds')}
                  className="w-full rounded-xl border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 hover:bg-[#161A23] px-4 min-h-[48px] flex items-center justify-between gap-3 text-sm font-semibold text-stone-100 transition-colors cursor-pointer"
                >
                  <span className="whitespace-nowrap">Play (Choose World)</span>
                  <span className="font-mono text-xs text-stone-400 tabular-nums">
                    {loadingWorlds ? '...' : `${worlds.length} saved`}
                  </span>
                </button>

                {/* Export Progress */}
                <button
                  onClick={() => {
                    const target = continueWorld ?? worlds[0];
                    if (target) {
                      void handleExportWorld(target);
                      setNotice({
                        kind: 'info',
                        text: `Exported save progress for "${target.name}" (Day ${target.day}) as JSON.`,
                      });
                    } else {
                      setNotice({ kind: 'info', text: 'No saved worlds to export yet.' });
                    }
                  }}
                  disabled={worlds.length === 0}
                  className="w-full rounded-xl border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 hover:bg-[#161A23] px-4 min-h-[48px] flex items-center justify-between gap-3 text-sm font-semibold text-stone-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    <Download className="w-4 h-4 text-amber-400" />
                    <span>Export Progress</span>
                  </span>
                  <span className="font-mono text-xs text-stone-400 tabular-nums truncate max-w-[140px]">
                    {continueWorld ? continueWorld.name : worlds[0] ? worlds[0].name : 'No Saves'}
                  </span>
                </button>

                {/* Options */}
                <button
                  onClick={() => setOptionsOpen(true)}
                  className="w-full rounded-xl border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 hover:bg-[#161A23] px-4 min-h-[48px] flex items-center justify-between gap-3 text-sm font-semibold text-stone-100 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                    <span>Options</span>
                  </span>
                  <span className="font-mono text-xs text-stone-400 tabular-nums">
                    {settings.npcTextureQuality}p · {settings.lookSensitivity.toFixed(2)}×
                  </span>
                </button>

                {/* Quit Game */}
                <button
                  onClick={() => void handleQuitGame()}
                  className="w-full rounded-xl border border-slate-400/15 bg-[#0F1218] hover:border-rose-500/40 hover:text-rose-200 px-4 min-h-[46px] flex items-center justify-between gap-3 text-sm font-medium text-stone-300 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    <Power className="w-4 h-4 text-rose-400" />
                    <span>Quit Game</span>
                  </span>
                  <span className="font-mono text-[11px] text-stone-500">Save &amp; Exit</span>
                </button>
              </div>
            </div>

            {/* Right Quick World Preview Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-400/15 bg-[#12151C] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#F3EFE6]">
                      Recent Workshops
                    </h2>
                    <p className="text-xs text-stone-400">
                      Each world stores an automatic backup snapshot before saving.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setNewWorldName(`Forge #${worlds.length + 1}`);
                      setNewWorldOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New World</span>
                  </button>
                </div>

                {loadingWorlds ? (
                  <div className="py-10 text-center text-xs text-stone-500">
                    Loading saved worlds...
                  </div>
                ) : worlds.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#0D1017] p-6 text-center space-y-3">
                    <p className="text-sm text-stone-300">No forge worlds saved yet.</p>
                    <p className="text-xs text-stone-500">
                      Create a new world or import a saved JSON world file to begin crafting.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        onClick={() => {
                          setNewWorldName('Ironhearth Forge');
                          setNewWorldOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create First World</span>
                      </button>
                      <button
                        onClick={() => importInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/40 text-xs font-medium text-stone-200 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span>Import JSON</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {worlds.slice(0, 3).map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl border border-slate-400/15 bg-[#0D1017] hover:border-amber-500/35 p-3.5 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#F3EFE6] truncate">
                            {w.name}
                          </div>
                          <div className="text-xs font-mono text-stone-400 tabular-nums truncate mt-0.5">
                            Day {w.day} · Lv {w.mainLevel} · Guild {w.guildLevel} ·{' '}
                            {w.gold.toLocaleString()}g · {formatPlayedTimestamp(w.lastPlayedAt)}
                          </div>
                        </div>
                        <button
                          onClick={() => void handlePlayWorld(w)}
                          disabled={busyWorldId !== null}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{busyWorldId === w.id ? 'Opening...' : 'Play'}</span>
                        </button>
                      </div>
                    ))}
                    {worlds.length > 3 && (
                      <button
                        onClick={() => setScreen('worlds')}
                        className="w-full py-2 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        View all {worlds.length} saved worlds →
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Full World Selector Screen */
          <div className="space-y-5 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setScreen('home')}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-xs font-medium text-stone-200 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Main Menu</span>
                </button>
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F3EFE6]">
                    Choose World
                  </h1>
                  <p className="text-xs text-stone-400">
                    Manage your saved blacksmith workshops, export backups, or start a fresh forge.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-xs font-medium text-stone-200 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Import World (.json)</span>
                </button>
                <button
                  onClick={() => {
                    setNewWorldName(`Forge #${worlds.length + 1}`);
                    setNewWorldOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>New World</span>
                </button>
              </div>
            </div>

            {loadingWorlds ? (
              <div className="rounded-2xl border border-slate-400/15 bg-[#12151C] py-16 text-center text-sm text-stone-400">
                Reading saved worlds...
              </div>
            ) : worlds.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-400/20 bg-[#12151C] py-16 px-6 text-center space-y-3">
                <p className="text-base font-medium text-stone-200">No worlds saved yet</p>
                <p className="text-xs text-stone-400 max-w-md mx-auto">
                  Create a new world to start forging at Day 1, or import an exported `.json` save file.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {worlds.map((w) => {
                  const isRenaming = renamingWorldId === w.id;
                  const isLastPlayed = settings.lastWorldId === w.id;
                  return (
                    <div
                      key={w.id}
                      className={`rounded-xl border p-4 bg-[#12151C] flex flex-col justify-between gap-4 transition-colors ${
                        isLastPlayed
                          ? 'border-amber-500/45'
                          : 'border-slate-400/15 hover:border-slate-400/35'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          {isRenaming ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <input
                                type="text"
                                value={renameDraft}
                                maxLength={60}
                                autoFocus
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleCommitRename(w.id);
                                  if (e.key === 'Escape') setRenamingWorldId(null);
                                }}
                                className="flex-1 min-w-0 rounded-lg border border-amber-500/50 bg-[#0B0D11] px-2.5 py-1.5 text-sm text-stone-100 focus:outline-none"
                              />
                              <button
                                onClick={() => void handleCommitRename(w.id)}
                                className="w-8 h-8 rounded-lg bg-amber-500 text-[#0B0D11] flex items-center justify-center cursor-pointer"
                                aria-label="Save name"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setRenamingWorldId(null)}
                                className="w-8 h-8 rounded-lg border border-slate-400/20 text-stone-400 flex items-center justify-center cursor-pointer"
                                aria-label="Cancel rename"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <h3 className="font-display text-base font-bold text-[#F3EFE6] truncate">
                                {w.name}
                              </h3>
                              <div className="text-[11px] font-mono text-stone-400 mt-0.5 tabular-nums">
                                Last played {formatPlayedTimestamp(w.lastPlayedAt)}
                                {isLastPlayed ? ' · Recent' : ''}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="text-xs font-mono text-stone-300 tabular-nums pt-1 border-t border-slate-400/10">
                          Day {w.day} · Lv {w.mainLevel} · Guild Lv {w.guildLevel} ·{' '}
                          <span className="text-amber-300">{w.gold.toLocaleString()}g</span> ·{' '}
                          <span>{w.fame.toLocaleString()} Fame</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setRenamingWorldId(w.id);
                              setRenameDraft(w.name);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/40 text-xs text-stone-300 cursor-pointer"
                            title="Rename World"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Rename</span>
                          </button>
                          <button
                            onClick={() => void handleExportWorld(w)}
                            className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/40 text-xs text-stone-300 cursor-pointer"
                            title="Export JSON Backup"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export</span>
                          </button>
                          <button
                            onClick={() => setDeleteTarget(w)}
                            className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/15 text-xs text-rose-300 cursor-pointer"
                            title="Delete World"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          onClick={() => void handlePlayWorld(w)}
                          disabled={busyWorldId !== null}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{busyWorldId === w.id ? 'Loading...' : 'Play'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quiet Footer */}
        <footer className="border-t border-slate-400/10 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <span>Ember &amp; Anvil · Multi-World PC Save System</span>
          <span className="font-mono text-[11px] truncate max-w-full">
            {storageInfo?.saveRoot ?? 'Browser Storage'}
          </span>
        </footer>
      </main>

      {/* Hidden JSON Import Picker */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportFile(e)}
        className="hidden"
      />

      {/* New World Modal */}
      {newWorldOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => !creatingWorld && setNewWorldOpen(false)}
        >
          <form
            onSubmit={(e) => void handleCreateWorldSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#12151C] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6]">Create New World</h2>
              <button
                type="button"
                onClick={() => setNewWorldOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-stone-300">World Name</label>
              <input
                type="text"
                value={newWorldName}
                onChange={(e) => setNewWorldName(e.target.value)}
                maxLength={60}
                autoFocus
                placeholder="Ironhearth Forge"
                className="w-full rounded-xl border border-slate-400/25 bg-[#0B0D11] px-3.5 py-2.5 text-sm text-stone-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewWorldOpen(false)}
                className="px-4 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] text-xs font-medium text-stone-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newWorldName.trim() || creatingWorld}
                className="px-5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {creatingWorld ? 'Creating...' : 'Create & Play'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete World Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#12151C] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 text-rose-300">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-base font-bold">Delete Saved World?</h2>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Permanently delete <strong className="text-stone-100">{deleteTarget.name}</strong> (Day{' '}
              {deleteTarget.day}, Lv {deleteTarget.mainLevel}) and its backup? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] text-xs font-medium text-stone-200 cursor-pointer"
              >
                Keep World
              </button>
              <button
                onClick={() => void handleConfirmDelete()}
                className="px-4 min-h-[40px] rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Options Modal */}
      <GlobalSettingsModal open={optionsOpen} onClose={() => setOptionsOpen(false)} />
    </div>
  );
}
