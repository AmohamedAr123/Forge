import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORLD_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

function resolveSaveRoot() {
  const docsDir = path.join(os.homedir(), 'Documents');
  try {
    if (fsSync.existsSync(docsDir) && fsSync.statSync(docsDir).isDirectory()) {
      return path.join(docsDir, 'EmberAndAnvil');
    }
  } catch {
    // fallback below
  }
  return path.resolve(__dirname, 'saves', 'EmberAndAnvil');
}

const SAVE_ROOT = resolveSaveRoot();
const SETTINGS_PATH = path.join(SAVE_ROOT, 'settings.json');
const WORLDS_DIR = path.join(SAVE_ROOT, 'worlds');
const DIST_DIR = path.resolve(__dirname, 'dist');

const DEFAULT_SETTINGS = {
  lookSensitivity: 1.0,
  invertY: false,
  npcTextureQuality: 512,
  castShadows: true,
  showWanderingNpcs: true,
  showParticles: true,
  enableBloom: true,
  lastWorldId: null,
};

async function ensureSaveDirs() {
  await fs.mkdir(SAVE_ROOT, { recursive: true });
  await fs.mkdir(WORLDS_DIR, { recursive: true });
}

function resolveSafeWorldDir(rawId) {
  if (typeof rawId !== 'string' || !WORLD_ID_REGEX.test(rawId)) {
    return null;
  }
  const resolved = path.resolve(WORLDS_DIR, rawId);
  if (!resolved.startsWith(WORLDS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

async function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`
  );
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

async function readJsonFile(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

function sanitizeSettings(input) {
  const src = input && typeof input === 'object' ? input : {};
  const sensRaw = Number(src.lookSensitivity);
  const lookSensitivity = Number.isFinite(sensRaw)
    ? Math.min(2.5, Math.max(0.2, Math.round(sensRaw * 100) / 100))
    : DEFAULT_SETTINGS.lookSensitivity;
  const qRaw = Number(src.npcTextureQuality);
  const npcTextureQuality = qRaw === 256 || qRaw === 512 || qRaw === 1024 ? qRaw : 512;
  const lastWorldId =
    typeof src.lastWorldId === 'string' && WORLD_ID_REGEX.test(src.lastWorldId)
      ? src.lastWorldId
      : null;

  return {
    lookSensitivity,
    invertY: typeof src.invertY === 'boolean' ? src.invertY : DEFAULT_SETTINGS.invertY,
    npcTextureQuality,
    castShadows:
      typeof src.castShadows === 'boolean' ? src.castShadows : DEFAULT_SETTINGS.castShadows,
    showWanderingNpcs:
      typeof src.showWanderingNpcs === 'boolean'
        ? src.showWanderingNpcs
        : DEFAULT_SETTINGS.showWanderingNpcs,
    showParticles:
      typeof src.showParticles === 'boolean'
        ? src.showParticles
        : DEFAULT_SETTINGS.showParticles,
    enableBloom:
      typeof src.enableBloom === 'boolean'
        ? src.enableBloom
        : DEFAULT_SETTINGS.enableBloom,
    lastWorldId,
  };
}

function sanitizeWorldMeta(id, rawMeta, saveData) {
  const m = rawMeta && typeof rawMeta === 'object' ? rawMeta : {};
  const s = saveData && typeof saveData === 'object' ? saveData : {};
  const now = new Date().toISOString();
  const rawName = typeof m.name === 'string' ? m.name.trim() : '';
  const name = (rawName || `Forge ${id}`).slice(0, 60);
  const createdAt =
    typeof m.createdAt === 'string' && m.createdAt.trim() ? m.createdAt : now;
  const lastPlayedAt =
    typeof m.lastPlayedAt === 'string' && m.lastPlayedAt.trim() ? m.lastPlayedAt : now;
  const day = Number.isFinite(Number(m.day))
    ? Math.max(1, Math.floor(Number(m.day)))
    : Math.max(1, Math.floor(Number(s.day) || 1));
  const mainLevel = Number.isFinite(Number(m.mainLevel))
    ? Math.max(1, Math.floor(Number(m.mainLevel)))
    : Math.max(1, Math.floor(Number(s.xp?.mainXp) || 1));
  const gold = Number.isFinite(Number(m.gold))
    ? Math.max(0, Math.floor(Number(m.gold)))
    : Math.max(0, Math.floor(Number(s.gold) || 0));
  const fame = Number.isFinite(Number(m.fame))
    ? Math.max(0, Math.floor(Number(m.fame)))
    : Math.max(0, Math.floor(Number(s.fame) || 0));
  const guildLevel = Number.isFinite(Number(m.guildLevel))
    ? Math.max(1, Math.floor(Number(m.guildLevel)))
    : Math.max(1, Math.floor(Number(s.guildLevel) || 1));

  return {
    id,
    name,
    createdAt,
    lastPlayedAt,
    day,
    mainLevel,
    gold,
    fame,
    guildLevel,
  };
}

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/storage/info', async (_req, res) => {
  try {
    await ensureSaveDirs();
    res.json({
      mode: 'express',
      saveRoot: SAVE_ROOT,
      worldsDir: WORLDS_DIR,
      settingsPath: SETTINGS_PATH,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to inspect save directory' });
  }
});

app.post('/api/storage/open', async (_req, res) => {
  try {
    await ensureSaveDirs();
    const platform = process.platform;
    let cmd = 'xdg-open';
    let args = [SAVE_ROOT];
    if (platform === 'win32') {
      cmd = 'explorer';
      args = [SAVE_ROOT];
    } else if (platform === 'darwin') {
      cmd = 'open';
      args = [SAVE_ROOT];
    }

    const child = spawn(cmd, args, {
      detached: true,
      stdio: 'ignore',
    });
    child.on('error', () => {
      // Ignore launcher errors on headless environments
    });
    child.unref();

    res.json({ ok: true, saveRoot: SAVE_ROOT });
  } catch {
    res.status(500).json({ error: 'Failed to open save folder' });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    await ensureSaveDirs();
    try {
      const parsed = await readJsonFile(SETTINGS_PATH);
      res.json(sanitizeSettings(parsed));
    } catch {
      res.json({ ...DEFAULT_SETTINGS });
    }
  } catch {
    res.status(500).json({ error: 'Failed to read settings' });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    await ensureSaveDirs();
    let existing = { ...DEFAULT_SETTINGS };
    try {
      existing = sanitizeSettings(await readJsonFile(SETTINGS_PATH));
    } catch {
      // ignore missing/corrupt file
    }
    const merged = sanitizeSettings({ ...existing, ...(req.body ?? {}) });
    await atomicWriteJson(SETTINGS_PATH, merged);
    res.json(merged);
  } catch {
    res.status(500).json({ error: 'Failed to write settings' });
  }
});

app.get('/api/worlds', async (_req, res) => {
  try {
    await ensureSaveDirs();
    const entries = await fs.readdir(WORLDS_DIR, { withFileTypes: true });
    const worlds = [];

    for (const entry of entries) {
      if (!entry.isDirectory() || !WORLD_ID_REGEX.test(entry.name)) continue;
      const worldDir = resolveSafeWorldDir(entry.name);
      if (!worldDir) continue;
      const metaPath = path.join(worldDir, 'meta.json');
      const savePath = path.join(worldDir, 'save.json');
      const backupPath = path.join(worldDir, 'save.backup.json');

      let meta = null;
      try {
        meta = await readJsonFile(metaPath);
      } catch {
        // try reconstructing from save.json or backup
        let saveData = null;
        try {
          saveData = await readJsonFile(savePath);
        } catch {
          try {
            saveData = await readJsonFile(backupPath);
          } catch {
            saveData = null;
          }
        }
        if (saveData) {
          meta = sanitizeWorldMeta(entry.name, null, saveData);
        }
      }

      if (meta) {
        worlds.push(sanitizeWorldMeta(entry.name, meta, null));
      }
    }

    worlds.sort(
      (a, b) => new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime()
    );
    res.json({ worlds });
  } catch {
    res.status(500).json({ error: 'Failed to list worlds' });
  }
});

app.get('/api/worlds/:id', async (req, res) => {
  const worldId = req.params.id;
  const worldDir = resolveSafeWorldDir(worldId);
  if (!worldDir) {
    res.status(400).json({ error: 'Invalid world ID' });
    return;
  }

  const savePath = path.join(worldDir, 'save.json');
  const backupPath = path.join(worldDir, 'save.backup.json');
  const metaPath = path.join(worldDir, 'meta.json');

  let saveData = null;
  let restoredFromBackup = false;

  try {
    saveData = await readJsonFile(savePath);
  } catch {
    try {
      saveData = await readJsonFile(backupPath);
      restoredFromBackup = true;
    } catch {
      res.status(404).json({ error: 'World save not found' });
      return;
    }
  }

  if (!saveData || typeof saveData !== 'object') {
    res.status(404).json({ error: 'World save data is invalid' });
    return;
  }

  let rawMeta = null;
  try {
    rawMeta = await readJsonFile(metaPath);
  } catch {
    rawMeta = null;
  }

  const meta = sanitizeWorldMeta(worldId, rawMeta, saveData);
  res.json({ id: worldId, meta, save: saveData, restoredFromBackup });
});

async function persistWorldSave(worldId, worldDir, body) {
  await ensureSaveDirs();
  await fs.mkdir(worldDir, { recursive: true });

  const savePath = path.join(worldDir, 'save.json');
  const backupPath = path.join(worldDir, 'save.backup.json');
  const metaPath = path.join(worldDir, 'meta.json');

  let existingMeta = null;
  try {
    existingMeta = await readJsonFile(metaPath);
  } catch {
    existingMeta = null;
  }

  try {
    await fs.access(savePath);
    await fs.copyFile(savePath, backupPath);
  } catch {
    // No prior save.json to back up yet
  }

  const nextMeta = sanitizeWorldMeta(
    worldId,
    {
      ...(existingMeta && typeof existingMeta === 'object' ? existingMeta : {}),
      ...(body.meta && typeof body.meta === 'object' ? body.meta : {}),
      lastPlayedAt: new Date().toISOString(),
    },
    body.save
  );

  await atomicWriteJson(savePath, body.save);
  await atomicWriteJson(metaPath, nextMeta);
  return nextMeta;
}

app.put('/api/worlds/:id', async (req, res) => {
  const worldId = req.params.id;
  const worldDir = resolveSafeWorldDir(worldId);
  if (!worldDir) {
    res.status(400).json({ error: 'Invalid world ID' });
    return;
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || !body.save || typeof body.save !== 'object') {
    res.status(400).json({ error: 'Missing world save payload' });
    return;
  }

  try {
    const nextMeta = await persistWorldSave(worldId, worldDir, body);
    res.json({ ok: true, meta: nextMeta });
  } catch {
    res.status(500).json({ error: 'Failed to save world' });
  }
});

app.post(
  '/api/worlds/:id/beacon',
  express.text({ type: '*/*', limit: '25mb' }),
  async (req, res) => {
    const worldId = req.params.id;
    const worldDir = resolveSafeWorldDir(worldId);
    if (!worldDir) {
      res.status(400).json({ error: 'Invalid world ID' });
      return;
    }

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid beacon JSON payload' });
        return;
      }
    }

    if (!body || typeof body !== 'object' || !body.save || typeof body.save !== 'object') {
      res.status(400).json({ error: 'Missing world save payload' });
      return;
    }

    try {
      const nextMeta = await persistWorldSave(worldId, worldDir, body);
      res.json({ ok: true, meta: nextMeta });
    } catch {
      res.status(500).json({ error: 'Failed to save world via beacon' });
    }
  }
);

app.patch('/api/worlds/:id', async (req, res) => {
  const worldId = req.params.id;
  const worldDir = resolveSafeWorldDir(worldId);
  if (!worldDir) {
    res.status(400).json({ error: 'Invalid world ID' });
    return;
  }

  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!rawName) {
    res.status(400).json({ error: 'World name cannot be empty' });
    return;
  }

  const metaPath = path.join(worldDir, 'meta.json');
  const savePath = path.join(worldDir, 'save.json');

  try {
    let existingMeta = null;
    try {
      existingMeta = await readJsonFile(metaPath);
    } catch {
      existingMeta = null;
    }

    let saveData = null;
    if (!existingMeta) {
      try {
        saveData = await readJsonFile(savePath);
      } catch {
        res.status(404).json({ error: 'World not found' });
        return;
      }
    }

    const nextMeta = sanitizeWorldMeta(
      worldId,
      {
        ...(existingMeta && typeof existingMeta === 'object' ? existingMeta : {}),
        name: rawName.slice(0, 60),
      },
      saveData
    );

    await atomicWriteJson(metaPath, nextMeta);
    res.json({ ok: true, meta: nextMeta });
  } catch {
    res.status(500).json({ error: 'Failed to rename world' });
  }
});

app.delete('/api/worlds/:id', async (req, res) => {
  const worldId = req.params.id;
  const worldDir = resolveSafeWorldDir(worldId);
  if (!worldDir) {
    res.status(400).json({ error: 'Invalid world ID' });
    return;
  }

  try {
    await fs.rm(worldDir, { recursive: true, force: true });
    res.json({ ok: true, id: worldId });
  } catch {
    res.status(500).json({ error: 'Failed to delete world' });
  }
});

let serverInstance = null;

app.post('/api/quit', (_req, res) => {
  res.json({ ok: true, message: 'Server shutting down cleanly' });
  setTimeout(() => {
    if (serverInstance) {
      serverInstance.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 750).unref();
    } else {
      process.exit(0);
    }
  }, 120);
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

if (fsSync.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    const indexPath = path.join(DIST_DIR, 'index.html');
    if (fsSync.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send('Production build not found. Run npm run build first.');
    }
  });
} else {
  app.get('/{*splat}', (_req, res) => {
    res
      .status(200)
      .send('Ember & Anvil API server running. Build the frontend with npm run build.');
  });
}

const PORT = Number(process.env.PORT) || 3000;

ensureSaveDirs()
  .then(() => {
    serverInstance = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Ember & Anvil server listening on http://localhost:${PORT}`);
      console.log(`PC save folder: ${SAVE_ROOT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize save directory:', err);
    process.exit(1);
  });
