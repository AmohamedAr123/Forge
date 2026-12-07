import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MATERIALS } from '../data/materials';
import type { GeneratedNpc, NpcTraits } from '../data/npcParts';
import { buildOutsideWorld, type WalkingNpcActor } from './outsideWorld3D';
import { buildShopEnvironment, type TextureQuality } from './shopEnvironment3D';
import { buildShopCustomer3D, type ShopCustomerRig } from './shopNpc3D';
import { buildAllShopStations } from './shopStations3D';

export type ShopInteractableId =
  | 'forge_anvil'
  | 'dictionary_tome'
  | 'drafting_desk'
  | 'material_chest'
  | 'shop_counter'
  | 'display_pedestal'
  | 'layout_board'
  | 'outside_store'
  | `town_npc_${number}`;

export interface ShopInteractableInfo {
  id: ShopInteractableId;
  title: string;
  subtitle: string;
  actionLabel: string;
  townNpc?: GeneratedNpc;
}

export const SHOP_INTERACTABLES: Record<string, ShopInteractableInfo> = {
  forge_anvil: {
    id: 'forge_anvil',
    title: 'Stone Hearth & Master Anvil',
    subtitle: 'Smelt alloys, strike glowing steel, and test heat-risk forging.',
    actionLabel: 'Open Forge Bench',
  },
  dictionary_tome: {
    id: 'dictionary_tome',
    title: 'Codex & Game Dictionary',
    subtitle: 'Search all mechanics, quality rules, weights, and special effects.',
    actionLabel: 'Open Dictionary',
  },
  drafting_desk: {
    id: 'drafting_desk',
    title: 'Research Workstation & Tech Tree',
    subtitle: 'Explore the 6-tier Blueprint Tech Tree and queue time-based drafting research.',
    actionLabel: 'Open Tech Tree',
  },
  material_chest: {
    id: 'material_chest',
    title: 'Workshop Storage Chest (Silo & Vault)',
    subtitle: 'Inspect only your owned materials by purity, gear durability, and auctions.',
    actionLabel: 'Open Storage Chest',
  },
  shop_counter: {
    id: 'shop_counter',
    title: 'Merchant Counter & Visiting NPC',
    subtitle: 'Negotiate prices, fulfill Guild orders, and build real relationships.',
    actionLabel: 'Speak With Customer',
  },
  display_pedestal: {
    id: 'display_pedestal',
    title: 'Grand Set Pedestal & Racks',
    subtitle: 'Inspect armor sets, bundle bonuses, and Epic+ Auction eligibility.',
    actionLabel: 'View Sets & Auctions',
  },
  layout_board: {
    id: 'layout_board',
    title: 'Workshop Floor Plan Board',
    subtitle: 'Rearrange forge stations in Isometric 3D to optimize spatial synergies.',
    actionLabel: 'Open 3D Planner',
  },
  outside_store: {
    id: 'outside_store',
    title: "Alder's Guild Emporium",
    subtitle: 'Buy raw ores, crucible alloys, woods, monster cores & forged gear.',
    actionLabel: 'Browse Town Store',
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
  touchMoveRef?: MutableRefObject<{ x: number; y: number }>;
  sprintActiveRef?: MutableRefObject<boolean>;
  jumpRequestRef?: MutableRefObject<boolean>;
  lookSensitivityRef?: MutableRefObject<number>;
  invertYRef?: MutableRefObject<boolean>;
  onPointerLockChange: (locked: boolean) => void;
  onHoverChange: (info: ShopInteractableInfo | null) => void;
  onInteract: (id: ShopInteractableId, townNpc?: GeneratedNpc) => void;
  npcTraits?: NpcTraits;
  relockRef?: MutableRefObject<(() => void) | null>;
}

// Reusable math objects (zero GC in loop)
const _raycaster = new THREE.Raycaster();
const _center = new THREE.Vector2(0, 0);
const _pointer = new THREE.Vector2();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export function FirstPersonShop3D({
  resetNonce = 0,
  pointerLockWanted,
  modalOpen = false,
  textureQuality = 'high',
  touchMoveRef,
  sprintActiveRef,
  jumpRequestRef,
  lookSensitivityRef,
  invertYRef,
  onPointerLockChange,
  onHoverChange,
  onInteract,
  npcTraits = DEFAULT_NPC_TRAITS,
  relockRef,
}: FirstPersonShop3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onHoverRef = useRef(onHoverChange);
  const onInteractRef = useRef(onInteract);
  const onPointerLockRef = useRef(onPointerLockChange);
  onHoverRef.current = onHoverChange;
  onInteractRef.current = onInteract;
  onPointerLockRef.current = onPointerLockChange;

  const pointerLockWantedRef = useRef(pointerLockWanted);
  pointerLockWantedRef.current = pointerLockWanted;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  const initialTraitsRef = useRef(npcTraits);
  initialTraitsRef.current = npcTraits;
  const initialTextureQualityRef = useRef<TextureQuality>(textureQuality);
  initialTextureQualityRef.current = textureQuality;

  const resetFnRef = useRef<(() => void) | null>(null);
  const lockFnRef = useRef<((want: boolean) => void) | null>(null);
  const rebuildNpcRef = useRef<((traits: NpcTraits) => void) | null>(null);
  const setTextureQualityFnRef = useRef<((quality: TextureQuality) => void) | null>(null);

  useEffect(() => {
    if (resetNonce > 0) {
      resetFnRef.current?.();
    }
  }, [resetNonce]);

  const clearKeysFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (modalOpen) {
      clearKeysFnRef.current?.();
    }
    lockFnRef.current?.(pointerLockWanted && !modalOpen);
  }, [pointerLockWanted, modalOpen]);

  useEffect(() => {
    rebuildNpcRef.current?.(npcTraits);
  }, [npcTraits]);

  useEffect(() => {
    setTextureQualityFnRef.current?.(textureQuality);
  }, [textureQuality]);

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
    scene.fog = new THREE.FogExp2(0x111827, 0.02);

    const camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 140);
    const eyeHeight = 1.66;
    const playerState = {
      x: 0.25,
      y: eyeHeight,
      vy: 0,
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
    };
    camera.position.set(playerState.x, playerState.y, playerState.z);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced Lighting (Warm Forge + Cool Twilight + Plaza Lamps)
    const hemi = new THREE.HemisphereLight(0x94a3b8, 0x291d16, 0.8);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffddb4, 1.5);
    keyLight.position.set(6, 11, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 24;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hearthLight = new THREE.PointLight(0xff6b1a, 4.5, 11, 1.5);
    hearthLight.position.set(-3.1, 1.5, -1.2);
    scene.add(hearthLight);

    const chandelierLight = new THREE.PointLight(0xfbbf24, 2.5, 12, 1.55);
    chandelierLight.position.set(0, 3.6, 0.5);
    scene.add(chandelierLight);

    const moonlight = new THREE.DirectionalLight(0x60a5fa, 0.72);
    moonlight.position.set(-6, 9, 20);
    scene.add(moonlight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // --------------------------------------------------------
    // INDOOR SMITHY + STATIONS + OUTSIDE TOWN WORLD
    // --------------------------------------------------------
    const env = buildShopEnvironment(scene, maxAniso, initialTextureQualityRef.current);
    setTextureQualityFnRef.current = env.setTextureQuality;
    const stationsData = buildAllShopStations(env.mats, maxAniso);
    const outside = buildOutsideWorld(scene, env.mats, maxAniso);

    const hitboxes: THREE.Mesh[] = [outside.storeHitbox];
    const hitboxDisposables: Array<{ dispose: () => void }> = [];
    let counterGroupRef: THREE.Group | null = null;

    stationsData.stations.forEach((st) => {
      st.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      const hitGeo = new THREE.BoxGeometry(st.hitSize[0], st.hitSize[1], st.hitSize[2]);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      hitboxDisposables.push(hitGeo, hitMat);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(st.hitOffset[0], st.hitOffset[1], st.hitOffset[2]);
      hit.userData = { interactId: st.id };
      st.group.add(hit);
      hitboxes.push(hit);
      scene.add(st.group);
      if (st.id === 'shop_counter') {
        counterGroupRef = st.group;
      }
    });

    // Register walking town NPC hitboxes
    const walkingMap = new Map<string, WalkingNpcActor>();
    outside.walkingNpcs.forEach((actor) => {
      const id = `town_npc_${actor.npcIndex}`;
      walkingMap.set(id, actor);
      hitboxes.push(actor.hitbox);
    });

    // --------------------------------------------------------
    // ARTICULATED 3D VISITING CUSTOMER ACROSS COUNTER
    // --------------------------------------------------------
    let activeCustomerRig: ShopCustomerRig | null = null;
    const mountCustomer = (traits: NpcTraits) => {
      if (!counterGroupRef) return;
      if (activeCustomerRig) {
        counterGroupRef.remove(activeCustomerRig.group);
        activeCustomerRig.cleanup();
        activeCustomerRig = null;
      }
      const rig = buildShopCustomer3D(traits);
      rig.group.position.set(0.05, 0, 1.12);
      rig.group.rotation.y = Math.PI;
      rig.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      counterGroupRef.add(rig.group);
      activeCustomerRig = rig;
    };

    mountCustomer(initialTraitsRef.current);
    rebuildNpcRef.current = mountCustomer;

    // Rising Hearth Sparks Pool (InstancedMesh, zero GC)
    const sparkCount = 24;
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparkMesh.frustumCulled = false;
    scene.add(sparkMesh);

    const sparkSeeds = Array.from({ length: sparkCount }, (_, i) => ({
      offset: i / sparkCount,
      rx: ((i * 37) % 100) / 100 - 0.5,
      rz: ((i * 61) % 100) / 100 - 0.5,
      speed: 0.7 + ((i * 19) % 10) * 0.07,
    }));
    const dummy = new THREE.Object3D();

    // --------------------------------------------------------
    // COLLISION SOLVER (Shop Interior -> Doorway -> Town Square)
    // --------------------------------------------------------
    const resolveCollisions = (nx: number, nz: number): [number, number] => {
      let px = THREE.MathUtils.clamp(nx, -14.2, 14.2);
      let pz = THREE.MathUtils.clamp(nz, -2.85, 25.2);

      // Inside shop bounds & indoor benches
      if (pz < 4.55) {
        px = THREE.MathUtils.clamp(px, -2.0, 2.5);
        // Shop counter AABB
        const cMinX = -1.55;
        const cMaxX = 1.55;
        const cMinZ = 2.15;
        const cMaxZ = 3.35;
        if (px > cMinX && px < cMaxX && pz > cMinZ && pz < cMaxZ) {
          const dl = Math.abs(px - cMinX);
          const dr = Math.abs(cMaxX - px);
          const dt = Math.abs(pz - cMinZ);
          const db = Math.abs(cMaxZ - pz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dt) pz = cMinZ;
          else if (m === db) pz = cMaxZ;
          else if (m === dl) px = cMinX;
          else px = cMaxX;
        }
        // Customer standing behind counter
        const cdx = px - 0.05;
        const cdz = pz - 3.87;
        const cDist = Math.hypot(cdx, cdz);
        if (cDist < 0.65 && cDist > 0.001) {
          px = 0.05 + (cdx / cDist) * 0.65;
          pz = 3.87 + (cdz / cDist) * 0.65;
        }
      }

      // Doorway funnel + Exterior building AABBs
      for (let i = 0; i < outside.aabbObstacles.length; i++) {
        const b = outside.aabbObstacles[i];
        if (px > b.minX && px < b.maxX && pz > b.minZ && pz < b.maxZ) {
          const dl = Math.abs(px - b.minX);
          const dr = Math.abs(b.maxX - px);
          const dt = Math.abs(pz - b.minZ);
          const db = Math.abs(b.maxZ - pz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dt) pz = b.minZ;
          else if (m === db) pz = b.maxZ;
          else if (m === dl) px = b.minX;
          else px = b.maxX;
        }
      }

      // Circular obstacles (Fountain, Trees, Lamps, Wagon)
      for (let i = 0; i < outside.circleObstacles.length; i++) {
        const c = outside.circleObstacles[i];
        const dx = px - c.x;
        const dz = pz - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < c.r && dist > 0.001) {
          px = c.x + (dx / dist) * c.r;
          pz = c.z + (dz / dist) * c.r;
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
    let lastHoverTime = 0;

    resetFnRef.current = () => {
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
        if (!pointerLockWantedRef.current) return;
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

    // Attempt initial lock if permitted by browser/iframe
    if (pointerLockWantedRef.current && !modalOpenRef.current) {
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // Browser requires user click gesture first
      }
    }

    const resolveHoverInfo = (id: ShopInteractableId): ShopInteractableInfo | null => {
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
      return SHOP_INTERACTABLES[id] ?? null;
    };

    const triggerInteract = (id: ShopInteractableId) => {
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
      const hits = _raycaster.intersectObjects(hitboxes, false);
      const next =
        hits.length > 0 && hits[0].distance < 8.5
          ? (hits[0].object.userData.interactId as ShopInteractableId)
          : null;
      if (next !== lastHoveredId) {
        lastHoveredId = next;
        onHoverRef.current(next ? resolveHoverInfo(next) : null);
      }
      renderer.domElement.style.cursor = next ? 'pointer' : 'grab';
      return next;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (modalOpenRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (e.code === 'KeyF' && lastHoveredId) {
        triggerInteract(lastHoveredId);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modalOpenRef.current) return;
      if (
        pointerLockWantedRef.current &&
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
        // ignore capture errors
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
      }

      const now = performance.now();
      if (now - lastHoverTime > 55) {
        lastHoverTime = now;
        if (document.pointerLockElement === renderer.domElement || e.pointerType === 'touch') {
          runRaycast(_center.x, _center.y);
        } else {
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          runRaycast(nx, ny);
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
        // ignore capture errors
      }
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      activePointerId = null;
      if (moved <= 8) {
        if (document.pointerLockElement === renderer.domElement) {
          const id = runRaycast(0, 0);
          if (id) triggerInteract(id);
        } else {
          const rect = renderer.domElement.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          const id = runRaycast(nx, ny);
          if (id) triggerInteract(id);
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
    function tick() {
      if (disposed) return;
      timer.update();
      const delta = Math.min(0.08, timer.getDelta());
      const elapsed = timer.getElapsed();

      const controlsActive = !modalOpenRef.current;
      const keyTurnSpeed = 1.85 * Math.min(1.5, Math.max(0.7, lookSensitivityRef?.current ?? 1.0));
      if (controlsActive && keys['KeyQ']) {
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

      const isMoving = mag > 0.04;
      const isSprinting = controlsActive && Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || sprintActiveRef?.current);

      if (isMoving) {
        playerState.targetX = null;
        playerState.targetZ = null;

        _forward.set(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));
        _right.set(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));

        const speed = (isSprinting ? 6.4 : 3.75) * delta;
        const rawX = playerState.x + (_forward.x * moveFwd + _right.x * moveStrafe) * speed;
        const rawZ = playerState.z + (_forward.z * moveFwd + _right.z * moveStrafe) * speed;
        const [rx, rz] = resolveCollisions(rawX, rawZ);
        playerState.x = rx;
        playerState.z = rz;
        if (playerState.grounded) {
          playerState.walkBob += delta * (isSprinting ? 14.5 : 10);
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

      const targetFov = isSprinting && isMoving ? 72 : 65;
      if (Math.abs(camera.fov - targetFov) > 0.03) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 8, delta);
        camera.updateProjectionMatrix();
      }

      const bobY =
        isMoving && playerState.grounded
          ? Math.sin(playerState.walkBob) * (isSprinting ? 0.045 : 0.03)
          : 0;
      camera.position.set(playerState.x, playerState.y + bobY + playerState.landingDip, playerState.z);
      _euler.set(playerState.pitch, playerState.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_euler);

      if (Math.abs(moveFwd) > 0.05 || Math.abs(moveStrafe) > 0.05 || activePointerId !== null) {
        if (elapsed - lastCenterScan > 0.12) {
          lastCenterScan = elapsed;
          runRaycast(0, 0);
        }
      }

      // Lighting & Indoor Sparks
      hearthLight.intensity = 4.2 + Math.sin(elapsed * 7.5) * 0.65 + Math.cos(elapsed * 13) * 0.25;
      chandelierLight.intensity = 2.35 + Math.sin(elapsed * 4.2) * 0.2;
      for (let i = 0; i < env.torches.length; i++) {
        env.torches[i].intensity = 1.75 + Math.sin(elapsed * 8.2 + i * 1.9) * 0.28;
      }

      // Indoor Customer Idle & Head Tracking
      if (activeCustomerRig) {
        activeCustomerRig.torsoPivot.position.y = 0.84 + Math.sin(elapsed * 2.1) * 0.01;
        activeCustomerRig.armRightPivot.rotation.x = Math.sin(elapsed * 1.5) * 0.055;
        activeCustomerRig.armLeftPivot.rotation.x = -Math.sin(elapsed * 1.5) * 0.035;

        const dx = playerState.x - 0.05;
        const dz = 3.87 - playerState.z;
        const desiredHeadYaw = THREE.MathUtils.clamp(Math.atan2(-dx, Math.max(0.4, dz)), -0.55, 0.55);
        activeCustomerRig.headPivot.rotation.y = THREE.MathUtils.damp(
          activeCustomerRig.headPivot.rotation.y,
          desiredHeadYaw,
          5,
          delta
        );
      }

      // Outside Living World & Walking Town NPCs
      outside.update(elapsed, delta, playerState.x, playerState.z);

      scene.traverse((obj) => {
        if (obj.userData.isSpinning) {
          obj.rotation.y += delta * 1.1;
        }
      });

      for (let i = 0; i < sparkCount; i++) {
        const s = sparkSeeds[i];
        const phase = (elapsed * s.speed + s.offset) % 1;
        dummy.position.set(
          -3.3 + s.rx * 0.48 + Math.sin(elapsed * 3 + i) * 0.08,
          0.95 + phase * 1.7,
          -1.1 + s.rz * 0.65
        );
        const sc = 1 - phase * 0.7;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, dummy.matrix);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    return () => {
      disposed = true;
      rebuildNpcRef.current = null;
      setTextureQualityFnRef.current = null;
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
      outside.cleanup();
      stationsData.cleanup();
      env.cleanup();
      hitboxDisposables.forEach((d) => d.dispose());
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, [
    touchMoveRef,
    sprintActiveRef,
    jumpRequestRef,
    lookSensitivityRef,
    invertYRef,
  ]);

  return <div ref={mountRef} className="w-full h-full min-h-[280px] touch-none" />;
}
