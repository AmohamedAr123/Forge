import * as THREE from 'three';
import { generateRandomNpc, type GeneratedNpc, type NpcRole } from '../data/npcParts';
import type { ShopEnvironmentMaterials } from './shopEnvironment3D';
import { buildShopCustomer3D, type ShopCustomerRig } from './shopNpc3D';

export interface WalkingNpcActor {
  npcIndex: number;
  data: GeneratedNpc;
  rig: ShopCustomerRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  waypoints: Array<[number, number]>;
  wpIndex: number;
  waitTimer: number;
  walkPhase: number;
  hitbox: THREE.Mesh;
}

export interface AabbObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleObstacle {
  x: number;
  z: number;
  r: number;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 19.31 + 47.17) * 43758.5453;
  return x - Math.floor(x);
}

function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#070B16');
  g.addColorStop(0.42, '#111A2E');
  g.addColorStop(0.72, '#1E273D');
  g.addColorStop(0.92, '#2B2229');
  g.addColorStop(1, '#12151E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle twilight stars
  for (let i = 0; i < 240; i++) {
    const sx = seededRand(i * 3 + 1) * 1024;
    const sy = seededRand(i * 5 + 2) * 320;
    const sr = 0.6 + seededRand(i * 7 + 3) * 1.4;
    const alpha = 0.25 + seededRand(i * 11 + 4) * 0.7;
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent Moon
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(780, 130, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111A2E';
  ctx.beginPath();
  ctx.arc(790, 124, 19, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCobblePlazaTextures(maxAniso: number) {
  const size = 1024;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d')!;

  ctx.fillStyle = '#141720';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const rows = 14;
  const cols = 14;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const s = r * 47 + c * 23;
      const x = c * cw + shift + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;

      const v = 32 + Math.floor(seededRand(s) * 22);
      const moss = seededRand(s + 9) > 0.8 ? 8 : 0;
      ctx.fillStyle = `rgb(${v + 4}, ${v + 5 + moss}, ${v + 12})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const bh = 160 + Math.floor(seededRand(s + 2) * 65);
      bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 8);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 4);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(5, 4);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createAwningTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#881337' : '#E7D7B9';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, 232, 512, 24);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignTexture(title: string, sub: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2B1B10';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 88);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '24px Georgia, serif';
  ctx.fillText(sub, 256, 138);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildOutsideWorld(
  scene: THREE.Scene,
  mats: ShopEnvironmentMaterials,
  maxAniso: number
): {
  walkingNpcs: WalkingNpcActor[];
  storeHitbox: THREE.Mesh;
  aabbObstacles: AabbObstacle[];
  circleObstacles: CircleObstacle[];
  update: (elapsed: number, delta: number, playerX: number, playerZ: number) => void;
  cleanup: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  const aabbObstacles: AabbObstacle[] = [];
  const circleObstacles: CircleObstacle[] = [];

  // 1. Twilight Sky Dome
  const skyTex = trackTex(createSkyDomeTexture());
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(62, 24, 16)), skyMat);
  scene.add(skyDome);

  // 2. Meadow Grass Floor + Cobblestone Town Square
  const meadowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a261b, roughness: 0.96, metalness: 0.0 }));
  const meadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 110)), meadowMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, -0.06, 15);
  meadow.receiveShadow = true;
  scene.add(meadow);

  const cobbleMaps = createCobblePlazaTextures(maxAniso);
  trackTex(cobbleMaps.map);
  trackTex(cobbleMaps.bumpMap);
  const plazaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobbleMaps.map,
      bumpMap: cobbleMaps.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.06,
    })
  );
  const plaza = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(34, 25)), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, -0.02, 16.5);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // 3. Smithy Exterior Roof, Chimney & Hanging Sign (So looking back at your shop looks heroic!)
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2d3a, roughness: 0.84, metalness: 0.1 }));
  const plasterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f826c, roughness: 0.9, metalness: 0.02 }));
  const roofSlopeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.25, 10.6)), roofMat);
  roofSlopeL.position.set(-2.45, 5.45, 0);
  roofSlopeL.rotation.z = 0.44;
  const roofSlopeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.25, 10.6)), roofMat);
  roofSlopeR.position.set(2.45, 5.45, 0);
  roofSlopeR.rotation.z = -0.44;
  const gableFront = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.8, 2.2, 4)), plasterMat);
  gableFront.rotation.y = Math.PI / 4;
  gableFront.scale.set(1.4, 1, 0.08);
  gableFront.position.set(0, 5.45, 4.92);
  const extChimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 3.2, 1.05)), mats.stoneTrimMat);
  extChimney.position.set(-3.95, 5.8, -1.1);
  scene.add(roofSlopeL, roofSlopeR, gableFront, extChimney);

  // Hanging Smithy Sign beside front door
  const signTex = trackTex(createSignTexture('EMBER & ANVIL', 'Master Smithy', maxAniso));
  const signBoardMat = trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 }));
  const signPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.1, 0.14)), mats.timberMat);
  signPost.position.set(-2.55, 1.55, 5.4);
  const signArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.08, 0.08)), mats.ironMat);
  signArm.position.set(-2.1, 2.95, 5.4);
  const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.44, 0.06)), signBoardMat);
  signBoard.position.set(-2.05, 2.62, 5.4);
  scene.add(signPost, signArm, signBoard);

  // Smithy Exterior Wall Colliders (Allow passage ONLY through doorway |x| < 1.9 at z = 4.9)
  aabbObstacles.push({ minX: -5.1, maxX: -1.9, minZ: 4.55, maxZ: 5.35 });
  aabbObstacles.push({ minX: 1.9, maxX: 5.1, minZ: 4.55, maxZ: 5.35 });
  aabbObstacles.push({ minX: -5.1, maxX: -4.45, minZ: -5.2, maxZ: 5.2 });
  aabbObstacles.push({ minX: 4.45, maxX: 5.1, minZ: -5.2, maxZ: 5.2 });
  aabbObstacles.push({ minX: -5.1, maxX: 5.1, minZ: -5.2, maxZ: -4.45 });

  // 4. Central Octagonal Stone Fountain + Animated Water Spout (x=0, z=14.8)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, 14.8);
  const fPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(2.15, 0),
    new THREE.Vector2(2.22, 0.56),
    new THREE.Vector2(1.92, 0.62),
    new THREE.Vector2(1.88, 0.24),
    new THREE.Vector2(0.45, 0.24),
    new THREE.Vector2(0.32, 1.45),
    new THREE.Vector2(0.88, 1.55),
    new THREE.Vector2(0.24, 1.65),
    new THREE.Vector2(0.14, 2.35),
    new THREE.Vector2(0.01, 2.45),
  ];
  const fountainStone = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(fPts, 8)), mats.stoneTrimMat);
  const fWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.9, 16)), mats.crystalMat);
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.y = 0.44;
  const fFinial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), mats.brassMat);
  fFinial.position.y = 2.65;
  fFinial.userData.isSpinning = true;
  fountainGroup.add(fountainStone, fWater, fFinial);
  scene.add(fountainGroup);
  circleObstacles.push({ x: 0, z: 14.8, r: 2.35 });

  // Animated Fountain Water Droplets
  const dropCount = 24;
  const dropGeo = trackGeo(new THREE.SphereGeometry(0.045, 6, 6));
  const dropMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  dropInst.frustumCulled = false;
  scene.add(dropInst);

  // 5. OUTSIDE STORE: "Alder's Guild Armory & Material Exchange" (x = -7.6, z = 14.2)
  const storeGroup = new THREE.Group();
  storeGroup.position.set(-7.6, 0, 14.2);
  storeGroup.rotation.y = Math.PI / 2; // Faces +X into town square

  const awningTex = trackTex(createAwningTexture(maxAniso));
  const awningMat = trackMat(new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85, side: THREE.DoubleSide }));
  const storeSignTex = trackTex(createSignTexture("ALDER'S EMPORIUM", 'Ores & Forged Gear', maxAniso));
  const storeSignMat = trackMat(new THREE.MeshStandardMaterial({ map: storeSignTex, roughness: 0.72 }));

  // Floor deck & counter
  const stallDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.14, 2.8)), mats.timberMat);
  stallDeck.position.y = 0.07;
  const stallCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 1.0, 0.72)), mats.timberMat);
  stallCounter.position.set(0, 0.62, 0.85);
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.1, 0.88)), mats.timberMat);
  counterTop.position.set(0, 1.15, 0.85);

  // 4 Timber Stall Posts + Sloped Striped Awning + Header Sign
  [
    [-1.95, -1.1],
    [1.95, -1.1],
    [-1.95, 1.15],
    [1.95, 1.15],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.8, 0.14)), mats.timberMat);
    post.position.set(px, 1.4, pz);
    storeGroup.add(post);
  });
  const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.35, 0.08, 3.0)), awningMat);
  awning.position.set(0, 2.75, 0.05);
  awning.rotation.x = 0.22;
  const storeSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.62, 0.08)), storeSignMat);
  storeSign.position.set(0, 2.48, 1.38);

  // Store Goods Display (Ingot stacks, crystals, forged weapons rack)
  const ingotStack1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.18, 0.24)), mats.brassMat);
  ingotStack1.position.set(-1.1, 1.28, 0.85);
  const ingotStack2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.18, 0.24)), mats.steelMat);
  ingotStack2.position.set(-0.55, 1.28, 0.88);
  const storeCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), mats.crystalMat);
  storeCrystal.position.set(0.85, 1.38, 0.85);
  const crateMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.66, 0.76)), mats.timberMat);
  crateMat.position.set(1.5, 0.45, 1.45);
  const barrel1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.82, 12)), mats.timberMat);
  barrel1.position.set(-1.55, 0.48, 1.45);

  // Side Weapon Rack showcasing Forged Swords & Shield
  const rackPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.5, 0.12)), mats.timberMat);
  rackPost.position.set(-0.6, 1.25, -1.05);
  [-0.95, -0.55, -0.15].forEach((bx) => {
    const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.95, 0.025)), mats.steelMat);
    sw.position.set(bx, 1.35, -0.94);
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.04)), mats.brassMat);
    guard.position.set(bx, 1.0, -0.94);
    storeGroup.add(sw, guard);
  });
  const displayShield = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 16)), mats.velvetMat);
  displayShield.rotation.x = Math.PI / 2;
  displayShield.position.set(0.75, 1.42, -0.92);

  // 3D Shopkeeper NPC standing behind the outside store counter
  const merchantRig = buildShopCustomer3D({
    skinTone: '#D49A73',
    faceShape: 1,
    eyeStyle: 6,
    eyeColor: '#F59E0B',
    browStyle: 1,
    noseStyle: 2,
    mouthStyle: 2,
    hairStyle: 7,
    hairColor: '#4A3222',
    beardStyle: 5,
    scarOrMark: 5,
    outfitStyle: 7,
    outfitColor: '#78350F',
    cloakOrPauldron: 5,
    hatOrHelm: 4,
    propItem: 3,
  });
  merchantRig.group.position.set(0.15, 0.14, 0.0);
  storeGroup.add(
    stallDeck,
    stallCounter,
    counterTop,
    awning,
    storeSign,
    ingotStack1,
    ingotStack2,
    storeCrystal,
    crateMat,
    barrel1,
    rackPost,
    displayShield,
    merchantRig.group
  );

  // Store interactive hitbox
  const storeHitGeo = trackGeo(new THREE.BoxGeometry(4.4, 2.8, 3.0));
  const storeHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const storeHitbox = new THREE.Mesh(storeHitGeo, storeHitMat);
  storeHitbox.position.set(0, 1.4, 0.2);
  storeHitbox.userData = { interactId: 'outside_store' };
  storeGroup.add(storeHitbox);

  storeGroup.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  scene.add(storeGroup);
  aabbObstacles.push({ minX: -9.5, maxX: -5.8, minZ: 11.8, maxZ: 16.6 });

  // 6. TIMBER TAVERN ("The Quenched Tankard", East Plaza x=11.4, z=13.8)
  const tavern = new THREE.Group();
  tavern.position.set(11.4, 0, 13.8);
  tavern.rotation.y = -Math.PI / 2;
  const tavStone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.6, 4.8)), mats.stoneTrimMat);
  tavStone.position.y = 0.8;
  const tavUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.1, 2.3, 5.1)), plasterMat);
  tavUpper.position.y = 2.75;
  const tavRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.2, 2.2, 4)), roofMat);
  tavRoof.rotation.y = Math.PI / 4;
  tavRoof.position.y = 4.95;
  const tavDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.85, 0.14)), mats.timberMat);
  tavDoor.position.set(0, 0.92, 2.42);
  [-1.8, 1.8].forEach((wx) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.9, 0.12)), mats.emberMat);
    win.position.set(wx, 2.7, 2.56);
    tavern.add(win);
  });
  tavern.add(tavStone, tavUpper, tavRoof, tavDoor);
  scene.add(tavern);
  aabbObstacles.push({ minX: 8.5, maxX: 14.5, minZ: 10.2, maxZ: 17.4 });

  // 7. GUILD ARCHWAY & WAVING HERALDIC BANNERS (South Avenue z=27.2)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 27.2);
  [-2.6, 2.6].forEach((gx) => {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 5.2, 1.8)), mats.stoneTrimMat);
    tower.position.set(gx, 2.6, 0);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.5, 1.6, 4)), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 5.9, 0);
    gateGroup.add(tower, cap);
  });
  const gateBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.3, 1.4)), mats.stoneTrimMat);
  gateBridge.position.set(0, 4.2, 0);
  gateGroup.add(gateBridge);

  const banners: THREE.Mesh[] = [];
  [-1.7, 1.7].forEach((bx) => {
    const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.65, 1.85, 1, 4)), mats.velvetMat);
    banner.position.set(bx, 3.1, -0.78);
    gateGroup.add(banner);
    banners.push(banner);
  });
  scene.add(gateGroup);

  // 8. WROUGHT-IRON STREETLAMPS, CARGO WAGON & BENCHES
  const addStreetLamp = (x: number, z: number) => {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 8)), mats.ironMat);
    post.position.set(x, 1.55, z);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.06, 0.06)), mats.ironMat);
    arm.position.set(x + 0.18, 3.0, z);
    const bulb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mats.emberMat);
    bulb.position.set(x + 0.36, 2.86, z);
    scene.add(post, arm, bulb);
    circleObstacles.push({ x, z, r: 0.35 });
  };
  addStreetLamp(-4.5, 9.8);
  addStreetLamp(4.5, 9.8);
  addStreetLamp(-4.5, 20.5);
  addStreetLamp(4.5, 20.5);

  const lampLight1 = new THREE.PointLight(0xf59e0b, 3.2, 13, 1.5);
  lampLight1.position.set(-4.1, 2.9, 9.8);
  const lampLight2 = new THREE.PointLight(0xf59e0b, 3.2, 13, 1.5);
  lampLight2.position.set(4.1, 2.9, 20.5);
  const fountainGlow = new THREE.PointLight(0x38bdf8, 2.6, 11, 1.6);
  fountainGlow.position.set(0, 1.8, 14.8);
  scene.add(lampLight1, lampLight2, fountainGlow);

  // Cargo Wagon near East-North Plaza (x = 7.4, z = 7.8)
  const wagon = new THREE.Group();
  wagon.position.set(7.4, 0, 7.8);
  wagon.rotation.y = -0.5;
  const wBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.55, 2.4)), mats.timberMat);
  wBed.position.y = 0.72;
  [
    [-0.82, -0.75],
    [0.82, -0.75],
    [-0.82, 0.75],
    [0.82, 0.75],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.06, 8, 14)), mats.timberMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.42, wz);
    wagon.add(wheel);
  });
  const wCrate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.7, 0.85)), mats.timberMat);
  wCrate.position.set(0, 1.32, -0.35);
  wagon.add(wBed, wCrate);
  scene.add(wagon);
  circleObstacles.push({ x: 7.4, z: 7.8, r: 1.5 });

  // 9. COMPOSITE TREES & NATURAL BOULDER PERIMETER
  const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3e2718, roughness: 0.94 }));
  const leafMat1 = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 0.86 }));
  const leafMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0x265928, roughness: 0.84 }));

  const treeCoords: Array<[number, number, number]> = [
    [-12.5, 7.5, 1.15],
    [-13.5, 19.8, 1.25],
    [-9.2, 24.5, 1.0],
    [9.4, 24.2, 1.18],
    [13.8, 7.2, 1.2],
    [14.2, 20.6, 1.1],
    [-15.5, 13.5, 1.3],
    [15.6, 14.5, 1.25],
    [-11.8, -1.5, 1.1],
    [11.8, -1.2, 1.15],
  ];

  const treeCanopies: THREE.Group[] = [];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22 * sc, 0.34 * sc, 2.4 * sc, 9)), barkMat);
    trunk.position.y = 1.2 * sc;
    const canopy = new THREE.Group();
    canopy.position.y = 2.7 * sc;
    const c1 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.35 * sc, 1)), idx % 2 === 0 ? leafMat1 : leafMat2);
    const c2 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.95 * sc, 1)), leafMat2);
    c2.position.set(0.65 * sc, 0.55 * sc, 0.3 * sc);
    const c3 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.9 * sc, 1)), leafMat1);
    c3.position.set(-0.6 * sc, 0.42 * sc, -0.35 * sc);
    canopy.add(c1, c2, c3);
    tree.add(trunk, canopy);
    scene.add(tree);
    treeCanopies.push(canopy);
    circleObstacles.push({ x: tx, z: tz, r: 0.75 * sc });
  });

  // 10. ANIMATED CHIMNEY SMOKE + FIREFLIES
  const smokeCount = 16;
  const smokeGeo = trackGeo(new THREE.DodecahedronGeometry(0.24, 1));
  const smokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.24 }));
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
  smokeInst.frustumCulled = false;
  scene.add(smokeInst);

  const fireflyCount = 34;
  const ffGeo = trackGeo(new THREE.SphereGeometry(0.038, 6, 6));
  const ffMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const ffInst = new THREE.InstancedMesh(ffGeo, ffMat, fireflyCount);
  ffInst.frustumCulled = false;
  scene.add(ffInst);

  // 11. 6 WALKING TOWN NPCs (Patrol Paths + Walk Cycle + Interactive Hitboxes)
  const npcConfigs: Array<{ role: NpcRole; waypoints: Array<[number, number]>; speed: number }> = [
    {
      role: 'Customer / Adventurer',
      waypoints: [[-3.5, 8.2], [-3.8, 17.5], [3.6, 17.8], [3.4, 8.8]],
      speed: 1.32,
    },
    {
      role: 'Independent Merchant',
      waypoints: [[-5.0, 12.2], [-4.8, 16.5], [-2.5, 19.2], [-5.2, 15.0]],
      speed: 1.08,
    },
    {
      role: 'Miner',
      waypoints: [[4.8, 11.5], [6.4, 15.5], [3.2, 21.8], [1.2, 18.8]],
      speed: 1.18,
    },
    {
      role: 'Hunter',
      waypoints: [[-8.8, 8.8], [-3.2, 10.8], [3.6, 11.2], [5.8, 6.8], [-2.6, 6.8]],
      speed: 1.48,
    },
    {
      role: 'Guild Envoy',
      waypoints: [[1.2, 22.8], [-4.5, 22.4], [-4.2, 19.5], [4.4, 19.6]],
      speed: 1.15,
    },
    {
      role: 'Customer / Adventurer',
      waypoints: [[6.8, 18.2], [7.4, 12.2], [4.5, 13.5], [4.4, 19.4]],
      speed: 1.24,
    },
  ];

  const walkingNpcs: WalkingNpcActor[] = npcConfigs.map((cfg, i) => {
    const data = generateRandomNpc(cfg.role);
    const rig = buildShopCustomer3D(data.traits);
    const [sx, sz] = cfg.waypoints[0];
    rig.group.position.set(sx, 0, sz);

    const hitGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.9, 8));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(0, 0.95, 0);
    hitbox.userData = { interactId: `town_npc_${i}` };
    rig.group.add(hitbox);

    rig.group.traverse((c) => {
      if ((c as THREE.Mesh).isMesh && c !== hitbox) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    scene.add(rig.group);

    return {
      npcIndex: i,
      data,
      rig,
      x: sx,
      z: sz,
      yaw: 0,
      speed: cfg.speed,
      waypoints: cfg.waypoints,
      wpIndex: 1 % cfg.waypoints.length,
      waitTimer: 0,
      walkPhase: i * 1.3,
      hitbox,
    };
  });

  const dummy = new THREE.Object3D();

  const update = (elapsed: number, delta: number, playerX: number, playerZ: number) => {
    // 1. Fountain Water Arcs
    for (let i = 0; i < dropCount; i++) {
      const t = (elapsed * 0.95 + i / dropCount) % 1;
      const angle = (i / dropCount) * Math.PI * 2 + elapsed * 0.35;
      const rad = 0.25 + t * 1.45;
      const py = 2.35 + Math.sin(t * Math.PI) * 0.85 - t * 1.85;
      dummy.position.set(Math.cos(angle) * rad, Math.max(0.45, py), 14.8 + Math.sin(angle) * rad);
      const sc = 1 - t * 0.45;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      dropInst.setMatrixAt(i, dummy.matrix);
    }
    dropInst.instanceMatrix.needsUpdate = true;

    // 2. Chimney Smoke Puffs
    for (let i = 0; i < smokeCount; i++) {
      const p = (elapsed * 0.24 + i / smokeCount) % 1;
      dummy.position.set(
        -3.95 + Math.sin(elapsed * 0.8 + i) * 0.25 + p * 0.7,
        7.4 + p * 4.5,
        -1.1 + Math.cos(elapsed * 0.6 + i) * 0.2
      );
      const sc = 0.65 + p * 1.85;
      dummy.scale.set(sc, sc * 0.85, sc);
      dummy.updateMatrix();
      smokeInst.setMatrixAt(i, dummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;

    // 3. Fireflies around plaza & trees
    for (let i = 0; i < fireflyCount; i++) {
      const a = elapsed * 0.45 + i * 1.7;
      const bx = ((i * 73) % 28) - 14;
      const bz = 7 + ((i * 53) % 19);
      dummy.position.set(bx + Math.sin(a) * 0.9, 0.9 + Math.sin(a * 1.7) * 0.5 + (i % 3) * 0.45, bz + Math.cos(a) * 0.9);
      const sc = 0.55 + Math.sin(elapsed * 3.5 + i) * 0.45;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      ffInst.setMatrixAt(i, dummy.matrix);
    }
    ffInst.instanceMatrix.needsUpdate = true;

    // 4. Gently Swaying Trees, Banners & Hanging Shop Sign
    for (let i = 0; i < treeCanopies.length; i++) {
      treeCanopies[i].rotation.z = Math.sin(elapsed * 1.1 + i) * 0.03;
    }
    for (let i = 0; i < banners.length; i++) {
      banners[i].rotation.x = Math.sin(elapsed * 2.2 + i) * 0.1;
    }
    signBoard.rotation.x = Math.sin(elapsed * 1.6) * 0.04;

    // Outside store merchant subtle breathing & gaze
    merchantRig.torsoPivot.position.y = 0.84 + Math.sin(elapsed * 2.0) * 0.008;
    merchantRig.armRightPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.05;

    // 5. Walking Town NPCs Patrol + Walk Cycle + Proximity Greeting
    for (let i = 0; i < walkingNpcs.length; i++) {
      const actor = walkingNpcs[i];
      const distToPlayer = Math.hypot(playerX - actor.x, playerZ - actor.z);

      if (distToPlayer < 2.4) {
        // Pause politely & turn toward player
        const targetYaw = Math.atan2(playerX - actor.x, playerZ - actor.z);
        let diff = ((targetYaw - actor.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        actor.yaw += diff * (1 - Math.exp(-5 * delta));
        actor.rig.group.rotation.y = actor.yaw;

        // Relax limbs back to idle
        actor.rig.legLeftPivot.rotation.x = THREE.MathUtils.damp(actor.rig.legLeftPivot.rotation.x, 0, 8, delta);
        actor.rig.legRightPivot.rotation.x = THREE.MathUtils.damp(actor.rig.legRightPivot.rotation.x, 0, 8, delta);
        actor.rig.armLeftPivot.rotation.x = THREE.MathUtils.damp(actor.rig.armLeftPivot.rotation.x, 0, 8, delta);
        actor.rig.armRightPivot.rotation.x = THREE.MathUtils.damp(actor.rig.armRightPivot.rotation.x, 0.15, 8, delta);
        actor.rig.torsoPivot.position.y = 0.84 + Math.sin(elapsed * 2.2 + i) * 0.008;
      } else {
        const [tx, tz] = actor.waypoints[actor.wpIndex];
        const dx = tx - actor.x;
        const dz = tz - actor.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.32) {
          actor.waitTimer += delta;
          actor.rig.legLeftPivot.rotation.x = THREE.MathUtils.damp(actor.rig.legLeftPivot.rotation.x, 0, 8, delta);
          actor.rig.legRightPivot.rotation.x = THREE.MathUtils.damp(actor.rig.legRightPivot.rotation.x, 0, 8, delta);
          if (actor.waitTimer > 1.4) {
            actor.waitTimer = 0;
            actor.wpIndex = (actor.wpIndex + 1) % actor.waypoints.length;
          }
        } else {
          const step = Math.min(dist, actor.speed * delta);
          actor.x += (dx / dist) * step;
          actor.z += (dz / dist) * step;

          const desiredYaw = Math.atan2(dx, dz);
          let diff = ((desiredYaw - actor.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          actor.yaw += diff * (1 - Math.exp(-7 * delta));
          actor.rig.group.position.set(actor.x, 0, actor.z);
          actor.rig.group.rotation.y = actor.yaw;

          // Natural Bipedal Walk Stride
          actor.walkPhase += delta * actor.speed * 5.2;
          const swing = Math.sin(actor.walkPhase) * 0.52;
          actor.rig.legLeftPivot.rotation.x = swing;
          actor.rig.legRightPivot.rotation.x = -swing;
          actor.rig.armLeftPivot.rotation.x = -swing * 0.72;
          actor.rig.armRightPivot.rotation.x = swing * 0.72;
          actor.rig.torsoPivot.position.y = 0.84 + Math.abs(Math.cos(actor.walkPhase)) * 0.032;
          if (actor.rig.capePivot) {
            actor.rig.capePivot.rotation.x = 0.14 + Math.abs(Math.sin(actor.walkPhase)) * 0.08;
          }
        }
      }
    }
  };

  return {
    walkingNpcs,
    storeHitbox,
    aabbObstacles,
    circleObstacles,
    update,
    cleanup: () => {
      merchantRig.cleanup();
      walkingNpcs.forEach((w) => w.rig.cleanup());
      disposables.forEach((d) => d.dispose());
    },
  };
}
