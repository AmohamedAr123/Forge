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
  castShadows?: boolean;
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
  faceDetailMeshes: THREE.Object3D[];
  setFaceDetailVisible?: (visible: boolean) => void;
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

const BASE_CHAR_URL = '/assets/Base_characters/';
const MALE_HEAD_URL = `${BASE_CHAR_URL}Male_Head.gltf`;
const FEMALE_HEAD_URL = `${BASE_CHAR_URL}Female_Head.gltf`;
const MALE_EYES_EYEBROWS_URL = `${BASE_CHAR_URL}Male_Eyes&Eyebrows.gitf.gltf`;
const FEMALE_EYES_EYEBROWS_URL = `${BASE_CHAR_URL}Female_Eyes&Eyebrows.gitf.gltf`;
const MALE_BEARD_URL = `${BASE_CHAR_URL}Hair_Beard.gltf`;
const FEMALE_HAIR_URLS = [
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Long.gltf`,
  `${BASE_CHAR_URL}Hair_Buns.gltf`,
  `${BASE_CHAR_URL}Hair_BuzzedFemale.gltf`,
] as const;
const HOOD_FEMALE_HAIR_URLS = [
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Long.gltf`,
  `${BASE_CHAR_URL}Hair_BuzzedFemale.gltf`,
] as const;
const MALE_HAIR_URLS = [
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Buzzed.gltf`,
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Long.gltf`,
] as const;
const HOOD_MALE_HAIR_URLS = [
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Buzzed.gltf`,
  `${BASE_CHAR_URL}Hair_SimpleParted.gltf`,
  `${BASE_CHAR_URL}Hair_Long.gltf`,
] as const;

const HEAD_MALE_BASE_URL = `${BASE_CHAR_URL}T_Superhero_Male_Dark.png`;
const HEAD_MALE_NORMAL_URL = `${BASE_CHAR_URL}T_Superhero_Male_Normal.png`;
const HEAD_MALE_ROUGH_URL = `${BASE_CHAR_URL}T_Superhero_Male_Roughness.png`;
const HEAD_FEMALE_BASE_URL = `${BASE_CHAR_URL}T_Superhero_Female_Dark_BaseColor.png`;
const HEAD_FEMALE_NORMAL_URL = `${BASE_CHAR_URL}T_Superhero_Female_Normal.png`;
const HEAD_FEMALE_ROUGH_URL = `${BASE_CHAR_URL}T_Superhero_Female_Roughness.png`;
const HAIR_1_BASE_URL = `${BASE_CHAR_URL}T_Hair_1_BaseColor.png`;
const HAIR_1_NORMAL_URL = `${BASE_CHAR_URL}T_Hair_1_Normal.png`;
const HAIR_2_BASE_URL = `${BASE_CHAR_URL}T_Hair_2_BaseColor.png`;
const HAIR_2_NORMAL_URL = `${BASE_CHAR_URL}T_Hair_2_Normal.png`;
const EYE_BASE_URL = `${BASE_CHAR_URL}T_Eye_Brown.png`;
const EYE_NORMAL_URL = `${BASE_CHAR_URL}T_Eye_Normal.png`;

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
  hairColor: string;
  eyeColor: string;
  isDisposed: () => boolean;
}

const gltfLoader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();
const imageCache = new Map<string, Promise<HTMLImageElement>>();
const textureCache = new Map<string, CachedEntry<THREE.Texture>>();
const materialCache = new Map<string, CachedEntry<THREE.MeshStandardMaterial>>();
const fallbackMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
const activeNpcs = new Set<ActiveNpcEntry>();

let modularPartsAvailablePromise: Promise<boolean> | null = null;

function hasModularPartsAssets(): Promise<boolean> {
  if (!modularPartsAvailablePromise) {
    modularPartsAvailablePromise = fetch(`${MODULAR_BASE_URL}Male_Peasant_Body.gltf`)
      .then(async (res) => {
        if (!res.ok) return false;
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (ctype.includes('text/html')) return false;
        const snippet = (await res.text()).slice(0, 64).trimStart();
        return snippet.startsWith('{');
      })
      .catch(() => false);
  }
  return modularPartsAvailablePromise;
}

const _templatePlaceholderMat = new THREE.MeshBasicMaterial();

let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedShadowMat: THREE.MeshBasicMaterial | null = null;
let sharedShadowGeo: THREE.PlaneGeometry | null = null;

function getSharedShadowGeometry(): THREE.PlaneGeometry {
  if (!sharedShadowGeo) sharedShadowGeo = new THREE.PlaneGeometry(0.76, 0.76);
  return sharedShadowGeo;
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

const RICH_NATURAL_HAIR_COLORS = [
  '#1C1917', // Black
  '#3B2618', // Dark Brown
  '#5C3522', // Chestnut
  '#7A3422', // Auburn
  '#8F5E32', // Honey
  '#B88B4A', // Warm Blonde
] as const;

function resolveNaturalHairColor(traits: NpcTraits): string {
  const raw = (traits.hairColor || '').trim().toUpperCase();
  const seed = Math.abs(
    traits.faceShape * 13 + traits.hairStyle * 7 + traits.browStyle * 5 + traits.beardStyle * 3
  );

  switch (raw) {
    case '#1F1B18':
      return '#1C1917';
    case '#4A3222':
      return '#3B2618';
    case '#7C4728':
      return '#5C3522';
    case '#8C2D22':
      return '#7A3422';
    case '#B87D3B':
      return '#8F5E32';
    case '#D4B475':
      return '#B88B4A';
    case '#64748B':
    case '#E2E8F0':
      // Keep silver/grey rare (~8-10% of total NPCs) rather than 25%
      return seed % 10 < 4 ? '#8E949E' : RICH_NATURAL_HAIR_COLORS[seed % RICH_NATURAL_HAIR_COLORS.length];
    default:
      return raw || '#3B2618';
  }
}

function getHairTintColor(hairColor: string): THREE.Color {
  return new THREE.Color(hairColor);
}

function getEyeTintColor(eyeColor: string): THREE.Color {
  const normalized = (eyeColor || '').trim().toUpperCase();
  if (!normalized || normalized === '#92400E') {
    return new THREE.Color(0xffffff);
  }
  if (normalized === '#10B981') {
    return new THREE.Color(0xffffff).lerp(new THREE.Color('#D4E5D0'), 0.25);
  }
  if (normalized === '#F59E0B') {
    return new THREE.Color(0xffffff).lerp(new THREE.Color('#F3DEC2'), 0.22);
  }
  if (normalized === '#3B82F6' || normalized === '#64748B') {
    return new THREE.Color(0xffffff).lerp(new THREE.Color('#DCE3EC'), 0.22);
  }
  return new THREE.Color(0xffffff).lerp(new THREE.Color(eyeColor), 0.14);
}

interface HeadAssetSelection {
  headUrl: string;
  eyesAndEyebrowsUrl: string;
  hairUrl: string | null;
  beardUrl: string | null;
  hairColor: string;
  eyeColor: string;
}

function resolveHeadAssetConfig(
  traits: NpcTraits,
  loadout: ModularNpcLoadout
): HeadAssetSelection {
  const isFemale = loadout.gender === 'female';
  const headUrl = isFemale ? FEMALE_HEAD_URL : MALE_HEAD_URL;
  const eyesAndEyebrowsUrl = isFemale ? FEMALE_EYES_EYEBROWS_URL : MALE_EYES_EYEBROWS_URL;

  let hairUrl: string | null = null;
  if (isFemale) {
    const pool = loadout.hasHood ? HOOD_FEMALE_HAIR_URLS : FEMALE_HAIR_URLS;
    hairUrl = pool[Math.abs(traits.hairStyle) % pool.length];
  } else if (traits.hairStyle !== 0 && traits.hairStyle !== 12) {
    const pool = loadout.hasHood ? HOOD_MALE_HAIR_URLS : MALE_HAIR_URLS;
    hairUrl = pool[Math.abs(traits.hairStyle + traits.faceShape) % pool.length];
  }

  const beardUrl =
    !isFemale && Math.abs(traits.beardStyle) % 10 >= 6 ? MALE_BEARD_URL : null;

  return {
    headUrl,
    eyesAndEyebrowsUrl,
    hairUrl,
    beardUrl,
    hairColor: resolveNaturalHairColor(traits),
    eyeColor: traits.eyeColor || '#92400E',
  };
}

function getSharedModularMaterial(
  meta: MatMeta,
  paths: ModularAssetPaths,
  loadout: ModularNpcLoadout,
  hairColor: string,
  eyeColor: string,
  quality: NpcTextureQuality
): Promise<THREE.MeshStandardMaterial> {
  const vcFlag = meta.vertexColors ? 'vc' : 'novc';
  const variantKey =
    meta.name === 'MI_Peasant'
      ? paths.peasantBaseColorUrl
      : meta.name === 'MI_Ranger'
      ? paths.rangerBaseColorUrl
      : meta.name === 'MI_Regular_Male' ||
        meta.name === 'MI_Regular_Female' ||
        meta.name === 'MI_Superhero_Male' ||
        meta.name === 'MI_Superhero_Female'
      ? loadout.skinTintHex
      : meta.name === 'MI_Hair_1' || meta.name === 'MI_Hair_2'
      ? hairColor
      : meta.name === 'MI_Eyes'
      ? eyeColor
      : 'default';

  const key = `${meta.name}:${variantKey}:${quality}:${vcFlag}`;
  const existing = materialCache.get(key);
  if (existing) return existing.promise;

  const useMinimalMaps = quality <= 512;
  let buildPromise: Promise<THREE.MeshStandardMaterial>;

  if (meta.name === 'MI_Peasant') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(paths.peasantBaseColorUrl, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: 0xffffff,
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.DoubleSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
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
    buildPromise = useMinimalMaps
      ? loadTextureCached(paths.rangerBaseColorUrl, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: 0xffffff,
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.DoubleSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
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
    buildPromise = useMinimalMaps
      ? loadTextureCached(MALE_SKIN_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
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
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Regular_Female') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(FEMALE_SKIN_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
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
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Superhero_Male') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(HEAD_MALE_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
          loadTextureCached(HEAD_MALE_BASE_URL, quality, true),
          loadTextureCached(HEAD_MALE_NORMAL_URL, quality, false),
          loadTextureCached(HEAD_MALE_ROUGH_URL, quality, false),
        ]).then(([map, normalMap, roughnessMap]) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            normalMap,
            roughnessMap,
            roughness: 1,
            metalness: 0,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Superhero_Female') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(HEAD_FEMALE_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
          loadTextureCached(HEAD_FEMALE_BASE_URL, quality, true),
          loadTextureCached(HEAD_FEMALE_NORMAL_URL, quality, false),
          loadTextureCached(HEAD_FEMALE_ROUGH_URL, quality, false),
        ]).then(([map, normalMap, roughnessMap]) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getMatchedSkinColor(loadout.skinTintHex),
            map,
            normalMap,
            roughnessMap,
            roughness: 1,
            metalness: 0,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Hair_1') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(HAIR_1_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getHairTintColor(hairColor),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
          loadTextureCached(HAIR_1_BASE_URL, quality, true),
          loadTextureCached(HAIR_1_NORMAL_URL, quality, false),
        ]).then(([map, normalMap]) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getHairTintColor(hairColor),
            map,
            normalMap,
            roughness: 0.72,
            metalness: 0,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Hair_2') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(HAIR_2_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getHairTintColor(hairColor),
            map,
            roughness: 0.78,
            metalness: 0.05,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
          loadTextureCached(HAIR_2_BASE_URL, quality, true),
          loadTextureCached(HAIR_2_NORMAL_URL, quality, false),
        ]).then(([map, normalMap]) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getHairTintColor(hairColor),
            map,
            normalMap,
            roughness: 0.71,
            metalness: 0,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            vertexColors: meta.vertexColors,
          });
        });
  } else if (meta.name === 'MI_Eyes') {
    buildPromise = useMinimalMaps
      ? loadTextureCached(EYE_BASE_URL, quality, true).then((map) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getEyeTintColor(eyeColor),
            map,
            roughness: 0.35,
            metalness: 0,
            side: THREE.FrontSide,
            vertexColors: meta.vertexColors,
          });
        })
      : Promise.all([
          loadTextureCached(EYE_BASE_URL, quality, true),
          loadTextureCached(EYE_NORMAL_URL, quality, false),
        ]).then(([map, normalMap]) => {
          return new THREE.MeshStandardMaterial({
            name: meta.name,
            color: getEyeTintColor(eyeColor),
            map,
            normalMap,
            roughness: 0.35,
            metalness: 0,
            side: THREE.FrontSide,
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
  hairColor: string,
  eyeColor: string,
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
        Promise.all(
          rawMeta.map((m) =>
            getSharedModularMaterial(m, paths, loadout, hairColor, eyeColor, quality)
          )
        ).then((resolved) => {
          mesh.material = resolved;
        })
      );
    } else {
      tasks.push(
        getSharedModularMaterial(rawMeta, paths, loadout, hairColor, eyeColor, quality).then(
          (resolved) => {
            mesh.material = resolved;
          }
        )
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
      applyModularMaterials(bodyScene, npc.paths, npc.loadout, npc.hairColor, npc.eyeColor, q)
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
const NPC_CULLING_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);

const ACTIVE_ANIMATED_BONE_NAMES = new Set<string>([
  'root',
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
]);

function skeletonsShareRestPose(
  remappedBones: THREE.Bone[],
  adjustedInverses: THREE.Matrix4[],
  masterSkeleton: THREE.Skeleton
): boolean {
  if (remappedBones.length !== masterSkeleton.bones.length) return false;
  for (let i = 0; i < remappedBones.length; i++) {
    if (remappedBones[i] !== masterSkeleton.bones[i]) return false;
    const a = adjustedInverses[i].elements;
    const b = masterSkeleton.boneInverses[i].elements;
    for (let j = 0; j < 16; j++) {
      if (Math.abs(a[j] - b[j]) > 1e-4) return false;
    }
  }
  return true;
}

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

// Procedural head builders removed — real glTF heads, eyebrows, hair & beards load via /assets/Base_characters/
const _upVec = new THREE.Vector3(0, 1, 0);

interface FallbackThemeColors {
  tunic: string;
  trim: string;
  pants: string;
  boot: string;
  metal: string;
}

const FALLBACK_THEME_PALETTES: Record<string, FallbackThemeColors> = {
  original: { tunic: '#5C4E41', trim: '#8B623D', pants: '#2B2623', boot: '#1B1512', metal: '#94A3B8' },
  nomad: { tunic: '#8A5A36', trim: '#C28B4E', pants: '#3A2E26', boot: '#241B15', metal: '#D4A359' },
  blacksmith: { tunic: '#433834', trim: '#783F22', pants: '#222429', boot: '#181412', metal: '#7E8794' },
  miner: { tunic: '#3B4252', trim: '#7A5434', pants: '#23262E', boot: '#191614', metal: '#8B95A5' },
  merchant: { tunic: '#6D2E3A', trim: '#C89B4B', pants: '#2A2328', boot: '#1C1514', metal: '#EAB308' },
  herbalist: { tunic: '#2D4F3E', trim: '#7A5D3E', pants: '#2B2922', boot: '#1D1813', metal: '#9CA3AF' },
  nightwatch: { tunic: '#252E3D', trim: '#526075', pants: '#1A1E26', boot: '#121418', metal: '#94A3B8' },
  vanguard: { tunic: '#7F2323', trim: '#B48845', pants: '#26272E', boot: '#181514', metal: '#CBD5E1' },
  shadow_scout: { tunic: '#292A30', trim: '#4A463E', pants: '#1B1C20', boot: '#121215', metal: '#64748B' },
  crimson: { tunic: '#75252B', trim: '#B88948', pants: '#272224', boot: '#191413', metal: '#D1D5DB' },
  frost: { tunic: '#264362', trim: '#7A96B5', pants: '#222B38', boot: '#171C24', metal: '#CBD5E1' },
  ranger_wild: { tunic: '#3A4D34', trim: '#7C5A38', pants: '#2D2820', boot: '#1D1712', metal: '#94A3B8' },
};

function getFallbackMaterial(
  colorHex: string,
  roughness: number,
  metalness: number,
  doubleSide = false
): THREE.MeshStandardMaterial {
  const key = `${colorHex}:${roughness}:${metalness}:${doubleSide ? '2' : '1'}`;
  const existing = fallbackMaterialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness,
    metalness,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  fallbackMaterialCache.set(key, mat);
  return mat;
}

function attachBoneSpanMesh(
  parentBone: THREE.Bone,
  endWorldPos: THREE.Vector3,
  rStart: number,
  rEnd: number,
  mat: THREE.Material,
  opts: {
    scaleX?: number;
    scaleZ?: number;
    extendStart?: number;
    extendEnd?: number;
    castShadow?: boolean;
  } = {}
): THREE.Mesh | null {
  const {
    scaleX = 1,
    scaleZ = 1,
    extendStart = 0,
    extendEnd = 0,
    castShadow = false,
  } = opts;
  const localEnd = parentBone.worldToLocal(endWorldPos.clone());
  const rawLen = localEnd.length();
  if (rawLen < 1e-4) return null;

  const dir = localEnd.clone().divideScalar(rawLen);
  const totalLen = Math.max(0.02, rawLen + extendStart + extendEnd);
  const midDist = (rawLen + extendEnd - extendStart) * 0.5;

  const geo = new THREE.CylinderGeometry(rEnd, rStart, totalLen, 10, 1, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(dir).multiplyScalar(midDist);
  mesh.quaternion.setFromUnitVectors(_upVec, dir);
  if (scaleX !== 1 || scaleZ !== 1) {
    mesh.scale.set(scaleX, 1, scaleZ);
  }
  mesh.userData.__isPrimaryShadowPart = castShadow;
  parentBone.add(mesh);
  return mesh;
}

function attachRiggedFallbackBody(
  boneByName: Map<string, THREE.Bone>,
  loadout: ModularNpcLoadout,
  traits: NpcTraits,
  isFemale: boolean,
  hoodObjects: THREE.Object3D[]
): void {
  const pal = FALLBACK_THEME_PALETTES[loadout.themeId] ?? FALLBACK_THEME_PALETTES.original;
  const isRanger = loadout.bodyStyle === 'ranger';
  const tunicColor = new THREE.Color(pal.tunic)
    .lerp(new THREE.Color(traits.outfitColor || pal.tunic), 0.25)
    .getStyle();
  const skinColor = getMatchedSkinColor(loadout.skinTintHex).getStyle();

  const tunicMat = getFallbackMaterial(tunicColor, 0.82, 0.06);
  const trimMat = getFallbackMaterial(pal.trim, 0.72, 0.14);
  const pantsMat = getFallbackMaterial(pal.pants, 0.86, 0.04);
  const bootMat = getFallbackMaterial(pal.boot, 0.65, 0.12);
  const metalMat = getFallbackMaterial(pal.metal, 0.36, 0.78);
  const skinMat = getFallbackMaterial(skinColor, 0.75, 0.04);

  const wp = (name: string): THREE.Vector3 | null => {
    const b = boneByName.get(name);
    if (!b) return null;
    const v = new THREE.Vector3();
    b.getWorldPosition(v);
    return v;
  };

  const pelvis = boneByName.get('pelvis');
  const spine1 = boneByName.get('spine_01');
  const spine2 = boneByName.get('spine_02');
  const spine3 = boneByName.get('spine_03');
  const neck = boneByName.get('neck_01');
  const headBone = boneByName.get('Head');

  const spine1Pos = wp('spine_01');
  const spine2Pos = wp('spine_02');
  const spine3Pos = wp('spine_03');
  const neckPos = wp('neck_01');
  const headPos = wp('Head');

  const hipWidthScale = isFemale ? 1.06 : 1.0;
  const chestWidthScale = isFemale ? 0.92 : 1.05;

  // 1. Neck bridging collar into head base
  if (neck && headPos) {
    attachBoneSpanMesh(neck, headPos, 0.056, 0.052, skinMat, {
      extendStart: 0.05,
      extendEnd: 0.02,
      castShadow: false,
    });
  }

  // 2. Pelvis, belt & lower tunic skirt
  if (pelvis && spine1Pos) {
    attachBoneSpanMesh(pelvis, spine1Pos, 0.148 * hipWidthScale, 0.132, tunicMat, {
      scaleZ: 0.74,
      extendStart: 0.075,
      extendEnd: 0.015,
      castShadow: true,
    });
    const beltMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.144 * hipWidthScale, 0.148 * hipWidthScale, 0.048, 12),
      trimMat
    );
    beltMesh.scale.set(1, 1, 0.78);
    beltMesh.position.set(0, 0.07, 0.005);
    beltMesh.userData.__isPrimaryShadowPart = true;
    pelvis.add(beltMesh);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.026), metalMat);
    buckle.position.set(0, 0.07, 0.112);
    pelvis.add(buckle);
  }

  // 3. Lower & upper torso + chest plate/apron + collar
  if (spine1 && spine2Pos) {
    attachBoneSpanMesh(spine1, spine2Pos, 0.132, 0.144 * chestWidthScale, tunicMat, {
      scaleZ: 0.72,
      extendStart: 0.015,
      extendEnd: 0.02,
      castShadow: true,
    });
  }
  if (spine2 && spine3Pos) {
    attachBoneSpanMesh(spine2, spine3Pos, 0.144 * chestWidthScale, 0.162 * chestWidthScale, tunicMat, {
      scaleZ: 0.74,
      extendStart: 0.02,
      extendEnd: 0.035,
      castShadow: true,
    });
  }
  if (spine3 && neckPos) {
    attachBoneSpanMesh(spine3, neckPos, 0.16 * chestWidthScale, 0.088, isRanger ? trimMat : tunicMat, {
      scaleZ: 0.7,
      extendStart: 0.02,
      extendEnd: -0.02,
      castShadow: true,
    });
    // Shoulder yoke span
    const yoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, isFemale ? 0.30 : 0.38, 10),
      isRanger ? trimMat : tunicMat
    );
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(0, 0.115, -0.025);
    yoke.scale.set(0.85, 1, 1.05);
    yoke.userData.__isPrimaryShadowPart = true;
    spine3.add(yoke);
  }

  // 4. Arms, pauldrons & hands
  const buildArm = (side: 'l' | 'r') => {
    const upper = boneByName.get(`upperarm_${side}`);
    const lower = boneByName.get(`lowerarm_${side}`);
    const hand = boneByName.get(`hand_${side}`);
    const finger = boneByName.get(`middle_01_${side}`);
    const lowerPos = wp(`lowerarm_${side}`);
    const handPos = wp(`hand_${side}`);
    const fingerPos = wp(`middle_01_${side}`);

    const sleeveMat = loadout.armsStyle === 'ranger' ? trimMat : tunicMat;
    const forearmMat = loadout.armsStyle === 'ranger' ? trimMat : skinMat;

    if (upper && lowerPos) {
      attachBoneSpanMesh(upper, lowerPos, 0.056, 0.044, sleeveMat, {
        extendStart: 0.02,
        extendEnd: 0.015,
        castShadow: false,
      });
      const shoulderCap = new THREE.Mesh(
        new THREE.SphereGeometry(loadout.hasPauldrons ? 0.072 : 0.054, 10, 8),
        loadout.hasPauldrons ? metalMat : sleeveMat
      );
      shoulderCap.scale.set(1.05, 0.88, 1.05);
      upper.add(shoulderCap);
    }
    if (lower && handPos) {
      attachBoneSpanMesh(lower, handPos, 0.043, 0.033, forearmMat, {
        extendStart: 0.015,
        extendEnd: 0.01,
        castShadow: false,
      });
    }
    if (hand) {
      if (fingerPos) {
        attachBoneSpanMesh(hand, fingerPos, 0.032, 0.024, skinMat, {
          scaleZ: 0.72,
          extendStart: 0.01,
          extendEnd: 0.045,
          castShadow: false,
        });
      } else {
        const fist = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
        fist.position.set(0, 0.045, 0);
        hand.add(fist);
      }
    }
  };
  buildArm('l');
  buildArm('r');

  // 5. Legs & medieval boots
  const buildLeg = (side: 'l' | 'r') => {
    const thigh = boneByName.get(`thigh_${side}`);
    const calf = boneByName.get(`calf_${side}`);
    const foot = boneByName.get(`foot_${side}`);
    const calfPos = wp(`calf_${side}`);
    const footPos = wp(`foot_${side}`);
    const ballPos = wp(`ball_${side}`);

    const legMat = loadout.legsStyle === 'ranger' ? trimMat : pantsMat;

    if (thigh && calfPos) {
      attachBoneSpanMesh(thigh, calfPos, 0.075, 0.056, legMat, {
        extendStart: 0.035,
        extendEnd: 0.02,
        castShadow: true,
      });
    }
    if (calf && footPos) {
      attachBoneSpanMesh(calf, footPos, 0.055, 0.044, bootMat, {
        extendStart: 0.015,
        extendEnd: 0.01,
        castShadow: true,
      });
      // Upper trouser knee overlap
      const kneePos = calfPos ? calfPos.clone().lerp(footPos, 0.35) : footPos;
      attachBoneSpanMesh(calf, kneePos, 0.058, 0.053, legMat, {
        extendStart: 0.02,
        extendEnd: 0.01,
        castShadow: true,
      });
    }
    if (foot && ballPos) {
      attachBoneSpanMesh(foot, ballPos, 0.048, 0.042, bootMat, {
        scaleX: 1.05,
        scaleZ: 0.85,
        extendStart: 0.038,
        extendEnd: 0.042,
        castShadow: true,
      });
    }
  };
  buildLeg('l');
  buildLeg('r');

  // 6. Optional cloth hood attached to Head bone
  if (headBone) {
    const hoodGroup = new THREE.Group();
    const hoodDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
      tunicMat
    );
    hoodDome.position.set(0, 0.08, -0.028);
    hoodDome.rotation.x = -0.32;
    hoodDome.scale.set(1.02, 1.08, 1.18);
    hoodGroup.add(hoodDome);

    const hoodTail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 10), tunicMat);
    hoodTail.position.set(0, 0.06, -0.145);
    hoodTail.rotation.x = -1.25;
    hoodGroup.add(hoodTail);

    headBone.add(hoodGroup);
    hoodObjects.push(hoodGroup);
  }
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

  // Soft Ground Contact Shadow (shared geometry + material)
  const contactShadow = new THREE.Mesh(getSharedShadowGeometry(), getContactShadowMaterial());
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
  const headConfig = resolveHeadAssetConfig(traits, loadout);
  const isFemale = loadout.gender === 'female';
  const deferFrames = Math.max(0, options?.deferFrames ?? 0);
  const castShadowsEnabled = Boolean(options?.castShadows);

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
  const faceDetailMeshes: THREE.Object3D[] = [];
  let faceDetailVisible = true;

  const registryEntry: ActiveNpcEntry = {
    getBodyScene: () => bodySceneRef,
    paths,
    loadout,
    hairColor: headConfig.hairColor,
    eyeColor: headConfig.eyeColor,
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
    .then(async () => {
      if (disposed) return null;
      const useModularBody = await hasModularPartsAssets();
      if (disposed) return null;

      const [
        bodyGltf,
        armsGltf,
        legsGltf,
        feetGltf,
        hoodGltf,
        pauldronGltf,
        headGltf,
        eyesAndEyebrowsGltf,
        hairGltf,
        beardGltf,
      ] = await Promise.all([
        useModularBody ? loadGltfCached(paths.bodyUrl) : Promise.resolve(null),
        useModularBody ? loadGltfCached(paths.armsUrl) : Promise.resolve(null),
        useModularBody ? loadGltfCached(paths.legsUrl) : Promise.resolve(null),
        useModularBody ? loadGltfCached(paths.feetUrl) : Promise.resolve(null),
        useModularBody && paths.hoodUrl ? loadGltfCached(paths.hoodUrl) : Promise.resolve(null),
        useModularBody && paths.pauldronUrl ? loadGltfCached(paths.pauldronUrl) : Promise.resolve(null),
        loadGltfCached(headConfig.headUrl),
        loadGltfCached(headConfig.eyesAndEyebrowsUrl),
        headConfig.hairUrl ? loadGltfCached(headConfig.hairUrl) : Promise.resolve(null),
        headConfig.beardUrl ? loadGltfCached(headConfig.beardUrl) : Promise.resolve(null),
      ]);

      return {
        useModularBody,
        bodyGltf,
        armsGltf,
        legsGltf,
        feetGltf,
        hoodGltf,
        pauldronGltf,
        headGltf,
        eyesAndEyebrowsGltf,
        hairGltf,
        beardGltf,
      };
    })
    .then(async (loaded) => {
      if (!loaded || disposed) return;
      const {
        useModularBody,
        bodyGltf,
        armsGltf,
        legsGltf,
        feetGltf,
        hoodGltf,
        pauldronGltf,
        headGltf,
        eyesAndEyebrowsGltf,
        hairGltf,
        beardGltf,
      } = loaded;

      const rootTemplate = bodyGltf ?? headGltf;
      const bodyScene = SkeletonUtils.clone(rootTemplate.scene);
      bodyScene.updateMatrixWorld(true);

      const boneByName = new Map<string, THREE.Bone>();
      let masterArmature: THREE.Object3D = bodyScene;
      let masterSkeleton: THREE.Skeleton | null = null;
      bodyScene.traverse((obj) => {
        if (obj.name === 'Armature') {
          masterArmature = obj;
        }
        if ((obj as THREE.Bone).isBone) {
          boneByName.set(obj.name, obj as THREE.Bone);
        }
        if (!masterSkeleton && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
          masterSkeleton = (obj as THREE.SkinnedMesh).skeleton ?? null;
        }
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).userData.__isPrimaryShadowPart = true;
        }
      });

      const headBone = boneByName.get('Head');
      const headCenterY = headBone
        ? new THREE.Vector3().setFromMatrixPosition(headBone.matrixWorld).y + 0.05
        : 1.58;
      const hoodObjects: THREE.Object3D[] = [];
      const attachModularPart = (
        partGltf: GLTF | null,
        opts: {
          isHood?: boolean;
          isFaceDetail?: boolean;
          scaleXZ?: number;
          scaleY?: number;
          castShadowPart?: boolean;
        } = {}
      ) => {
        if (!partGltf) return;
        const {
          isHood = false,
          isFaceDetail = false,
          scaleXZ = 1,
          scaleY = 1,
          castShadowPart = false,
        } = opts;
        const cloned = SkeletonUtils.clone(partGltf.scene);
        cloned.updateMatrixWorld(true);

        const needsScale = scaleXZ !== 1 || scaleY !== 1;
        const scalePivotY = scaleY !== 1 ? headCenterY : 0;
        const xzScaleMat = needsScale
          ? new THREE.Matrix4()
              .makeTranslation(0, scalePivotY, -0.015)
              .multiply(new THREE.Matrix4().makeScale(scaleXZ, scaleY, scaleXZ))
              .multiply(new THREE.Matrix4().makeTranslation(0, -scalePivotY, 0.015))
          : null;

        const skinnedToMove: THREE.SkinnedMesh[] = [];
        const staticToMove: THREE.Mesh[] = [];
        cloned.traverse((obj) => {
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            skinnedToMove.push(obj as THREE.SkinnedMesh);
          } else if ((obj as THREE.Mesh).isMesh) {
            staticToMove.push(obj as THREE.Mesh);
          }
        });

        for (let i = 0; i < skinnedToMove.length; i++) {
          const skinned = skinnedToMove[i];
          skinned.userData.__isPrimaryShadowPart = castShadowPart;
          const oldSkeleton = skinned.skeleton;
          if (oldSkeleton) {
            const remappedBones = oldSkeleton.bones.map((b) => boneByName.get(b.name) ?? b);
            // Re-express 'root' inverse bind matrix in masterArmature's root rest space so
            // head/eye meshes exported with identity root rotation keep rest alignment upright.
            const adjustedInverses = oldSkeleton.boneInverses.map((inv, idx) => {
              const oldBone = oldSkeleton.bones[idx];
              const masterBone = boneByName.get(oldBone.name);
              const baseInv =
                oldBone.name === 'root' && masterBone
                  ? masterBone.matrixWorld
                      .clone()
                      .invert()
                      .multiply(oldBone.matrixWorld)
                      .multiply(inv)
                  : inv;
              return xzScaleMat ? baseInv.clone().multiply(xzScaleMat) : baseInv;
            });

            if (
              !needsScale &&
              masterSkeleton &&
              skeletonsShareRestPose(remappedBones, adjustedInverses, masterSkeleton)
            ) {
              skinned.bind(masterSkeleton, skinned.bindMatrix);
            } else {
              const sharedSkeleton = new THREE.Skeleton(remappedBones, adjustedInverses);
              skinned.bind(sharedSkeleton, skinned.bindMatrix);
            }
          }
          masterArmature.add(skinned);
          if (isHood) {
            hoodObjects.push(skinned);
          }
          if (isFaceDetail) {
            skinned.userData.__isFaceDetail = true;
            skinned.visible = faceDetailVisible;
            faceDetailMeshes.push(skinned);
          }
        }

        for (let i = 0; i < staticToMove.length; i++) {
          const mesh = staticToMove[i];
          mesh.userData.__isPrimaryShadowPart = castShadowPart;
          if (headBone) {
            const localMatrix = headBone.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
            localMatrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
            if (needsScale) {
              mesh.scale.x *= scaleXZ;
              mesh.scale.y *= scaleY;
              mesh.scale.z *= scaleXZ;
            }
            headBone.add(mesh);
          } else {
            if (needsScale) {
              mesh.scale.x *= scaleXZ;
              mesh.scale.y *= scaleY;
              mesh.scale.z *= scaleXZ;
            }
            masterArmature.add(mesh);
          }
          if (isHood) {
            hoodObjects.push(mesh);
          }
          if (isFaceDetail) {
            mesh.userData.__isFaceDetail = true;
            mesh.visible = faceDetailVisible;
            faceDetailMeshes.push(mesh);
          }
        }
      };

      if (useModularBody && bodyGltf) {
        attachModularPart(armsGltf);
        attachModularPart(legsGltf, { castShadowPart: true });
        attachModularPart(feetGltf);
        attachModularPart(hoodGltf, { isHood: true });
        attachModularPart(pauldronGltf);
        attachModularPart(headGltf);
      } else {
        attachRiggedFallbackBody(boneByName, loadout, traits, isFemale, hoodObjects);
      }
      attachModularPart(eyesAndEyebrowsGltf, { isFaceDetail: true });
      attachModularPart(
        hairGltf,
        loadout.hasHood ? { scaleXZ: 0.95 } : { scaleXZ: 1.045, scaleY: 1.025 }
      );
      attachModularPart(beardGltf);

      bodyScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const isPrimary = Boolean(mesh.userData.__isPrimaryShadowPart);
        mesh.castShadow = castShadowsEnabled && isPrimary;
        mesh.receiveShadow = castShadowsEnabled && isPrimary;
        mesh.frustumCulled = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          (mesh as THREE.SkinnedMesh).boundingSphere = NPC_CULLING_SPHERE;
        }
      });

      // Bind shared cached materials (no per-mesh clones!)
      await applyModularMaterials(
        bodyScene,
        paths,
        loadout,
        headConfig.hairColor,
        headConfig.eyeColor,
        currentNpcTextureQuality
      );
      if (disposed) return;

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

      // Freeze static finger/toe/leaf bones so updateMatrixWorld skips ~44 bones per NPC every frame
      boneByName.forEach((bone, name) => {
        if (!ACTIVE_ANIMATED_BONE_NAMES.has(name)) {
          bone.updateMatrix();
          bone.matrixAutoUpdate = false;
        }
      });

      // Immediately drop arms out of T-pose into natural idle stance on first frame
      applyPose(0, 0, 0, smoothedHeadYaw, smoothedHeadPitch, 'none', 0);
      group.updateMatrixWorld(true);
    })
    .catch((err) => {
      console.error('Failed to load modular NPC assets:', err);
    });

  const setFaceDetailVisible = (visible: boolean) => {
    faceDetailVisible = visible;
    for (let i = 0; i < faceDetailMeshes.length; i++) {
      faceDetailMeshes[i].visible = visible;
    }
  };

  const setAnimationState = (mode: NpcAnimMode) => {
    currentMode = mode;
  };

  const triggerGesture = (gesture: NpcGesture) => {
    gestureType = gesture;
    gestureTimer = gesture === 'none' ? 0 : 1.1;
  };

  const update = (mode: NpcAnimMode, elapsed: number, delta: number, walkPhase = elapsed * 6.0) => {
    currentMode = mode;
    const safeDelta = Math.min(0.2, Math.max(0, delta));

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
    faceDetailMeshes,
    setFaceDetailVisible,
    setAnimationState,
    triggerGesture,
    update,
    cleanup: () => {
      disposed = true;
      activeNpcs.delete(registryEntry);
      faceDetailMeshes.length = 0;
      bodySceneRef = null;
    },
  };
}
