import * as THREE from 'three';
import type { ShopEnvironmentMaterials } from './shopEnvironment3D';

function createCodexPageTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E8DAB8';
  ctx.fillRect(0, 0, 512, 512);

  // Center spine crease shadow
  const spine = ctx.createLinearGradient(236, 0, 276, 0);
  spine.addColorStop(0, 'rgba(0,0,0,0)');
  spine.addColorStop(0.5, 'rgba(60,30,10,0.45)');
  spine.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spine;
  ctx.fillRect(236, 0, 40, 512);

  // Illuminated border
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 24, 212, 464);
  ctx.strokeRect(278, 24, 212, 464);

  // Left page illuminated drop cap & medieval lines
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(42, 48, 44, 44);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(48, 54, 32, 32);

  ctx.fillStyle = '#3B2314';
  for (let y = 56; y < 448; y += 22) {
    const startX = y < 105 ? 98 : 42;
    const width = y < 105 ? 115 : 172 - ((y * 7) % 30);
    ctx.fillRect(startX, y, width, 6);
  }

  // Right page dagger & astrolabe diagram
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(384, 154, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(384, 82);
  ctx.lineTo(396, 150);
  ctx.lineTo(384, 232);
  ctx.lineTo(372, 150);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#3B2314';
  for (let y = 264; y < 448; y += 22) {
    ctx.fillRect(298, y, 170 - ((y * 5) % 26), 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBlueprintSheetTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#13294B';
  ctx.fillRect(0, 0, 512, 384);

  // Drafting Grid
  ctx.strokeStyle = 'rgba(147,197,253,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 384);
    ctx.stroke();
  }
  for (let y = 0; y <= 384; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 352);

  // Technical Sword Drawing
  ctx.strokeStyle = '#F0F9FF';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(90, 192);
  ctx.lineTo(155, 192);
  ctx.moveTo(155, 134);
  ctx.lineTo(155, 250);
  ctx.moveTo(168, 172);
  ctx.lineTo(395, 172);
  ctx.lineTo(440, 192);
  ctx.lineTo(395, 212);
  ctx.lineTo(168, 212);
  ctx.closePath();
  ctx.stroke();

  // Measurement callout ticks
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(168, 275);
  ctx.lineTo(440, 275);
  ctx.moveTo(168, 266);
  ctx.lineTo(168, 284);
  ctx.moveTo(440, 266);
  ctx.lineTo(440, 284);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFloorPlanBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E5D3B3';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  // 8x8 Workshop Grid
  const gx = 96;
  const gy = 36;
  const gw = 320;
  const gh = 312;
  ctx.strokeStyle = 'rgba(120,53,15,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (gw / 8) * i, gy);
    ctx.lineTo(gx + (gw / 8) * i, gy + gh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, gy + (gh / 8) * i);
    ctx.lineTo(gx + gw, gy + (gh / 8) * i);
    ctx.stroke();
  }

  // Colored Station Blocks
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(gx + 14, gy + 110, 62, 85);
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(gx + 240, gy + 85, 60, 58);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(gx + 100, gy + 245, 120, 44);
  ctx.fillStyle = '#059669';
  ctx.fillRect(gx + 108, gy + 18, 96, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildAllShopStations(
  mats: ShopEnvironmentMaterials,
  maxAniso: number
): {
  stations: Array<{
    id:
      | 'forge_anvil'
      | 'dictionary_tome'
      | 'drafting_desk'
      | 'material_chest'
      | 'shop_counter'
      | 'display_pedestal'
      | 'layout_board';
    group: THREE.Group;
    hitSize: [number, number, number];
    hitOffset: [number, number, number];
  }>;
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

  const codexTex = trackTex(createCodexPageTexture(maxAniso));
  const blueprintTex = trackTex(createBlueprintSheetTexture(maxAniso));
  const floorPlanTex = trackTex(createFloorPlanBoardTexture(maxAniso));

  const codexMat = trackMat(new THREE.MeshStandardMaterial({ map: codexTex, roughness: 0.85 }));
  const bpSheetMat = trackMat(new THREE.MeshStandardMaterial({ map: blueprintTex, roughness: 0.78 }));
  const planMat = trackMat(new THREE.MeshStandardMaterial({ map: floorPlanTex, roughness: 0.84 }));
  const coalDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.94 }));

  // ------------------------------------------------------------------
  // 1. STONE HEARTH, BEVELED ANVIL & LATHE QUENCH STATION
  // ------------------------------------------------------------------
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-3.1, 0, -0.6);

  const hearthPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.76, 2.2)), mats.stoneTrimMat);
  hearthPlinth.position.set(-0.7, 0.38, -0.5);
  const hearthLedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.1, 2.34)), mats.stoneTrimMat);
  hearthLedge.position.set(-0.7, 0.79, -0.5);

  // Side pillars flanking the firebox
  [-1.3, 0.3].forEach((fz) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 1.15, 0.42)), mats.stoneTrimMat);
    pillar.position.set(-0.35, 1.38, fz);
    forgeGroup.add(pillar);
  });
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.25, 2.1)), mats.stoneTrimMat);
  backWall.position.set(-1.05, 1.42, -0.5);
  const hoodLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.46, 2.04)), mats.ironMat);
  hoodLintel.position.set(-0.7, 2.12, -0.5);
  const chimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.78, 2.1, 8)), mats.stoneTrimMat);
  chimney.position.set(-0.85, 3.35, -0.5);

  const coalBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.22, 1.15)), mats.emberMat);
  coalBed.position.set(-0.24, 0.88, -0.5);
  const coalChunk = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.18, 0)), coalDarkMat);
  coalChunk.position.set(-0.18, 1.0, -0.32);

  // Dual-paddle Leather & Brass Bellows
  const bellowsBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.24, 0.76)), mats.leatherMat);
  bellowsBase.position.set(-0.3, 0.94, 0.85);
  bellowsBase.rotation.z = -0.18;
  const bellowsNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.08, 0.42, 10)), mats.brassMat);
  bellowsNozzle.rotation.x = Math.PI / 2;
  bellowsNozzle.position.set(-0.22, 0.92, 0.35);

  // Oak Anvil Stump + Iron Band
  const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.45, 0.58, 14)), mats.timberMat);
  stump.position.set(0.85, 0.29, -0.2);
  const stumpBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 14)), mats.ironMat);
  stumpBand.position.set(0.85, 0.48, -0.2);

  // Sculpted ExtrudeGeometry London-Pattern Anvil Profile
  const anvilShape = new THREE.Shape();
  anvilShape.moveTo(-0.32, 0.0);
  anvilShape.lineTo(0.32, 0.0);
  anvilShape.lineTo(0.24, 0.14);
  anvilShape.lineTo(0.14, 0.28);
  anvilShape.lineTo(0.38, 0.32);
  anvilShape.lineTo(0.38, 0.44);
  anvilShape.lineTo(-0.26, 0.44);
  anvilShape.lineTo(-0.56, 0.34); // Tapered bick horn
  anvilShape.lineTo(-0.24, 0.26);
  anvilShape.lineTo(-0.22, 0.14);
  anvilShape.closePath();

  const anvilGeo = trackGeo(
    new THREE.ExtrudeGeometry(anvilShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    })
  );
  anvilGeo.center();
  const anvilMesh = new THREE.Mesh(anvilGeo, mats.steelMat);
  anvilMesh.rotation.y = Math.PI / 2;
  anvilMesh.position.set(0.85, 0.81, -0.2);

  // Glowing hot blade resting across anvil face + Cross-peen hammer
  const hotBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.038, 0.68)), mats.emberMat);
  hotBlade.position.set(0.85, 1.07, -0.22);
  hotBlade.rotation.y = 0.25;
  const hammerHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.1, 0.1)), mats.steelMat);
  hammerHead.position.set(0.98, 1.09, -0.5);
  const hammerShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.36, 8)), mats.timberMat);
  hammerShaft.rotation.z = Math.PI / 2;
  hammerShaft.position.set(0.82, 1.08, -0.5);

  // LatheGeometry Quench Barrel with Iron Hoops
  const barrelPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.34, 0),
    new THREE.Vector2(0.41, 0.4),
    new THREE.Vector2(0.37, 0.84),
    new THREE.Vector2(0.33, 0.84),
    new THREE.Vector2(0.33, 0.74),
    new THREE.Vector2(0.01, 0.74),
  ];
  const quenchBarrel = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(barrelPts, 18)), mats.timberMat);
  quenchBarrel.position.set(0.92, 0, 0.96);
  [0.18, 0.64].forEach((hy) => {
    const hoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.39, 0.018, 8, 22)), mats.ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(0.92, hy, 0.96);
    forgeGroup.add(hoop);
  });
  const quenchWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.34, 18)), mats.crystalMat);
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(0.92, 0.76, 0.96);

  forgeGroup.add(
    hearthPlinth,
    hearthLedge,
    backWall,
    hoodLintel,
    chimney,
    coalBed,
    coalChunk,
    bellowsBase,
    bellowsNozzle,
    stump,
    stumpBand,
    anvilMesh,
    hotBlade,
    hammerHead,
    hammerShaft,
    quenchBarrel,
    quenchWater
  );

  // ------------------------------------------------------------------
  // 2. CARVED CODEX LECTERN & OPEN ILLUMINATED TOME
  // ------------------------------------------------------------------
  const dictGroup = new THREE.Group();
  dictGroup.position.set(2.9, 0, 0.75);
  dictGroup.rotation.y = -Math.PI / 2;

  const lecPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.38, 0.1),
    new THREE.Vector2(0.2, 0.16),
    new THREE.Vector2(0.14, 0.45),
    new THREE.Vector2(0.18, 0.72),
    new THREE.Vector2(0.13, 0.95),
    new THREE.Vector2(0.28, 1.02),
    new THREE.Vector2(0.01, 1.02),
  ];
  const lecStand = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lecPts, 14)), mats.timberMat);
  const lecDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 0.58)), mats.timberMat);
  lecDesk.position.y = 1.05;
  lecDesk.rotation.x = 0.36;
  const tomeCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.06, 0.44)), mats.velvetMat);
  tomeCover.position.set(0, 1.1, 0.02);
  tomeCover.rotation.x = 0.36;
  const tomePages = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.39)), codexMat);
  tomePages.position.set(0, 1.13, 0.03);
  tomePages.rotation.x = 0.36;
  const tomeSeal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.08, 0)), mats.brassMat);
  tomeSeal.position.set(0, 1.44, 0.02);
  tomeSeal.userData.isSpinning = true;
  const sealRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.13, 0.012, 8, 20)), mats.crystalMat);
  sealRing.position.set(0, 1.44, 0.02);
  sealRing.rotation.x = Math.PI / 3;
  sealRing.userData.isSpinning = true;

  dictGroup.add(lecStand, lecDesk, tomeCover, tomePages, tomeSeal, sealRing);

  // ------------------------------------------------------------------
  // 3. BLUEPRINT DRAFTING DESK (With Grid Drawing, Calipers & Lantern)
  // ------------------------------------------------------------------
  const deskGroup = new THREE.Group();
  deskGroup.position.set(3.2, 0, -1.8);
  deskGroup.rotation.y = -Math.PI / 2;

  [
    [-0.75, 0.42, -0.4],
    [0.75, 0.42, -0.4],
    [-0.75, 0.42, 0.4],
    [0.75, 0.42, 0.4],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.84, 0.11)), mats.timberMat);
    leg.position.set(lx, ly, lz);
    deskGroup.add(leg);
  });
  const stretcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.1)), mats.timberMat);
  stretcher.position.set(0, 0.22, 0);
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.1, 1.05)), mats.timberMat);
  deskTop.position.y = 0.88;
  const bpSheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.018, 0.68)), bpSheetMat);
  bpSheet.position.set(-0.18, 0.94, 0.04);
  bpSheet.rotation.y = 0.06;
  const weight1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.08)), mats.brassMat);
  weight1.position.set(-0.56, 0.97, -0.2);
  const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10)), mats.brassMat);
  lanternBase.position.set(0.62, 0.96, -0.26);
  const deskLantern = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 10)), mats.emberMat);
  deskLantern.position.set(0.62, 1.08, -0.26);
  const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.1, 10)), mats.brassMat);
  lanternCap.position.set(0.62, 1.24, -0.26);
  const scrollTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 12)), mats.parchmentMat);
  scrollTube.rotation.z = Math.PI / 2;
  scrollTube.position.set(0.5, 0.98, 0.26);

  deskGroup.add(stretcher, deskTop, bpSheet, weight1, lanternBase, deskLantern, lanternCap, scrollTube);

  // ------------------------------------------------------------------
  // 4. MATERIAL VAULT, CURVED ORE CHEST & FACETED CRYSTALS
  // ------------------------------------------------------------------
  const chestGroup = new THREE.Group();
  chestGroup.position.set(-0.8, 0, -3.7);

  const chestBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.68, 0.86)), mats.timberMat);
  chestBody.position.y = 0.34;
  const chestLid = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.43, 0.43, 1.44, 14, 1, false, 0, Math.PI)),
    mats.timberMat
  );
  chestLid.rotation.z = Math.PI / 2;
  chestLid.rotation.x = -0.65;
  chestLid.position.set(0, 0.72, -0.26);
  [-0.48, 0.48].forEach((bx) => {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.72, 0.9)), mats.ironMat);
    band.position.set(bx, 0.35, 0);
    chestGroup.add(band);
  });
  const lockPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.04)), mats.brassMat);
  lockPlate.position.set(0, 0.56, 0.44);

  // Beveled Trapezoid Ingots
  const ingotShape = new THREE.Shape();
  ingotShape.moveTo(-0.14, 0);
  ingotShape.lineTo(0.14, 0);
  ingotShape.lineTo(0.1, 0.1);
  ingotShape.lineTo(-0.1, 0.1);
  ingotShape.closePath();
  const ingotGeo = trackGeo(
    new THREE.ExtrudeGeometry(ingotShape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 })
  );
  ingotGeo.center();

  const ingotGold1 = new THREE.Mesh(ingotGeo, mats.brassMat);
  ingotGold1.position.set(-0.3, 0.74, 0.08);
  ingotGold1.rotation.y = 0.25;
  const ingotGold2 = new THREE.Mesh(ingotGeo, mats.brassMat);
  ingotGold2.position.set(-0.22, 0.86, 0.08);
  const ingotSteel = new THREE.Mesh(ingotGeo, mats.steelMat);
  ingotSteel.position.set(0.24, 0.74, 0.12);
  ingotSteel.rotation.y = -0.35;

  const crateSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 0.54, 0.74)), mats.timberMat);
  crateSide.position.set(1.18, 0.27, 0.12);
  const crystalMain = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), mats.crystalMat);
  crystalMain.scale.set(0.75, 1.45, 0.75);
  crystalMain.position.set(1.18, 0.72, 0.12);
  const crystalSub = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.15, 0)), mats.crystalMat);
  crystalSub.rotation.z = 0.45;
  crystalSub.position.set(1.36, 0.62, 0.22);

  chestGroup.add(chestBody, chestLid, lockPlate, ingotGold1, ingotGold2, ingotSteel, crateSide, crystalMain, crystalSub);

  // ------------------------------------------------------------------
  // 5. MERCHANT COUNTER (Paneled Front, Ledger, Brass Scale & Velvet Tray)
  // ------------------------------------------------------------------
  const counterGroup = new THREE.Group();
  counterGroup.position.set(0, 0, 2.75);

  const counterBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 1.0, 0.78)), mats.timberMat);
  counterBase.position.y = 0.5;
  [-0.85, 0, 0.85].forEach((px) => {
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.7, 0.82)), mats.ironMat);
    panel.position.set(px, 0.5, 0);
    counterGroup.add(panel);
  });
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.1, 0.92)), mats.timberMat);
  counterTop.position.y = 1.05;
  const ledger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.045, 0.34)), codexMat);
  ledger.position.set(-0.72, 1.12, 0.06);
  ledger.rotation.y = 0.18;

  // Precision Brass Balance Scale
  const scalePost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 10)), mats.brassMat);
  scalePost.position.set(0.15, 1.3, -0.1);
  const scaleBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.024, 0.024)), mats.brassMat);
  scaleBeam.position.set(0.15, 1.48, -0.1);
  scaleBeam.rotation.z = 0.08;
  [-0.2, 0.2].forEach((sx) => {
    const pan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.025, 12)), mats.brassMat);
    pan.position.set(0.15 + sx, 1.28, -0.1);
    counterGroup.add(pan);
  });

  // Velvet Display Tray & Gold Coin Stacks
  const velvetTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.26)), mats.velvetMat);
  velvetTray.position.set(0.82, 1.12, 0.1);
  const trayDagger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.025, 0.045)), mats.steelMat);
  trayDagger.position.set(0.82, 1.15, 0.1);
  trayDagger.rotation.y = 0.2;
  const coinStack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.13, 14)), mats.brassMat);
  coinStack.position.set(-0.28, 1.16, 0.14);

  counterGroup.add(counterBase, counterTop, ledger, scalePost, scaleBeam, velvetTray, trayDagger, coinStack);

  // ------------------------------------------------------------------
  // 6. GRAND SET PEDESTAL (Octagonal Lathe Column + Gimbal Orb)
  // ------------------------------------------------------------------
  const pedGroup = new THREE.Group();
  pedGroup.position.set(-3.1, 0, 3.1);

  const pedDais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.78, 0.86, 0.2, 8)), mats.stoneTrimMat);
  pedDais.position.y = 0.1;
  const pedPts = [
    new THREE.Vector2(0.01, 0.2),
    new THREE.Vector2(0.55, 0.2),
    new THREE.Vector2(0.42, 0.34),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.36, 0.92),
    new THREE.Vector2(0.52, 1.06),
    new THREE.Vector2(0.01, 1.06),
  ];
  const pedCol = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pedPts, 8)), mats.stoneTrimMat);
  const pedCloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.1, 0.86)), mats.velvetMat);
  pedCloth.position.y = 1.11;
  const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.25, 2)), mats.crystalMat);
  orb.position.set(0, 1.62, 0);
  orb.userData.isSpinning = true;
  const orbRing1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.025, 10, 28)), mats.brassMat);
  orbRing1.position.set(0, 1.62, 0);
  orbRing1.rotation.x = Math.PI / 3;
  orbRing1.userData.isSpinning = true;
  const orbRing2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.43, 0.018, 10, 28)), mats.brassMat);
  orbRing2.position.set(0, 1.62, 0);
  orbRing2.rotation.z = Math.PI / 4;
  orbRing2.userData.isSpinning = true;

  pedGroup.add(pedDais, pedCol, pedCloth, orb, orbRing1, orbRing2);

  // ------------------------------------------------------------------
  // 7. WALL-MOUNTED WORKSHOP FLOOR PLAN BOARD
  // ------------------------------------------------------------------
  const boardGroup = new THREE.Group();
  boardGroup.position.set(4.45, 1.68, -2.3);
  const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.2, 1.6)), mats.timberMat);
  const boardMap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.98, 1.38)), planMat);
  boardMap.position.x = -0.05;
  const pin1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), mats.emberMat);
  pin1.position.set(-0.09, 0.16, -0.22);
  const pin2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), mats.crystalMat);
  pin2.position.set(-0.09, -0.1, 0.28);
  boardGroup.add(boardFrame, boardMap, pin1, pin2);

  return {
    stations: [
      { id: 'forge_anvil', group: forgeGroup, hitSize: [2.6, 2.4, 2.9], hitOffset: [0.2, 1.2, 0.0] },
      { id: 'dictionary_tome', group: dictGroup, hitSize: [1.1, 1.6, 1.0], hitOffset: [0, 0.8, 0] },
      { id: 'drafting_desk', group: deskGroup, hitSize: [1.9, 1.4, 1.2], hitOffset: [0, 0.7, 0] },
      { id: 'material_chest', group: chestGroup, hitSize: [2.5, 1.4, 1.2], hitOffset: [0.3, 0.65, 0] },
      { id: 'shop_counter', group: counterGroup, hitSize: [2.9, 2.3, 1.9], hitOffset: [0, 1.1, 0.4] },
      { id: 'display_pedestal', group: pedGroup, hitSize: [1.5, 2.1, 1.5], hitOffset: [0, 1.0, 0] },
      { id: 'layout_board', group: boardGroup, hitSize: [0.6, 1.4, 1.7], hitOffset: [-0.1, 0, 0] },
    ],
    cleanup: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
