import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TextureQuality } from './shopEnvironment3D';

export type StationType =
  | 'furnace'
  | 'anvil'
  | 'quench'
  | 'desk'
  | 'shelf'
  | 'pedestal'
  | 'silo'
  | 'crucible'
  | 'gem_altar';

export interface PlacedStation {
  id: string;
  type: StationType;
  gx: number; // 0..7
  gz: number; // 0..7
  rotation: number; // 0, 1, 2, 3 (90 deg steps)
}

export interface StationCatalogItem {
  type: StationType;
  name: string;
  costGold: number;
  category: 'Forging' | 'Research & Shop' | 'Storage';
  synergyHint: string;
}

export const STATION_CATALOG: StationCatalogItem[] = [
  {
    type: 'furnace',
    name: 'Stone Hearth Furnace',
    costGold: 180,
    category: 'Forging',
    synergyHint: 'Place beside Anvil (+12% Heat Retention) & Material Silo.',
  },
  {
    type: 'anvil',
    name: 'Master Steel Anvil',
    costGold: 120,
    category: 'Forging',
    synergyHint: 'Thrives beside Furnace & Quench Tank; keep away from Drafting Desk.',
  },
  {
    type: 'quench',
    name: 'Quench Tank & Grindstone',
    costGold: 110,
    category: 'Forging',
    synergyHint: 'Place adjacent to Anvil for +10% Temper & Quench Precision.',
  },
  {
    type: 'crucible',
    name: 'Crucible Alloy Smelter',
    costGold: 260,
    category: 'Forging',
    synergyHint: 'Place beside Furnace or Material Silo for faster Alloy Smelting.',
  },
  {
    type: 'desk',
    name: 'Drafting & Research Desk',
    costGold: 150,
    category: 'Research & Shop',
    synergyHint: 'Keep 3+ tiles away from Anvils for quiet +15% Research Speed.',
  },
  {
    type: 'shelf',
    name: 'Display Shelf & Rack',
    costGold: 95,
    category: 'Research & Shop',
    synergyHint: 'Place near South Shopfront Entrance for +18% Adventurer traffic.',
  },
  {
    type: 'pedestal',
    name: 'Grand Set Pedestal',
    costGold: 320,
    category: 'Research & Shop',
    synergyHint: 'Front-hall centerpiece that attracts Guild Collectors to full Sets.',
  },
  {
    type: 'silo',
    name: 'Material Silo & Crates',
    costGold: 140,
    category: 'Storage',
    synergyHint: 'Place near Furnace/Crucible to cut Employee ore hauling delays.',
  },
  {
    type: 'gem_altar',
    name: 'Arcane Gemcutting & Socketing Altar',
    costGold: 260,
    category: 'Research & Shop',
    synergyHint: 'Buyable from Borin’s Town Shop: merge 2 identical gems (+1 Lv) & socket Veteran+ gear.',
  },
];

const GRID_SIZE = 8;
const TILE_SIZE = 2.0;

// Reusable module-scope math objects (zero GC in loop)
const _raycaster = new THREE.Raycaster();
const _mouse = new THREE.Vector2();
const _vec3 = new THREE.Vector3();

function gridToWorld(g: number): number {
  return (g - (GRID_SIZE - 1) / 2) * TILE_SIZE;
}

function createMedievalFloorTexture(size: TextureQuality = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(size / 512, size / 512);

  ctx.fillStyle = '#181A20';
  ctx.fillRect(0, 0, 512, 512);

  // Flagstone mortar & subtle medieval tiles
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 26 + ((x * 7 + y * 13) % 12);
      ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 5})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, step - 5, step - 5);
    }
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function buildStationGroup(type: StationType): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f434e, roughness: 0.88, metalness: 0.08 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.42, metalness: 0.82 });
  const polishedSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.92 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.78, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.3, metalness: 0.88 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    emissive: 0xea580c,
    emissiveIntensity: 1.6,
    roughness: 0.5,
  });
  const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.9, metalness: 0.0 });
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85, metalness: 0.05 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.2,
  });

  if (type === 'furnace') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.5), stoneMat);
    plinth.position.y = 0.175;
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.25), stoneMat);
    firebox.position.set(0, 0.9, -0.05);
    const coals = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.32, 0.6), emberMat);
    coals.position.set(0, 0.62, 0.35);
    coals.userData.isEmber = true;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.75), stoneMat);
    chimney.position.set(0, 2.05, -0.2);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.32), darkIronMat);
    hood.position.set(0, 1.48, -0.05);
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.12), darkIronMat);
    grate.position.set(0, 0.5, 0.66);
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.55), oakMat);
    bellows.position.set(0.75, 0.55, 0.15);
    bellows.rotation.z = -0.2;
    group.add(plinth, firebox, coals, chimney, hood, grate, bellows);
  } else if (type === 'anvil') {
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.62, 12), oakMat);
    stump.position.y = 0.31;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 12), darkIronMat);
    band.position.y = 0.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.52), darkIronMat);
    base.position.y = 0.71;
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.36), darkIronMat);
    waist.position.y = 0.91;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.44), polishedSteelMat);
    face.position.set(-0.08, 1.12, 0);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 10), polishedSteelMat);
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(0.62, 1.12, 0);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), brassMat);
    hammerHead.position.set(-0.2, 1.28, 0.05);
    hammerHead.rotation.y = 0.4;
    group.add(stump, band, base, waist, face, horn, hammerHead);
  } else if (type === 'quench') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.88, 14), oakMat);
    barrel.position.set(-0.35, 0.44, 0);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 14), darkIronMat);
    hoop.position.set(-0.35, 0.68, 0);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 14), crystalMat);
    water.position.set(-0.35, 0.84, 0);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.45), oakMat);
    stand.position.set(0.45, 0.325, 0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 16), stoneMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0.45, 0.78, 0);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 8), darkIronMat);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(0.45, 0.78, 0);
    group.add(barrel, hoop, water, stand, wheel, axle);
  } else if (type === 'desk') {
    const legPositions = [
      [-0.65, 0.38, -0.4],
      [0.65, 0.38, -0.4],
      [-0.65, 0.38, 0.4],
      [0.65, 0.38, 0.4],
    ];
    legPositions.forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.12), oakMat);
      leg.position.set(lx, ly, lz);
      group.add(leg);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.0), oakMat);
    top.position.y = 0.81;
    const blueprint = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.62), parchmentMat);
    blueprint.position.set(-0.1, 0.88, 0.04);
    blueprint.rotation.y = 0.08;
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 8), brassMat);
    lanternBase.position.set(0.52, 0.9, -0.25);
    const lanternGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8), emberMat);
    lanternGlow.position.set(0.52, 1.04, -0.25);
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 10), parchmentMat);
    scroll.rotation.z = Math.PI / 2;
    scroll.position.set(-0.45, 0.92, -0.32);
    group.add(top, blueprint, lanternBase, lanternGlow, scroll);
  } else if (type === 'shelf') {
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.45), oakMat);
    leftPost.position.set(-0.68, 0.775, 0);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.45), oakMat);
    rightPost.position.set(0.68, 0.775, 0);
    const plank1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.42), oakMat);
    plank1.position.set(0, 0.55, 0);
    const plank2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.42), oakMat);
    plank2.position.set(0, 1.48, 0);
    const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.04), polishedSteelMat);
    swordBlade.position.set(-0.25, 1.02, 0.08);
    const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.06), brassMat);
    swordGuard.position.set(-0.25, 0.65, 0.08);
    const shieldDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14), brassMat);
    shieldDisc.rotation.x = Math.PI / 2;
    shieldDisc.position.set(0.28, 1.02, 0.08);
    group.add(leftPost, rightPost, plank1, plank2, swordBlade, swordGuard, shieldDisc);
  } else if (type === 'pedestal') {
    const dais = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.5), stoneMat);
    dais.position.y = 0.11;
    const column = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.9), stoneMat);
    column.position.y = 0.595;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.96), velvetMat);
    cloth.position.y = 1.04;
    const armorBust = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.45, 10), polishedSteelMat);
    armorBust.position.set(-0.16, 1.34, 0);
    const orbCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), crystalMat);
    orbCore.position.set(0.22, 1.48, 0.1);
    orbCore.userData.isFloating = true;
    const ringTrim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 20), brassMat);
    ringTrim.position.set(0.22, 1.48, 0.1);
    ringTrim.rotation.x = Math.PI / 3;
    group.add(dais, column, cloth, armorBust, orbCore, ringTrim);
  } else if (type === 'silo') {
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.45), oakMat);
    pallet.position.y = 0.06;
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), oakMat);
    crateA.position.set(-0.36, 0.46, -0.28);
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.58), oakMat);
    crateB.position.set(0.38, 0.39, -0.24);
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.08, 0.71), darkIronMat);
    bandA.position.set(-0.36, 0.62, -0.28);
    const ingot1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.22), brassMat);
    ingot1.position.set(-0.2, 0.2, 0.38);
    const ingot2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.22), polishedSteelMat);
    ingot2.position.set(0.26, 0.2, 0.36);
    const crystalOre = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 5), crystalMat);
    crystalOre.position.set(0.38, 0.88, -0.24);
    group.add(pallet, crateA, crateB, bandA, ingot1, ingot2, crystalOre);
  } else if (type === 'gem_altar') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.28, 8), stoneMat);
    plinth.position.y = 0.14;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.62, 8), oakMat);
    ped.position.y = 0.59;
    const velvetTray = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.68), velvetMat);
    velvetTray.position.y = 0.94;
    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 8, 20), brassMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.92;
    const focusGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
    focusGem.position.set(0, 1.38, 0);
    focusGem.userData.isFloating = true;
    const loupeRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 8, 20), brassMat);
    loupeRing.position.set(0, 1.38, 0);
    loupeRing.rotation.x = Math.PI / 3;
    const anvilInset = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.2), polishedSteelMat);
    anvilInset.position.set(-0.24, 1.03, 0.16);
    group.add(plinth, ped, velvetTray, brassTrim, focusGem, loupeRing, anvilInset);
  } else {
    // Crucible Alloy Smelter
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.75, 14), stoneMat);
    base.position.y = 0.375;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 20), darkIronMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.72;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.35, 0.52, 14), darkIronMat);
    pot.position.y = 0.92;
    const moltenPool = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), emberMat);
    moltenPool.position.y = 1.16;
    moltenPool.userData.isEmber = true;
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.35), darkIronMat);
    spout.position.set(0, 1.05, 0.52);
    group.add(base, ring, pot, moltenPool, spout);
  }

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  return group;
}

interface IsometricWorkshop3DProps {
  stations: PlacedStation[];
  selectedTool: StationType | 'select';
  selectedStationId: string | null;
  cameraAngleIndex: number;
  onTileClick: (gx: number, gz: number) => void;
  onStationClick: (id: string) => void;
}

export function IsometricWorkshop3D({
  stations,
  selectedTool,
  selectedStationId,
  cameraAngleIndex,
  onTileClick,
  onStationClick,
}: IsometricWorkshop3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stationsRef = useRef(stations);
  const selectedToolRef = useRef(selectedTool);
  const selectedIdRef = useRef(selectedStationId);
  const onTileClickRef = useRef(onTileClick);
  const onStationClickRef = useRef(onStationClick);
  const targetAngleRef = useRef(cameraAngleIndex);

  stationsRef.current = stations;
  selectedToolRef.current = selectedTool;
  selectedIdRef.current = selectedStationId;
  onTileClickRef.current = onTileClick;
  onStationClickRef.current = onStationClick;
  targetAngleRef.current = cameraAngleIndex;

  const rebuildStationsFnRef = useRef<(() => void) | null>(null);
  const moveCameraFnRef = useRef<((idx: number) => void) | null>(null);

  useEffect(() => {
    rebuildStationsFnRef.current?.();
  }, [stations, selectedStationId]);

  useEffect(() => {
    moveCameraFnRef.current?.(cameraAngleIndex);
  }, [cameraAngleIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL Guard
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

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);
    const aspect = width / height;
    const frustumSize = 19;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d11);
    scene.fog = new THREE.FogExp2(0x0b0d11, 0.018);

    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      120
    );
    camera.position.set(16, 14, 16);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Mandatory studio environment map for metallic PBR reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3-Point Warm/Cool Lighting
    const hemi = new THREE.HemisphereLight(0x94a3b8, 0x1c1917, 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfb8, 1.9);
    keyLight.position.set(12, 18, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const hearthGlow = new THREE.PointLight(0xf97316, 2.4, 14, 1.8);
    hearthGlow.position.set(-4, 2.2, -4);
    scene.add(hearthGlow);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2.3;
    controls.minZoom = 0.65;
    controls.maxZoom = 2.1;
    controls.target.set(0, 0.4, 0);

    let cameraTransition: THREE.Vector3 | null = null;
    controls.addEventListener('start', () => {
      cameraTransition = null;
    });

    const ANGLE_PRESETS = [
      new THREE.Vector3(16, 14, 16),
      new THREE.Vector3(16, 14, -16),
      new THREE.Vector3(-16, 14, -16),
      new THREE.Vector3(-16, 14, 16),
    ];

    moveCameraFnRef.current = (idx: number) => {
      cameraTransition = ANGLE_PRESETS[idx % ANGLE_PRESETS.length].clone();
    };

    // Medieval Flagstone Floor & Interactive Grid Tiles
    const floorTex = createMedievalFloorTexture(256);
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const floorSize = GRID_SIZE * TILE_SIZE;
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(floorSize + 1.2, 0.4, floorSize + 1.2),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.85,
        metalness: 0.1,
      })
    );
    floorMesh.position.y = -0.22;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Timber Perimeter Trim & South Shopfront Entrance Marker
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.82 });
    const northBeam = new THREE.Mesh(new THREE.BoxGeometry(floorSize + 1.2, 0.55, 0.4), trimMat);
    northBeam.position.set(0, 0.22, -(floorSize / 2 + 0.4));
    const westBeam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, floorSize + 1.2), trimMat);
    westBeam.position.set(-(floorSize / 2 + 0.4), 0.22, 0);
    scene.add(northBeam, westBeam);

    // South Shopfront Archway Threshold (Entrance cue)
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.4,
      metalness: 0.75,
    });
    const entranceStep = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.55), archMat);
    entranceStep.position.set(0, 0.04, floorSize / 2 + 0.45);
    scene.add(entranceStep);

    // Clickable Grid Tiles
    const tileMeshes: THREE.Mesh[] = [];
    const tileGroup = new THREE.Group();
    const tileGeo = new THREE.PlaneGeometry(TILE_SIZE - 0.12, TILE_SIZE - 0.12);
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const isSouthShopZone = gz >= 5;
        const tileMat = new THREE.MeshStandardMaterial({
          color: isSouthShopZone ? 0x2a241c : 0x1e222b,
          roughness: 0.88,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gridToWorld(gx), 0.01, gridToWorld(gz));
        tile.userData = { isTile: true, gx, gz, baseColor: tileMat.color.getHex() };
        tile.receiveShadow = true;
        tileGroup.add(tile);
        tileMeshes.push(tile);
      }
    }
    scene.add(tileGroup);

    // Hover Highlight Ring
    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.88, 4),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.rotation.z = Math.PI / 4;
    hoverRing.position.y = 0.03;
    hoverRing.visible = false;
    scene.add(hoverRing);

    // Station Container
    const stationsGroup = new THREE.Group();
    scene.add(stationsGroup);
    const stationHitboxes: THREE.Mesh[] = [];

    const rebuildStations = () => {
      // Dispose old station meshes cleanly
      while (stationsGroup.children.length > 0) {
        const child = stationsGroup.children[0];
        stationsGroup.remove(child);
      }
      stationHitboxes.length = 0;

      stationsRef.current.forEach((st) => {
        const model = buildStationGroup(st.type);
        model.position.set(gridToWorld(st.gx), 0.01, gridToWorld(st.gz));
        model.rotation.y = (st.rotation * Math.PI) / 2;

        if (st.id === selectedIdRef.current) {
          const selRing = new THREE.Mesh(
            new THREE.RingGeometry(0.82, 0.96, 24),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
          );
          selRing.rotation.x = -Math.PI / 2;
          selRing.position.y = 0.03;
          model.add(selRing);
        }

        // Invisible simplified collision box for crisp raycasting
        const hitBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 1.8, 1.75),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitBox.position.y = 0.9;
        hitBox.userData = { isStationHit: true, stationId: st.id, gx: st.gx, gz: st.gz };
        model.add(hitBox);
        stationHitboxes.push(hitBox);

        stationsGroup.add(model);
      });
    };

    rebuildStationsFnRef.current = rebuildStations;
    rebuildStations();

    // Pointer Interaction (Distinguish click vs orbit drag)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 40) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouse, camera);

      const hits = _raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const { gx, gz } = hits[0].object.userData;
        hoverRing.position.set(gridToWorld(gx), 0.03, gridToWorld(gz));
        hoverRing.visible = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoverRing.visible = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // Was camera drag

      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_mouse, camera);

      // Check existing station click first when selecting or clicking directly
      const stationHits = _raycaster.intersectObjects(stationHitboxes, false);
      if (stationHits.length > 0 && selectedToolRef.current === 'select') {
        const id = stationHits[0].object.userData.stationId as string;
        onStationClickRef.current(id);
        return;
      }

      const tileHits = _raycaster.intersectObjects(tileMeshes, false);
      if (tileHits.length > 0) {
        const { gx, gz } = tileHits[0].object.userData;
        const occupant = stationsRef.current.find((s) => s.gx === gx && s.gz === gz);
        if (occupant && selectedToolRef.current === 'select') {
          onStationClickRef.current(occupant.id);
        } else {
          onTileClickRef.current(gx, gz);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      const a = w / h;
      camera.left = (-frustumSize * a) / 2;
      camera.right = (frustumSize * a) / 2;
      camera.top = frustumSize / 2;
      camera.bottom = -frustumSize / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', onResize);

    // Software WebGL loop pacing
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

    function tick() {
      if (disposed) return;
      timer.update();
      const delta = Math.min(0.1, timer.getDelta());
      const elapsed = timer.getElapsed();

      if (cameraTransition) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraTransition.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraTransition.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraTransition.z, 6, delta);
        if (camera.position.distanceTo(cameraTransition) < 0.08) {
          cameraTransition = null;
        }
      }

      // Subtle ember pulse & floating orb hover
      hearthGlow.intensity = 2.2 + Math.sin(elapsed * 4.5) * 0.35;
      stationsGroup.traverse((obj) => {
        if (obj.userData.isFloating) {
          obj.position.y = 1.48 + Math.sin(elapsed * 2.5) * 0.06;
          obj.rotation.y += delta * 0.8;
        }
      });

      controls.update();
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
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      timer.disconnect();
      timer.dispose();
      resizeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      floorTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  // Avoid unused var warning for _vec3
  void _vec3;

  return <div ref={mountRef} className="w-full h-full min-h-[280px] touch-none" />;
}
