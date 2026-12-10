import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { SaveStatus, WorldMeta } from '../types/save';
import { buildWorldMeta, createWorldId, saveStorage } from '../utils/saveStorage';
import { createDefaultGameState, hydrateGameState } from './gameHydration';
import type { GameAction, GameState } from './gameStateTypes';

export function useWorldPersistence(
  state: GameState,
  rawDispatch: (action: GameAction) => void,
  immediateSaveRef: MutableRefObject<boolean>
) {
  const [activeWorldId, setActiveWorldId] = useState<string | null>(null);
  const [activeWorldMeta, setActiveWorldMeta] = useState<WorldMeta | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const activeWorldIdRef = useRef(activeWorldId);
  activeWorldIdRef.current = activeWorldId;
  const activeWorldMetaRef = useRef(activeWorldMeta);
  activeWorldMetaRef.current = activeWorldMeta;

  const autoSaveTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const isSavingRef = useRef(false);
  const pendingSaveWhileBusyRef = useRef(false);

  const saveCurrentWorld = useCallback(async (): Promise<boolean> => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    const worldId = activeWorldIdRef.current;
    const prevMeta = activeWorldMetaRef.current;
    if (!worldId || !prevMeta) return false;

    if (isSavingRef.current) {
      pendingSaveWhileBusyRef.current = true;
      return true;
    }

    const currentState = latestStateRef.current;
    const nextMeta = buildWorldMeta(worldId, prevMeta.name, prevMeta.createdAt, currentState);
    dirtyRef.current = false;
    pendingSaveWhileBusyRef.current = false;

    setSaveStatus('saving');
    setSaveError(null);
    isSavingRef.current = true;
    try {
      const savedMeta = await saveStorage.saveWorld(worldId, nextMeta, currentState);
      if (activeWorldIdRef.current === worldId) {
        activeWorldMetaRef.current = savedMeta;
        setActiveWorldMeta(savedMeta);
        setSaveStatus('saved');
        setSaveError(null);
        setLastSavedAt(savedMeta.lastPlayedAt);
      }
      return true;
    } catch (err) {
      dirtyRef.current = true;
      if (activeWorldIdRef.current === worldId) {
        setSaveStatus('error');
        setSaveError(err instanceof Error ? err.message : 'Save failed');
      }
      return false;
    } finally {
      isSavingRef.current = false;
      if ((pendingSaveWhileBusyRef.current || dirtyRef.current) && activeWorldIdRef.current === worldId) {
        pendingSaveWhileBusyRef.current = false;
        if (autoSaveTimerRef.current === null) {
          autoSaveTimerRef.current = window.setTimeout(() => {
            autoSaveTimerRef.current = null;
            if (dirtyRef.current) {
              void saveCurrentWorld();
            }
          }, 120);
        }
      }
    }
  }, []);

  const loadWorld = useCallback(
    async (
      worldId: string
    ): Promise<{ ok: boolean; restoredFromBackup?: boolean; error?: string }> => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      immediateSaveRef.current = false;
      dirtyRef.current = false;
      pendingSaveWhileBusyRef.current = false;
      try {
        const record = await saveStorage.loadWorld<Partial<GameState>>(worldId);
        const hydrated = hydrateGameState(record.save);
        skipNextAutoSaveRef.current = true;
        activeWorldIdRef.current = record.meta.id;
        activeWorldMetaRef.current = record.meta;
        setActiveWorldId(record.meta.id);
        setActiveWorldMeta(record.meta);
        setSaveStatus('saved');
        setSaveError(null);
        setLastSavedAt(record.meta.lastPlayedAt);
        rawDispatch({ type: 'HYDRATE_WORLD', state: hydrated });
        return { ok: true, restoredFromBackup: record.restoredFromBackup };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to load world save.',
        };
      }
    },
    [immediateSaveRef, rawDispatch]
  );

  const createWorld = useCallback(
    async (name: string): Promise<WorldMeta> => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      immediateSaveRef.current = false;
      dirtyRef.current = false;
      const fresh = createDefaultGameState();
      const id = createWorldId(name);
      const meta = buildWorldMeta(id, name, new Date().toISOString(), fresh);
      const savedMeta = await saveStorage.saveWorld(id, meta, fresh);

      skipNextAutoSaveRef.current = true;
      activeWorldIdRef.current = savedMeta.id;
      activeWorldMetaRef.current = savedMeta;
      setActiveWorldId(savedMeta.id);
      setActiveWorldMeta(savedMeta);
      setSaveStatus('saved');
      setLastSavedAt(savedMeta.lastPlayedAt);
      rawDispatch({ type: 'HYDRATE_WORLD', state: fresh });
      return savedMeta;
    },
    [immediateSaveRef, rawDispatch]
  );

  const importWorld = useCallback(
    async (name: string, rawSave: Partial<GameState>): Promise<WorldMeta> => {
      const hydrated = hydrateGameState(rawSave);
      const id = createWorldId(name);
      const meta = buildWorldMeta(id, name, new Date().toISOString(), hydrated);
      const savedMeta = await saveStorage.saveWorld(id, meta, hydrated);
      return savedMeta;
    },
    []
  );

  const unloadWorld = useCallback(async (): Promise<void> => {
    if (activeWorldIdRef.current) {
      await saveCurrentWorld();
    }
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    immediateSaveRef.current = false;
    dirtyRef.current = false;
    skipNextAutoSaveRef.current = true;
    activeWorldIdRef.current = null;
    activeWorldMetaRef.current = null;
    setActiveWorldId(null);
    setActiveWorldMeta(null);
    setSaveStatus('idle');
    setLastSavedAt(null);
    rawDispatch({ type: 'HYDRATE_WORLD', state: createDefaultGameState() });
  }, [immediateSaveRef, rawDispatch, saveCurrentWorld]);

  const updateActiveWorldMeta = useCallback((meta: WorldMeta) => {
    if (activeWorldIdRef.current === meta.id) {
      activeWorldMetaRef.current = meta;
      setActiveWorldMeta(meta);
    }
  }, []);

  // Non-starving throttled auto-save + immediate flush for critical player actions
  useEffect(() => {
    if (!activeWorldId) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    dirtyRef.current = true;

    if (immediateSaveRef.current) {
      immediateSaveRef.current = false;
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        autoSaveTimerRef.current = null;
        void saveCurrentWorld();
      }, 60);
      return;
    }

    // Never cancel/reset an active periodic timer during 1s TICK_TIME ticks
    if (autoSaveTimerRef.current === null) {
      autoSaveTimerRef.current = window.setTimeout(() => {
        autoSaveTimerRef.current = null;
        if (dirtyRef.current) {
          void saveCurrentWorld();
        }
      }, 3000);
    }
  }, [state, activeWorldId, immediateSaveRef, saveCurrentWorld]);

  // Clear pending timer when world unloads or provider unmounts
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [activeWorldId]);

  // Flush save synchronously with keepalive when closing/reloading tab
  useEffect(() => {
    const flushSave = () => {
      const worldId = activeWorldIdRef.current;
      const prevMeta = activeWorldMetaRef.current;
      if (!worldId || !prevMeta) return;
      const currentState = latestStateRef.current;
      const nextMeta = buildWorldMeta(worldId, prevMeta.name, prevMeta.createdAt, currentState);
      dirtyRef.current = false;
      saveStorage.saveWorldKeepalive(worldId, nextMeta, currentState);
    };
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
    };
  }, []);

  return {
    activeWorldId,
    activeWorldMeta,
    saveStatus,
    saveError,
    lastSavedAt,
    loadWorld,
    createWorld,
    importWorld,
    saveCurrentWorld,
    unloadWorld,
    updateActiveWorldMeta,
  };
}
