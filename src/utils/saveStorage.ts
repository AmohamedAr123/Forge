import {
  DEFAULT_GLOBAL_SETTINGS,
  type GlobalSettings,
  type StorageBackendMode,
  type StorageInfo,
  type WorldMeta,
  type WorldRecord,
} from '../types/save';

interface NeutralinoApi {
  init?: () => void;
  os: {
    getPath: (name: string) => Promise<string>;
    execCommand: (command: string) => Promise<{ stdOut: string; stdErr: string; exitCode: number }>;
  };
  filesystem: {
    createDirectory: (path: string) => Promise<void>;
    readDirectory: (path: string) => Promise<Array<{ entry: string; type: 'DIRECTORY' | 'FILE' }>>;
    readFile: (path: string) => Promise<string>;
    writeFile: (path: string, data: string) => Promise<void>;
    remove: (path: string) => Promise<void>;
  };
  app: {
    exit: (code?: number) => Promise<void>;
  };
}

declare global {
  interface Window {
    Neutralino?: NeutralinoApi;
    NL_OS?: string;
    NL_CWD?: string;
    NL_PORT?: number;
  }
}

const WORLD_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const IDB_NAME = 'ember_and_anvil_db';
const IDB_VERSION = 1;
const IDB_SETTINGS_STORE = 'settings';
const IDB_WORLDS_STORE = 'worlds';

export function sanitizeWorldId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || `world_${Date.now().toString(36)}`;
}

export function createWorldId(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return sanitizeWorldId(slug ? `${slug}_${suffix}` : `forge_${suffix}`);
}

export function sanitizeGlobalSettings(input: unknown): GlobalSettings {
  const src = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const rawSens = Number(src.lookSensitivity);
  const lookSensitivity = Number.isFinite(rawSens)
    ? Math.min(2.5, Math.max(0.2, Math.round(rawSens * 100) / 100))
    : DEFAULT_GLOBAL_SETTINGS.lookSensitivity;
  const rawQual = Number(src.npcTextureQuality);
  const npcTextureQuality: 256 | 512 | 1024 =
    rawQual === 256 || rawQual === 512 || rawQual === 1024
      ? rawQual
      : DEFAULT_GLOBAL_SETTINGS.npcTextureQuality;
  const lastWorldId =
    typeof src.lastWorldId === 'string' && WORLD_ID_REGEX.test(src.lastWorldId)
      ? src.lastWorldId
      : null;

  return {
    lookSensitivity,
    invertY: typeof src.invertY === 'boolean' ? src.invertY : DEFAULT_GLOBAL_SETTINGS.invertY,
    npcTextureQuality,
    castShadows:
      typeof src.castShadows === 'boolean' ? src.castShadows : DEFAULT_GLOBAL_SETTINGS.castShadows,
    showWanderingNpcs:
      typeof src.showWanderingNpcs === 'boolean'
        ? src.showWanderingNpcs
        : DEFAULT_GLOBAL_SETTINGS.showWanderingNpcs,
    showParticles:
      typeof src.showParticles === 'boolean'
        ? src.showParticles
        : DEFAULT_GLOBAL_SETTINGS.showParticles,
    enableBloom:
      typeof src.enableBloom === 'boolean'
        ? src.enableBloom
        : DEFAULT_GLOBAL_SETTINGS.enableBloom,
    lastWorldId,
  };
}

export function buildWorldMeta(
  id: string,
  name: string,
  createdAt: string,
  saveState: {
    day?: number;
    gold?: number;
    fame?: number;
    guildLevel?: number;
    xp?: { mainXp?: number };
  }
): WorldMeta {
  const cleanName = name.trim().slice(0, 60) || 'Unnamed Forge';
  return {
    id: sanitizeWorldId(id),
    name: cleanName,
    createdAt: createdAt || new Date().toISOString(),
    lastPlayedAt: new Date().toISOString(),
    day: Math.max(1, Math.floor(Number(saveState.day) || 1)),
    mainLevel: Math.max(1, Math.floor(Number(saveState.xp?.mainXp) || 1)),
    gold: Math.max(0, Math.floor(Number(saveState.gold) || 0)),
    fame: Math.max(0, Math.floor(Number(saveState.fame) || 0)),
    guildLevel: Math.max(1, Math.floor(Number(saveState.guildLevel) || 1)),
  };
}

function joinPath(base: string, ...parts: string[]): string {
  const sep = base.includes('\\') && !base.startsWith('/') ? '\\' : '/';
  const cleanedBase = base.replace(/[\\/]+$/, '');
  const cleanedParts = parts.map((p) => p.replace(/^[\\/]+|[\\/]+$/g, ''));
  return [cleanedBase, ...cleanedParts].join(sep);
}

// -----------------------------------------------------------------------------
// IndexedDB Helpers
// -----------------------------------------------------------------------------
interface IdbWorldEntry {
  id: string;
  meta: WorldMeta;
  save: unknown;
  backup?: unknown;
}

const EMERGENCY_SAVE_PREFIX = 'ember_emergency_save_';

interface EmergencySaveSnapshot {
  meta: WorldMeta;
  save: unknown;
  savedAt: number;
}

function readEmergencySnapshot(worldId: string): EmergencySaveSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(`${EMERGENCY_SAVE_PREFIX}${worldId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EmergencySaveSnapshot>;
    if (!parsed || !parsed.meta || !parsed.save || typeof parsed.save !== 'object') {
      return null;
    }
    return {
      meta: { ...parsed.meta, id: worldId },
      save: parsed.save,
      savedAt: Number(parsed.savedAt) || Date.parse(parsed.meta.lastPlayedAt) || 0,
    };
  } catch {
    return null;
  }
}

function writeEmergencySnapshot(worldId: string, meta: WorldMeta, save: unknown): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: EmergencySaveSnapshot = {
      meta: { ...meta, id: worldId },
      save,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(`${EMERGENCY_SAVE_PREFIX}${worldId}`, JSON.stringify(payload));
  } catch {
    // Ignore localStorage quota or private mode errors
  }
}

function clearEmergencySnapshot(worldId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(`${EMERGENCY_SAVE_PREFIX}${worldId}`);
  } catch {
    // Ignore storage access error
  }
}

function listEmergencySnapshots(): Map<string, EmergencySaveSnapshot> {
  const result = new Map<string, EmergencySaveSnapshot>();
  if (typeof window === 'undefined' || !window.localStorage) return result;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(EMERGENCY_SAVE_PREFIX)) continue;
      const worldId = key.slice(EMERGENCY_SAVE_PREFIX.length);
      if (!WORLD_ID_REGEX.test(worldId)) continue;
      const snap = readEmergencySnapshot(worldId);
      if (snap) result.set(worldId, snap);
    }
  } catch {
    // Ignore storage access error
  }
  return result;
}

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function openEmberDb(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      cachedDbPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_SETTINGS_STORE)) {
        db.createObjectStore(IDB_SETTINGS_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_WORLDS_STORE)) {
        db.createObjectStore(IDB_WORLDS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        cachedDbPromise = null;
      };
      db.onerror = () => {
        cachedDbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      cachedDbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
    req.onblocked = () => {
      cachedDbPromise = null;
    };
  });
  return cachedDbPromise;
}

async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openEmberDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName: string, value: unknown, key?: IDBValidKey): Promise<void> {
  const db = await openEmberDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = key !== undefined ? store.put(value, key) : store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openEmberDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openEmberDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// -----------------------------------------------------------------------------
// Backend Detection & Implementation
// -----------------------------------------------------------------------------
interface ResolvedBackend {
  mode: StorageBackendMode;
  saveRoot: string | null;
}

let cachedBackendPromise: Promise<ResolvedBackend> | null = null;
let resolvedBackend: ResolvedBackend | null = null;
let neutralinoInitPromise: Promise<boolean> | null = null;

function hasNeutralino(): boolean {
  return Boolean(
    typeof window !== 'undefined' &&
      window.Neutralino?.filesystem &&
      window.Neutralino?.os &&
      window.Neutralino?.app
  );
}

export function ensureNeutralinoReady(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (hasNeutralino()) {
    try {
      window.Neutralino?.init?.();
    } catch {
      // already initialized
    }
    return Promise.resolve(true);
  }
  if (!neutralinoInitPromise) {
    neutralinoInitPromise = (async () => {
      try {
        const res = await fetch('/neutralino.js', { cache: 'no-store' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !ct.includes('javascript')) return false;
        const scriptText = await res.text();
        if (!scriptText || scriptText.trimStart().startsWith('<')) return false;

        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = '/neutralino.js';
          script.async = false;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load neutralino.js'));
          document.head.appendChild(script);
        });

        if (window.Neutralino) {
          try {
            window.Neutralino.init?.();
          } catch {
            // ignore
          }
          return true;
        }
      } catch {
        // Not running under Neutralino
      }
      return false;
    })();
  }
  return neutralinoInitPromise;
}

async function ensureNeutralinoDir(dirPath: string): Promise<void> {
  try {
    await window.Neutralino!.filesystem.createDirectory(dirPath);
  } catch {
    // Directory already exists
  }
}

async function detectBackend(): Promise<ResolvedBackend> {
  await ensureNeutralinoReady();

  if (hasNeutralino()) {
    let docs: string | null = null;
    try {
      docs = await window.Neutralino!.os.getPath('documents');
    } catch {
      docs = null;
    }

    const saveRoot = docs
      ? joinPath(docs, 'EmberAndAnvil')
      : joinPath(window.NL_CWD || '.', 'saves', 'EmberAndAnvil');

    try {
      await ensureNeutralinoDir(saveRoot);
      await ensureNeutralinoDir(joinPath(saveRoot, 'worlds'));
      resolvedBackend = { mode: 'neutralino', saveRoot };
      return resolvedBackend;
    } catch {
      // fall through
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/storage/info', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && contentType.includes('application/json')) {
        const info = (await res.json()) as { mode?: string; saveRoot?: string };
        if (info?.mode === 'express') {
          resolvedBackend = {
            mode: 'express',
            saveRoot: typeof info.saveRoot === 'string' ? info.saveRoot : null,
          };
          return resolvedBackend;
        }
      }
    } catch {
      // Express server not reachable; fall back to IndexedDB
    }
  }

  resolvedBackend = { mode: 'indexeddb', saveRoot: null };
  return resolvedBackend;
}

function getBackend(): Promise<ResolvedBackend> {
  if (!cachedBackendPromise) {
    cachedBackendPromise = detectBackend();
  }
  return cachedBackendPromise;
}

class SaveStorageService {
  async getStorageInfo(): Promise<StorageInfo> {
    const backend = await getBackend();
    if (backend.mode === 'neutralino') {
      return {
        mode: 'neutralino',
        label: 'Desktop PC Folder',
        saveRoot: backend.saveRoot,
        canOpenFolder: true,
        canQuitNative: true,
      };
    }
    if (backend.mode === 'express') {
      return {
        mode: 'express',
        label: 'Local PC Save Folder',
        saveRoot: backend.saveRoot,
        canOpenFolder: true,
        canQuitNative: true,
      };
    }
    return {
      mode: 'indexeddb',
      label: 'Browser Storage (IndexedDB)',
      saveRoot: 'IndexedDB · ember_and_anvil_db',
      canOpenFolder: false,
      canQuitNative: false,
    };
  }

  async getSettings(): Promise<GlobalSettings> {
    const backend = await getBackend();
    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const settingsFile = joinPath(backend.saveRoot, 'settings.json');
      try {
        const raw = await window.Neutralino!.filesystem.readFile(settingsFile);
        return sanitizeGlobalSettings(JSON.parse(raw));
      } catch {
        return { ...DEFAULT_GLOBAL_SETTINGS };
      }
    }

    if (backend.mode === 'express') {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        if (res.ok) {
          return sanitizeGlobalSettings(await res.json());
        }
      } catch {
        // ignore
      }
      return { ...DEFAULT_GLOBAL_SETTINGS };
    }

    try {
      const raw = await idbGet<unknown>(IDB_SETTINGS_STORE, 'global');
      return raw ? sanitizeGlobalSettings(raw) : { ...DEFAULT_GLOBAL_SETTINGS };
    } catch {
      return { ...DEFAULT_GLOBAL_SETTINGS };
    }
  }

  async saveSettings(partial: Partial<GlobalSettings>): Promise<GlobalSettings> {
    const current = await this.getSettings();
    const merged = sanitizeGlobalSettings({ ...current, ...partial });
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      await ensureNeutralinoDir(backend.saveRoot);
      const settingsFile = joinPath(backend.saveRoot, 'settings.json');
      await window.Neutralino!.filesystem.writeFile(
        settingsFile,
        JSON.stringify(merged, null, 2)
      );
      return merged;
    }

    if (backend.mode === 'express') {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      return sanitizeGlobalSettings(await res.json());
    }

    await idbPut(IDB_SETTINGS_STORE, merged, 'global');
    return merged;
  }

  async listWorlds(): Promise<WorldMeta[]> {
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const worldsDir = joinPath(backend.saveRoot, 'worlds');
      await ensureNeutralinoDir(worldsDir);
      const entries = await window.Neutralino!.filesystem.readDirectory(worldsDir);
      const worlds: WorldMeta[] = [];
      for (const entry of entries) {
        if (entry.type !== 'DIRECTORY' || !WORLD_ID_REGEX.test(entry.entry)) continue;
        const wDir = joinPath(worldsDir, entry.entry);
        try {
          const metaRaw = await window.Neutralino!.filesystem.readFile(joinPath(wDir, 'meta.json'));
          const parsed = JSON.parse(metaRaw) as WorldMeta;
          if (parsed && parsed.name) {
            worlds.push({ ...parsed, id: entry.entry });
          }
        } catch {
          try {
            const saveRaw = await window.Neutralino!.filesystem.readFile(
              joinPath(wDir, 'save.json')
            );
            const saveObj = JSON.parse(saveRaw);
            worlds.push(
              buildWorldMeta(
                entry.entry,
                `Forge ${entry.entry}`,
                new Date().toISOString(),
                saveObj
              )
            );
          } catch {
            // skip unreadable folder
          }
        }
      }
      return worlds.sort(
        (a, b) => new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime()
      );
    }

    if (backend.mode === 'express') {
      const res = await fetch('/api/worlds', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load worlds');
      const data = (await res.json()) as { worlds?: WorldMeta[] };
      return Array.isArray(data.worlds) ? data.worlds : [];
    }

    const entries = await idbGetAll<IdbWorldEntry>(IDB_WORLDS_STORE);
    const byId = new Map<string, WorldMeta>();
    for (const entry of entries) {
      if (entry.meta?.id) {
        byId.set(entry.meta.id, entry.meta);
      }
    }

    const emergencySnaps = listEmergencySnapshots();
    for (const [id, snap] of emergencySnaps.entries()) {
      const idbMeta = byId.get(id);
      const snapTime = Date.parse(snap.meta.lastPlayedAt) || snap.savedAt || 0;
      const idbTime = idbMeta ? Date.parse(idbMeta.lastPlayedAt) || 0 : -1;
      if (!idbMeta || snapTime > idbTime) {
        byId.set(id, snap.meta);
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime()
    );
  }

  async loadWorld<TSave = unknown>(worldId: string): Promise<WorldRecord<TSave>> {
    const safeId = sanitizeWorldId(worldId);
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const wDir = joinPath(backend.saveRoot, 'worlds', safeId);
      let save: TSave | null = null;
      let restoredFromBackup = false;
      try {
        save = JSON.parse(
          await window.Neutralino!.filesystem.readFile(joinPath(wDir, 'save.json'))
        ) as TSave;
      } catch {
        save = JSON.parse(
          await window.Neutralino!.filesystem.readFile(joinPath(wDir, 'save.backup.json'))
        ) as TSave;
        restoredFromBackup = true;
      }
      let meta: WorldMeta;
      try {
        meta = JSON.parse(
          await window.Neutralino!.filesystem.readFile(joinPath(wDir, 'meta.json'))
        ) as WorldMeta;
      } catch {
        meta = buildWorldMeta(
          safeId,
          `Forge ${safeId}`,
          new Date().toISOString(),
          (save ?? {}) as Record<string, unknown>
        );
      }
      return { meta: { ...meta, id: safeId }, save, restoredFromBackup };
    }

    if (backend.mode === 'express') {
      const res = await fetch(`/api/worlds/${encodeURIComponent(safeId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`World "${safeId}" could not be loaded`);
      }
      const payload = (await res.json()) as {
        meta: WorldMeta;
        save: TSave;
        restoredFromBackup?: boolean;
      };
      return {
        meta: payload.meta,
        save: payload.save,
        restoredFromBackup: payload.restoredFromBackup,
      };
    }

    const entry = await idbGet<IdbWorldEntry>(IDB_WORLDS_STORE, safeId);
    const emergency = readEmergencySnapshot(safeId);
    if (emergency) {
      const emergTime = Date.parse(emergency.meta.lastPlayedAt) || emergency.savedAt || 0;
      const idbTime = entry?.meta ? Date.parse(entry.meta.lastPlayedAt) || 0 : -1;
      if (!entry || emergTime > idbTime) {
        try {
          await idbPut(IDB_WORLDS_STORE, {
            id: safeId,
            meta: emergency.meta,
            save: emergency.save,
            backup: entry?.save ?? entry?.backup ?? null,
          });
          clearEmergencySnapshot(safeId);
        } catch {
          // Keep emergency snapshot if IDB promotion fails
        }
        return {
          meta: emergency.meta,
          save: emergency.save as TSave,
          restoredFromBackup: true,
        };
      }
      clearEmergencySnapshot(safeId);
    }

    if (!entry) {
      throw new Error(`World "${safeId}" not found`);
    }
    const save = (entry.save ?? entry.backup) as TSave;
    if (!save) {
      throw new Error(`World "${safeId}" save data is missing`);
    }
    return {
      meta: entry.meta,
      save,
      restoredFromBackup: !entry.save && Boolean(entry.backup),
    };
  }

  async saveWorld(worldId: string, meta: WorldMeta, save: unknown): Promise<WorldMeta> {
    const safeId = sanitizeWorldId(worldId);
    const nextMeta: WorldMeta = {
      ...meta,
      id: safeId,
      lastPlayedAt: new Date().toISOString(),
    };
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const wDir = joinPath(backend.saveRoot, 'worlds', safeId);
      await ensureNeutralinoDir(joinPath(backend.saveRoot, 'worlds'));
      await ensureNeutralinoDir(wDir);
      const saveFile = joinPath(wDir, 'save.json');
      const backupFile = joinPath(wDir, 'save.backup.json');
      try {
        const existing = await window.Neutralino!.filesystem.readFile(saveFile);
        if (existing) {
          await window.Neutralino!.filesystem.writeFile(backupFile, existing);
        }
      } catch {
        // No existing save yet
      }
      await window.Neutralino!.filesystem.writeFile(saveFile, JSON.stringify(save, null, 2));
      await window.Neutralino!.filesystem.writeFile(
        joinPath(wDir, 'meta.json'),
        JSON.stringify(nextMeta, null, 2)
      );
      return nextMeta;
    }

    if (backend.mode === 'express') {
      const res = await fetch(`/api/worlds/${encodeURIComponent(safeId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta: nextMeta, save }),
      });
      if (!res.ok) throw new Error('Failed to save world to PC folder');
      const payload = (await res.json()) as { meta?: WorldMeta };
      return payload.meta ?? nextMeta;
    }

    const existing = await idbGet<IdbWorldEntry>(IDB_WORLDS_STORE, safeId);
    await idbPut(IDB_WORLDS_STORE, {
      id: safeId,
      meta: nextMeta,
      save,
      backup: existing?.save ?? existing?.backup ?? null,
    });
    clearEmergencySnapshot(safeId);
    return nextMeta;
  }

  saveWorldKeepalive(worldId: string, meta: WorldMeta, save: unknown): void {
    const safeId = sanitizeWorldId(worldId);
    const nextMeta: WorldMeta = {
      ...meta,
      id: safeId,
      lastPlayedAt: new Date().toISOString(),
    };

    if (resolvedBackend?.mode === 'neutralino' && resolvedBackend.saveRoot && hasNeutralino()) {
      const wDir = joinPath(resolvedBackend.saveRoot, 'worlds', safeId);
      try {
        void window.Neutralino!.filesystem
          .writeFile(joinPath(wDir, 'save.json'), JSON.stringify(save, null, 2))
          .catch(() => {});
        void window.Neutralino!.filesystem
          .writeFile(joinPath(wDir, 'meta.json'), JSON.stringify(nextMeta, null, 2))
          .catch(() => {});
      } catch {
        // ignore unload write error
      }
      return;
    }

    if (resolvedBackend?.mode === 'express') {
      try {
        const body = JSON.stringify({ meta: nextMeta, save });
        let sentBeacon = false;
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          sentBeacon = navigator.sendBeacon(
            `/api/worlds/${encodeURIComponent(safeId)}/beacon`,
            new Blob([body], { type: 'application/json' })
          );
        }
        if (!sentBeacon) {
          void fetch(`/api/worlds/${encodeURIComponent(safeId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: body.length < 60_000,
          }).catch(() => {});
        }
      } catch {
        // ignore unload error
      }
      return;
    }

    // Synchronous emergency backup guarantees progress survives tab close / reload in IndexedDB mode
    writeEmergencySnapshot(safeId, nextMeta, save);
    void this.saveWorld(safeId, nextMeta, save).catch(() => {});
  }

  async renameWorld(worldId: string, newName: string): Promise<WorldMeta> {
    const safeId = sanitizeWorldId(worldId);
    const cleanName = newName.trim().slice(0, 60);
    if (!cleanName) throw new Error('World name cannot be empty');
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const wDir = joinPath(backend.saveRoot, 'worlds', safeId);
      const metaFile = joinPath(wDir, 'meta.json');
      const raw = await window.Neutralino!.filesystem.readFile(metaFile);
      const meta = JSON.parse(raw) as WorldMeta;
      const updated = { ...meta, name: cleanName };
      await window.Neutralino!.filesystem.writeFile(metaFile, JSON.stringify(updated, null, 2));
      return updated;
    }

    if (backend.mode === 'express') {
      const res = await fetch(`/api/worlds/${encodeURIComponent(safeId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName }),
      });
      if (!res.ok) throw new Error('Failed to rename world');
      const data = (await res.json()) as { meta: WorldMeta };
      return data.meta;
    }

    const existing = await idbGet<IdbWorldEntry>(IDB_WORLDS_STORE, safeId);
    if (!existing) throw new Error('World not found');
    const updated: WorldMeta = { ...existing.meta, name: cleanName };
    await idbPut(IDB_WORLDS_STORE, { ...existing, meta: updated });
    return updated;
  }

  async deleteWorld(worldId: string): Promise<void> {
    const safeId = sanitizeWorldId(worldId);
    const backend = await getBackend();

    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const wDir = joinPath(backend.saveRoot, 'worlds', safeId);
      await window.Neutralino!.filesystem.remove(wDir);
      return;
    }

    if (backend.mode === 'express') {
      const res = await fetch(`/api/worlds/${encodeURIComponent(safeId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete world');
      return;
    }

    await idbDelete(IDB_WORLDS_STORE, safeId);
    clearEmergencySnapshot(safeId);
  }

  async openSaveFolder(): Promise<{ opened: boolean; message: string }> {
    const backend = await getBackend();
    if (backend.mode === 'neutralino' && backend.saveRoot) {
      const safePath = backend.saveRoot.replace(/["\r\n]/g, '');
      const nlOs = (window.NL_OS || navigator.platform || '').toLowerCase();
      if (nlOs.includes('win')) {
        await window.Neutralino!.os.execCommand(`explorer "${safePath}"`);
      } else if (nlOs.includes('darwin') || nlOs.includes('mac')) {
        await window.Neutralino!.os.execCommand(`open "${safePath}"`);
      } else {
        await window.Neutralino!.os.execCommand(`xdg-open "${safePath}"`);
      }
      return { opened: true, message: `Opened ${backend.saveRoot}` };
    }

    if (backend.mode === 'express') {
      try {
        const res = await fetch('/api/storage/open', { method: 'POST' });
        if (res.ok) {
          return {
            opened: true,
            message: `Opened ${backend.saveRoot ?? 'PC save folder'}`,
          };
        }
      } catch {
        // ignore
      }
      return {
        opened: false,
        message: `Save folder: ${backend.saveRoot ?? 'Documents/EmberAndAnvil'}`,
      };
    }

    return {
      opened: false,
      message:
        'Browser IndexedDB mode is active. Run `npm run build && npm start` for direct PC Documents/EmberAndAnvil folders.',
    };
  }

  async quitApp(): Promise<{ closed: boolean; message: string }> {
    const backend = await getBackend();

    if (backend.mode === 'neutralino') {
      try {
        await window.Neutralino!.app.exit();
        return { closed: true, message: 'Exiting Ember & Anvil...' };
      } catch {
        // fall through
      }
    }

    if (backend.mode === 'express') {
      try {
        await fetch('/api/quit', { method: 'POST', keepalive: true });
      } catch {
        // ignore
      }
    }

    try {
      window.close();
    } catch {
      // browsers block script window.close() on user-opened tabs
    }

    return {
      closed: false,
      message: 'Progress saved — you may close this tab.',
    };
  }
}

export const saveStorage = new SaveStorageService();

export function downloadWorldExport(meta: WorldMeta, save: unknown): void {
  const payload = {
    format: 'ember-and-anvil-world-v1',
    exportedAt: new Date().toISOString(),
    meta,
    save,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = meta.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'ember-forge';
  a.href = url;
  a.download = `${safeSlug}-day${meta.day}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedWorldFile(rawText: string): {
  name: string;
  save: Record<string, unknown>;
} {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON file.');
  }

  if (parsed.save && typeof parsed.save === 'object') {
    const saveObj = parsed.save as Record<string, unknown>;
    if (typeof saveObj.gold !== 'number') {
      throw new Error('World file is missing valid GameState data.');
    }
    const metaObj =
      parsed.meta && typeof parsed.meta === 'object'
        ? (parsed.meta as Record<string, unknown>)
        : {};
    const name =
      typeof metaObj.name === 'string' && metaObj.name.trim()
        ? metaObj.name.trim().slice(0, 60)
        : 'Imported Forge';
    return { name, save: saveObj };
  }

  // Raw GameState snapshot support
  if (typeof parsed.gold === 'number') {
    return { name: 'Imported Forge', save: parsed };
  }

  throw new Error('Unrecognized world save format.');
}
