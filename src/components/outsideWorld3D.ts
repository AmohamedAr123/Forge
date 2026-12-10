import * as THREE from 'three';
import { generateRandomNpc, TOWN_NPC_ROLES, type GeneratedNpc, type NpcRole } from '../data/npcParts';
import { mergeAndFreezeStaticGroup, type ShopEnvironmentMaterials, type TextureQuality } from './shopEnvironment3D';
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

function createSkyDomeTexture(quality: TextureQuality): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 1024, quality / 512);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#070B16');
  g.addColorStop(0.42, '#111A2E');
  g.addColorStop(0.72, '#1E273D');
  g.addColorStop(0.92, '#2B2229');
  g.addColorStop(1, '#12151E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 280; i++) {
    const sx = seededRand(i * 3 + 1) * 1024;
    const sy = seededRand(i * 5 + 2) * 320;
    const sr = 0.6 + seededRand(i * 7 + 3) * 1.4;
    const alpha = 0.25 + seededRand(i * 11 + 4) * 0.7;
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(780, 130, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111A2E';
  ctx.beginPath();
  ctx.arc(790, 124, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCobblePlazaTextures(maxAniso: number, quality: TextureQuality) {
  const size = quality;
  const enableBump = quality >= 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;
  ctx.save();
  ctx.scale(size / 512, size / 512);

  const bump = enableBump ? document.createElement('canvas') : null;
  if (bump) {
    bump.width = size;
    bump.height = size;
  }
  const bCtx = bump ? bump.getContext('2d') : null;
  if (bCtx) {
    bCtx.save();
    bCtx.scale(size / 512, size / 512);
  }

  ctx.fillStyle = '#141720';
  ctx.fillRect(0, 0, 512, 512);
  if (bCtx) {
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, 512, 512);
  }

  const rows = 10;
  const cols = 10;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const s = r * 47 + c * 23;
      const x = c * cw + shift + 2;
      const y = r * ch + 2;
      const w = cw - 4;
      const h = ch - 4;

      const v = 32 + Math.floor(seededRand(s) * 22);
      const moss = seededRand(s + 9) > 0.8 ? 8 : 0;
      ctx.fillStyle = `rgb(${v + 4}, ${v + 5 + moss}, ${v + 12})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (bCtx) {
        const bh = 160 + Math.floor(seededRand(s + 2) * 65);
        bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        bCtx.beginPath();
        bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 5);
        bCtx.fill();
      }
    }
  }
  ctx.restore();
  bCtx?.restore();

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 8);
  map.anisotropy = maxAniso;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bump) {
    bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(9, 8);
    bumpMap.anisotropy = maxAniso;
  }

  return { map, bumpMap };
}

function createAwningTexture(stripeHex: string, maxAniso: number, quality: TextureQuality): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 512, quality / 256);
  const stripes = 8;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#E7D7B9';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, 232, 512, 24);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignTexture(
  title: string,
  sub: string,
  maxAniso: number,
  bgHex = '#2B1B10',
  quality: TextureQuality = 256
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 512, quality / 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 86);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '24px Georgia, serif';
  ctx.fillText(sub, 256, 138);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function getSmithyWallAabbs(expansionLevel: 0 | 1 | 2): AabbObstacle[] {
  const minX = expansionLevel >= 2 ? -10.8 : -5.1;
  const maxX = expansionLevel >= 1 ? 10.8 : 5.1;
  const minZ = expansionLevel >= 2 ? -9.85 : -5.2;

  return [
    // South front wall with central doorway |x| < 1.9
    { minX, maxX: -1.9, minZ: 4.55, maxZ: 5.35 },
    { minX: 1.9, maxX, minZ: 4.55, maxZ: 5.35 },
    // West exterior perimeter
    { minX, maxX: minX + 0.75, minZ, maxZ: 5.2 },
    // East exterior perimeter
    { minX: maxX - 0.75, maxX, minZ, maxZ: 5.2 },
    // North exterior perimeter
    { minX, maxX, minZ, maxZ: minZ + 0.75 },
  ];
}

export function buildOutsideWorld(
  scene: THREE.Scene,
  mats: ShopEnvironmentMaterials,
  maxAniso: number,
  initialExpansionLevel: 0 | 1 | 2 = 0,
  initialQuality: TextureQuality = 256,
  initialTownNpcs?: GeneratedNpc[]
): {
  outsideGroup: THREE.Group;
  walkingNpcs: WalkingNpcActor[];
  storeHitbox: THREE.Mesh;
  furnitureShopHitbox: THREE.Mesh;
  recruitShopHitbox: THREE.Mesh;
  biomeTravelHitbox: THREE.Mesh;
  aabbObstacles: AabbObstacle[];
  circleObstacles: CircleObstacle[];
  setExpansionLevel: (level: 0 | 1 | 2) => void;
  setTextureQuality: (quality: TextureQuality) => void;
  setOutsideDetailVisible: (visible: boolean) => void;
  setWanderingNpcsVisible: (visible: boolean) => void;
  setParticlesVisible: (visible: boolean) => void;
  updateTownNpcs: (npcs: GeneratedNpc[]) => void;
  getVisibleNpcCount: () => number;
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
  let currentQuality: TextureQuality = initialQuality;

  const townAabbObstacles: AabbObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const circleObstacles: CircleObstacle[] = [];

  const outsideGroup = new THREE.Group();
  scene.add(outsideGroup);

  const staticTownGroup = new THREE.Group();
  outsideGroup.add(staticTownGroup);

  // 1. Twilight Sky Dome & Larger Guild District Ground
  let activeSkyTex = createSkyDomeTexture(initialQuality);
  const skyMat = trackMat(new THREE.MeshBasicMaterial({ map: activeSkyTex, side: THREE.BackSide, fog: false }));
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(110, 24, 16)), skyMat);
  skyDome.updateMatrixWorld(true);
  skyDome.matrixAutoUpdate = false;
  skyDome.matrixWorldAutoUpdate = false;
  outsideGroup.add(skyDome);

  const meadowMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x18241a }));
  const meadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(170, 170)), meadowMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, -0.06, 18);
  meadow.receiveShadow = true;
  outsideGroup.add(meadow);

  let activeCobbleMaps = createCobblePlazaTextures(maxAniso, initialQuality);
  const plazaMat = trackMat(
    new THREE.MeshLambertMaterial({
      map: activeCobbleMaps.map,
      bumpMap: activeCobbleMaps.bumpMap,
      bumpScale: initialQuality >= 512 ? 0.04 : 0,
    })
  );
  const plaza = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(60, 52)), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, -0.02, 22);
  plaza.receiveShadow = true;
  outsideGroup.add(plaza);

  // 2. Smithy Exterior Roofs (Base + Lv 1 East Wing + Lv 2 West/North Wings)
  const roofMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x2a2d3a }));
  const roofAccentMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x1e293b }));
  const plasterMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x8f826c }));
  const slateMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x334155 }));

  const roofSlopeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.25, 10.6)), roofMat);
  roofSlopeL.position.set(-2.45, 5.45, 0);
  roofSlopeL.rotation.z = 0.44;
  const roofSlopeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.25, 10.6)), roofMat);
  roofSlopeR.position.set(2.45, 5.45, 0);
  roofSlopeR.rotation.z = -0.44;
  const extChimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 3.2, 1.05)), mats.stoneTrimMat);
  extChimney.position.set(-3.95, 5.8, -1.1);
  staticTownGroup.add(roofSlopeL, roofSlopeR, extChimney);

  const eastWingRoof = new THREE.Group();
  const eastRoofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.26, 10.6)), roofAccentMat);
  eastRoofDeck.position.set(7.65, 5.15, 0);
  eastRoofDeck.rotation.z = -0.32;
  eastWingRoof.add(eastRoofDeck);
  outsideGroup.add(eastWingRoof);

  const westNorthWingRoof = new THREE.Group();
  const westRoofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.26, 15.2)), roofAccentMat);
  westRoofDeck.position.set(-7.65, 5.15, -2.35);
  westRoofDeck.rotation.z = 0.32;
  const northRoofDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21.4, 0.28, 5.6)), slateMat);
  northRoofDeck.position.set(0, 5.2, -7.2);
  northRoofDeck.rotation.x = 0.3;
  westNorthWingRoof.add(westRoofDeck, northRoofDeck);
  outsideGroup.add(westNorthWingRoof);

  // Hanging Smithy Sign
  let activeSignTex = createSignTexture('EMBER & ANVIL', 'Master Smithy', maxAniso, '#2B1B10', initialQuality);
  const signBoardMat = trackMat(new THREE.MeshLambertMaterial({ map: activeSignTex }));
  const signPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.1, 0.14)), mats.timberMat);
  signPost.position.set(-2.55, 1.55, 5.4);
  const signArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.08, 0.08)), mats.ironMat);
  signArm.position.set(-2.1, 2.95, 5.4);
  const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.44, 0.06)), signBoardMat);
  signBoard.position.set(-2.05, 2.62, 5.4);
  staticTownGroup.add(signPost, signArm);
  outsideGroup.add(signBoard);

  // 3. Central Octagonal Stone Fountain + Water Spout (x=0, z=15.0)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, 15.0);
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
  outsideGroup.add(fountainGroup);
  circleObstacles.push({ x: 0, z: 15.0, r: 2.35 });

  const dropCount = 24;
  const dropGeo = trackGeo(new THREE.SphereGeometry(0.045, 6, 6));
  const dropMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  dropInst.frustumCulled = false;
  outsideGroup.add(dropInst);

  // 4. OUTSIDE STORE: "Alder's Guild Emporium" (x = -10.8, z = 14.2)
  const storeGroup = new THREE.Group();
  storeGroup.position.set(-10.8, 0, 14.2);
  storeGroup.rotation.y = Math.PI / 2;

  let activeAwningTex = createAwningTexture('#881337', maxAniso, initialQuality);
  const awningMat = trackMat(new THREE.MeshLambertMaterial({ map: activeAwningTex, side: THREE.DoubleSide }));
  let activeStoreSignTex = createSignTexture("ALDER'S EMPORIUM", 'Ores & Forged Gear', maxAniso, '#2B1B10', initialQuality);
  const storeSignMat = trackMat(new THREE.MeshLambertMaterial({ map: activeStoreSignTex }));

  const stallDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.14, 2.8)), mats.timberMat);
  stallDeck.position.y = 0.07;
  const stallCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 1.0, 0.72)), mats.timberMat);
  stallCounter.position.set(0, 0.62, 0.85);
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.1, 0.88)), mats.timberMat);
  counterTop.position.set(0, 1.15, 0.85);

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
  }, 'Independent Merchant', { deferFrames: 2, castShadows: false });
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

  const storeHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 2.8, 3.0)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  storeHitbox.position.set(0, 1.4, 0.2);
  storeHitbox.userData = { interactId: 'outside_store' };
  storeGroup.add(storeHitbox);
  outsideGroup.add(storeGroup);
  townAabbObstacles.push({ minX: -12.7, maxX: -8.9, minZ: 11.8, maxZ: 16.6 });

  // 5. NEW TOWN SHOP: "BORIN'S JOINERY & WORKSHOP OUTFITTER" (Workstations & Furniture, x=11.4, z=13.8)
  const furnShopGroup = new THREE.Group();
  furnShopGroup.position.set(11.4, 0, 13.8);
  furnShopGroup.rotation.y = -Math.PI / 2;

  let activeFurnAwningTex = createAwningTexture('#14532D', maxAniso, initialQuality);
  const furnAwningMat = trackMat(new THREE.MeshLambertMaterial({ map: activeFurnAwningTex, side: THREE.DoubleSide }));
  let activeFurnSignTex = createSignTexture("BORIN'S JOINERY", 'Shelves & Workstations', maxAniso, '#17251A', initialQuality);
  const furnSignMat = trackMat(new THREE.MeshLambertMaterial({ map: activeFurnSignTex }));

  const fWorkshopBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 3.1, 4.0)), plasterMat);
  fWorkshopBody.position.set(0, 1.55, -0.8);
  const fRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.6, 2.1, 4)), roofMat);
  fRoof.rotation.y = Math.PI / 4;
  fRoof.position.set(0, 4.05, -0.8);
  const fPorchDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.14, 2.2)), mats.timberMat);
  fPorchDeck.position.set(0, 0.07, 1.8);
  const fAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.08, 2.3)), furnAwningMat);
  fAwning.position.set(0, 2.65, 1.75);
  fAwning.rotation.x = 0.24;
  const fSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.68, 0.08)), furnSignMat);
  fSign.position.set(0, 2.8, 2.85);

  // Sample 3D Shelf, Anvil & Crucible showcased on porch
  const sampleShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.5, 0.42)), mats.timberMat);
  sampleShelf.position.set(-1.6, 0.9, 1.6);
  const sampleAnvil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.55, 0.4)), mats.steelMat);
  sampleAnvil.position.set(1.65, 0.42, 1.8);
  const samplePed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8)), mats.stoneTrimMat);
  samplePed.position.set(0.95, 0.52, 1.9);
  const sampleOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 1)), mats.crystalMat);
  sampleOrb.position.set(0.95, 1.15, 1.9);
  sampleOrb.userData.isSpinning = true;

  const carpenterRig = buildShopCustomer3D({
    skinTone: '#C88D66',
    faceShape: 2,
    eyeStyle: 2,
    eyeColor: '#22C55E',
    browStyle: 2,
    noseStyle: 1,
    mouthStyle: 1,
    hairStyle: 5,
    hairColor: '#7C2D12',
    beardStyle: 3,
    scarOrMark: 0,
    outfitStyle: 2,
    outfitColor: '#14532D',
    cloakOrPauldron: 2,
    hatOrHelm: 0,
    propItem: 1,
  }, 'Hired Employee', { deferFrames: 4, castShadows: false });
  carpenterRig.group.position.set(-0.2, 0.14, 1.55);

  const furnitureShopHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 3.2, 4.6)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  furnitureShopHitbox.position.set(0, 1.6, 0.9);
  furnitureShopHitbox.userData = { interactId: 'furniture_shop' };

  furnShopGroup.add(
    fWorkshopBody,
    fRoof,
    fPorchDeck,
    fAwning,
    fSign,
    sampleShelf,
    sampleAnvil,
    samplePed,
    sampleOrb,
    carpenterRig.group,
    furnitureShopHitbox
  );
  outsideGroup.add(furnShopGroup);
  townAabbObstacles.push({ minX: 8.6, maxX: 14.3, minZ: 10.6, maxZ: 17.0 });

  // 6. NEW TOWN BUILDING: "CRIMSON BANNER RECRUITMENT HALL" (Hire Workers, x = -12.6, z = 26.8)
  const recruitGroup = new THREE.Group();
  recruitGroup.position.set(-12.6, 0, 26.8);
  recruitGroup.rotation.y = Math.PI / 2;

  let activeRecSignTex = createSignTexture('GUILD RECRUITMENT', 'Hire Smiths & Hunters', maxAniso, '#3B0D14', initialQuality);
  const recSignMat = trackMat(new THREE.MeshLambertMaterial({ map: activeRecSignTex }));

  const rStoneBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.0, 5.2)), mats.stoneTrimMat);
  rStoneBase.position.set(0, 1.0, -0.4);
  const rUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 2.4, 5.5)), plasterMat);
  rUpper.position.set(0, 3.2, -0.4);
  const rRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.6, 2.4, 4)), roofMat);
  rRoof.rotation.y = Math.PI / 4;
  rRoof.position.set(0, 5.55, -0.4);

  const rDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.95, 0.8)), mats.timberMat);
  rDesk.position.set(0, 0.48, 2.95);
  const rSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 0.76, 0.1)), recSignMat);
  rSign.position.set(0, 3.05, 2.42);

  [-2.2, 2.2].forEach((bx) => {
    const rBanner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 2.1, 0.06)), mats.velvetMat);
    rBanner.position.set(bx, 2.6, 2.42);
    recruitGroup.add(rBanner);
  });

  const quartermasterRig = buildShopCustomer3D({
    skinTone: '#DFAC8B',
    faceShape: 0,
    eyeStyle: 1,
    eyeColor: '#DC2626',
    browStyle: 3,
    noseStyle: 2,
    mouthStyle: 3,
    hairStyle: 6,
    hairColor: '#1E293B',
    beardStyle: 4,
    scarOrMark: 2,
    outfitStyle: 8,
    outfitColor: '#7F1D1D',
    cloakOrPauldron: 4,
    hatOrHelm: 3,
    propItem: 2,
  }, 'Guild Envoy', { deferFrames: 6, castShadows: false });
  quartermasterRig.group.position.set(0, 0, 2.25);

  const recruitShopHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.5, 4.2, 6.6)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  recruitShopHitbox.position.set(0, 2.1, 0.5);
  recruitShopHitbox.userData = { interactId: 'recruit_shop' };

  recruitGroup.add(rStoneBase, rUpper, rRoof, rDesk, rSign, quartermasterRig.group, recruitShopHitbox);
  outsideGroup.add(recruitGroup);
  townAabbObstacles.push({ minX: -16.2, maxX: -8.9, minZ: 22.8, maxZ: 30.8 });

  // 6B. WAYFARER'S BIOME TRAVEL GATE & OUTPOST (x = 7.6, z = 33.5)
  const biomeGateGroup = new THREE.Group();
  biomeGateGroup.position.set(7.6, 0, 33.5);
  biomeGateGroup.rotation.y = -Math.PI * 0.72;

  let activePortalSignTex = createSignTexture('BIOME TRAVEL GATE', '16 Realms & Raids', maxAniso, '#0F1B2E', initialQuality);
  const portalSignMat = trackMat(new THREE.MeshLambertMaterial({ map: activePortalSignTex }));
  const portalGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.45,
      transparent: true,
      opacity: 0.82,
    })
  );

  const gateDais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.95, 2.15, 0.22, 8)), mats.stoneTrimMat);
  gateDais.position.set(0, 0.11, -0.2);

  [-1.15, 1.15].forEach((px) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 3.2, 0.52)), mats.stoneTrimMat);
    pillar.position.set(px, 1.8, -0.3);
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.28, 0.64)), mats.brassMat);
    cap.position.set(px, 3.45, -0.3);
    biomeGateGroup.add(pillar, cap);
  });

  const archLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.95, 0.48, 0.62)), mats.stoneTrimMat);
  archLintel.position.set(0, 3.65, -0.3);

  const portalRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.92, 0.09, 10, 24)), mats.brassMat);
  portalRing.position.set(0, 1.88, -0.3);
  const portalVeil = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.84, 20)), portalGlowMat);
  portalVeil.position.set(0, 1.88, -0.3);
  const portalCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), mats.crystalMat);
  portalCrystal.position.set(0, 1.88, -0.15);
  portalCrystal.userData.isSpinning = true;

  const portalSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.62, 0.09)), portalSignMat);
  portalSign.position.set(0, 4.22, -0.26);

  const travelCrate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.62, 0.75)), mats.timberMat);
  travelCrate.position.set(1.45, 0.31, 0.75);
  const travelDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.92, 0.58)), mats.timberMat);
  travelDesk.position.set(-1.1, 0.46, 0.85);
  const mapScroll = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.38)), mats.parchmentMat);
  mapScroll.position.set(-1.1, 0.95, 0.85);
  const beaconOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mats.emberMat);
  beaconOrb.position.set(-0.55, 1.06, 0.85);

  const wayfarerRig = buildShopCustomer3D(
    {
      skinTone: '#D49A73',
      faceShape: 1,
      eyeStyle: 2,
      eyeColor: '#38BDF8',
      browStyle: 2,
      noseStyle: 1,
      mouthStyle: 1,
      hairStyle: 3,
      hairColor: '#1E293B',
      beardStyle: 2,
      scarOrMark: 1,
      outfitStyle: 6,
      outfitColor: '#1E3A8A',
      cloakOrPauldron: 2,
      hatOrHelm: 4,
      propItem: 2,
    },
    'Hunter',
    { deferFrames: 8, castShadows: false }
  );
  wayfarerRig.group.position.set(-1.05, 0, 0.25);

  const biomeTravelHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.2, 4.2, 3.6)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  biomeTravelHitbox.position.set(0, 2.0, 0.2);
  biomeTravelHitbox.userData = { interactId: 'biome_travel_store' };

  biomeGateGroup.add(
    gateDais,
    archLintel,
    portalRing,
    portalVeil,
    portalCrystal,
    portalSign,
    travelCrate,
    travelDesk,
    mapScroll,
    beaconOrb,
    wayfarerRig.group,
    biomeTravelHitbox
  );
  biomeGateGroup.traverse((c) => {
    if (
      (c as THREE.Mesh).isMesh &&
      c !== biomeTravelHitbox &&
      c !== portalVeil &&
      c !== portalCrystal &&
      c !== mapScroll &&
      c !== beaconOrb &&
      !c.userData.isSpinning &&
      c.parent !== wayfarerRig.group
    ) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  outsideGroup.add(biomeGateGroup);
  townAabbObstacles.push({ minX: 5.7, maxX: 9.5, minZ: 31.8, maxZ: 35.2 });

  // 7. ADDITIONAL TOWN BUILDINGS (Tavern, Arcanum Observatory, Assay Office, Stables, Foundry Yard)
  // The Quenched Tankard Tavern (x = 14.8, z = 26.5)
  const tavern = new THREE.Group();
  tavern.position.set(14.8, 0, 26.5);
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
  outsideGroup.add(tavern);
  townAabbObstacles.push({ minX: 11.8, maxX: 17.8, minZ: 22.7, maxZ: 30.3 });

  // Arcanum Crystal Observatory (x = -20.5, z = 6.5)
  const observatory = new THREE.Group();
  observatory.position.set(-20.5, 0, 6.5);
  const obsBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.1, 3.5, 5.2, 8)), mats.stoneTrimMat);
  obsBase.position.y = 2.6;
  const obsDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(3.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), slateMat);
  obsDome.position.y = 5.2;
  const obsCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.65, 0)), mats.crystalMat);
  obsCrystal.position.y = 9.0;
  obsCrystal.userData.isSpinning = true;
  observatory.add(obsBase, obsDome, obsCrystal);
  outsideGroup.add(observatory);
  circleObstacles.push({ x: -20.5, z: 6.5, r: 3.7 });

  // Miner's Assay Office (x = 20.5, z = 5.5)
  const assayHouse = new THREE.Group();
  assayHouse.position.set(20.5, 0, 5.5);
  const assayBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4, 3.0, 4.6)), mats.stoneTrimMat);
  assayBody.position.y = 1.5;
  const assayRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 2.0, 4)), roofMat);
  assayRoof.rotation.y = Math.PI / 4;
  assayRoof.position.y = 4.0;
  const oreHeap = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.95, 1)), mats.stoneTrimMat);
  oreHeap.position.set(-3.1, 0.5, 1.2);
  assayHouse.add(assayBody, assayRoof, oreHeap);
  outsideGroup.add(assayHouse);
  townAabbObstacles.push({ minX: 17.2, maxX: 23.5, minZ: 2.8, maxZ: 8.2 });

  // Caravan Stables (x = -20.5, z = 19.5)
  const stables = new THREE.Group();
  stables.position.set(-20.5, 0, 19.5);
  const stBarn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.9, 6.4)), mats.timberMat);
  stBarn.position.y = 1.45;
  const stRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(5.0, 2.1, 4)), roofMat);
  stRoof.rotation.y = Math.PI / 4;
  stRoof.position.y = 3.9;
  stables.add(stBarn, stRoof);
  outsideGroup.add(stables);
  townAabbObstacles.push({ minX: -23.6, maxX: -17.4, minZ: 16.0, maxZ: 23.0 });

  // Outdoor Guild Foundry Yard (x = 20.5, z = 19.5)
  const foundryYard = new THREE.Group();
  foundryYard.position.set(20.5, 0, 19.5);
  const fShed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 3.2, 5.4)), mats.stoneTrimMat);
  fShed.position.y = 1.6;
  const fShedRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.4, 2.0, 4)), roofAccentMat);
  fShedRoof.rotation.y = Math.PI / 4;
  fShedRoof.position.y = 4.2;
  const fStack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 6.2, 8)), mats.ironMat);
  fStack.position.set(1.6, 3.1, -1.5);
  foundryYard.add(fShed, fShedRoof, fStack);
  outsideGroup.add(foundryYard);
  townAabbObstacles.push({ minX: 17.6, maxX: 23.4, minZ: 16.4, maxZ: 22.6 });

  // 8. CITADEL SOUTH GATEHOUSE & WAVING BANNERS (z = 38.5)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 38.5);
  [-3.2, 3.2].forEach((gx) => {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 5.8, 2.1)), mats.stoneTrimMat);
    tower.position.set(gx, 2.9, 0);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.75, 1.8, 4)), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 6.7, 0);
    gateGroup.add(tower, cap);
  });
  const gateBridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 1.5, 1.6)), mats.stoneTrimMat);
  gateBridge.position.set(0, 4.6, 0);
  gateGroup.add(gateBridge);

  const banners: THREE.Mesh[] = [];
  [-2.0, 2.0].forEach((bx) => {
    const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.75, 2.0, 1, 4)), mats.velvetMat);
    banner.position.set(bx, 3.3, -0.88);
    gateGroup.add(banner);
    banners.push(banner);
  });
  outsideGroup.add(gateGroup);

  // 9. WROUGHT-IRON STREETLAMPS & CARGO WAGON
  const addStreetLamp = (x: number, z: number) => {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 3.1, 8)), mats.ironMat);
    post.position.set(x, 1.55, z);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.06, 0.06)), mats.ironMat);
    arm.position.set(x + 0.18, 3.0, z);
    const bulb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mats.emberMat);
    bulb.position.set(x + 0.36, 2.86, z);
    staticTownGroup.add(post, arm, bulb);
    circleObstacles.push({ x, z, r: 0.35 });
  };
  [
    [-4.8, 9.8],
    [4.8, 9.8],
    [-4.8, 20.5],
    [4.8, 20.5],
    [-4.8, 31.5],
    [4.8, 31.5],
    [-14.5, 14.2],
    [14.5, 13.8],
  ].forEach(([lx, lz]) => addStreetLamp(lx, lz));

  const lampLight1 = new THREE.PointLight(0xf59e0b, 3.4, 15, 1.5);
  lampLight1.position.set(-4.4, 2.9, 9.8);
  const lampLight2 = new THREE.PointLight(0xf59e0b, 3.4, 15, 1.5);
  lampLight2.position.set(4.4, 2.9, 20.5);
  const lampLight3 = new THREE.PointLight(0xf59e0b, 3.2, 15, 1.5);
  lampLight3.position.set(-4.4, 2.9, 31.5);
  const fountainGlow = new THREE.PointLight(0x38bdf8, 2.8, 12, 1.6);
  fountainGlow.position.set(0, 1.8, 15.0);
  outsideGroup.add(lampLight1, lampLight2, lampLight3, fountainGlow);

  // Cargo Wagon (x = 7.4, z = 7.8)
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
  outsideGroup.add(wagon);
  circleObstacles.push({ x: 7.4, z: 7.8, r: 1.5 });

  // 10. PERIMETER TREES (Placed cleanly outside expansion zones!)
  const barkMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x3e2718 }));
  const leafMat1 = trackMat(new THREE.MeshLambertMaterial({ color: 0x1e4620 }));
  const leafMat2 = trackMat(new THREE.MeshLambertMaterial({ color: 0x265928 }));

  const treeCoords: Array<[number, number, number]> = [
    [-14.5, 5.8, 1.15],
    [14.5, 5.8, 1.2],
    [-15.5, 13.5, 1.25],
    [-25.5, 12.5, 1.3],
    [25.5, 12.5, 1.25],
    [-25.5, 28.5, 1.35],
    [25.5, 28.5, 1.3],
    [-10.5, 36.5, 1.2],
    [10.5, 36.5, 1.25],
    [-15.0, -5.5, 1.15],
    [15.0, -5.5, 1.15],
    [0, -13.5, 1.3],
  ];

  const treeCanopies: Array<{ canopy: THREE.Group; x: number; z: number }> = [];
  const treeTrunks: THREE.Mesh[] = [];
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
    outsideGroup.add(tree);
    tree.updateMatrixWorld(true);
    mergeAndFreezeStaticGroup(canopy, disposables, { keepRootDynamic: true });
    canopy.children.forEach((leafChild) => {
      leafChild.matrixAutoUpdate = false;
    });
    treeTrunks.push(trunk);
    treeCanopies.push({ canopy, x: tx, z: tz });
    circleObstacles.push({ x: tx, z: tz, r: 0.75 * sc });
  });

  // Reparent static ground, town buildings, stalls, fountain base, gatehouse, wagon, and trunks into staticTownGroup
  scene.updateMatrixWorld(true);
  staticTownGroup.attach(meadow);
  staticTownGroup.attach(plaza);
  staticTownGroup.attach(tavern);
  staticTownGroup.attach(assayHouse);
  staticTownGroup.attach(stables);
  staticTownGroup.attach(foundryYard);
  staticTownGroup.attach(wagon);
  for (let i = 0; i < treeTrunks.length; i++) {
    staticTownGroup.attach(treeTrunks[i]);
  }
  const reparentStaticChildren = (grp: THREE.Group, skipSet: Set<THREE.Object3D>) => {
    const toMove: THREE.Object3D[] = [];
    for (let i = 0; i < grp.children.length; i++) {
      const child = grp.children[i];
      if (!skipSet.has(child) && !child.userData.isSpinning) {
        toMove.push(child);
      }
    }
    for (let i = 0; i < toMove.length; i++) {
      staticTownGroup.attach(toMove[i]);
    }
    grp.matrixAutoUpdate = false;
  };
  reparentStaticChildren(fountainGroup, new Set([fFinial]));
  reparentStaticChildren(storeGroup, new Set([merchantRig.group, storeHitbox]));
  reparentStaticChildren(furnShopGroup, new Set([sampleOrb, carpenterRig.group, furnitureShopHitbox]));
  reparentStaticChildren(recruitGroup, new Set([quartermasterRig.group, recruitShopHitbox]));
  reparentStaticChildren(biomeGateGroup, new Set([portalCrystal, wayfarerRig.group, biomeTravelHitbox]));
  reparentStaticChildren(observatory, new Set([obsCrystal]));
  reparentStaticChildren(gateGroup, new Set(banners));

  [storeHitbox, furnitureShopHitbox, recruitShopHitbox, biomeTravelHitbox].forEach((hb) => {
    hb.updateMatrixWorld(true);
    hb.matrixAutoUpdate = false;
    hb.matrixWorldAutoUpdate = false;
  });
  [lampLight1, lampLight2, lampLight3, fountainGlow].forEach((lt) => {
    lt.updateMatrixWorld(true);
    lt.matrixAutoUpdate = false;
    lt.matrixWorldAutoUpdate = false;
  });

  scene.updateMatrixWorld(true);
  mergeAndFreezeStaticGroup(eastWingRoof, disposables);
  mergeAndFreezeStaticGroup(westNorthWingRoof, disposables);
  mergeAndFreezeStaticGroup(staticTownGroup, disposables);

  // 11. CHIMNEY SMOKE & FIREFLIES
  const smokeCount = 16;
  const smokeGeo = trackGeo(new THREE.DodecahedronGeometry(0.24, 1));
  const smokeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.24 }));
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
  smokeInst.frustumCulled = false;
  outsideGroup.add(smokeInst);

  const fireflyCount = 42;
  const ffGeo = trackGeo(new THREE.SphereGeometry(0.04, 6, 6));
  const ffMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const ffInst = new THREE.InstancedMesh(ffGeo, ffMat, fireflyCount);
  ffInst.frustumCulled = false;
  outsideGroup.add(ffInst);

  // 12. 8 WALKING TOWN NPCs across the Expanded Town Square
  const npcConfigs: Array<{ role: NpcRole; waypoints: Array<[number, number]>; speed: number }> = [
    {
      role: TOWN_NPC_ROLES[0],
      waypoints: [[-3.5, 8.2], [-3.8, 17.5], [3.6, 17.8], [3.4, 8.8]],
      speed: 1.32,
    },
    {
      role: TOWN_NPC_ROLES[1],
      waypoints: [[-6.5, 12.2], [-6.2, 16.5], [-3.5, 19.2], [-6.8, 15.0]],
      speed: 1.08,
    },
    {
      role: TOWN_NPC_ROLES[2],
      waypoints: [[5.2, 11.5], [7.2, 15.5], [3.2, 21.8], [1.2, 18.8]],
      speed: 1.18,
    },
    {
      role: TOWN_NPC_ROLES[3],
      waypoints: [[-7.2, 8.8], [-3.2, 10.8], [3.6, 11.2], [5.8, 7.2], [-2.6, 6.8]],
      speed: 1.48,
    },
    {
      role: TOWN_NPC_ROLES[4],
      waypoints: [[1.2, 23.5], [-5.8, 23.4], [-5.2, 28.5], [4.4, 28.6]],
      speed: 1.15,
    },
    {
      role: TOWN_NPC_ROLES[5],
      waypoints: [[6.8, 18.2], [7.6, 12.2], [4.5, 13.5], [4.4, 19.4]],
      speed: 1.24,
    },
    {
      role: TOWN_NPC_ROLES[6],
      waypoints: [[-5.6, 26.2], [-7.2, 23.5], [-7.0, 29.8], [-2.2, 31.8]],
      speed: 1.2,
    },
    {
      role: TOWN_NPC_ROLES[7],
      waypoints: [[-2.0, 34.5], [2.4, 34.5], [2.6, 25.2], [-2.4, 25.2]],
      speed: 1.28,
    },
  ];

  const walkingNpcs: WalkingNpcActor[] = npcConfigs.map((cfg, i) => {
    const persisted = initialTownNpcs?.[i];
    const data = persisted ?? generateRandomNpc(cfg.role);
    const rig = buildShopCustomer3D(data.traits, data.role ?? cfg.role, {
      deferFrames: 10 + i * 3,
      castShadows: false,
    });
    const [sx, sz] = cfg.waypoints[0];
    rig.group.position.set(sx, 0, sz);

    const hitGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.9, 8));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(0, 0.95, 0);
    hitbox.userData = { interactId: `town_npc_${i}` };
    rig.group.add(hitbox);

    outsideGroup.add(rig.group);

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

  const updateTownNpcs = (npcs: GeneratedNpc[]) => {
    for (let i = 0; i < walkingNpcs.length; i++) {
      const next = npcs[i];
      if (!next) continue;
      const actor = walkingNpcs[i];
      const identityChanged = actor.data.id !== next.id || actor.data.name !== next.name;
      actor.data = next;
      if (identityChanged) {
        outsideGroup.remove(actor.rig.group);
        actor.rig.cleanup();
        const nextRig = buildShopCustomer3D(next.traits, next.role ?? npcConfigs[i].role, {
          deferFrames: 2,
          castShadows: false,
        });
        nextRig.group.position.set(actor.x, 0, actor.z);
        nextRig.group.rotation.y = actor.yaw;
        nextRig.group.add(actor.hitbox);
        outsideGroup.add(nextRig.group);
        actor.rig = nextRig;
      }
    }
  };

  const setExpansionLevel = (level: 0 | 1 | 2) => {
    eastWingRoof.visible = level >= 1;
    westNorthWingRoof.visible = level >= 2;
    aabbObstacles.length = 0;
    aabbObstacles.push(...getSmithyWallAabbs(level), ...townAabbObstacles);
  };
  setExpansionLevel(initialExpansionLevel);

  const dummy = new THREE.Object3D();
  const stationaryNpcs = [
    { rig: merchantRig, x: -10.8, z: 14.2, phase: 0 },
    { rig: carpenterRig, x: 11.4, z: 13.8, phase: 0.8 },
    { rig: quartermasterRig, x: -12.6, z: 26.8, phase: 1.6 },
    { rig: wayfarerRig, x: 7.6, z: 33.5, phase: 2.3 },
  ];
  const stationaryPoseDeltas = new Float64Array(stationaryNpcs.length);
  const walkerPoseDeltas = new Float64Array(walkingNpcs.length);
  const lastStationaryFaceLod = new Int8Array(stationaryNpcs.length).fill(-1);
  const lastWalkerFaceLod = new Int8Array(walkingNpcs.length).fill(-1);
  let worldFrame = 0;
  let outsideDetailVisible = true;
  let wanderingNpcsEnabled = true;
  let particlesEnabled = true;

  const setWanderingNpcsVisible = (visible: boolean) => {
    wanderingNpcsEnabled = visible;
    for (let i = 0; i < walkingNpcs.length; i++) {
      walkingNpcs[i].rig.group.visible = visible && outsideDetailVisible;
    }
  };

  const setParticlesVisible = (visible: boolean) => {
    particlesEnabled = visible;
    const show = visible && outsideDetailVisible;
    dropInst.visible = show;
    smokeInst.visible = show;
    ffInst.visible = show;
  };

  const setOutsideDetailVisible = (visible: boolean) => {
    if (outsideDetailVisible === visible) return;
    outsideDetailVisible = visible;
    outsideGroup.visible = visible;
    const showParticles = visible && particlesEnabled;
    dropInst.visible = showParticles;
    smokeInst.visible = showParticles;
    ffInst.visible = showParticles;
    lampLight1.visible = visible;
    lampLight2.visible = visible;
    lampLight3.visible = visible;
    fountainGlow.visible = visible;
    for (let i = 0; i < stationaryNpcs.length; i++) {
      stationaryNpcs[i].rig.group.visible = visible;
    }
    for (let i = 0; i < walkingNpcs.length; i++) {
      walkingNpcs[i].rig.group.visible = visible && wanderingNpcsEnabled;
    }
  };

  const update = (elapsed: number, delta: number, playerX: number, playerZ: number) => {
    if (!outsideDetailVisible) return;
    worldFrame += 1;

    if (particlesEnabled && worldFrame % 2 === 1) {
      for (let i = 0; i < dropCount; i++) {
        const t = (elapsed * 0.95 + i / dropCount) % 1;
        const angle = (i / dropCount) * Math.PI * 2 + elapsed * 0.35;
        const rad = 0.25 + t * 1.45;
        const py = 2.35 + Math.sin(t * Math.PI) * 0.85 - t * 1.85;
        dummy.position.set(Math.cos(angle) * rad, Math.max(0.45, py), 15.0 + Math.sin(angle) * rad);
        const sc = 1 - t * 0.45;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        dropInst.setMatrixAt(i, dummy.matrix);
      }
      dropInst.instanceMatrix.needsUpdate = true;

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

      for (let i = 0; i < fireflyCount; i++) {
        const a = elapsed * 0.45 + i * 1.7;
        const bx = ((i * 73) % 44) - 22;
        const bz = 6 + ((i * 53) % 30);
        dummy.position.set(bx + Math.sin(a) * 0.9, 0.9 + Math.sin(a * 1.7) * 0.5 + (i % 3) * 0.45, bz + Math.cos(a) * 0.9);
        const sc = 0.55 + Math.sin(elapsed * 3.5 + i) * 0.45;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        ffInst.setMatrixAt(i, dummy.matrix);
      }
      ffInst.instanceMatrix.needsUpdate = true;
    }

    if (worldFrame % 2 === 1) {
      for (let i = 0; i < treeCanopies.length; i++) {
        const tc = treeCanopies[i];
        if (Math.hypot(playerX - tc.x, playerZ - tc.z) <= 28) {
          tc.canopy.rotation.z = Math.sin(elapsed * 1.1 + i) * 0.03;
          tc.canopy.updateMatrixWorld(true);
        }
      }
      for (let i = 0; i < banners.length; i++) {
        banners[i].rotation.x = Math.sin(elapsed * 2.2 + i) * 0.1;
        banners[i].updateMatrixWorld(true);
      }
      signBoard.rotation.x = Math.sin(elapsed * 1.6) * 0.04;
      signBoard.updateMatrixWorld(true);
    }

    for (let i = 0; i < stationaryNpcs.length; i++) {
      const st = stationaryNpcs[i];
      const dist = Math.hypot(playerX - st.x, playerZ - st.z);
      const isVisible = dist <= 20;
      if (st.rig.group.visible !== isVisible) {
        st.rig.group.visible = isVisible;
      }
      if (!isVisible) continue;

      const showFace = dist <= 10 ? 1 : 0;
      if (lastStationaryFaceLod[i] !== showFace) {
        lastStationaryFaceLod[i] = showFace;
        st.rig.setFaceDetailVisible?.(showFace === 1);
      }

      stationaryPoseDeltas[i] += delta;
      if (dist <= 16 || (worldFrame + i) % 3 === 0) {
        st.rig.update('idle', elapsed + st.phase, stationaryPoseDeltas[i]);
        stationaryPoseDeltas[i] = 0;
        st.rig.group.updateMatrixWorld(true);
      }
    }

    if (wanderingNpcsEnabled) {
      for (let i = 0; i < walkingNpcs.length; i++) {
        const actor = walkingNpcs[i];
        const distToPlayer = Math.hypot(playerX - actor.x, playerZ - actor.z);
        let animMode: 'idle' | 'walk' = 'idle';
        let didMoveOrRotate = false;

        if (distToPlayer < 2.4) {
          const targetYaw = Math.atan2(playerX - actor.x, playerZ - actor.z);
          let diff = ((targetYaw - actor.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          actor.yaw += diff * (1 - Math.exp(-5 * delta));
          actor.rig.group.rotation.y = actor.yaw;
          actor.rig.headPivot.rotation.y = THREE.MathUtils.clamp(diff * 0.4, -0.45, 0.45);
          animMode = 'idle';
          didMoveOrRotate = true;
        } else {
          const [tx, tz] = actor.waypoints[actor.wpIndex];
          const dx = tx - actor.x;
          const dz = tz - actor.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.32) {
            actor.waitTimer += delta;
            if (actor.rig.headPivot.rotation.y !== 0) {
              actor.rig.headPivot.rotation.y = 0;
              didMoveOrRotate = true;
            }
            animMode = 'idle';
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

            actor.walkPhase += delta * actor.speed * 4.8;
            actor.rig.headPivot.rotation.y = THREE.MathUtils.clamp(diff * 0.3, -0.3, 0.3);
            animMode = 'walk';
            didMoveOrRotate = true;
          }
        }

        const isVisible = distToPlayer <= 20;
        if (actor.rig.group.visible !== isVisible) {
          actor.rig.group.visible = isVisible;
        }
        if (!isVisible) continue;

        const showFace = distToPlayer <= 10 ? 1 : 0;
        if (lastWalkerFaceLod[i] !== showFace) {
          lastWalkerFaceLod[i] = showFace;
          actor.rig.setFaceDetailVisible?.(showFace === 1);
        }

        walkerPoseDeltas[i] += delta;
        let didUpdateRig = false;
        if (distToPlayer <= 16 || (worldFrame + i) % 3 === 0) {
          actor.rig.update(animMode, elapsed, walkerPoseDeltas[i], actor.walkPhase);
          walkerPoseDeltas[i] = 0;
          didUpdateRig = true;
        }
        if (didMoveOrRotate || didUpdateRig) {
          actor.rig.group.updateMatrixWorld(true);
        }
      }
    }
  };

  const getVisibleNpcCount = () => {
    let count = 0;
    for (let i = 0; i < stationaryNpcs.length; i++) {
      if (stationaryNpcs[i].rig.group.visible) count += 1;
    }
    for (let i = 0; i < walkingNpcs.length; i++) {
      if (walkingNpcs[i].rig.group.visible) count += 1;
    }
    return count;
  };

  const disposeOutsideTextures = () => {
    activeSkyTex.dispose();
    activeCobbleMaps.map.dispose();
    activeCobbleMaps.bumpMap?.dispose();
    activeSignTex.dispose();
    activeAwningTex.dispose();
    activeStoreSignTex.dispose();
    activeFurnAwningTex.dispose();
    activeFurnSignTex.dispose();
    activeRecSignTex.dispose();
    activePortalSignTex.dispose();
  };

  const setTextureQuality = (quality: TextureQuality) => {
    if (quality === currentQuality) return;
    currentQuality = quality;
    disposeOutsideTextures();

    activeSkyTex = createSkyDomeTexture(quality);
    skyMat.map = activeSkyTex;
    skyMat.needsUpdate = true;

    activeCobbleMaps = createCobblePlazaTextures(maxAniso, quality);
    plazaMat.map = activeCobbleMaps.map;
    plazaMat.bumpMap = activeCobbleMaps.bumpMap;
    plazaMat.bumpScale = quality >= 512 ? 0.04 : 0;
    plazaMat.needsUpdate = true;

    activeSignTex = createSignTexture('EMBER & ANVIL', 'Master Smithy', maxAniso, '#2B1B10', quality);
    signBoardMat.map = activeSignTex;
    signBoardMat.needsUpdate = true;

    activeAwningTex = createAwningTexture('#881337', maxAniso, quality);
    awningMat.map = activeAwningTex;
    awningMat.needsUpdate = true;

    activeStoreSignTex = createSignTexture("ALDER'S EMPORIUM", 'Ores & Forged Gear', maxAniso, '#2B1B10', quality);
    storeSignMat.map = activeStoreSignTex;
    storeSignMat.needsUpdate = true;

    activeFurnAwningTex = createAwningTexture('#14532D', maxAniso, quality);
    furnAwningMat.map = activeFurnAwningTex;
    furnAwningMat.needsUpdate = true;

    activeFurnSignTex = createSignTexture("BORIN'S JOINERY", 'Shelves & Workstations', maxAniso, '#17251A', quality);
    furnSignMat.map = activeFurnSignTex;
    furnSignMat.needsUpdate = true;

    activeRecSignTex = createSignTexture('GUILD RECRUITMENT', 'Hire Smiths & Hunters', maxAniso, '#3B0D14', quality);
    recSignMat.map = activeRecSignTex;
    recSignMat.needsUpdate = true;

    activePortalSignTex = createSignTexture('BIOME TRAVEL GATE', '16 Realms & Raids', maxAniso, '#0F1B2E', quality);
    portalSignMat.map = activePortalSignTex;
    portalSignMat.needsUpdate = true;
  };

  return {
    outsideGroup,
    walkingNpcs,
    storeHitbox,
    furnitureShopHitbox,
    recruitShopHitbox,
    biomeTravelHitbox,
    aabbObstacles,
    circleObstacles,
    setExpansionLevel,
    setTextureQuality,
    setOutsideDetailVisible,
    setWanderingNpcsVisible,
    setParticlesVisible,
    updateTownNpcs,
    getVisibleNpcCount,
    update,
    cleanup: () => {
      merchantRig.cleanup();
      carpenterRig.cleanup();
      quartermasterRig.cleanup();
      wayfarerRig.cleanup();
      walkingNpcs.forEach((w) => w.rig.cleanup());
      disposeOutsideTextures();
      disposables.forEach((d) => d.dispose());
    },
  };
}
