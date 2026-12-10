export interface GlobalSettings {
  lookSensitivity: number;
  invertY: boolean;
  npcTextureQuality: 256 | 512 | 1024;
  castShadows: boolean;
  showWanderingNpcs: boolean;
  showParticles: boolean;
  enableBloom: boolean;
  lastWorldId: string | null;
}

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  lookSensitivity: 1.0,
  invertY: false,
  npcTextureQuality: 512,
  castShadows: true,
  showWanderingNpcs: true,
  showParticles: true,
  enableBloom: false,
  lastWorldId: null,
};

export interface WorldMeta {
  id: string;
  name: string;
  createdAt: string;
  lastPlayedAt: string;
  day: number;
  mainLevel: number;
  gold: number;
  fame: number;
  guildLevel: number;
}

export type StorageBackendMode = 'neutralino' | 'express' | 'indexeddb';

export interface StorageInfo {
  mode: StorageBackendMode;
  label: string;
  saveRoot: string | null;
  canOpenFolder: boolean;
  canQuitNative: boolean;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface WorldRecord<TSave = unknown> {
  meta: WorldMeta;
  save: TSave;
  restoredFromBackup?: boolean;
}
