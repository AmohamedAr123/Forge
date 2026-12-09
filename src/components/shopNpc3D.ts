import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  getModularAssetPaths,
  resolveModularLoadout,
  type ModularAssetPaths,
  type ModularNpcLoadout,
  type NpcRole,
  type NpcTraits,
} from '../data/npcParts';

export type NpcAnimMode = 'idle' | 'walk';
export type NpcGesture = 'none' | 'nod' | 'greet' | 'inspect';
export type NpcTextureQuality = 1024 | 512 | 256;

export interface BuildShopNpcOptions {
  deferFrames?: number;
}

export interface ShopCustomerRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  torsoPivot: THREE.Group;
  armRightPivot: THREE.Group;
  armLeftPivot: THREE.Group;
  legRightPivot: THREE.Group;
  legLeftPivot: THREE.Group;
  capePivot: THREE.Object3D | null;
  setAnimationState?: (mode: NpcAnimMode) => void;
  triggerGesture?: (gesture: NpcGesture) => void;
  update: (mode: NpcAnimMode, elapsed: number, delta: number, walkPhase?: number) => void;
  cleanup: () => void;
}

// ------------------------------------------------------------------
// TEXTURE QUALITY PREFERENCE (1024 | 512 | 256)
// ------------------------------------------------------------------
const NPC_TEX_QUALITY_KEY = 'ember_anvil_npc_tex_quality_v1';

function readInitialNpcTextureQuality(): NpcTextureQuality {
  try {
    const raw = Number(localStorage.getItem(NPC_TEX_QUALITY_KEY));
    if (raw === 256 || raw === 512 || raw === 1024) return raw;
  } catch {
    // ignore storage errors
  }
  return 1024;
}

let currentNpcTextureQuality: NpcTextureQuality = readInitialNpcTextureQuality();
let qualityRevision = 0;

export function getNpcTextureQuality(): NpcTextureQuality {
  return currentNpcTextureQuality;
}

// ------------------------------------------------------------------
// MODULE-LEVEL SHARED ASSET, TEXTURE, MATERIAL & GEOMETRY CACHES
// ------------------------------------------------------------------
const MODULAR_BASE_URL = '/assets/Modular_Parts/';
const PEASANT_NORMAL_URL = `${MODULAR_BASE_URL}T_Peasant_Normal.png`;
const PEASANT_ORM_URL = `${MODULAR_BASE_URL}T_Peasant_ORM.png`;
const RANGER_NORMAL_URL = `${MODULAR_BASE_URL}T_Ranger_Normal.png`;
const RANGER_ORM_URL = `${MODULAR_BASE_URL}T_Ranger_ORM.png`;
const MALE_SKIN_BASE_URL = `${MODULAR_BASE_URL}T_Regular_Male_Dark_BaseColor.png`;
const MALE_SKIN_NORMAL_URL = `${MODULAR_BASE_URL}T_Regular_Male_Normal.png`;
const MALE_SKIN_ROUGH_URL = `${MODULAR_BASE_URL}T_Regular_Male_Roughness.png`;
const FEMALE_SKIN_BASE_URL = `${MODULAR_BASE_URL}T_Regular_Female_Dark_BaseColor.png`;
const FEMALE_SKIN_NORMAL_URL = `${MODULAR_BASE_URL}T_Regular_Female_Normal.png`;
const FEMALE_SKIN_ROUGH_URL = `${MODULAR_BASE_URL}T_Regular_Female_Roughness.png`;

interface CachedEntry<T> {
  quality: NpcTextureQuality;
  promise: Promise<T>;
  value?: T;
}

interface MatMeta {
  name: string;
  vertexColors: boolean;
}

interface ActiveNpcEntry {
  getBodyScene: () => THREE.Object3D | null;
  paths: ModularAssetPaths;
  loadout: ModularNpcLoadout;
  isDisposed: () => boolean;
}

const gltfLoader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();
const imageCache = new Map<string, Promise<HTMLImageElement>>();
const textureCache = new Map<string, CachedEntry<THREE.Texture>>();
const materialCache = new Map<string, CachedEntry<THREE.MeshStandardMaterial>>();
const skinMatCache = new Map<string, THREE.MeshStandardMaterial>();
const hairMatCache = new Map<string, THREE.MeshStandardMaterial>();
const activeNpcs = new Set<ActiveNpcEntry>();

const _templatePlaceholderMat = new THREE.MeshBasicMaterial();

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedShadowMat: THREE.MeshBasicMaterial | null = null;
let sharedShadowGeo: THREE.PlaneGeometry | null = null;
let sharedNeckGeo: THREE.CylinderGeometry | null = null;
let sharedHeadGeo: THREE.SphereGeometry | null = null;
let sharedHairCapGeo: THREE.SphereGeometry | null = null;

function getSharedGeometries() {
  if (!sharedShadowGeo) sharedShadowGeo = new THREE.PlaneGeometry(0.76, 0.76);
  if (!sharedNeckGeo) sharedNeckGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12);
  if (!sharedHeadGeo) sharedHeadGeo = new THREE.SphereGeometry(0.15, 22, 18);
  if (!sharedHairCapGeo) {
    sharedHairCapGeo = new THREE.SphereGeometry(0.156, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  }
  return { sharedShadowGeo, sharedNeckGeo, sharedHeadGeo, sharedHairCapGeo };
}

function getContactShadowMaterial(): THREE.MeshBasicMaterial {
  if (cachedShadowMat) return cachedShadowMat;
  if (!cachedShadowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(5, 7, 11, 0.58)');
    g.addColorStop(0.55, 'rgba(5, 7, 11, 0.25)');
    g.addColorStop(1, 'rgba(5, 7, 11, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    cachedShadowTex = new THREE.CanvasTexture(canvas);
    cachedShadowTex.needsUpdate = true;
  }
  cachedShadowMat = new THREE.MeshBasicMaterial({
    map: cachedShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  return cachedShadowMat;
}

function getSharedSkinMat(matchedSkinHex: string): THREE.MeshStandardMaterial {
  let mat = skinMatCache.get(matchedSkinHex);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: matchedSkinHex,
      roughness: 0.68,
      metalness: 0.02,
    });
    skinMatCache.set(matchedSkinHex, mat);
  }
  return mat;
}

function getSharedHairMat(hairColor: string): THREE.MeshStandardMaterial {
  let mat = hairMatCache.get(hairColor);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: hairColor,
      roughness: 0.84,
      metalness: 0.05,
    });
    hairMatCache.set(hairColor, mat);
  }
  return mat;
}

function loadGltfCached(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = gltfLoader
      .loadAsync(url)
      .then((gltf) => {
        // Dispose throwaway default materials & embedded 1024px textures once;
        // every cloned NPC mesh binds our shared quality-aware materialCache instead.
        const matsToDispose = new Set<THREE.Material>();
        const texsToDispose = new Set<THREE.Texture>();

        gltf.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;

          const collectMeta = (m: THREE.Material): MatMeta => {
            matsToDispose.add(m);
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) texsToDispose.add(std.map);
            if (std.normalMap) texsToDispose.add(std.normalMap);
            if (std.roughnessMap) texsToDispose.add(std.roughnessMap);
            if (std.metalnessMap) texsToDispose.add(std.metalnessMap);
            if (std.aoMap) texsToDispose.add(std.aoMap);
            if (std.emissiveMap) texsToDispose.add(std.emissiveMap);
            return { name: m.name, vertexColors: Boolean(m.vertexColors) };
          };

          if (Array.isArray(mesh.material)) {
            mesh.userData.__matMeta = mesh.material.map(collectMeta);
            mesh.material = mesh.material.map(() => _templatePlaceholderMat);
          } else if (mesh.material) {
            mesh.userData.__matMeta = collectMeta(mesh.material);
            mesh.material = _templatePlaceholderMat;
          }
        });

        texsToDispose.forEach((t) => t.dispose());
        matsToDispose.forEach((m) => m.dispose());
        return gltf;
      })
      .catch((err) => {
        gltfCache.delete(url);
        throw err;
      });
    gltfCache.set(url, pending);
  }
  return pending;
}

function loadImageCached(url: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (err) => {
        imageCache.delete(url);
        reject(err);
      };
      img.src = url;
    });
    imageCache.set(url, pending);
  }
  return pending;
}

function loadTextureCached(
  url: string,
  quality: NpcTextureQuality,
  isSrgb: boolean
): Promise<THREE.Texture> {
  const key = `${url}:${quality}:${isSrgb ? 'srgb' : 'lin'}`;
  const existing = textureCache.get(key);
  if (existing) return existing.promise;

  const entry: CachedEntry<THREE.Texture> = {
    quality,
    promise: loadImageCached(url)
      .then((img) => {
        let tex: THREE.Texture;
        if (quality < 1024 && (img.naturalWidth > quality || img.naturalHeight > quality)) {
          const canvas = document.createElement('canvas');
          canvas.width = quality;
          canvas.height = quality;
          const ctx = canvas.getContext('2d')!;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, quality, quality);
          tex = new THREE.CanvasTexture(canvas);
        } else {
          tex = new THREE.Texture(img);
        }
        tex.flipY = false;
        tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        entry.value = tex;
        return tex;
      })
      .catch((err) => {
        if (textureCache.get(key) === entry) {
          textureCache.delete(key);
        }
        throw err;
      }),
  };

  textureCache.set(key, entry);
  return entry.promise;
}

function getMatchedSkinColor(skinTintHex: string): THREE.Color {
  return new THREE.Color(skinTintHex).lerp(new THREE.Color(0xffffff), 0.35);
}

function getSharedModularMaterial(
  meta: MatMeta,
  paths: ModularAssetPaths,
  loadout: ModularNpcLoadout,
  quality: NpcTextureQuality
): Promise<THREE.MeshStandardMaterial> {
  const vcFlag = meta.vertexColors ? 'vc' : 'novc';
  const variantKey =
    meta.name === 'MI_Peasant'
      ? paths.peasantBaseColorUrl
      : meta.name === 'MI_Ranger'
      ? paths.rangerBaseColorUrl
      : meta.name === 'MI_Regular_Male' || meta.name === 'MI_Regular_Female'
      ? loadout.skinTintHex
      : 'default';

  const key = `${meta.name}:${variantKey}:${quality}:${vcFlag}`;
  const existing = materialCache.get(key);
  if (existing) return existing.promise;

  let buildPromise: Promise<THREE.MeshStandardMaterial>;

  if (meta.name === 'MI_Peasant') {
    buildPromise = Promise.all([
      loadTextureCached(paths.peasantBaseColorUrl, quality, true),
      loadTextureCached(PEASANT_NORMAL_URL, quality, false),
      loadTextureCached(PEASANT_ORM_URL, quality, false),
    ]).then(([map, normalMap, ormMap]) => {
      return new THREE.MeshStandardMaterial({
        name: meta.name,
        color: 0xffffff,
        map,
        normalMap,
        roughnessMap: ormMap,
        metalnessMap: ormMap,
        roughness: 1,
        metalness: 1,
        side: THREE.DoubleSide,
        vertexColors: meta.vertexColors,
      });
    });
  } else if (meta.name === 'MI_Ranger') {
    buildPromise = Promise.all([
      loadTextureCached(paths.rangerBaseColorUrl, quality, true),
      loadTextureCached(RANGER_NORMAL_URL, quality, false),
      loadTextureCached(RANGER_ORM_URL, quality, false),
    ]).then(([map, normalMap, ormMap]) => {
      return new THREE.MeshStandardMaterial({
        name: meta.name,
        color: 0xffffff,
        map,
        normalMap,
        roughnessMap: ormMap,
        metalnessMap: ormMap,
        roughness: 1,
        metalness: 1,
        side: THREE.DoubleSide,
        vertexColors: meta.vertexColors,
      });
    });
  } else if (meta.name === 'MI_Regular_Male') {
    buildPromise = Promise.all([
      loadTextureCached(MALE_SKIN_BASE_URL, quality, true),
      loadTextureCached(MALE_SKIN_NORMAL_URL, quality, false),
      loadTextureCached(MALE_SKIN_ROUGH_URL, quality, false),
    ]).then(([map, normalMap, roughnessMap]) => {
      return new THREE.MeshStandardMaterial({
        name: meta.name,
        color: getMatchedSkinColor(loadout.skinTintHex),
        map,
        normalMap,
        roughnessMap,
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide,
        vertexColors: meta.vertexColors,
      });
    });
  } else if (meta.name === 'MI_Regular_Female') {
    buildPromise = Promise.all([
      loadTextureCached(FEMALE_SKIN_BASE_URL, quality, true),
      loadTextureCached(FEMALE_SKIN_NORMAL_URL, quality, false),
      loadTextureCached(FEMALE_SKIN_ROUGH_URL, quality, false),
    ]).then(([map, normalMap, roughnessMap]) => {
      return new THREE.MeshStandardMaterial({
        name: meta.name,
        color: getMatchedSkinColor(loadout.skinTintHex),
        map,
        normalMap,
        roughnessMap,
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide,
        vertexColors: meta.vertexColors,
      });
    });
  } else {
    buildPromise = Promise.resolve(
      new THREE.MeshStandardMaterial({
        name: meta.name,
        roughness: 0.85,
        metalness: 0.05,
        side: THREE.DoubleSide,
        vertexColors: meta.vertexColors,
      })
    );
  }

  const entry: CachedEntry<THREE.MeshStandardMaterial> = {
    quality,
    promise: buildPromise
      .then((mat) => {
        entry.value = mat;
        return mat;
      })
      .catch((err) => {
        if (materialCache.get(key) === entry) {
          materialCache.delete(key);
        }
        throw err;
      }),
  };

  materialCache.set(key, entry);
  return entry.promise;
}

async function applyModularMaterials(
  bodyScene: THREE.Object3D,
  paths: ModularAssetPaths,
  loadout: ModularNpcLoadout,
  quality: NpcTextureQuality
): Promise<void> {
  const tasks: Array<Promise<void>> = [];

  bodyScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const rawMeta = mesh.userData.__matMeta as MatMeta | MatMeta[] | undefined;
    if (!rawMeta) return;

    if (Array.isArray(rawMeta)) {
      tasks.push(
        Promise.all(rawMeta.map((m) => getSharedModularMaterial(m, paths, loadout, quality))).then(
          (resolved) => {
            mesh.material = resolved;
          }
        )
      );
    } else {
      tasks.push(
        getSharedModularMaterial(rawMeta, paths, loadout, quality).then((resolved) => {
          mesh.material = resolved;
        })
      );
    }
  });

  await Promise.all(tasks);
}

function disposeInactiveQualityAssets(activeQuality: NpcTextureQuality) {
  for (const [key, entry] of materialCache.entries()) {
    if (entry.quality !== activeQuality) {
      materialCache.delete(key);
      if (entry.value) {
        entry.value.dispose();
      } else {
        entry.promise.then((m) => m.dispose()).catch(() => {});
      }
    }
  }
  for (const [key, entry] of textureCache.entries()) {
    if (entry.quality !== activeQuality) {
      textureCache.delete(key);
      if (entry.value) {
        entry.value.dispose();
      } else {
        entry.promise.then((t) => t.dispose()).catch(() => {});
      }
    }
  }
}

export function setNpcTextureQuality(q: NpcTextureQuality): void {
  const changed = currentNpcTextureQuality !== q;
  currentNpcTextureQuality = q;
  try {
    localStorage.setItem(NPC_TEX_QUALITY_KEY, String(q));
  } catch {
    // ignore storage errors
  }
  if (!changed) return;

  const rev = ++qualityRevision;
  const swapPromises: Array<Promise<void>> = [];

  activeNpcs.forEach((npc) => {
    if (npc.isDisposed()) return;
    const bodyScene = npc.getBodyScene();
    if (!bodyScene) return;
    swapPromises.push(
      applyModularMaterials(bodyScene, npc.paths, npc.loadout, q)
        .then(() => {
          if (rev !== qualityRevision || npc.isDisposed()) return;
        })
        .catch((err) => {
          console.error('Failed to swap NPC texture quality:', err);
        })
    );
  });

  Promise.all(swapPromises).then(() => {
    if (rev === qualityRevision && currentNpcTextureQuality === q) {
      disposeInactiveQualityAssets(q);
    }
  });
}

// ------------------------------------------------------------------
// COLOR & CLEAN STYLIZED FACE CANVAS GENERATOR
// ------------------------------------------------------------------
function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [205, 160, 125];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, delta: number, alpha = 1): string {
  const [r, g, b] = parseHex(hex);
  const cr = Math.max(0, Math.min(255, Math.round(r + delta)));
  const cg = Math.max(0, Math.min(255, Math.round(g + delta)));
  const cb = Math.max(0, Math.min(255, Math.round(b + delta)));
  return alpha >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${alpha})`;
}

function mixHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const cr = Math.round(r1 + (r2 - r1) * t);
  const cg = Math.round(g1 + (g2 - g1) * t);
  const cb = Math.round(b1 + (b2 - b1) * t);
  return alpha >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${alpha})`;
}

function createNpcFaceTexture(traits: NpcTraits, matchedSkinHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const { eyeStyle, eyeColor, browStyle, hairColor } = traits;

  // Base skin color matched seamlessly to glTF arms/hands
  ctx.fillStyle = matchedSkinHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle soft volumetric lighting across the cranium
  const faceShade = ctx.createRadialGradient(256, 240, 28, 256, 256, 175);
  faceShade.addColorStop(0, shadeHex(matchedSkinHex, 10));
  faceShade.addColorStop(0.65, matchedSkinHex);
  faceShade.addColorStop(1, mixHex(matchedSkinHex, '#2A1610', 0.16));
  ctx.fillStyle = faceShade;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle nose bridge & tip shadow
  ctx.fillStyle = shadeHex(matchedSkinHex, 12, 0.35);
  ctx.fillRect(252, 232, 8, 34);
  ctx.fillStyle = mixHex(matchedSkinHex, '#2B130B', 0.28, 0.36);
  ctx.beginPath();
  ctx.ellipse(256, 272, 12, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clean stylized eyes
  const eyeRy = eyeStyle % 3 === 1 ? 6.5 : 8.0;
  [224, 288].forEach((ex, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const slant = eyeStyle === 4 || eyeStyle === 9 ? -2.0 * dir : 0;

    ctx.beginPath();
    ctx.moveTo(ex - 15, 240 - slant);
    ctx.quadraticCurveTo(ex, 240 - eyeRy * 1.4, ex + 15, 240 + slant);
    ctx.quadraticCurveTo(ex, 240 + eyeRy * 1.3, ex - 15, 240 - slant);
    ctx.closePath();

    const sclera = ctx.createLinearGradient(ex, 232, ex, 248);
    sclera.addColorStop(0, '#E2E8F0');
    sclera.addColorStop(0.4, '#F8FAFC');
    sclera.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = sclera;
    ctx.fill();

    ctx.save();
    ctx.clip();

    const ig = ctx.createRadialGradient(ex - 1.2, 239, 1.4, ex, 240, 7.6);
    ig.addColorStop(0, shadeHex(eyeColor, 40));
    ig.addColorStop(0.65, eyeColor);
    ig.addColorStop(1, shadeHex(eyeColor, -50));
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ex, 240, 7.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090B10';
    ctx.beginPath();
    ctx.arc(ex, 240, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 2.3, 237.8, 2.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.strokeStyle = mixHex(matchedSkinHex, '#1A0E0A', 0.72);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 15, 240 - slant);
    ctx.quadraticCurveTo(ex, 240 - eyeRy * 1.42, ex + 15, 240 + slant);
    ctx.stroke();
  });

  // Soft natural eyebrows
  ctx.strokeStyle = mixHex(hairColor, matchedSkinHex, 0.18, 0.85);
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  [224, 288].forEach((bx, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.beginPath();
    if (browStyle % 4 === 1) {
      ctx.moveTo(bx - 15 * dir, 219);
      ctx.lineTo(bx + 15 * dir, 222);
    } else {
      ctx.moveTo(bx - 15, 221);
      ctx.quadraticCurveTo(bx, 214, bx + 15, 221);
    }
    ctx.stroke();
  });

  // Calm neutral mouth
  ctx.fillStyle = mixHex(matchedSkinHex, '#7F1D1D', 0.2, 0.35);
  ctx.beginPath();
  ctx.ellipse(256, 305, 14, 4.2, 0, 0, Math.PI);
  ctx.fill();

  ctx.strokeStyle = mixHex(matchedSkinHex, '#3A1812', 0.65, 0.85);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(238, 303);
  ctx.quadraticCurveTo(256, 307, 274, 303);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ------------------------------------------------------------------
// PRE-ALLOCATED SCRATCH MATH (Zero per-frame GC pressure)
// ------------------------------------------------------------------
const _qDeltaX = new THREE.Quaternion();
const _qDeltaY = new THREE.Quaternion();
const _qDeltaZ = new THREE.Quaternion();
const _qCombined = new THREE.Quaternion();
const _localX = new THREE.Vector3(1, 0, 0);
const _worldAxisX = new THREE.Vector3(1, 0, 0);
const _worldAxisY = new THREE.Vector3(0, 1, 0);
const _worldAxisZ = new THREE.Vector3(0, 0, 1);
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();

interface BoneDriver {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  charX: THREE.Vector3;
  charY: THREE.Vector3;
  charZ: THREE.Vector3;
}

function makeBoneDriver(bone: THREE.Bone, rootQuatInv: THREE.Quaternion): BoneDriver {
  const worldRestQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(worldRestQuat);
  const charRestInv = worldRestQuat.clone().premultiply(rootQuatInv).invert();

  return {
    bone,
    restQuat: bone.quaternion.clone(),
    restPos: bone.position.clone(),
    charX: _worldAxisX.clone().applyQuaternion(charRestInv).normalize(),
    charY: _worldAxisY.clone().applyQuaternion(charRestInv).normalize(),
    charZ: _worldAxisZ.clone().applyQuaternion(charRestInv).normalize(),
  };
}

function setBoneCharRotation(driver: BoneDriver | undefined, rx: number, ry: number, rz: number) {
  if (!driver) return;
  _qCombined.copy(driver.restQuat);
  if (Math.abs(ry) > 1e-5) {
    _qDeltaY.setFromAxisAngle(driver.charY, ry);
    _qCombined.multiply(_qDeltaY);
  }
  if (Math.abs(rx) > 1e-5) {
    _qDeltaX.setFromAxisAngle(driver.charX, rx);
    _qCombined.multiply(_qDeltaX);
  }
  if (Math.abs(rz) > 1e-5) {
    _qDeltaZ.setFromAxisAngle(driver.charZ, rz);
    _qCombined.multiply(_qDeltaZ);
  }
  driver.bone.quaternion.copy(_qCombined);
}

function setBoneLocalX(driver: BoneDriver | undefined, localRx: number, localRz = 0) {
  if (!driver) return;
  _qCombined.copy(driver.restQuat);
  if (Math.abs(localRx) > 1e-5) {
    _qDeltaX.setFromAxisAngle(_localX, localRx);
    _qCombined.multiply(_qDeltaX);
  }
  if (Math.abs(localRz) > 1e-5) {
    _qDeltaZ.setFromAxisAngle(driver.charZ, localRz);
    _qCombined.multiply(_qDeltaZ);
  }
  driver.bone.quaternion.copy(_qCombined);
}

// ------------------------------------------------------------------
// CLEAN STYLIZED HEAD ATTACHMENT (Mounted inside master glTF Head bone)
// ------------------------------------------------------------------
function buildHeadAttachment(
  traits: NpcTraits,
  skinTintHex: string,
  isFemale: boolean,
  hasHood: boolean,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T
) {
  const { sharedNeckGeo, sharedHeadGeo, sharedHairCapGeo } = getSharedGeometries();
  const matchedSkinHex = `#${getMatchedSkinColor(skinTintHex).getHexString()}`;

  const headHolder = new THREE.Group();
  headHolder.position.set(0, isFemale ? 0.068 : 0.072, 0.0);

  const skinMat = getSharedSkinMat(matchedSkinHex);
  const faceTex = trackTex(createNpcFaceTexture(traits, matchedSkinHex));
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 })
  );

  // Smooth neck bridge down into glTF shirt collar
  const neckMesh = new THREE.Mesh(sharedNeckGeo, skinMat);
  neckMesh.position.set(0, -0.09, -0.015);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  headHolder.add(neckMesh);

  // Cranium scaled cleanly so it fits inside Ranger Head_Hood without clipping
  const scaleFactor = isFemale ? 0.78 : 0.81;
  const craniumRoot = new THREE.Group();
  craniumRoot.scale.setScalar(scaleFactor);
  headHolder.add(craniumRoot);

  const headSphere = new THREE.Mesh(sharedHeadGeo, faceMat);
  headSphere.scale.set(0.91, 1.04, 0.94);
  headSphere.rotation.y = -Math.PI / 2;
  headSphere.castShadow = true;
  headSphere.receiveShadow = true;
  craniumRoot.add(headSphere);

  // Clean form-fitting hair cap ONLY when hasHood === false (and hairStyle > 0)
  if (!hasHood && traits.hairStyle > 0) {
    const hairMat = getSharedHairMat(traits.hairColor);
    const hairCap = new THREE.Mesh(sharedHairCapGeo, hairMat);
    hairCap.scale.set(0.94, 1.05, 0.98);
    hairCap.position.y = 0.015;
    hairCap.castShadow = true;
    craniumRoot.add(hairCap);
  }

  return headHolder;
}

function waitAnimationFrames(count: number, isCancelled: () => boolean): Promise<void> {
  if (count <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    let remaining = count;
    const step = () => {
      if (isCancelled()) {
        resolve();
        return;
      }
      remaining -= 1;
      if (remaining <= 0) {
        resolve();
      } else {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  });
}

// ------------------------------------------------------------------
// MAIN BUILDER (Synchronous Rig Return + Async Modular glTF Hydration)
// ------------------------------------------------------------------
export function buildShopCustomer3D(
  traits: NpcTraits,
  role?: NpcRole,
  options?: BuildShopNpcOptions
): ShopCustomerRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Soft Ground Contact Shadow (shared geometry + material)
  const { sharedShadowGeo: shadowGeo } = getSharedGeometries();
  const contactShadow = new THREE.Mesh(shadowGeo, getContactShadowMaterial());
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  group.add(contactShadow);

  // Proxy pivots kept for backwards-compatible caller access
  const headPivot = new THREE.Group();
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.84, 0);
  const armRightPivot = new THREE.Group();
  const armLeftPivot = new THREE.Group();
  const legRightPivot = new THREE.Group();
  const legLeftPivot = new THREE.Group();
  group.add(torsoPivot, legRightPivot, legLeftPivot);
  torsoPivot.add(headPivot, armRightPivot, armLeftPivot);

  const modelRoot = new THREE.Group();
  group.add(modelRoot);

  const loadout = resolveModularLoadout(traits, role);
  const paths = getModularAssetPaths(loadout);
  const isFemale = loadout.gender === 'female';
  const deferFrames = Math.max(0, options?.deferFrames ?? 0);

  let disposed = false;
  let currentMode: NpcAnimMode = 'idle';
  let blendWalk = 0;
  let smoothedHeadYaw = 0;
  let smoothedHeadPitch = 0;
  let gestureType: NpcGesture = 'none';
  let gestureTimer = 0;

  const phaseOffset = (traits.faceShape * 1.7 + traits.hairStyle * 0.9) % 6.28;

  // Populated once async glTF assembly completes
  let bodySceneRef: THREE.Object3D | null = null;
  let drivers: Record<string, BoneDriver | undefined> = {};

  const registryEntry: ActiveNpcEntry = {
    getBodyScene: () => bodySceneRef,
    paths,
    loadout,
    isDisposed: () => disposed,
  };
  activeNpcs.add(registryEntry);

  const applyPose = (
    walkWeight: number,
    elapsed: number,
    walkPhase: number,
    headYaw: number,
    headPitch: number,
    gType: NpcGesture,
    gTime: number
  ) => {
    const pelvis = drivers.pelvis;
    const spine1 = drivers.spine_01;
    const spine2 = drivers.spine_02;
    const spine3 = drivers.spine_03;
    const neck = drivers.neck_01;
    const head = drivers.Head;
    const clavL = drivers.clavicle_l;
    const clavR = drivers.clavicle_r;
    const upperArmL = drivers.upperarm_l;
    const upperArmR = drivers.upperarm_r;
    const lowerArmL = drivers.lowerarm_l;
    const lowerArmR = drivers.lowerarm_r;
    const handL = drivers.hand_l;
    const handR = drivers.hand_r;
    const thighL = drivers.thigh_l;
    const thighR = drivers.thigh_r;
    const calfL = drivers.calf_l;
    const calfR = drivers.calf_r;
    const footL = drivers.foot_l;
    const footR = drivers.foot_r;

    if (!pelvis) return;

    const tIdle = elapsed + phaseOffset;
    const breath = Math.sin(tIdle * 2.1);
    const sway = Math.sin(tIdle * 0.95);

    const gAmp =
      gType !== 'none' && gTime > 0 ? Math.sin(Math.min(1, 1 - gTime / 1.1) * Math.PI) : 0;
    const nodPitch = gType === 'nod' ? Math.sin(gTime * 11) * 0.18 * gAmp : 0;
    const greetLift = gType === 'greet' ? gAmp * 0.65 : 0;

    // 1. Pelvis vertical bob & counter-rotation
    const idleBob = breath * 0.005 * (1 - walkWeight);
    const walkBob = Math.abs(Math.cos(walkPhase)) * 0.028 * walkWeight;
    pelvis.bone.position.z = pelvis.restPos.z + idleBob + walkBob;
    pelvis.bone.position.x =
      pelvis.restPos.x +
      Math.sin(walkPhase) * 0.018 * walkWeight +
      sway * 0.008 * (1 - walkWeight);

    const pelvisYaw = Math.sin(walkPhase) * 0.085 * walkWeight + sway * 0.03 * (1 - walkWeight);
    const pelvisRoll = Math.cos(walkPhase) * 0.045 * walkWeight + sway * 0.015 * (1 - walkWeight);
    const pelvisPitch = 0.04 * walkWeight;
    setBoneCharRotation(pelvis, pelvisPitch, pelvisYaw, pelvisRoll);

    // 2. Spine breathing & opposite walk twist
    const spineTwist = -Math.sin(walkPhase) * 0.065 * walkWeight;
    setBoneCharRotation(spine1, breath * 0.014, spineTwist * 0.45, -pelvisRoll * 0.5);
    setBoneCharRotation(
      spine2,
      breath * 0.018 + (gType === 'inspect' ? 0.08 * gAmp : 0),
      spineTwist * 0.35,
      0
    );
    setBoneCharRotation(spine3, breath * 0.022, spineTwist * 0.2, 0);

    // 3. Neck & Head look tracking + idle subtle micro-glance
    const microYaw = Math.sin(tIdle * 0.62) * 0.04 * (1 - walkWeight);
    const totalHeadYaw = THREE.MathUtils.clamp(headYaw + microYaw, -0.72, 0.72);
    const totalHeadPitch = THREE.MathUtils.clamp(
      headPitch + nodPitch + breath * 0.015,
      -0.38,
      0.38
    );

    setBoneCharRotation(neck, totalHeadPitch * 0.35, totalHeadYaw * 0.35, 0);
    setBoneCharRotation(head, totalHeadPitch * 0.65, totalHeadYaw * 0.65, 0);

    // 4. Arms: Drop cleanly from glTF T-pose down beside hips
    const baseDrop = isFemale ? 1.31 : 1.25;
    setBoneCharRotation(clavL, 0, 0, -0.14);
    setBoneCharRotation(clavR, 0, 0, 0.14);

    const thighPitchL = -Math.sin(walkPhase) * 0.46 * walkWeight;
    const thighPitchR = Math.sin(walkPhase) * 0.46 * walkWeight;

    const armSwingL = -thighPitchL * 0.92 + Math.sin(tIdle * 1.45) * 0.03 * (1 - walkWeight);
    const armSwingR =
      -thighPitchR * 0.92 - Math.sin(tIdle * 1.45) * 0.03 * (1 - walkWeight) - greetLift;

    const armPitchL = -0.05 + armSwingL;
    const armPitchR = -0.05 + armSwingR;

    setBoneCharRotation(upperArmL, armPitchL, 0, -baseDrop);
    setBoneCharRotation(upperArmR, armPitchR, 0, baseDrop + greetLift * 0.35);

    const elbowL =
      0.24 + walkWeight * (0.14 + Math.max(0, -armSwingL) * 0.55) + (1 - walkWeight) * 0.06;
    const elbowR =
      0.24 +
      walkWeight * (0.14 + Math.max(0, -armSwingR) * 0.55) +
      (1 - walkWeight) * 0.06 +
      greetLift * 0.7;
    setBoneLocalX(lowerArmL, elbowL);
    setBoneLocalX(lowerArmR, elbowR);

    setBoneLocalX(handL, 0.08 + breath * 0.03);
    setBoneLocalX(handR, 0.08 - breath * 0.03);

    // 5. Legs: Sagittal swing + strictly backward knee bend
    setBoneCharRotation(thighL, thighPitchL, 0, 0.025 * (1 - walkWeight));
    setBoneCharRotation(thighR, thighPitchR, 0, -0.025 * (1 - walkWeight));

    const kneeL = 0.05 + walkWeight * (0.06 + Math.max(0, Math.cos(walkPhase)) * 0.72);
    const kneeR = 0.05 + walkWeight * (0.06 + Math.max(0, -Math.cos(walkPhase)) * 0.72);
    setBoneLocalX(calfL, kneeL);
    setBoneLocalX(calfR, kneeR);

    setBoneLocalX(footL, -kneeL * 0.32 + Math.sin(walkPhase) * 0.14 * walkWeight);
    setBoneLocalX(footR, -kneeR * 0.32 - Math.sin(walkPhase) * 0.14 * walkWeight);
  };

  // Stagger async loading / hydration across frames when deferFrames > 0
  waitAnimationFrames(deferFrames, () => disposed)
    .then(() => {
      if (disposed) return null;
      return Promise.all([
        loadGltfCached(paths.bodyUrl),
        loadGltfCached(paths.armsUrl),
        loadGltfCached(paths.legsUrl),
        loadGltfCached(paths.feetUrl),
        paths.hoodUrl ? loadGltfCached(paths.hoodUrl) : Promise.resolve(null),
        paths.pauldronUrl ? loadGltfCached(paths.pauldronUrl) : Promise.resolve(null),
      ]);
    })
    .then(async (loaded) => {
      if (!loaded || disposed) return;
      const [bodyGltf, armsGltf, legsGltf, feetGltf, hoodGltf, pauldronGltf] = loaded;

      const bodyScene = SkeletonUtils.clone(bodyGltf.scene);
      bodyScene.updateMatrixWorld(true);

      const boneByName = new Map<string, THREE.Bone>();
      let masterArmature: THREE.Object3D = bodyScene;
      bodyScene.traverse((obj) => {
        if (obj.name === 'Armature') {
          masterArmature = obj;
        }
        if ((obj as THREE.Bone).isBone) {
          boneByName.set(obj.name, obj as THREE.Bone);
        }
      });

      const hoodObjects: THREE.Object3D[] = [];
      const attachModularPart = (partGltf: GLTF | null, isHood = false) => {
        if (!partGltf) return;
        const cloned = SkeletonUtils.clone(partGltf.scene);
        const meshesToMove: THREE.SkinnedMesh[] = [];
        cloned.traverse((obj) => {
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            meshesToMove.push(obj as THREE.SkinnedMesh);
          }
        });

        for (let i = 0; i < meshesToMove.length; i++) {
          const skinned = meshesToMove[i];
          const oldSkeleton = skinned.skeleton;
          if (oldSkeleton) {
            const remappedBones = oldSkeleton.bones.map((b) => boneByName.get(b.name) ?? b);
            const sharedSkeleton = new THREE.Skeleton(remappedBones, oldSkeleton.boneInverses);
            skinned.bind(sharedSkeleton, skinned.bindMatrix);
          }
          masterArmature.add(skinned);
          if (isHood) {
            hoodObjects.push(skinned);
          }
        }
      };

      attachModularPart(armsGltf, false);
      attachModularPart(legsGltf, false);
      attachModularPart(feetGltf, false);
      attachModularPart(hoodGltf, true);
      attachModularPart(pauldronGltf, false);

      bodyScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      });

      // Bind shared cached materials (no per-mesh clones!)
      await applyModularMaterials(bodyScene, paths, loadout, currentNpcTextureQuality);
      if (disposed) return;

      // Attach clean stylized head inside master Head bone
      const headBone = boneByName.get('Head');
      if (headBone) {
        const headHolder = buildHeadAttachment(
          traits,
          loadout.skinTintHex,
          isFemale,
          loadout.hasHood,
          trackMat,
          trackTex
        );
        headBone.add(headHolder);
      }

      // Compute normalized scale (~1.77m male / ~1.69m female) excluding optional hood tip
      for (let i = 0; i < hoodObjects.length; i++) {
        hoodObjects[i].visible = false;
      }
      bodyScene.updateMatrixWorld(true);
      _tmpBox.setFromObject(bodyScene);
      _tmpBox.getSize(_tmpSize);
      const rawHeight = _tmpSize.y > 0.5 ? _tmpSize.y : 1.74;
      const targetHeight = isFemale ? 1.69 : 1.77;
      const normScale = THREE.MathUtils.clamp(targetHeight / rawHeight, 0.88, 1.12);
      bodyScene.scale.setScalar(normScale);
      bodyScene.updateMatrixWorld(true);

      _tmpBox.setFromObject(bodyScene);
      if (Number.isFinite(_tmpBox.min.y)) {
        bodyScene.position.y = -_tmpBox.min.y;
      }

      // Whenever loadout.hasHood is true, Head_Hood is ALWAYS visible
      for (let i = 0; i < hoodObjects.length; i++) {
        hoodObjects[i].visible = loadout.hasHood;
      }

      modelRoot.add(bodyScene);
      bodyScene.updateMatrixWorld(true);
      bodySceneRef = bodyScene;

      // Precompute bone drivers with exact character-space axis conversions
      const rootWorldQuatInv = new THREE.Quaternion();
      modelRoot.getWorldQuaternion(rootWorldQuatInv);
      rootWorldQuatInv.invert();

      const trackedBoneNames = [
        'pelvis',
        'spine_01',
        'spine_02',
        'spine_03',
        'neck_01',
        'Head',
        'clavicle_l',
        'clavicle_r',
        'upperarm_l',
        'upperarm_r',
        'lowerarm_l',
        'lowerarm_r',
        'hand_l',
        'hand_r',
        'thigh_l',
        'thigh_r',
        'calf_l',
        'calf_r',
        'foot_l',
        'foot_r',
      ];

      drivers = {};
      for (let i = 0; i < trackedBoneNames.length; i++) {
        const name = trackedBoneNames[i];
        const b = boneByName.get(name);
        if (b) {
          drivers[name] = makeBoneDriver(b, rootWorldQuatInv);
        }
      }

      // Immediately drop arms out of T-pose into natural idle stance on first frame
      applyPose(0, 0, 0, smoothedHeadYaw, smoothedHeadPitch, 'none', 0);
    })
    .catch((err) => {
      console.error('Failed to load modular NPC assets:', err);
    });

  const setAnimationState = (mode: NpcAnimMode) => {
    currentMode = mode;
  };

  const triggerGesture = (gesture: NpcGesture) => {
    gestureType = gesture;
    gestureTimer = gesture === 'none' ? 0 : 1.1;
  };

  const update = (mode: NpcAnimMode, elapsed: number, delta: number, walkPhase = elapsed * 6.0) => {
    currentMode = mode;
    const safeDelta = Math.min(0.08, Math.max(0, delta));

    const targetWalk = currentMode === 'walk' ? 1 : 0;
    blendWalk = THREE.MathUtils.damp(blendWalk, targetWalk, 9, safeDelta);

    smoothedHeadYaw = THREE.MathUtils.damp(smoothedHeadYaw, headPivot.rotation.y, 8, safeDelta);
    smoothedHeadPitch = THREE.MathUtils.damp(smoothedHeadPitch, headPivot.rotation.x, 8, safeDelta);

    if (gestureTimer > 0) {
      gestureTimer = Math.max(0, gestureTimer - safeDelta);
      if (gestureTimer === 0) gestureType = 'none';
    }

    applyPose(
      blendWalk,
      elapsed,
      walkPhase,
      smoothedHeadYaw,
      smoothedHeadPitch,
      gestureType,
      gestureTimer
    );
  };

  return {
    group,
    headPivot,
    torsoPivot,
    armRightPivot,
    armLeftPivot,
    legRightPivot,
    legLeftPivot,
    capePivot: null,
    setAnimationState,
    triggerGesture,
    update,
    cleanup: () => {
      disposed = true;
      activeNpcs.delete(registryEntry);
      bodySceneRef = null;
      disposables.forEach((d) => d.dispose());
    },
  };
}
