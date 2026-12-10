import { memo, useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { PlacedShopFurniture, VaultGearItem } from '../context/GameStateContext';
import type { GeneratedNpc, NpcTraits } from '../data/npcParts';
import {
  DEFAULT_CORE_STATION_TRANSFORMS,
  getShopInteriorBounds,
  type CoreStationId,
  type StationTransform,
} from '../data/shopFurnitureCatalog';
import { buildExtrudedBlueprintMesh } from './extrudedBlueprint3D';
import { buildOutsideWorld, type WalkingNpcActor } from './outsideWorld3D';
import { buildShopEnvironment, type TextureQuality } from './shopEnvironment3D';
import { buildShopCustomer3D, type ShopCustomerRig } from './shopNpc3D';
import { buildAllShopStations, buildMiniCraftedGearMesh, buildPurchasedFurnitureGroup } from './shopStations3D';

export type ShopInteractableId =
  | CoreStationId
  | 'outside_store'
  | 'furniture_shop'
  | 'recruit_shop'
  | 'biome_travel_store'
  | `town_npc_${number}`
  | `furn_${string}`;

export interface ShopInteractableInfo {
  id: ShopInteractableId;
  title: string;
  subtitle: string;
  actionLabel: string;
  townNpc?: GeneratedNpc;
  isCore?: boolean;
  furnitureId?: string;
  standGearId?: string;
}

export interface RenderPerfStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  programs: number;
  geometries: number;
  textures: number;
  visibleMeshes: number;
  totalMeshes: number;
  visibleSkinnedMeshes: number;
  renderedBones: number;
  uniqueVisibleSkeletons: number;
  totalSkeletonBones: number;
  visibleNpcs: number;
  activeLights: number;
  zone: 'inside' | 'doorway' | 'outside';
}

export const SHOP_INTERACTABLES: Record<string, ShopInteractableInfo> = {
  forge_anvil: {
    id: 'forge_anvil',
    title: 'Stone Hearth & Master Anvil',
    subtitle: 'Smelt alloys, strike glowing steel, and test heat-risk forging.',
    actionLabel: 'Open Forge Bench',
    isCore: true,
  },
  dictionary_tome: {
    id: 'dictionary_tome',
    title: 'Codex & Game Dictionary',
    subtitle: 'Search all mechanics, quality rules, weights, and special effects.',
    actionLabel: 'Open Dictionary',
    isCore: true,
  },
  drafting_desk: {
    id: 'drafting_desk',
    title: 'Research Workstation & Tech Tree',
    subtitle: 'Explore the 6-tier Blueprint Tech Tree and queue time-based drafting research.',
    actionLabel: 'Open Tech Tree',
    isCore: true,
  },
  material_chest: {
    id: 'material_chest',
    title: 'Workshop Storage Chest (Silo & Vault)',
    subtitle: 'Inspect only your owned materials by purity, gear durability, and auctions.',
    actionLabel: 'Open Storage Chest',
    isCore: true,
  },
  shop_counter: {
    id: 'shop_counter',
    title: 'Merchant Counter & Visiting NPC',
    subtitle: 'Negotiate prices, fulfill Guild orders, and build real relationships.',
    actionLabel: 'Speak With Customer',
    isCore: true,
  },
  display_pedestal: {
    id: 'display_pedestal',
    title: 'Grand Set Pedestal & Racks',
    subtitle: 'Inspect armor sets, bundle bonuses, and Epic+ Auction eligibility.',
    actionLabel: 'View Sets & Auctions',
    isCore: true,
  },
  layout_board: {
    id: 'layout_board',
    title: 'Workshop Floor Plan Board',
    subtitle: 'Rearrange forge stations in Isometric 3D to optimize spatial synergies.',
    actionLabel: 'Open 3D Planner',
    isCore: true,
  },
  outside_store: {
    id: 'outside_store',
    title: "Alder's Guild Emporium",
    subtitle: 'Buy raw ores, crucible alloys, woods, monster cores & forged gear.',
    actionLabel: 'Browse Town Store',
  },
  furniture_shop: {
    id: 'furniture_shop',
    title: "Borin's Joinery & Outfitter",
    subtitle: 'Buy Display Shelves, Weapon Racks, Workstations & Store Expansions.',
    actionLabel: 'Shop Furniture & Expansions',
  },
  recruit_shop: {
    id: 'recruit_shop',
    title: 'Crimson Banner Recruitment Hall',
    subtitle: 'Recruit Blacksmiths, Merchants, Miners & Hunters and outfit crew.',
    actionLabel: 'Recruit Staff',
  },
  biome_travel_store: {
    id: 'biome_travel_store',
    title: "Wayfarer's Biome Travel Gate",
    subtitle: 'Pack counter-supplies & travel across all 16 Biomes for mobs, bosses & ores.',
    actionLabel: 'Open Biome Travel Store',
  },
};

const DEFAULT_NPC_TRAITS: NpcTraits = {
  skinTone: '#E8B896',
  faceShape: 0,
  eyeStyle: 0,
  eyeColor: '#3B82F6',
  browStyle: 0,
  noseStyle: 0,
  mouthStyle: 1,
  hairStyle: 2,
  hairColor: '#4A3222',
  beardStyle: 5,
  scarOrMark: 0,
  outfitStyle: 9,
  outfitColor: '#7F1D1D',
  cloakOrPauldron: 3,
  hatOrHelm: 0,
  propItem: 3,
};

interface FirstPersonShop3DProps {
  resetNonce?: number;
  pointerLockWanted: boolean;
  modalOpen?: boolean;
  textureQuality?: TextureQuality;
  castShadows?: boolean;
  showWanderingNpcs?: boolean;
  showParticles?: boolean;
  enableBloom?: boolean;
  shopExpansionLevel?: 0 | 1 | 2;
  coreStationTransforms?: Record<CoreStationId, StationTransform>;
  shopFurniture?: PlacedShopFurniture[];
  vaultGear?: VaultGearItem[];
  moveMode?: boolean;
  selectedMoveTarget?: { id: string; isCore: boolean } | null;
  onSelectMoveTarget?: (id: string, isCore: boolean) => void;
  onPlaceMoveTarget?: (x: number, z: number) => void;
  onRotateMoveTarget?: () => void;
  touchMoveRef?: MutableRefObject<{ x: number; y: number }>;
  sprintActiveRef?: MutableRefObject<boolean>;
  jumpRequestRef?: MutableRefObject<boolean>;
  lookSensitivityRef?: MutableRefObject<number>;
  invertYRef?: MutableRefObject<boolean>;
  onPointerLockChange: (locked: boolean) => void;
  onHoverChange: (info: ShopInteractableInfo | null) => void;
  onInteract: (id: ShopInteractableId, townNpc?: GeneratedNpc) => void;
  onHoldStandGear?: (gearId: string) => void;
  npcTraits?: NpcTraits;
  townNpcs?: GeneratedNpc[];
  furnaceActive?: boolean;
  furnaceOverlayRef?: MutableRefObject<HTMLDivElement | null>;
  furnaceFallbackRef?: MutableRefObject<HTMLDivElement | null>;
  heldGear?: VaultGearItem | null;
  readyPickupGear?: VaultGearItem | null;
  onFpsUpdate?: (fps: number) => void;
  onPerfStatsUpdate?: (stats: RenderPerfStats) => void;
  relockRef?: MutableRefObject<(() => void) | null>;
}

const _raycaster = new THREE.Raycaster();
const _center = new THREE.Vector2(0, 0);
const _pointer = new THREE.Vector2();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpPropBox = new THREE.Box3();
const _tmpPropSize = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function rotateXZ(x: number, z: number, rotY: number): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [x * c + z * s, -x * s + z * c];
}

function resolveObb2D(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  rotY: number,
  halfW: number,
  halfD: number,
  playerR = 0.34
): [number, number] {
  const dx = px - cx;
  const dz = pz - cz;
  const c = Math.cos(-rotY);
  const s = Math.sin(-rotY);
  // Local coordinates of player relative to box center
  const lx = dx * c + dz * s;
  const lz = -dx * s + dz * c;

  const ex = halfW + playerR;
  const ez = halfD + playerR;

  if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
    const ox = ex - Math.abs(lx);
    const oz = ez - Math.abs(lz);
    let nlx = lx;
    let nlz = lz;
    if (ox < oz) {
      nlx = lx >= 0 ? ex : -ex;
    } else {
      nlz = lz >= 0 ? ez : -ez;
    }
    const wc = Math.cos(rotY);
    const ws = Math.sin(rotY);
    return [cx + nlx * wc + nlz * ws, cz - nlx * ws + nlz * wc];
  }
  return [px, pz];
}

function getFurnitureHalfExtents(item: PlacedShopFurniture): [number, number] {
  if (item.kind === 'display_shelf') return [0.66, 0.36];
  if (item.kind === 'weapon_rack') return [0.78, 0.33];
  if (item.kind === 'armor_stand') return [0.52, 0.45];
  if (item.kind === 'arcane_pedestal') return [0.48, 0.48];
  return [0.64, 0.56];
}

export const FirstPersonShop3D = memo(function FirstPersonShop3D({
  resetNonce = 0,
  pointerLockWanted,
  modalOpen = false,
  textureQuality = 512,
  castShadows = true,
  showWanderingNpcs = true,
  showParticles = true,
  enableBloom = false,
  shopExpansionLevel = 0,
  coreStationTransforms = DEFAULT_CORE_STATION_TRANSFORMS,
  shopFurniture = [],
  vaultGear = [],
  moveMode = false,
  selectedMoveTarget = null,
  onSelectMoveTarget,
  onPlaceMoveTarget,
  onRotateMoveTarget,
  touchMoveRef,
  sprintActiveRef,
  jumpRequestRef,
  lookSensitivityRef,
  invertYRef,
  onPointerLockChange,
  onHoverChange,
  onInteract,
  onHoldStandGear,
  npcTraits = DEFAULT_NPC_TRAITS,
  townNpcs,
  furnaceActive = false,
  furnaceOverlayRef,
  furnaceFallbackRef,
  heldGear = null,
  readyPickupGear = null,
  onFpsUpdate,
  onPerfStatsUpdate,
  relockRef,
}: FirstPersonShop3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onHoverRef = useRef(onHoverChange);
  const onInteractRef = useRef(onInteract);
  const onHoldStandGearRef = useRef(onHoldStandGear);
  const onPointerLockRef = useRef(onPointerLockChange);
  const onSelectMoveRef = useRef(onSelectMoveTarget);
  const onPlaceMoveRef = useRef(onPlaceMoveTarget);
  const onRotateMoveRef = useRef(onRotateMoveTarget);
  const onFpsUpdateRef = useRef(onFpsUpdate);
  const onPerfStatsUpdateRef = useRef(onPerfStatsUpdate);

  onHoverRef.current = onHoverChange;
  onInteractRef.current = onInteract;
  onHoldStandGearRef.current = onHoldStandGear;
  onPointerLockRef.current = onPointerLockChange;
  onSelectMoveRef.current = onSelectMoveTarget;
  onPlaceMoveRef.current = onPlaceMoveTarget;
  onRotateMoveRef.current = onRotateMoveTarget;
  onFpsUpdateRef.current = onFpsUpdate;
  onPerfStatsUpdateRef.current = onPerfStatsUpdate;

  const pointerLockWantedRef = useRef(pointerLockWanted);
  pointerLockWantedRef.current = pointerLockWanted;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;
  const moveModeRef = useRef(moveMode);
  moveModeRef.current = moveMode;
  const selectedMoveTargetRef = useRef(selectedMoveTarget);
  selectedMoveTargetRef.current = selectedMoveTarget;
  const shopExpansionLevelRef = useRef<0 | 1 | 2>(shopExpansionLevel);
  shopExpansionLevelRef.current = shopExpansionLevel;
  const shopFurnitureRef = useRef(shopFurniture);
  shopFurnitureRef.current = shopFurniture;
  const coreTransformsRef = useRef(coreStationTransforms);
  coreTransformsRef.current = coreStationTransforms;
  const vaultGearRef = useRef(vaultGear);
  vaultGearRef.current = vaultGear;
  const furnaceActiveRef = useRef(furnaceActive);
  furnaceActiveRef.current = furnaceActive;
  const furnaceOverlayRefRef = useRef(furnaceOverlayRef);
  furnaceOverlayRefRef.current = furnaceOverlayRef;
  const furnaceFallbackRefRef = useRef(furnaceFallbackRef);
  furnaceFallbackRefRef.current = furnaceFallbackRef;
  const heldGearRef = useRef<VaultGearItem | null>(heldGear);
  heldGearRef.current = heldGear;
  const readyPickupGearRef = useRef<VaultGearItem | null>(readyPickupGear);
  readyPickupGearRef.current = readyPickupGear;

  const initialTraitsRef = useRef(npcTraits);
  initialTraitsRef.current = npcTraits;
  const initialTownNpcsRef = useRef(townNpcs);
  initialTownNpcsRef.current = townNpcs;
  const initialTextureQualityRef = useRef<TextureQuality>(textureQuality);
  initialTextureQualityRef.current = textureQuality;
  const castShadowsRef = useRef<boolean>(castShadows);
  castShadowsRef.current = castShadows;
  const showWanderingNpcsRef = useRef<boolean>(showWanderingNpcs);
  showWanderingNpcsRef.current = showWanderingNpcs;
  const showParticlesRef = useRef<boolean>(showParticles);
  showParticlesRef.current = showParticles;
  const enableBloomRef = useRef<boolean>(enableBloom);
  enableBloomRef.current = enableBloom;

  const resetFnRef = useRef<(() => void) | null>(null);
  const lockFnRef = useRef<((want: boolean) => void) | null>(null);
  const rebuildNpcRef = useRef<((traits: NpcTraits) => void) | null>(null);
  const updateTownNpcsFnRef = useRef<((npcs: GeneratedNpc[]) => void) | null>(null);
  const setTextureQualityFnRef = useRef<((quality: TextureQuality) => void) | null>(null);
  const setCastShadowsFnRef = useRef<((enabled: boolean) => void) | null>(null);
  const setWanderingNpcsVisibleFnRef = useRef<((enabled: boolean) => void) | null>(null);
  const setParticlesVisibleFnRef = useRef<((enabled: boolean) => void) | null>(null);
  const setBloomEnabledFnRef = useRef<((enabled: boolean) => void) | null>(null);
  const setExpansionLevelFnRef = useRef<((level: 0 | 1 | 2) => void) | null>(null);
  const updateCoreTransformsFnRef = useRef<((transforms: Record<CoreStationId, StationTransform>) => void) | null>(null);
  const rebuildFurnitureFnRef = useRef<((furniture: PlacedShopFurniture[], gear: VaultGearItem[]) => void) | null>(null);
  const rebuildHeldGearFnRef = useRef<((gear: VaultGearItem | null) => void) | null>(null);
  const rebuildAnvilPickupFnRef = useRef<((gear: VaultGearItem | null) => void) | null>(null);
  const wakeRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (resetNonce > 0) {
      resetFnRef.current?.();
    }
  }, [resetNonce]);

  const clearKeysFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (modalOpen) {
      clearKeysFnRef.current?.();
      const overlayEl = furnaceOverlayRefRef.current?.current;
      const fallbackEl = furnaceFallbackRefRef.current?.current;
      if (overlayEl) {
        overlayEl.style.opacity = '0';
        overlayEl.style.pointerEvents = 'none';
      }
      if (fallbackEl) {
        fallbackEl.style.opacity = '0';
        fallbackEl.style.pointerEvents = 'none';
      }
    } else {
      wakeRenderRef.current?.();
    }
    lockFnRef.current?.(pointerLockWanted && !modalOpen && !moveMode);
  }, [pointerLockWanted, modalOpen, moveMode]);

  useEffect(() => {
    if (!modalOpen) {
      wakeRenderRef.current?.();
    }
  }, [furnaceActive, readyPickupGear, modalOpen]);

  useEffect(() => {
    rebuildNpcRef.current?.(npcTraits);
  }, [npcTraits]);

  useEffect(() => {
    if (townNpcs && townNpcs.length > 0) {
      updateTownNpcsFnRef.current?.(townNpcs);
    }
  }, [townNpcs]);

  useEffect(() => {
    setTextureQualityFnRef.current?.(textureQuality);
  }, [textureQuality]);

  useEffect(() => {
    setCastShadowsFnRef.current?.(castShadows);
  }, [castShadows]);

  useEffect(() => {
    setWanderingNpcsVisibleFnRef.current?.(showWanderingNpcs);
  }, [showWanderingNpcs]);

  useEffect(() => {
    setParticlesVisibleFnRef.current?.(showParticles);
  }, [showParticles]);

  useEffect(() => {
    setBloomEnabledFnRef.current?.(enableBloom);
  }, [enableBloom]);

  useEffect(() => {
    setExpansionLevelFnRef.current?.(shopExpansionLevel);
  }, [shopExpansionLevel]);

  useEffect(() => {
    updateCoreTransformsFnRef.current?.(coreStationTransforms);
  }, [coreStationTransforms]);

  useEffect(() => {
    rebuildFurnitureFnRef.current?.(shopFurniture, vaultGear);
  }, [shopFurniture, vaultGear]);

  useEffect(() => {
    rebuildHeldGearFnRef.current?.(heldGear);
  }, [heldGear]);

  useEffect(() => {
    rebuildAnvilPickupFnRef.current?.(readyPickupGear);
  }, [readyPickupGear]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);
    scene.fog = new THREE.FogExp2(0x111827, 0.014);

    const camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 180);
    scene.add(camera);
    const eyeHeight = 1.66;
    const playerState = {
      x: 0.25,
      y: eyeHeight,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      landingDip: 0,
      z: 0.4,
      yaw: 0.52,
      pitch: -0.09,
      targetX: null as number | null,
      targetZ: null as number | null,
      targetYaw: null as number | null,
      targetPitch: null as number | null,
      walkBob: 0,
      bobAmplitude: 0,
    };
    camera.position.set(playerState.x, playerState.y, playerState.z);

    const initialBloom = !isSoftwareGl && enableBloomRef.current;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !initialBloom,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl && castShadowsRef.current;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    let shadowDirty = true;
    let renderFrameCounter = 0;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x94a3b8, 0x291d16, 0.86);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffddb4, 1.5);
    keyLight.position.set(8, 14, 12);
    keyLight.castShadow = !isSoftwareGl && castShadowsRef.current;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    let lastShadowZone: 'inside' | 'outside' | null = null;
    const syncKeyLightShadowFrustum = (zone: 'inside' | 'outside', expLevel: 0 | 1 | 2) => {
      if (zone === 'inside') {
        if (expLevel === 0) {
          keyLight.shadow.camera.left = -7;
          keyLight.shadow.camera.right = 7;
          keyLight.shadow.camera.top = 7;
          keyLight.shadow.camera.bottom = -7;
        } else if (expLevel === 1) {
          keyLight.shadow.camera.left = -8;
          keyLight.shadow.camera.right = 12;
          keyLight.shadow.camera.top = 8;
          keyLight.shadow.camera.bottom = -8;
        } else {
          keyLight.shadow.camera.left = -12;
          keyLight.shadow.camera.right = 12;
          keyLight.shadow.camera.top = 12;
          keyLight.shadow.camera.bottom = -10;
        }
      } else {
        keyLight.shadow.camera.left = -16;
        keyLight.shadow.camera.right = 16;
        keyLight.shadow.camera.top = 22;
        keyLight.shadow.camera.bottom = -12;
      }
      keyLight.shadow.camera.updateProjectionMatrix();
      lastShadowZone = zone;
      shadowDirty = true;
    };
    syncKeyLightShadowFrustum('inside', shopExpansionLevelRef.current);
    keyLight.updateMatrixWorld(true);
    keyLight.matrixAutoUpdate = false;
    keyLight.matrixWorldAutoUpdate = false;
    scene.add(keyLight);

    const hearthLight = new THREE.PointLight(0xff6b1a, 4.5, 12, 1.5);
    hearthLight.position.set(-3.1, 1.5, -1.2);
    scene.add(hearthLight);

    const chandelierLight = new THREE.PointLight(0xfbbf24, 2.85, 16, 1.45);
    chandelierLight.position.set(0, 3.6, 0.5);
    chandelierLight.updateMatrixWorld(true);
    chandelierLight.matrixAutoUpdate = false;
    chandelierLight.matrixWorldAutoUpdate = false;
    scene.add(chandelierLight);

    const moonlight = new THREE.DirectionalLight(0x60a5fa, 0.72);
    moonlight.position.set(-8, 12, 24);
    moonlight.updateMatrixWorld(true);
    moonlight.matrixAutoUpdate = false;
    moonlight.matrixWorldAutoUpdate = false;
    scene.add(moonlight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // --------------------------------------------------------
    // INDOOR SMITHY + CORE STATIONS + PURCHASED FURNITURE + TOWN
    // --------------------------------------------------------
    const env = buildShopEnvironment(
      scene,
      maxAniso,
      initialTextureQualityRef.current,
      shopExpansionLevelRef.current
    );

    const stationsData = buildAllShopStations(
      env.mats,
      maxAniso,
      coreTransformsRef.current,
      initialTextureQualityRef.current
    );
    const outside = buildOutsideWorld(
      scene,
      env.mats,
      maxAniso,
      shopExpansionLevelRef.current,
      initialTextureQualityRef.current,
      initialTownNpcsRef.current
    );
    updateTownNpcsFnRef.current = outside.updateTownNpcs;

    setTextureQualityFnRef.current = (q) => {
      env.setTextureQuality(q);
      stationsData.setTextureQuality(q);
      outside.setTextureQuality(q);
    };

    setCastShadowsFnRef.current = (enabled) => {
      const active = !isSoftwareGl && enabled;
      renderer.shadowMap.enabled = active;
      keyLight.castShadow = active;
      shadowDirty = active;
      renderer.shadowMap.needsUpdate = true;
      wakeRenderRef.current?.();
    };

    outside.setWanderingNpcsVisible(showWanderingNpcsRef.current);
    setWanderingNpcsVisibleFnRef.current = (enabled) => {
      outside.setWanderingNpcsVisible(enabled);
      shadowDirty = true;
      wakeRenderRef.current?.();
    };

    outside.setParticlesVisible(showParticlesRef.current);

    let composer: EffectComposer | null = null;
    let renderPass: RenderPass | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let outputPass: OutputPass | null = null;

    const ensureBloomComposer = () => {
      if (isSoftwareGl || composer || !container) return;
      const cw = Math.max(300, container.clientWidth);
      const ch = Math.max(260, container.clientHeight);
      composer = new EffectComposer(renderer);
      composer.setSize(cw, ch);
      renderPass = new RenderPass(scene, camera);
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(cw / 2)), Math.max(1, Math.floor(ch / 2))),
        0.28,
        0.35,
        0.92
      );
      outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
    };

    const applyBloomVisualState = (enabled: boolean) => {
      env.mats.emberMat.emissiveIntensity = enabled ? 2.3 : 0.45;
      env.mats.crystalMat.emissiveIntensity = enabled ? 1.25 : 0.35;
      if (enabled && !isSoftwareGl) {
        ensureBloomComposer();
      }
      if (bloomPass) {
        bloomPass.enabled = enabled;
      }
      wakeRenderRef.current?.();
    };
    applyBloomVisualState(enableBloomRef.current);
    setBloomEnabledFnRef.current = applyBloomVisualState;

    setExpansionLevelFnRef.current = (level) => {
      env.setExpansionLevel(level);
      outside.setExpansionLevel(level);
      syncKeyLightShadowFrustum(lastShadowZone ?? 'inside', level);
      shadowDirty = true;
    };

    const baseHitboxes: THREE.Mesh[] = [
      outside.storeHitbox,
      outside.furnitureShopHitbox,
      outside.recruitShopHitbox,
      outside.biomeTravelHitbox,
    ];
    const hitboxDisposables: Array<{ dispose: () => void }> = [];
    let counterGroupRef: THREE.Group | null = null;
    const coreStationMap = new Map<CoreStationId, THREE.Group>();

    stationsData.stations.forEach((st) => {
      const hitGeo = new THREE.BoxGeometry(st.hitSize[0], st.hitSize[1], st.hitSize[2]);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      hitboxDisposables.push(hitGeo, hitMat);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(st.hitOffset[0], st.hitOffset[1], st.hitOffset[2]);
      hit.userData = { interactId: st.id, isCore: true };
      st.group.add(hit);
      baseHitboxes.push(hit);
      st.group.updateMatrixWorld(true);
      scene.add(st.group);
      coreStationMap.set(st.id, st.group);
      if (st.id === 'shop_counter') {
        counterGroupRef = st.group;
      }
    });

    updateCoreTransformsFnRef.current = (transforms) => {
      (Object.keys(transforms) as CoreStationId[]).forEach((key) => {
        const grp = coreStationMap.get(key);
        const t = transforms[key];
        if (!grp || !t) return;
        const y = key === 'layout_board' ? 1.68 : 0;
        grp.position.set(t.x, y, t.z);
        grp.rotation.y = t.rotY;
        grp.updateMatrixWorld(true);
      });
      const fTf = transforms.forge_anvil;
      if (fTf) {
        hearthLight.position.set(fTf.x, 1.5, fTf.z - 0.6);
        hearthLight.updateMatrixWorld(true);
      }
      shadowDirty = true;
    };

    // Walking Town NPCs
    const walkingMap = new Map<string, WalkingNpcActor>();
    outside.walkingNpcs.forEach((actor) => {
      const id = `town_npc_${actor.npcIndex}`;
      walkingMap.set(id, actor);
      baseHitboxes.push(actor.hitbox);
    });

    const isDescendantOf = (obj: THREE.Object3D, ancestor: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur === ancestor) return true;
        cur = cur.parent;
      }
      return false;
    };

    const indoorSpinningObjects: THREE.Object3D[] = [];
    const outdoorSpinningObjects: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj.userData.isSpinning) {
        if (isDescendantOf(obj, outside.outsideGroup)) {
          outdoorSpinningObjects.push(obj);
        } else {
          indoorSpinningObjects.push(obj);
        }
      }
    });

    // Dynamic Purchased Furniture & Shelves Container
    const furnitureRoot = new THREE.Group();
    scene.add(furnitureRoot);
    let furnitureCleanups: Array<() => void> = [];
    let furnitureHitboxes: THREE.Mesh[] = [];
    let standGearHitboxes: THREE.Mesh[] = [];
    let furnitureSpinningObjects: THREE.Object3D[] = [];
    const furnitureMap = new Map<string, PlacedShopFurniture>();
    let activeHitboxes: THREE.Mesh[] = [...baseHitboxes];

    const rebuildFurniture = (furnitureList: PlacedShopFurniture[], gearList: VaultGearItem[]) => {
      furnitureCleanups.forEach((fn) => fn());
      furnitureCleanups = [];
      furnitureHitboxes = [];
      standGearHitboxes = [];
      furnitureSpinningObjects = [];
      furnitureMap.clear();
      while (furnitureRoot.children.length > 0) {
        furnitureRoot.remove(furnitureRoot.children[0]);
      }

      furnitureList.forEach((item) => {
        furnitureMap.set(item.id, item);
        const built = buildPurchasedFurnitureGroup(item, gearList, env.mats, () => {
          shadowDirty = true;
        });
        built.group.updateMatrixWorld(true);
        built.group.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            _tmpPropBox.setFromObject(child);
            _tmpPropBox.getSize(_tmpPropSize);
            const maxDim = Math.max(_tmpPropSize.x, _tmpPropSize.y, _tmpPropSize.z);
            child.castShadow = !child.userData.isSpinning && maxDim >= 0.65;
            child.receiveShadow = true;
          }
          if (child.userData.isSpinning) {
            furnitureSpinningObjects.push(child);
          }
        });
        const hitGeo = new THREE.BoxGeometry(built.hitSize[0], built.hitSize[1], built.hitSize[2]);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.set(built.hitOffset[0], built.hitOffset[1], built.hitOffset[2]);
        hit.userData = { interactId: item.id, isCore: false };
        built.group.add(hit);

        furnitureRoot.add(built.group);
        standGearHitboxes.push(...built.standGearHitboxes);
        furnitureHitboxes.push(hit);
        furnitureCleanups.push(() => {
          hitGeo.dispose();
          hitMat.dispose();
          built.cleanup();
        });
      });

      furnitureRoot.updateMatrixWorld(true);
      furnitureRoot.matrixWorldAutoUpdate = moveModeRef.current;
      shadowDirty = true;
      activeHitboxes = [...standGearHitboxes, ...baseHitboxes, ...furnitureHitboxes];
    };

    rebuildFurniture(shopFurnitureRef.current, vaultGearRef.current);
    rebuildFurnitureFnRef.current = rebuildFurniture;

    // Move Mode Gold Selection Halo Ring + Transparent Green/Red Placement Ghost
    const selectRingGeo = new THREE.RingGeometry(0.65, 0.85, 28);
    const selectRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.04;
    selectRing.visible = false;
    scene.add(selectRing);

    const ghostGeo = new THREE.BoxGeometry(1, 1.15, 1);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const ghostEdgeGeo = new THREE.EdgesGeometry(ghostGeo);
    const ghostEdgeMat = new THREE.LineBasicMaterial({ color: 0x4ade80 });
    const moveGhostGroup = new THREE.Group();
    const moveGhostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    moveGhostMesh.position.y = 0.58;
    const moveGhostWire = new THREE.LineSegments(ghostEdgeGeo, ghostEdgeMat);
    moveGhostWire.position.y = 0.58;
    moveGhostGroup.add(moveGhostMesh, moveGhostWire);
    moveGhostGroup.visible = false;
    scene.add(moveGhostGroup);

    // Articulated Visiting Customer
    let activeCustomerRig: ShopCustomerRig | null = null;
    let lastInteriorPropsVisible = true;
    const mountCustomer = (traits: NpcTraits) => {
      if (!counterGroupRef) return;
      if (activeCustomerRig) {
        counterGroupRef.remove(activeCustomerRig.group);
        activeCustomerRig.cleanup();
        activeCustomerRig = null;
      }
      const rig = buildShopCustomer3D(traits, 'Customer / Adventurer', {
        deferFrames: 0,
        castShadows: castShadowsRef.current,
      });
      rig.group.position.set(0.05, 0, 1.12);
      rig.group.rotation.y = Math.PI;
      rig.group.visible = lastInteriorPropsVisible;
      rig.triggerGesture?.('greet');
      counterGroupRef.add(rig.group);
      rig.group.updateMatrixWorld(true);
      activeCustomerRig = rig;
      shadowDirty = true;
    };
    mountCustomer(initialTraitsRef.current);
    rebuildNpcRef.current = mountCustomer;

    // First-Person Held Gear Viewmodel (Minecraft-style 3D extruded colored blueprint)
    const heldItemPivot = new THREE.Group();
    heldItemPivot.visible = false;
    camera.add(heldItemPivot);
    let heldDisposables: Array<{ dispose: () => void }> = [];
    let heldIsToolOrBlade = false;
    let heldBuildRev = 0;
    let heldEquipRaise = 1;
    let heldSwingTimer = 0;
    let heldLookLagX = 0;
    let heldLookLagY = 0;

    const rebuildHeldGear = (gear: VaultGearItem | null) => {
      const rev = ++heldBuildRev;
      heldDisposables.forEach((d) => d.dispose());
      heldDisposables = [];
      while (heldItemPivot.children.length > 0) {
        heldItemPivot.remove(heldItemPivot.children[0]);
      }
      heldSwingTimer = 0;
      if (!gear) {
        heldItemPivot.visible = false;
        heldItemPivot.updateMatrixWorld(true);
        return;
      }

      const t = gear.typeId;
      heldIsToolOrBlade =
        t === 'shortswords' ||
        t === 'longswords' ||
        t === 'greatswords' ||
        t === 'daggers' ||
        t === 'spears' ||
        t === 'axes' ||
        t === 'warhammers' ||
        t === 'pickaxes' ||
        t === 'forge_hammers' ||
        t === 'staves';
      heldEquipRaise = 0;

      const mountMesh = (mesh: THREE.Object3D, disposables: Array<{ dispose: () => void }>, isExtruded: boolean) => {
        if (disposed || rev !== heldBuildRev) {
          disposables.forEach((d) => d.dispose());
          return;
        }
        heldDisposables.forEach((d) => d.dispose());
        heldDisposables = disposables;
        while (heldItemPivot.children.length > 0) {
          heldItemPivot.remove(heldItemPivot.children[0]);
        }
        if (isExtruded) {
          // Slight emissive map boost so weapon/shield colors read crisply in any corner of the shop
          const mat = (mesh as THREE.Mesh).material;
          if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
            mat.emissiveMap = mat.map;
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = 0.25;
            mat.needsUpdate = true;
          }
          mesh.rotation.order = 'YXZ';
          if (heldIsToolOrBlade) {
            // Classic Minecraft right-hand pose: blade diagonal forward & upward, hilt resting in hand
            mesh.rotation.set(-0.24, -0.88, Math.PI * 0.42);
            mesh.scale.setScalar(1.06);
          } else {
            mesh.rotation.set(-0.08, -0.52, 0.04);
            mesh.scale.setScalar(0.92);
          }
        } else if (heldIsToolOrBlade) {
          mesh.rotation.order = 'YXZ';
          mesh.rotation.set(-0.62, -0.25, 0.26);
          mesh.scale.setScalar(0.98);
        } else {
          mesh.rotation.order = 'YXZ';
          mesh.rotation.set(-0.14, -0.44, 0.08);
          mesh.scale.setScalar(0.9);
        }
        heldItemPivot.add(mesh);
        heldItemPivot.position.set(0.34, -0.21, -0.58);
        heldItemPivot.visible = true;
        heldItemPivot.updateMatrixWorld(true);
      };

      buildExtrudedBlueprintMesh(gear)
        .then(({ mesh, disposables }) => {
          mountMesh(mesh, disposables, true);
        })
        .catch(() => {
          if (disposed || rev !== heldBuildRev) return;
          const fallbackDisposables: Array<{ dispose: () => void }> = [];
          const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
            fallbackDisposables.push(g);
            return g;
          };
          const trackMat = <T extends THREE.Material>(m: T): T => {
            fallbackDisposables.push(m);
            return m;
          };
          const fallback = buildMiniCraftedGearMesh(gear, env.mats, trackGeo, trackMat);
          fallback.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.castShadow = false;
              child.receiveShadow = false;
            }
          });
          mountMesh(fallback, fallbackDisposables, false);
        });
    };
    rebuildHeldGear(heldGearRef.current);
    rebuildHeldGearFnRef.current = rebuildHeldGear;

    // Ready-to-Grab Finished Gear Floating on the Master Anvil (Real 3D Extruded Crafted Mesh)
    const anvilPickupPivot = new THREE.Group();
    anvilPickupPivot.position.set(0.85, 1.38, -0.2);
    anvilPickupPivot.visible = false;
    coreStationMap.get('forge_anvil')?.add(anvilPickupPivot);
    let anvilPickupDisposables: Array<{ dispose: () => void }> = [];
    let anvilPickupBuildRev = 0;
    let hasAnvilPickupGear = false;

    const rebuildAnvilPickup = (gear: VaultGearItem | null) => {
      const rev = ++anvilPickupBuildRev;
      anvilPickupDisposables.forEach((d) => d.dispose());
      anvilPickupDisposables = [];
      while (anvilPickupPivot.children.length > 0) {
        anvilPickupPivot.remove(anvilPickupPivot.children[0]);
      }
      if (!gear) {
        hasAnvilPickupGear = false;
        anvilPickupPivot.visible = false;
        anvilPickupPivot.updateMatrixWorld(true);
        return;
      }

      const mountAnvilMesh = (mesh: THREE.Object3D, disposables: Array<{ dispose: () => void }>, isExtruded: boolean) => {
        if (disposed || rev !== anvilPickupBuildRev) {
          disposables.forEach((d) => d.dispose());
          return;
        }
        anvilPickupDisposables.forEach((d) => d.dispose());
        anvilPickupDisposables = disposables;
        while (anvilPickupPivot.children.length > 0) {
          anvilPickupPivot.remove(anvilPickupPivot.children[0]);
        }
        if (isExtruded) {
          const mat = (mesh as THREE.Mesh).material;
          if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
            mat.emissiveMap = mat.map;
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = 0.22;
            mat.needsUpdate = true;
          }
          mesh.scale.setScalar(1.0);
        } else {
          mesh.scale.setScalar(1.08);
        }
        mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = false;
          }
        });
        anvilPickupPivot.add(mesh);
        hasAnvilPickupGear = true;
        anvilPickupPivot.visible = lastInteriorPropsVisible;
        anvilPickupPivot.updateMatrixWorld(true);
        shadowDirty = true;
      };

      buildExtrudedBlueprintMesh(gear)
        .then(({ mesh, disposables }) => {
          mountAnvilMesh(mesh, disposables, true);
        })
        .catch(() => {
          if (disposed || rev !== anvilPickupBuildRev) return;
          const fallbackDisposables: Array<{ dispose: () => void }> = [];
          const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
            fallbackDisposables.push(g);
            return g;
          };
          const trackMat = <T extends THREE.Material>(m: T): T => {
            fallbackDisposables.push(m);
            return m;
          };
          const fallback = buildMiniCraftedGearMesh(gear, env.mats, trackGeo, trackMat);
          mountAnvilMesh(fallback, fallbackDisposables, false);
        });
    };
    rebuildAnvilPickup(readyPickupGearRef.current);
    rebuildAnvilPickupFnRef.current = rebuildAnvilPickup;

    // Rising Hearth Sparks Pool
    const sparkCount = 24;
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparkMesh.frustumCulled = false;
    sparkMesh.visible = showParticlesRef.current;
    scene.add(sparkMesh);

    setParticlesVisibleFnRef.current = (enabled) => {
      outside.setParticlesVisible(enabled);
      sparkMesh.visible = enabled && lastIndoorLightsVisible && lastInteriorPropsVisible;
      wakeRenderRef.current?.();
    };

    const initForgeTf = coreTransformsRef.current.forge_anvil;
    hearthLight.position.set(initForgeTf.x, 1.5, initForgeTf.z - 0.6);
    scene.updateMatrixWorld(true);
    scene.matrixWorldAutoUpdate = false;

    const sparkSeeds = Array.from({ length: sparkCount }, (_, i) => ({
      offset: i / sparkCount,
      rx: ((i * 37) % 100) / 100 - 0.5,
      rz: ((i * 61) % 100) / 100 - 0.5,
      speed: 0.7 + ((i * 19) % 10) * 0.07,
    }));
    const dummy = new THREE.Object3D();

    // --------------------------------------------------------
    // COLLISION SOLVER (No-Teleport Outdoor Freedom + Solid Station/Furniture OBBs)
    // --------------------------------------------------------
    let wasInsideShop = true;

    const resolveCollisions = (nx: number, nz: number): [number, number] => {
      let px = THREE.MathUtils.clamp(nx, -27.5, 27.5);
      let pz = THREE.MathUtils.clamp(nz, -13.5, 43.2);

      const bounds = getShopInteriorBounds(shopExpansionLevelRef.current);
      const doorwayHalfW = 1.55;

      if (wasInsideShop) {
        px = THREE.MathUtils.clamp(px, bounds.minX + 0.3, bounds.maxX - 0.3);
        if (pz < bounds.minZ + 0.3) {
          pz = bounds.minZ + 0.3;
        }
        if (pz >= 4.55) {
          if (Math.abs(px) < doorwayHalfW) {
            // Walk smoothly out of the shop through the open front doorway
            if (pz > 4.92) {
              wasInsideShop = false;
            }
          } else {
            pz = 4.55;
          }
        }
      } else {
        // Outside: never clamp or teleport player back inside the store bounds.
        // Only re-enter inside mode when walking straight through the doorway from outside.
        if (Math.abs(px) < doorwayHalfW && pz < 4.45 && pz > 3.1) {
          wasInsideShop = true;
        }
      }

      // Solid OBB collisions for all ground core stations (work regardless of wing/coordinates)
      const ct = coreTransformsRef.current;
      if (ct.forge_anvil) {
        const [ox, oz] = rotateXZ(0.2, 0, ct.forge_anvil.rotY);
        [px, pz] = resolveObb2D(px, pz, ct.forge_anvil.x + ox, ct.forge_anvil.z + oz, ct.forge_anvil.rotY, 1.22, 1.32);
      }
      if (ct.dictionary_tome) {
        [px, pz] = resolveObb2D(px, pz, ct.dictionary_tome.x, ct.dictionary_tome.z, ct.dictionary_tome.rotY, 0.52, 0.48);
      }
      if (ct.drafting_desk) {
        [px, pz] = resolveObb2D(px, pz, ct.drafting_desk.x, ct.drafting_desk.z, ct.drafting_desk.rotY, 0.92, 0.58);
      }
      if (ct.material_chest) {
        const [ox, oz] = rotateXZ(0.3, 0, ct.material_chest.rotY);
        [px, pz] = resolveObb2D(px, pz, ct.material_chest.x + ox, ct.material_chest.z + oz, ct.material_chest.rotY, 1.18, 0.56);
      }
      if (ct.display_pedestal) {
        [px, pz] = resolveObb2D(px, pz, ct.display_pedestal.x, ct.display_pedestal.z, ct.display_pedestal.rotY, 0.72, 0.72);
      }
      if (ct.shop_counter) {
        [px, pz] = resolveObb2D(px, pz, ct.shop_counter.x, ct.shop_counter.z, ct.shop_counter.rotY, 1.42, 0.48);
        // Visiting customer standing in front of counter
        const [nxOff, nzOff] = rotateXZ(0.05, 1.12, ct.shop_counter.rotY);
        const cx = ct.shop_counter.x + nxOff;
        const cz = ct.shop_counter.z + nzOff;
        const cdx = px - cx;
        const cdz = pz - cz;
        const cd = Math.hypot(cdx, cdz);
        if (cd < 0.55 && cd > 0.001) {
          px = cx + (cdx / cd) * 0.55;
          pz = cz + (cdz / cd) * 0.55;
        }
      }

      // Solid OBB collisions for all placed furniture & bought workstations
      const furn = shopFurnitureRef.current;
      for (let i = 0; i < furn.length; i++) {
        const f = furn[i];
        const [hw, hd] = getFurnitureHalfExtents(f);
        [px, pz] = resolveObb2D(px, pz, f.x, f.z, f.rotY, hw, hd);
      }

      // Town & Exterior Smithy Wall AABB collisions (padded slightly for camera comfort)
      const wallPad = 0.24;
      for (let i = 0; i < outside.aabbObstacles.length; i++) {
        const b = outside.aabbObstacles[i];
        const minX = b.minX - wallPad;
        const maxX = b.maxX + wallPad;
        const minZ = b.minZ - wallPad;
        const maxZ = b.maxZ + wallPad;
        if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
          const dl = Math.abs(px - minX);
          const dr = Math.abs(maxX - px);
          const dt = Math.abs(pz - minZ);
          const db = Math.abs(maxZ - pz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dt) pz = minZ;
          else if (m === db) pz = maxZ;
          else if (m === dl) px = minX;
          else px = maxX;
        }
      }

      for (let i = 0; i < outside.circleObstacles.length; i++) {
        const c = outside.circleObstacles[i];
        const minR = c.r + 0.24;
        const dx = px - c.x;
        const dz = pz - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minR && dist > 0.001) {
          px = c.x + (dx / dist) * minR;
          pz = c.z + (dz / dist) * minR;
        }
      }

      return [px, pz];
    };

    // --------------------------------------------------------
    // INPUTS & RAYCASTING
    // --------------------------------------------------------
    const keys: Record<string, boolean> = {};
    let activePointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastHoveredId: ShopInteractableId | null = null;
    let lastHoveredStandGearId: string | null = null;
    let lastHoveredKey: string | null = null;
    let lastHoverTime = 0;

    resetFnRef.current = () => {
      wasInsideShop = true;
      playerState.targetX = 0.25;
      playerState.targetZ = 0.4;
      playerState.targetYaw = 0.52;
      playerState.targetPitch = -0.09;
    };

    lockFnRef.current = (want: boolean) => {
      try {
        if (want && document.pointerLockElement !== renderer.domElement) {
          renderer.domElement.requestPointerLock?.();
        } else if (!want && document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
      } catch {
        // Ignore iframe pointer lock rejections
      }
    };

    if (relockRef) {
      relockRef.current = () => {
        if (!pointerLockWantedRef.current || moveModeRef.current) return;
        try {
          if (document.pointerLockElement !== renderer.domElement) {
            renderer.domElement.requestPointerLock?.();
          }
        } catch {
          // ignore
        }
      };
    }

    const onPointerLockChangeEvt = () => {
      onPointerLockRef.current(document.pointerLockElement === renderer.domElement);
    };
    document.addEventListener('pointerlockchange', onPointerLockChangeEvt);

    if (pointerLockWantedRef.current && !modalOpenRef.current && !moveModeRef.current) {
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // Browser requires click first
      }
    }

    const resolveHoverInfo = (id: ShopInteractableId, isCore?: boolean): ShopInteractableInfo | null => {
      if (id.startsWith('town_npc_')) {
        const actor = walkingMap.get(id);
        if (!actor) return null;
        return {
          id,
          title: actor.data.name,
          subtitle: `${actor.data.role} · ${actor.data.guildAffiliation}`,
          actionLabel: 'Speak With Traveler',
          townNpc: actor.data,
        };
      }
      const furn = furnitureMap.get(id);
      if (furn) {
        const count = furn.displayedGearIds.filter(Boolean).length;
        const isShowcase = furn.slotCapacity > 0;
        const isGemAltar = furn.stationType === 'gem_altar';
        return {
          id,
          title: furn.name,
          subtitle: isGemAltar
            ? 'Merge 2 identical gems (+1 Lv) & socket Veteran (2) / Master (4) / Mythic (6) gear.'
            : isShowcase
            ? `Showcasing ${count}/${furn.slotCapacity} crafted items (+${count * 6}% Shop Traffic)`
            : 'Purchased workshop station synced with Isometric Floor Layout.',
          actionLabel: moveModeRef.current
            ? 'Select to Move'
            : isGemAltar
            ? 'Open Gem Altar'
            : isShowcase
            ? 'Manage Displayed Gear'
            : 'Open Workshop Planner',
          isCore: false,
          furnitureId: furn.id,
        };
      }
      const base = SHOP_INTERACTABLES[id];
      if (!base) return null;
      if (moveModeRef.current && isCore) {
        return {
          ...base,
          actionLabel: 'Select Station to Move',
        };
      }
      return base;
    };

    const triggerInteract = (id: ShopInteractableId, isCore?: boolean, standGearId?: string) => {
      if (moveModeRef.current) {
        if (isCore || furnitureMap.has(id)) {
          onSelectMoveRef.current?.(id, Boolean(isCore));
        }
        return;
      }

      if (standGearId && onHoldStandGearRef.current) {
        lastHoveredKey = null;
        lastHoveredId = null;
        lastHoveredStandGearId = null;
        onHoverRef.current(null);
        onHoldStandGearRef.current(standGearId);
        return;
      }

      if (id.startsWith('town_npc_')) {
        const actor = walkingMap.get(id);
        onInteractRef.current(id, actor?.data);
      } else {
        onInteractRef.current(id);
      }
    };

    const runRaycast = (ndcX: number, ndcY: number) => {
      _pointer.set(ndcX, ndcY);
      _raycaster.setFromCamera(_pointer, camera);
      const rawHits = _raycaster.intersectObjects(activeHitboxes, false);
      const hits = showWanderingNpcsRef.current
        ? rawHits
        : rawHits.filter(
            (h) => !String(h.object.userData.interactId ?? '').startsWith('town_npc_')
          );
      let hitObj = hits.length > 0 && hits[0].distance < 10.5 ? hits[0].object : null;
      if (hitObj && !moveModeRef.current) {
        const maxDist = Math.min(10.5, hits[0].distance + 0.55);
        for (let i = 0; i < hits.length; i++) {
          if (hits[i].distance > maxDist) break;
          if (hits[i].object.userData.__standGearId) {
            hitObj = hits[i].object;
            break;
          }
        }
      }

      const next = hitObj ? (hitObj.userData.interactId as ShopInteractableId) : null;
      const isCore = hitObj ? Boolean(hitObj.userData.isCore) : false;
      const standGearId =
        hitObj && !moveModeRef.current
          ? (hitObj.userData.__standGearId as string | undefined)
          : undefined;
      const hoverKey = standGearId ? `stand:${standGearId}` : next ?? null;

      if (hoverKey !== lastHoveredKey) {
        lastHoveredKey = hoverKey;
        lastHoveredId = next;
        lastHoveredStandGearId = standGearId ?? null;
        if (standGearId && hitObj && next) {
          onHoverRef.current({
            id: next,
            title: String(hitObj.userData.__standGearName ?? 'Mounted Weapon'),
            subtitle: `${String(hitObj.userData.__standGearQuality ?? '')} · ${String(
              hitObj.userData.__standGearStat ?? ''
            )} · Mounted on Stand`,
            actionLabel: 'Hold in Hand',
            isCore: false,
            furnitureId: next,
            standGearId,
          });
        } else {
          onHoverRef.current(next ? resolveHoverInfo(next, isCore) : null);
        }
      }
      renderer.domElement.style.cursor = next ? 'pointer' : moveModeRef.current ? 'crosshair' : 'grab';
      return { id: next, isCore, standGearId };
    };

    let lastPointerNdcX = 0;
    let lastPointerNdcY = 0;

    const getPlacementTargetExtents = (target: { id: string; isCore: boolean }): [number, number, number] => {
      if (target.isCore) {
        const rot = coreTransformsRef.current[target.id as CoreStationId]?.rotY ?? 0;
        switch (target.id as CoreStationId) {
          case 'forge_anvil':
            return [1.22, 1.32, rot];
          case 'dictionary_tome':
            return [0.52, 0.48, rot];
          case 'drafting_desk':
            return [0.92, 0.58, rot];
          case 'material_chest':
            return [1.18, 0.56, rot];
          case 'shop_counter':
            return [1.42, 0.48, rot];
          case 'display_pedestal':
            return [0.72, 0.72, rot];
          default:
            return [0.45, 0.45, rot];
        }
      }
      const furn = shopFurnitureRef.current.find((f) => f.id === target.id);
      if (!furn) return [0.6, 0.55, 0];
      const [hw, hd] = getFurnitureHalfExtents(furn);
      return [hw, hd, furn.rotY];
    };

    const evaluateGhostPlacement = (ndcX: number, ndcY: number) => {
      const target = selectedMoveTargetRef.current;
      if (!moveModeRef.current || !target) return null;
      _pointer.set(ndcX, ndcY);
      _raycaster.setFromCamera(_pointer, camera);
      const floorHits = _raycaster.intersectObject(env.floorClickMesh, false);
      if (floorHits.length === 0 || floorHits[0].distance > 18) return null;
      const pt = floorHits[0].point;
      const snapX = Math.round(pt.x * 4) / 4;
      const snapZ = Math.round(pt.z * 4) / 4;
      const bounds = getShopInteriorBounds(shopExpansionLevelRef.current);
      const [hw, hd, rotY] = getPlacementTargetExtents(target);
      const effW = Math.abs(Math.cos(rotY)) * hw + Math.abs(Math.sin(rotY)) * hd;
      const effD = Math.abs(Math.sin(rotY)) * hw + Math.abs(Math.cos(rotY)) * hd;

      const insideBounds =
        snapX - effW >= bounds.minX + 0.1 &&
        snapX + effW <= bounds.maxX - 0.1 &&
        snapZ - effD >= bounds.minZ + 0.1 &&
        snapZ + effD <= bounds.maxZ - 0.05;
      const blocksDoorway = Math.abs(snapX) < 1.35 + effW * 0.5 && snapZ + effD > 3.55;

      // Check overlap with other stations / furniture
      let overlapsOther = false;
      const ct = coreTransformsRef.current;
      (Object.keys(ct) as CoreStationId[]).forEach((cid) => {
        if (cid === 'layout_board') return;
        if (target.isCore && target.id === cid) return;
        const other = ct[cid];
        if (!other) return;
        const [ow, od] = getPlacementTargetExtents({ id: cid, isCore: true });
        if (Math.hypot(snapX - other.x, snapZ - other.z) < Math.max(effW, effD) + Math.max(ow, od) * 0.65) {
          overlapsOther = true;
        }
      });
      const furnList = shopFurnitureRef.current;
      for (let i = 0; i < furnList.length; i++) {
        const f = furnList[i];
        if (!target.isCore && target.id === f.id) continue;
        const [ow, od] = getFurnitureHalfExtents(f);
        if (Math.hypot(snapX - f.x, snapZ - f.z) < Math.max(effW, effD) + Math.max(ow, od) * 0.7) {
          overlapsOther = true;
        }
      }

      const valid = insideBounds && !blocksDoorway && !overlapsOther;
      return { snapX, snapZ, effW, effD, rotY, hw, hd, valid };
    };

    const tryHandleFloorPlacement = (ndcX: number, ndcY: number) => {
      if (!moveModeRef.current || !selectedMoveTargetRef.current) return false;
      const res = evaluateGhostPlacement(ndcX, ndcY);
      if (!res || !res.valid) return false;
      onPlaceMoveRef.current?.(res.snapX, res.snapZ);
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (modalOpenRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (e.code === 'KeyF' && lastHoveredId) {
        const isCore = Boolean(SHOP_INTERACTABLES[lastHoveredId]?.isCore);
        triggerInteract(lastHoveredId, isCore, lastHoveredStandGearId ?? undefined);
      }
      if (e.code === 'KeyR' && moveModeRef.current && selectedMoveTargetRef.current) {
        onRotateMoveRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modalOpenRef.current) return;
      if (
        pointerLockWantedRef.current &&
        !moveModeRef.current &&
        e.pointerType !== 'touch' &&
        document.pointerLockElement !== renderer.domElement
      ) {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore
        }
      }
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      try {
        renderer.domElement.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      playerState.targetX = null;
      playerState.targetZ = null;
      playerState.targetYaw = null;
      playerState.targetPitch = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (modalOpenRef.current) return;
      const sensScale = lookSensitivityRef?.current ?? 1.0;
      const ySign = invertYRef?.current ? -1 : 1;

      if (document.pointerLockElement === renderer.domElement) {
        playerState.yaw -= e.movementX * 0.0024 * sensScale;
        playerState.pitch = THREE.MathUtils.clamp(
          playerState.pitch - e.movementY * 0.0022 * sensScale * ySign,
          -0.95,
          0.95
        );
        heldLookLagX = THREE.MathUtils.clamp(heldLookLagX - e.movementX * 0.00075, -0.045, 0.045);
        heldLookLagY = THREE.MathUtils.clamp(heldLookLagY + e.movementY * 0.00075, -0.045, 0.045);
      } else if (activePointerId === e.pointerId) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        const sens = (e.pointerType === 'touch' ? 0.0052 : 0.0038) * sensScale;
        playerState.yaw -= dx * sens;
        playerState.pitch = THREE.MathUtils.clamp(
          playerState.pitch - dy * (sens * 0.85) * ySign,
          -0.95,
          0.95
        );
        heldLookLagX = THREE.MathUtils.clamp(heldLookLagX - dx * 0.001, -0.045, 0.045);
        heldLookLagY = THREE.MathUtils.clamp(heldLookLagY + dy * 0.001, -0.045, 0.045);
      }

      const now = performance.now();
      if (document.pointerLockElement !== renderer.domElement && e.pointerType !== 'touch') {
        const rect = renderer.domElement.getBoundingClientRect();
        lastPointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        lastPointerNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      } else {
        lastPointerNdcX = 0;
        lastPointerNdcY = 0;
      }

      if (now - lastHoverTime > 55) {
        lastHoverTime = now;
        if (document.pointerLockElement === renderer.domElement || e.pointerType === 'touch') {
          runRaycast(_center.x, _center.y);
        } else {
          runRaycast(lastPointerNdcX, lastPointerNdcY);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      try {
        if (renderer.domElement.hasPointerCapture?.(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      activePointerId = null;
      if (moved <= 8) {
        let nx = 0;
        let ny = 0;
        if (document.pointerLockElement !== renderer.domElement) {
          const rect = renderer.domElement.getBoundingClientRect();
          nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        }
        const res = runRaycast(nx, ny);
        if (res.id) {
          if (
            moveModeRef.current &&
            selectedMoveTargetRef.current &&
            res.id === selectedMoveTargetRef.current.id
          ) {
            onRotateMoveRef.current?.();
          } else {
            triggerInteract(res.id, res.isCore, res.standGearId);
          }
        } else if (moveModeRef.current && selectedMoveTargetRef.current) {
          tryHandleFloorPlacement(nx, ny);
        } else if (heldGearRef.current && heldItemPivot.visible && e.button === 0) {
          heldSwingTimer = 0.001;
        }
      }
    };

    const clearAllKeys = () => {
      for (const k of Object.keys(keys)) {
        keys[k] = false;
      }
      activePointerId = null;
    };
    clearKeysFnRef.current = clearAllKeys;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllKeys);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
        bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      }
    };
    window.addEventListener('resize', onResize);
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    let frameId = 0;
    let disposed = false;
    const timer = new THREE.Timer();
    timer.connect(document);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastCenterScan = 0;
    let outsideFrameTick = 0;
    let outsideAccumDelta = 0;
    let customerIdleAccum = 0;
    let lastOutsideVisible = true;
    let lastIndoorLightsVisible = true;
    let fpsFrames = 0;
    let fpsLastSample = performance.now();

    const perfSkeletonSet = new Set<THREE.Skeleton>();
    const perfCounts = {
      visibleMeshes: 0,
      totalMeshes: 0,
      visibleSkinnedMeshes: 0,
      renderedBones: 0,
      activeLights: 0,
    };
    const walkTelemetry = (obj: THREE.Object3D, parentVisible: boolean) => {
      const effectiveVisible = parentVisible && obj.visible;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        perfCounts.totalMeshes += 1;
        if (effectiveVisible) {
          perfCounts.visibleSkinnedMeshes += 1;
          const skel = (obj as THREE.SkinnedMesh).skeleton;
          if (skel) {
            perfCounts.renderedBones += skel.bones.length;
            perfSkeletonSet.add(skel);
          }
        }
      } else if ((obj as THREE.Mesh).isMesh) {
        perfCounts.totalMeshes += 1;
        if (effectiveVisible) {
          const mat = (obj as THREE.Mesh).material;
          const isHiddenMat = !Array.isArray(mat) && mat && mat.visible === false;
          if (!isHiddenMat) {
            perfCounts.visibleMeshes += 1;
          }
        }
      } else if ((obj as THREE.Light).isLight && effectiveVisible) {
        perfCounts.activeLights += 1;
      }

      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        walkTelemetry(children[i], effectiveVisible);
      }
    };

    let pausedModal = false;
    let isLoopPaused = false;

    function tick() {
      if (disposed) return;

      if (modalOpenRef.current) {
        pausedModal = true;
        isLoopPaused = true;
        return;
      }

      if (pausedModal) {
        pausedModal = false;
        isLoopPaused = false;
        timer.update();
      }

      timer.update();
      const delta = Math.min(0.05, timer.getDelta());
      const elapsed = timer.getElapsed();

      const controlsActive = !modalOpenRef.current;
      const keyTurnSpeed = 1.85 * Math.min(1.5, Math.max(0.7, lookSensitivityRef?.current ?? 1.0));
      if (controlsActive && keys['KeyQ'] && !heldGearRef.current) {
        playerState.yaw += delta * keyTurnSpeed;
        playerState.targetYaw = null;
      }
      if (controlsActive && keys['KeyE']) {
        playerState.yaw -= delta * keyTurnSpeed;
        playerState.targetYaw = null;
      }

      const wantsJump = controlsActive && Boolean(keys['Space'] || jumpRequestRef?.current);
      if (jumpRequestRef?.current) {
        jumpRequestRef.current = false;
      }
      if (wantsJump && playerState.grounded) {
        playerState.vy = 5.35;
        playerState.grounded = false;
      }
      if (!playerState.grounded || playerState.vy !== 0) {
        playerState.vy -= 15.8 * delta;
        playerState.y += playerState.vy * delta;
        if (playerState.y <= eyeHeight) {
          playerState.y = eyeHeight;
          playerState.vy = 0;
          playerState.grounded = true;
          playerState.landingDip = -0.065;
        } else if (playerState.y > 3.7) {
          playerState.y = 3.7;
          playerState.vy = Math.min(0, playerState.vy);
        }
      }
      playerState.landingDip = THREE.MathUtils.damp(playerState.landingDip, 0, 14, delta);

      const keyFwd = controlsActive
        ? (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0)
        : 0;
      const keyStrafe = controlsActive
        ? (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0)
        : 0;
      const stickX = controlsActive ? touchMoveRef?.current.x ?? 0 : 0;
      const stickY = controlsActive ? touchMoveRef?.current.y ?? 0 : 0;
      let moveFwd = THREE.MathUtils.clamp(keyFwd + stickY, -1, 1);
      let moveStrafe = THREE.MathUtils.clamp(keyStrafe + stickX, -1, 1);
      const mag = Math.hypot(moveFwd, moveStrafe);
      if (mag > 1) {
        moveFwd /= mag;
        moveStrafe /= mag;
      }

      const hasMoveInput = mag > 0.04;
      // Forward-only sprint: strictly disallowed when walking backward or pure strafing
      const isSprinting =
        controlsActive &&
        moveFwd > 0.25 &&
        Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || sprintActiveRef?.current);

      const baseWalkSpeed = 3.85;
      const maxSpeed = isSprinting
        ? 6.2
        : moveFwd < -0.1
        ? baseWalkSpeed * 0.72
        : Math.abs(moveFwd) <= 0.1 && Math.abs(moveStrafe) > 0.1
        ? baseWalkSpeed * 0.9
        : baseWalkSpeed;

      _forward.set(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));
      _right.set(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));

      const targetVx = hasMoveInput ? (_forward.x * moveFwd + _right.x * moveStrafe) * maxSpeed : 0;
      const targetVz = hasMoveInput ? (_forward.z * moveFwd + _right.z * moveStrafe) * maxSpeed : 0;

      if (hasMoveInput) {
        playerState.targetX = null;
        playerState.targetZ = null;
      }

      if (playerState.grounded) {
        const rate = hasMoveInput ? 16 : 14;
        playerState.vx = THREE.MathUtils.damp(playerState.vx, targetVx, rate, delta);
        playerState.vz = THREE.MathUtils.damp(playerState.vz, targetVz, rate, delta);
      } else {
        const airRate = hasMoveInput ? 4.5 : 1.2;
        playerState.vx = THREE.MathUtils.damp(playerState.vx, targetVx, airRate, delta);
        playerState.vz = THREE.MathUtils.damp(playerState.vz, targetVz, airRate, delta);
      }

      const horizSpeed = Math.hypot(playerState.vx, playerState.vz);
      const isMoving = horizSpeed > 0.12;

      if (isMoving) {
        const rawX = playerState.x + playerState.vx * delta;
        const rawZ = playerState.z + playerState.vz * delta;
        const [rx, rz] = resolveCollisions(rawX, rawZ);
        if (Math.abs(rx - rawX) > 0.001) playerState.vx *= 0.2;
        if (Math.abs(rz - rawZ) > 0.001) playerState.vz *= 0.2;
        playerState.x = rx;
        playerState.z = rz;
        if (playerState.grounded) {
          playerState.walkBob += delta * (isSprinting ? 13.8 : 9.8) * Math.min(1.25, horizSpeed / baseWalkSpeed);
        }
      } else if (
        playerState.targetX !== null &&
        playerState.targetZ !== null &&
        playerState.targetYaw !== null &&
        playerState.targetPitch !== null
      ) {
        playerState.x = THREE.MathUtils.damp(playerState.x, playerState.targetX, 6, delta);
        playerState.z = THREE.MathUtils.damp(playerState.z, playerState.targetZ, 6, delta);

        let diff = ((playerState.targetYaw - playerState.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        playerState.yaw += diff * (1 - Math.exp(-6 * delta));
        playerState.pitch = THREE.MathUtils.damp(playerState.pitch, playerState.targetPitch, 6, delta);

        if (
          Math.hypot(playerState.x - playerState.targetX, playerState.z - playerState.targetZ) < 0.03 &&
          Math.abs(diff) < 0.02
        ) {
          playerState.targetX = null;
          playerState.targetZ = null;
          playerState.targetYaw = null;
          playerState.targetPitch = null;
        }
      }

      const targetFov = isSprinting && isMoving ? 73 : 65;
      if (Math.abs(camera.fov - targetFov) > 0.03) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, delta);
        camera.updateProjectionMatrix();
      }

      playerState.bobAmplitude = THREE.MathUtils.damp(
        playerState.bobAmplitude,
        isMoving && playerState.grounded ? 1 : 0,
        10,
        delta
      );
      const bobScale = (isSprinting ? 0.042 : 0.026) * playerState.bobAmplitude;
      const bobY = Math.sin(playerState.walkBob) * bobScale;
      const bobX = Math.cos(playerState.walkBob * 0.5) * bobScale * 0.45;
      camera.position.set(
        playerState.x + _right.x * bobX,
        playerState.y + bobY + playerState.landingDip,
        playerState.z + _right.z * bobX
      );
      _euler.set(playerState.pitch, playerState.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_euler);

      heldLookLagX = THREE.MathUtils.damp(heldLookLagX, 0, 12, delta);
      heldLookLagY = THREE.MathUtils.damp(heldLookLagY, 0, 12, delta);
      if (heldItemPivot.visible) {
        heldEquipRaise = THREE.MathUtils.damp(heldEquipRaise, 1, 14, delta);
        const raiseOffset = (1 - heldEquipRaise) * -0.22;

        let swingOffsetX = 0;
        let swingOffsetY = 0;
        let swingOffsetZ = 0;
        let swingRotX = 0;
        let swingRotY = 0;
        let swingRotZ = 0;
        if (heldSwingTimer > 0) {
          heldSwingTimer += delta / 0.24;
          if (heldSwingTimer >= 1) {
            heldSwingTimer = 0;
          } else {
            const s = Math.sin(heldSwingTimer * Math.PI);
            swingOffsetX = -0.15 * s;
            swingOffsetY = -0.05 * s;
            swingOffsetZ = -0.14 * s;
            swingRotX = -0.95 * s;
            swingRotY = 0.42 * s;
            swingRotZ = 0.55 * s;
          }
        }

        const walkAmp = playerState.bobAmplitude;
        const handBobX =
          Math.cos(playerState.walkBob * 0.5) * (isSprinting ? 0.02 : 0.012) * walkAmp +
          Math.sin(elapsed * 1.6) * 0.004 * (1 - walkAmp * 0.5);
        const handBobY =
          Math.abs(Math.sin(playerState.walkBob)) * (isSprinting ? -0.024 : -0.014) * walkAmp +
          Math.cos(elapsed * 2.1) * 0.004 * (1 - walkAmp * 0.5);

        heldItemPivot.position.set(
          0.34 + handBobX + heldLookLagX + swingOffsetX,
          -0.21 + handBobY + heldLookLagY + raiseOffset + swingOffsetY,
          -0.58 + swingOffsetZ
        );
        heldItemPivot.rotation.set(
          swingRotX + heldLookLagY * 0.45,
          swingRotY + heldLookLagX * 0.55,
          (heldIsToolOrBlade ? Math.sin(elapsed * 1.4) * 0.02 : Math.sin(elapsed * 1.4) * 0.015) +
            swingRotZ
        );
      }
      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

      if (Math.abs(moveFwd) > 0.05 || Math.abs(moveStrafe) > 0.05 || activePointerId !== null) {
        if (elapsed - lastCenterScan > 0.12) {
          lastCenterScan = elapsed;
          runRaycast(0, 0);
        }
      }

      // Move Mode Selection Halo Indicator & Transparent Green/Red Placement Ghost
      const selTarget = selectedMoveTargetRef.current;
      if (moveModeRef.current && selTarget) {
        let tx = 0;
        let tz = 0;
        let found = false;
        if (selTarget.isCore) {
          const ct = coreTransformsRef.current[selTarget.id as CoreStationId];
          if (ct) {
            tx = ct.x;
            tz = ct.z;
            found = true;
          }
        } else {
          const ft = shopFurnitureRef.current.find((f) => f.id === selTarget.id);
          if (ft) {
            tx = ft.x;
            tz = ft.z;
            found = true;
          }
        }
        selectRing.visible = found;
        if (found) {
          selectRing.position.set(tx, 0.04, tz);
          const pulse = 1 + Math.sin(elapsed * 5) * 0.08;
          selectRing.scale.set(pulse, pulse, 1);
          selectRing.updateMatrixWorld(true);
        }

        const ghostEval = evaluateGhostPlacement(lastPointerNdcX, lastPointerNdcY);
        if (ghostEval) {
          moveGhostGroup.visible = true;
          moveGhostGroup.position.set(ghostEval.snapX, 0.01, ghostEval.snapZ);
          moveGhostGroup.rotation.y = ghostEval.rotY;
          moveGhostGroup.scale.set(ghostEval.hw * 2, 1, ghostEval.hd * 2);
          moveGhostGroup.updateMatrixWorld(true);
          ghostMat.color.setHex(ghostEval.valid ? 0x22c55e : 0xef4444);
          ghostEdgeMat.color.setHex(ghostEval.valid ? 0x4ade80 : 0xf87171);
        } else {
          moveGhostGroup.visible = false;
        }
      } else {
        selectRing.visible = false;
        moveGhostGroup.visible = false;
      }

      const wantFurnMatrixUpdate = moveModeRef.current;
      if (furnitureRoot.matrixWorldAutoUpdate !== wantFurnMatrixUpdate) {
        furnitureRoot.matrixWorldAutoUpdate = wantFurnMatrixUpdate;
        if (wantFurnMatrixUpdate) {
          furnitureRoot.updateMatrixWorld(true);
        }
      }

      const showOutside = !(wasInsideShop && playerState.z < 3.6 && _forward.z < 0.25);
      const justEnabledOutside = showOutside && !lastOutsideVisible;
      if (showOutside !== lastOutsideVisible) {
        lastOutsideVisible = showOutside;
        outside.setOutsideDetailVisible(showOutside);
        env.setExteriorLotsVisible(showOutside);
      }

      const showInteriorProps = !(!wasInsideShop && playerState.z > 6.5);
      if (showInteriorProps !== lastInteriorPropsVisible) {
        lastInteriorPropsVisible = showInteriorProps;
        furnitureRoot.visible = showInteriorProps;
        coreStationMap.forEach((grp) => {
          grp.visible = showInteriorProps;
        });
        if (activeCustomerRig) {
          activeCustomerRig.group.visible = showInteriorProps;
        }
        anvilPickupPivot.visible = showInteriorProps && hasAnvilPickupGear;
        sparkMesh.visible = showInteriorProps && lastIndoorLightsVisible && showParticlesRef.current;
      }

      const targetShadowZone: 'inside' | 'outside' =
        wasInsideShop && playerState.z < 3.6 ? 'inside' : 'outside';
      if (targetShadowZone !== lastShadowZone) {
        syncKeyLightShadowFrustum(targetShadowZone, shopExpansionLevelRef.current);
      }

      const showIndoorLights = wasInsideShop || playerState.z <= 6.5;
      if (showIndoorLights !== lastIndoorLightsVisible) {
        lastIndoorLightsVisible = showIndoorLights;
        hearthLight.visible = showIndoorLights;
        chandelierLight.visible = showIndoorLights;
        sparkMesh.visible = showIndoorLights && showInteriorProps && showParticlesRef.current;
      }

      const forgeTf = coreTransformsRef.current.forge_anvil;
      if (showIndoorLights) {
        const activeBoost = furnaceActiveRef.current ? 1.85 : 0;
        hearthLight.intensity =
          4.2 + activeBoost + Math.sin(elapsed * 7.5) * 0.65 + Math.cos(elapsed * 13) * 0.25;
        chandelierLight.intensity = 2.75 + Math.sin(elapsed * 4.2) * 0.2;
      }

      if (activeCustomerRig && showInteriorProps) {
        customerIdleAccum += delta;
        if (renderFrameCounter % 2 === 0) {
          const cnt = coreTransformsRef.current.shop_counter;
          const dx = playerState.x - (cnt.x + 0.05);
          const dz = cnt.z + 1.12 - playerState.z;
          const desiredHeadYaw = THREE.MathUtils.clamp(Math.atan2(-dx, Math.max(0.4, dz)), -0.6, 0.6);
          const desiredHeadPitch = THREE.MathUtils.clamp((1.55 - playerState.y) * 0.25, -0.22, 0.22);
          activeCustomerRig.headPivot.rotation.y = THREE.MathUtils.damp(
            activeCustomerRig.headPivot.rotation.y,
            desiredHeadYaw,
            6,
            customerIdleAccum
          );
          activeCustomerRig.headPivot.rotation.x = THREE.MathUtils.damp(
            activeCustomerRig.headPivot.rotation.x,
            desiredHeadPitch,
            6,
            customerIdleAccum
          );
          activeCustomerRig.update('idle', elapsed, customerIdleAccum);
          activeCustomerRig.group.updateMatrixWorld(true);
          customerIdleAccum = 0;
        }
      }

      if (showOutside) {
        outsideAccumDelta += delta;
        outsideFrameTick += 1;
        const throttleOutside = wasInsideShop && playerState.z < 3.5;
        if (justEnabledOutside || !throttleOutside || outsideFrameTick === 1 || outsideFrameTick % 4 === 0) {
          outside.update(elapsed, outsideAccumDelta, playerState.x, playerState.z);
          outsideAccumDelta = 0;
        }
        for (let i = 0; i < outdoorSpinningObjects.length; i++) {
          const obj = outdoorSpinningObjects[i];
          obj.rotation.y += delta * 1.1;
          obj.updateMatrixWorld(true);
        }
      } else {
        outsideAccumDelta = 0;
      }

      if (showInteriorProps) {
        for (let i = 0; i < indoorSpinningObjects.length; i++) {
          const obj = indoorSpinningObjects[i];
          obj.rotation.y += delta * 1.1;
          obj.updateMatrixWorld(true);
        }
        for (let i = 0; i < furnitureSpinningObjects.length; i++) {
          const obj = furnitureSpinningObjects[i];
          obj.rotation.y += delta * 1.1;
          obj.updateMatrixWorld(true);
        }
      }

      if (showIndoorLights && showInteriorProps && showParticlesRef.current && renderFrameCounter % 2 === 0) {
        const sparkRate = furnaceActiveRef.current ? 1.45 : 1.0;
        for (let i = 0; i < sparkCount; i++) {
          const s = sparkSeeds[i];
          const phase = (elapsed * s.speed * sparkRate + s.offset) % 1;
          dummy.position.set(
            forgeTf.x - 0.2 + s.rx * 0.48 + Math.sin(elapsed * 3 + i) * 0.08,
            0.95 + phase * (furnaceActiveRef.current ? 2.05 : 1.7),
            forgeTf.z - 0.5 + s.rz * 0.65
          );
          const sc = (1 - phase * 0.7) * (furnaceActiveRef.current ? 1.25 : 1.0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          sparkMesh.setMatrixAt(i, dummy.matrix);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
      }

      if (anvilPickupPivot.visible) {
        anvilPickupPivot.rotation.y += delta * 1.5;
        anvilPickupPivot.position.y = 1.38 + Math.sin(elapsed * 3.1) * 0.045;
        anvilPickupPivot.updateMatrixWorld(true);
      }

      renderFrameCounter += 1;
      if (renderer.shadowMap.enabled && shadowDirty) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirty = false;
      }

      if (composer && enableBloomRef.current) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      const overlayEl = furnaceOverlayRefRef.current?.current;
      const fallbackEl = furnaceFallbackRefRef.current?.current;
      const isInsideStore = wasInsideShop && playerState.z <= 4.65;
      if ((overlayEl || fallbackEl) && container) {
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        let onScreen = false;
        if (isInsideStore && cw > 0 && ch > 0 && !modalOpenRef.current && forgeTf) {
          const [fxOff, fzOff] = rotateXZ(0.15, -0.25, forgeTf.rotY);
          _projVec.set(forgeTf.x + fxOff, 1.88, forgeTf.z + fzOff).project(camera);
          if (
            _projVec.z >= -1 &&
            _projVec.z <= 1 &&
            Math.abs(_projVec.x) <= 1.2 &&
            Math.abs(_projVec.y) <= 1.2
          ) {
            const rawPx = (_projVec.x * 0.5 + 0.5) * cw;
            const rawPy = (-_projVec.y * 0.5 + 0.5) * ch;
            const px = Math.max(138, Math.min(cw - 138, rawPx));
            const py = Math.max(120, Math.min(ch - 24, rawPy));
            if (overlayEl) {
              overlayEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
              overlayEl.style.opacity = '1';
              overlayEl.style.pointerEvents = 'auto';
            }
            if (fallbackEl) {
              fallbackEl.style.opacity = '0';
              fallbackEl.style.pointerEvents = 'none';
            }
            onScreen = true;
          }
        }
        if (!onScreen) {
          if (overlayEl) {
            overlayEl.style.opacity = '0';
            overlayEl.style.pointerEvents = 'none';
          }
          if (fallbackEl) {
            const showFallback = isInsideStore && !modalOpenRef.current;
            fallbackEl.style.opacity = showFallback ? '1' : '0';
            fallbackEl.style.pointerEvents = showFallback ? 'auto' : 'none';
          }
        }
      }

      fpsFrames += 1;
      const nowPostMs = performance.now();
      const fpsElapsedMs = nowPostMs - fpsLastSample;
      if (fpsElapsedMs >= 500) {
        const fps = Math.max(1, Math.round((fpsFrames * 1000) / fpsElapsedMs));
        onFpsUpdateRef.current?.(fps);

        if (onPerfStatsUpdateRef.current) {
          perfCounts.visibleMeshes = 0;
          perfCounts.totalMeshes = 0;
          perfCounts.visibleSkinnedMeshes = 0;
          perfCounts.renderedBones = 0;
          perfCounts.activeLights = 0;
          perfSkeletonSet.clear();
          walkTelemetry(scene, true);

          let totalSkeletonBones = 0;
          perfSkeletonSet.forEach((skel) => {
            totalSkeletonBones += skel.bones.length;
          });

          onPerfStatsUpdateRef.current({
            fps,
            frameMs: Number((fpsElapsedMs / Math.max(1, fpsFrames)).toFixed(1)),
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            programs: renderer.info.programs?.length ?? 0,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            visibleMeshes: perfCounts.visibleMeshes,
            totalMeshes: perfCounts.totalMeshes,
            visibleSkinnedMeshes: perfCounts.visibleSkinnedMeshes,
            renderedBones: perfCounts.renderedBones,
            uniqueVisibleSkeletons: perfSkeletonSet.size,
            totalSkeletonBones,
            visibleNpcs: (activeCustomerRig?.group.visible ? 1 : 0) + outside.getVisibleNpcCount(),
            activeLights: perfCounts.activeLights,
            zone:
              !wasInsideShop && playerState.z > 6.5
                ? 'outside'
                : wasInsideShop && playerState.z < 3.6 && _forward.z < 0.25
                ? 'inside'
                : 'doorway',
          });
        }

        fpsFrames = 0;
        fpsLastSample = nowPostMs;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    wakeRenderRef.current = () => {
      if (disposed || modalOpenRef.current) return;
      if (!isLoopPaused && !pausedModal) return;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      isLoopPaused = false;
      pausedModal = false;
      timer.update();
      tick();
    };
    tick();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    return () => {
      disposed = true;
      wakeRenderRef.current = null;
      rebuildNpcRef.current = null;
      updateTownNpcsFnRef.current = null;
      setTextureQualityFnRef.current = null;
      setCastShadowsFnRef.current = null;
      setWanderingNpcsVisibleFnRef.current = null;
      setParticlesVisibleFnRef.current = null;
      setBloomEnabledFnRef.current = null;
      setExpansionLevelFnRef.current = null;
      updateCoreTransformsFnRef.current = null;
      rebuildFurnitureFnRef.current = null;
      rebuildHeldGearFnRef.current = null;
      rebuildAnvilPickupFnRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      timer.disconnect();
      timer.dispose();
      resizeObs.disconnect();
      clearKeysFnRef.current = null;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllKeys);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvt);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      activeCustomerRig?.cleanup();
      heldDisposables.forEach((d) => d.dispose());
      anvilPickupDisposables.forEach((d) => d.dispose());
      furnitureCleanups.forEach((fn) => fn());
      outside.cleanup();
      stationsData.cleanup();
      env.cleanup();
      hitboxDisposables.forEach((d) => d.dispose());
      selectRingGeo.dispose();
      selectRingMat.dispose();
      ghostGeo.dispose();
      ghostMat.dispose();
      ghostEdgeGeo.dispose();
      ghostEdgeMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      bloomPass?.dispose();
      outputPass?.dispose();
      renderPass?.dispose();
      composer?.dispose();
      renderer.dispose();
    };
  }, [
    touchMoveRef,
    sprintActiveRef,
    jumpRequestRef,
    lookSensitivityRef,
    invertYRef,
  ]);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full min-h-[280px] touch-none ${
        modalOpen ? 'invisible pointer-events-none' : ''
      }`}
    />
  );
});
