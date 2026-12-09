import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { setNpcTextureQuality } from '../components/shopNpc3D';
import {
  DEFAULT_GLOBAL_SETTINGS,
  type GlobalSettings,
  type StorageInfo,
} from '../types/save';
import { sanitizeGlobalSettings, saveStorage } from '../utils/saveStorage';

interface SettingsContextValue {
  settings: GlobalSettings;
  settingsLoaded: boolean;
  storageInfo: StorageInfo | null;
  updateSettings: (partial: Partial<GlobalSettings>) => Promise<GlobalSettings>;
  refreshStorageInfo: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_GLOBAL_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const settingsRef = useRef<GlobalSettings>(settings);
  settingsRef.current = settings;
  const saveTimerRef = useRef<number | null>(null);
  const pendingPartialRef = useRef<Partial<GlobalSettings>>({});

  const refreshStorageInfo = useCallback(async () => {
    try {
      const info = await saveStorage.getStorageInfo();
      setStorageInfo(info);
    } catch {
      setStorageInfo({
        mode: 'indexeddb',
        label: 'Browser Storage (IndexedDB)',
        saveRoot: 'IndexedDB · ember_and_anvil_db',
        canOpenFolder: false,
        canQuitNative: false,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedSettings, info] = await Promise.all([
          saveStorage.getSettings(),
          saveStorage.getStorageInfo(),
        ]);
        if (!active) return;
        setSettings(loadedSettings);
        settingsRef.current = loadedSettings;
        setNpcTextureQuality(loadedSettings.npcTextureQuality);
        setStorageInfo(info);
      } catch {
        if (!active) return;
        setNpcTextureQuality(DEFAULT_GLOBAL_SETTINGS.npcTextureQuality);
      } finally {
        if (active) setSettingsLoaded(true);
      }
    })();
    return () => {
      active = false;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const updateSettings = useCallback(async (partial: Partial<GlobalSettings>) => {
    const next = sanitizeGlobalSettings({ ...settingsRef.current, ...partial });
    settingsRef.current = next;
    setSettings(next);

    if (partial.npcTextureQuality !== undefined) {
      setNpcTextureQuality(next.npcTextureQuality);
    }

    pendingPartialRef.current = { ...pendingPartialRef.current, ...partial };

    // Continuous slider updates can debounce disk writes cleanly; discrete choices persist immediately
    const isContinuousOnly =
      Object.keys(partial).length === 1 && partial.lookSensitivity !== undefined;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (isContinuousOnly) {
      return new Promise<GlobalSettings>((resolve) => {
        saveTimerRef.current = window.setTimeout(async () => {
          saveTimerRef.current = null;
          const batch = pendingPartialRef.current;
          pendingPartialRef.current = {};
          try {
            const saved = await saveStorage.saveSettings(batch);
            resolve(saved);
          } catch {
            resolve(settingsRef.current);
          }
        }, 220);
      });
    }

    const batch = pendingPartialRef.current;
    pendingPartialRef.current = {};
    try {
      const saved = await saveStorage.saveSettings(batch);
      return saved;
    } catch {
      return next;
    }
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      settingsLoaded,
      storageInfo,
      updateSettings,
      refreshStorageInfo,
    }),
    [settings, settingsLoaded, storageInfo, updateSettings, refreshStorageInfo]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useGlobalSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useGlobalSettings must be used inside SettingsProvider');
  }
  return ctx;
}
