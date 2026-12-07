import * as THREE from 'three';

export interface ShopEnvironmentMaterials {
  timberMat: THREE.MeshStandardMaterial;
  stoneTrimMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  emberMat: THREE.MeshStandardMaterial;
  parchmentMat: THREE.MeshStandardMaterial;
  velvetMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
}

export type TextureQuality = 'high' | 'performance';

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createFlagstoneTextures(maxAniso: number, quality: TextureQuality) {
  const isHigh = quality === 'high';
  const size = isHigh ? 1024 : 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = isHigh ? document.createElement('canvas') : null;
  if (bump) {
    bump.width = size;
    bump.height = size;
  }
  const bCtx = bump ? bump.getContext('2d') : null;

  const rough = isHigh ? document.createElement('canvas') : null;
  if (rough) {
    rough.width = size;
    rough.height = size;
  }
  const rCtx = rough ? rough.getContext('2d') : null;

  // Deep recessed mortar base
  ctx.fillStyle = '#0D1017';
  ctx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, 0, size, size);
  }
  if (rCtx) {
    rCtx.fillStyle = '#F0F0F0';
    rCtx.fillRect(0, 0, size, size);
  }

  const rows = 8;
  const cols = 8;
  const cellH = size / rows;
  const cellW = size / cols;
  const scale = size / 1024;

  for (let row = 0; row < rows; row++) {
    const rowOffset = (row % 2) * (cellW * 0.45);
    for (let col = -1; col <= cols; col++) {
      const s = row * 31 + col * 17 + 7;
      const jitterW = (seededRand(s) - 0.5) * 10 * scale;
      const x = col * cellW + rowOffset + 4 * scale;
      const y = row * cellH + 4 * scale;
      const w = cellW - 8 * scale + jitterW;
      const h = cellH - 8 * scale;

      const shade = 26 + Math.floor(seededRand(s + 3) * 18);
      const warm = Math.floor(seededRand(s + 9) * 6);
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, `rgb(${shade + warm + 6}, ${shade + 4}, ${shade + 10})`);
      g.addColorStop(0.55, `rgb(${shade + warm}, ${shade}, ${shade + 5})`);
      g.addColorStop(1, `rgb(${shade - 4}, ${shade - 4}, ${shade + 2})`);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6 * scale);
      ctx.fill();

      // Subtle mineral speckles
      const speckles = isHigh ? 18 : 8;
      for (let d = 0; d < speckles; d++) {
        const dx = x + 4 * scale + seededRand(s + d * 5) * Math.max(4, w - 8 * scale);
        const dy = y + 4 * scale + seededRand(s + d * 7) * Math.max(4, h - 8 * scale);
        const light = seededRand(s + d * 11) > 0.5;
        ctx.fillStyle = light ? 'rgba(203,213,225,0.08)' : 'rgba(5,7,11,0.18)';
        ctx.fillRect(dx, dy, 3 * scale, 2 * scale);
      }

      // Highlight top/left bevel edge on stone
      ctx.strokeStyle = 'rgba(226,232,240,0.08)';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(x + 4 * scale, y + h - 4 * scale);
      ctx.lineTo(x + 4 * scale, y + 4 * scale);
      ctx.lineTo(x + w - 4 * scale, y + 4 * scale);
      ctx.stroke();

      if (bCtx) {
        const bh = 165 + Math.floor(seededRand(s + 2) * 55);
        bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        bCtx.beginPath();
        bCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 6 * scale);
        bCtx.fill();
      }

      if (rCtx) {
        const rv = 155 + Math.floor(seededRand(s + 4) * 55);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.beginPath();
        rCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 6 * scale);
        rCtx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bump) {
    bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 3);
    bumpMap.anisotropy = maxAniso;
  }

  let roughnessMap: THREE.CanvasTexture | null = null;
  if (rough) {
    roughnessMap = new THREE.CanvasTexture(rough);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(3, 3);
    roughnessMap.anisotropy = maxAniso;
  }

  return { map, bumpMap, roughnessMap };
}

function createAshlarWallTextures(maxAniso: number, quality: TextureQuality) {
  const isHigh = quality === 'high';
  const size = isHigh ? 1024 : 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = isHigh ? document.createElement('canvas') : null;
  if (bump) {
    bump.width = size;
    bump.height = size;
  }
  const bCtx = bump ? bump.getContext('2d') : null;

  ctx.fillStyle = '#101219';
  ctx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#151515';
    bCtx.fillRect(0, 0, size, size);
  }

  const rows = 8;
  const rowH = size / rows;
  const scale = size / 1024;
  for (let row = 0; row < rows; row++) {
    const cols = 5 + (row % 2);
    const colW = size / cols;
    const shift = (row % 2) * (colW * 0.4);
    for (let col = -1; col <= cols; col++) {
      const s = row * 41 + col * 19;
      const x = col * colW + shift + 4 * scale;
      const y = row * rowH + 4 * scale;
      const w = colW - 8 * scale;
      const h = rowH - 8 * scale;

      const base = 32 + Math.floor(seededRand(s) * 18);
      const wg = ctx.createLinearGradient(x, y, x, y + h);
      wg.addColorStop(0, `rgb(${base + 8}, ${base + 7}, ${base + 14})`);
      wg.addColorStop(1, `rgb(${base - 5}, ${base - 4}, ${base + 3})`);
      ctx.fillStyle = wg;
      ctx.fillRect(x, y, w, h);

      // Horizontal chisel grain
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      const chiselLines = isHigh ? 10 : 5;
      for (let k = 0; k < chiselLines; k++) {
        const sy = y + 6 * scale + seededRand(s + k * 3) * (h - 12 * scale);
        ctx.fillRect(x + 6 * scale, sy, w - 12 * scale, Math.max(1, 2 * scale));
      }

      if (bCtx) {
        const bh = 160 + Math.floor(seededRand(s + 5) * 65);
        bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        bCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.6);
  map.anisotropy = maxAniso;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bump) {
    bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 1.6);
    bumpMap.anisotropy = maxAniso;
  }

  return { map, bumpMap };
}

function createRichWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4B301D';
  ctx.fillRect(0, 0, size, size);

  const plankH = 64;
  for (let p = 0; p < size / plankH; p++) {
    const y = p * plankH;
    const tone = (p % 3 - 1) * 8;
    ctx.fillStyle = `rgb(${75 + tone}, ${48 + Math.round(tone * 0.6)}, ${29 + Math.round(tone * 0.4)})`;
    ctx.fillRect(0, y + 1, size, plankH - 2);

    // Wood grain streaks
    for (let g = 0; g < 14; g++) {
      const gy = y + 4 + seededRand(p * 17 + g) * (plankH - 8);
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(24,12,5,0.28)' : 'rgba(245,190,130,0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + (g % 3) - 1, size * 0.66, gy - (g % 2), size, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#1D1008';
    ctx.fillRect(0, y + plankH - 2, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRunnerRugTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5C1419';
  ctx.fillRect(0, 0, w, h);

  // Outer gold & dark border
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 16;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.strokeStyle = '#2A0A0D';
  ctx.lineWidth = 6;
  ctx.strokeRect(38, 38, w - 76, h - 76);

  // Geometric forge diamonds down the runner
  for (let y = 110; y < h - 80; y += 160) {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2, y - 48);
    ctx.lineTo(w / 2 + 72, y);
    ctx.lineTo(w / 2, y + 48);
    ctx.lineTo(w / 2 - 72, y);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = 'rgba(245,158,11,0.18)';
    ctx.fill();
  }

  // Woven fabric noise lines
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildShopEnvironment(
  scene: THREE.Scene,
  maxAniso: number,
  initialQuality: TextureQuality = 'high'
): {
  mats: ShopEnvironmentMaterials;
  torches: THREE.PointLight[];
  setTextureQuality: (quality: TextureQuality) => void;
  cleanup: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const torches: THREE.PointLight[] = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  let currentQuality: TextureQuality = initialQuality;
  let activeFloorMaps = createFlagstoneTextures(maxAniso, initialQuality);
  let activeWallMaps = createAshlarWallTextures(maxAniso, initialQuality);

  const woodTex = track(createRichWoodTexture(maxAniso));
  const rugTex = track(createRunnerRugTexture(maxAniso));

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: activeFloorMaps.map,
      bumpMap: activeFloorMaps.bumpMap,
      bumpScale: initialQuality === 'high' ? 0.035 : 0,
      roughnessMap: activeFloorMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.06,
    })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: activeWallMaps.map,
      bumpMap: activeWallMaps.bumpMap,
      bumpScale: initialQuality === 'high' ? 0.04 : 0,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const timberMat = track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.06 }));
  const darkWoodMat = track(new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8b6e56, roughness: 0.76, metalness: 0.05 }));
  const stoneTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x3b404d, roughness: 0.82, metalness: 0.1 }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.36, metalness: 0.88 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0xbac6d2, roughness: 0.2, metalness: 0.94 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.24, metalness: 0.9 }));
  const emberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xea580c,
      emissiveIntensity: 2.3,
      roughness: 0.38,
    })
  );
  const parchmentMat = track(new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.86, metalness: 0.0 }));
  const velvetMat = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.84, metalness: 0.04 }));
  const leatherMat = track(new THREE.MeshStandardMaterial({ color: 0x452414, roughness: 0.82, metalness: 0.06 }));
  const crystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  const rugMat = track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92, metalness: 0.02 }));
  const sootMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c10,
      roughness: 0.98,
      transparent: true,
      opacity: 0.55,
    })
  );

  const roomW = 9.4;
  const roomD = 9.8;
  const roomH = 4.4;

  // 1. Flagstone Floor + Hearth Soot Zone + Woven Runner Rug
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const hearthSoot = new THREE.Mesh(track(new THREE.CircleGeometry(1.9, 24)), sootMat);
  hearthSoot.rotation.x = -Math.PI / 2;
  hearthSoot.position.set(-2.9, 0.004, -0.7);
  scene.add(hearthSoot);

  const runnerRug = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.014, 4.4)), rugMat);
  runnerRug.position.set(0.1, 0.008, 0.15);
  runnerRug.receiveShadow = true;
  scene.add(runnerRug);

  // 2. Exterior Cobble Courtyard & Lantern Posts
  const plazaMat = track(
    new THREE.MeshStandardMaterial({ map: activeFloorMaps.map, color: 0x7a8294, roughness: 0.92 })
  );
  const plaza = new THREE.Mesh(track(new THREE.PlaneGeometry(38, 28)), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, -0.04, 14);
  scene.add(plaza);

  const threshold = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.1, 0.65)), stoneTrimMat);
  threshold.position.set(0, 0.02, roomD / 2 + 0.1);
  scene.add(threshold);

  [-2.4, 2.4].forEach((lx) => {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 2.9, 0.24)), timberMat);
    post.position.set(lx, 1.45, 7.6);
    const lantern = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.4, 0.3)), emberMat);
    lantern.position.set(lx, 2.95, 7.6);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.22, 4)), ironMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(lx, 3.24, 7.6);
    scene.add(post, lantern, cap);
  });

  // 3. Stone Walls + Wainscot Wood Trim + Stone Corner Pilasters
  const northWall = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, roomH, 0.35)), wallMat);
  northWall.position.set(0, roomH / 2, -roomD / 2);
  northWall.receiveShadow = true;

  const westWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, roomD)), wallMat);
  westWall.position.set(-roomW / 2, roomH / 2, 0);
  westWall.receiveShadow = true;

  const eastWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, roomD)), wallMat);
  eastWall.position.set(roomW / 2, roomH / 2, 0);
  eastWall.receiveShadow = true;

  const southLeft = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, roomH, 0.35)), wallMat);
  southLeft.position.set(-3.4, roomH / 2, roomD / 2);
  const southRight = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, roomH, 0.35)), wallMat);
  southRight.position.set(3.4, roomH / 2, roomD / 2);
  const southLintel = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.1, 0.44)), darkWoodMat);
  southLintel.position.set(0, roomH - 0.55, roomD / 2);
  scene.add(northWall, westWall, eastWall, southLeft, southRight, southLintel);

  // Wainscot paneling & molded rails
  const wainscotN = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.3, 1.05, 0.08)), darkWoodMat);
  wainscotN.position.set(0, 0.525, -roomD / 2 + 0.19);
  const wainscotRailN = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.25, 0.09, 0.13)), timberMat);
  wainscotRailN.position.set(0, 1.06, -roomD / 2 + 0.2);

  const wainscotE = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, roomD - 0.3)), darkWoodMat);
  wainscotE.position.set(roomW / 2 - 0.19, 0.525, 0);
  const wainscotRailE = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.09, roomD - 0.25)), timberMat);
  wainscotRailE.position.set(roomW / 2 - 0.2, 1.06, 0);

  const wainscotW = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, roomD - 0.3)), darkWoodMat);
  wainscotW.position.set(-roomW / 2 + 0.19, 0.525, 0);
  const wainscotRailW = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.09, roomD - 0.25)), timberMat);
  wainscotRailW.position.set(-roomW / 2 + 0.2, 1.06, 0);
  scene.add(wainscotN, wainscotRailN, wainscotE, wainscotRailE, wainscotW, wainscotRailW);

  // Corner Stone Pilasters
  [
    [-roomW / 2 + 0.26, -roomD / 2 + 0.26],
    [roomW / 2 - 0.26, -roomD / 2 + 0.26],
    [-roomW / 2 + 0.26, roomD / 2 - 0.26],
    [roomW / 2 - 0.26, roomD / 2 - 0.26],
  ].forEach(([px, pz]) => {
    const pilaster = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, roomH, 0.42)), stoneTrimMat);
    pilaster.position.set(px, roomH / 2, pz);
    scene.add(pilaster);
  });

  // 4. Timber Ceiling, Chamfered Rafters & Corbels
  const ceiling = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, roomD)),
    track(new THREE.MeshStandardMaterial({ map: woodTex, color: 0x453224, roughness: 0.88 }))
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  scene.add(ceiling);

  for (let bz = -3.6; bz <= 3.6; bz += 2.4) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.2, 0.3, 0.28)), darkWoodMat);
    beam.position.set(0, roomH - 0.15, bz);
    beam.castShadow = true;
    scene.add(beam);

    [-roomW / 2 + 0.36, roomW / 2 - 0.36].forEach((cx) => {
      const corbel = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.38, 0.22)), timberMat);
      corbel.position.set(cx, roomH - 0.42, bz);
      scene.add(corbel);
    });
  }

  // 5. Arched Moonlit Window on East Wall
  const winGroup = new THREE.Group();
  winGroup.position.set(roomW / 2 - 0.18, 2.5, 2.2);
  const winGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    })
  );
  const winPane = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.35, 1.05)), winGlassMat);
  const winFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 1.2)), stoneTrimMat);
  winFrameTop.position.y = 0.72;
  const winFrameBot = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.12, 1.24)), stoneTrimMat);
  winFrameBot.position.y = -0.72;
  const winMullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 1.35, 0.06)), ironMat);
  const winMullionH = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.06, 1.05)), ironMat);
  winGroup.add(winPane, winFrameTop, winFrameBot, winMullionV, winMullionH);
  scene.add(winGroup);

  // 6. Wrought-Iron Wall Torch Sconces (North + East + West)
  const addSconce = (x: number, y: number, z: number, rotY: number) => {
    const sc = new THREE.Group();
    sc.position.set(x, y, z);
    sc.rotation.y = rotY;
    const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.32, 0.04)), ironMat);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 0.24)), ironMat);
    arm.position.set(0, -0.05, 0.12);
    const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.05, 0.14, 10)), brassMat);
    cup.position.set(0, 0.04, 0.22);
    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.16, 8)), emberMat);
    flame.position.set(0, 0.18, 0.22);
    sc.add(plate, arm, cup, flame);
    scene.add(sc);

    const torchLight = new THREE.PointLight(0xff7b29, 1.85, 6.2, 1.7);
    const worldOffset = new THREE.Vector3(0, 0.22, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    torchLight.position.set(x + worldOffset.x, y + worldOffset.y, z + worldOffset.z);
    scene.add(torchLight);
    torches.push(torchLight);
  };

  addSconce(-2.8, 2.15, -roomD / 2 + 0.2, 0);
  addSconce(2.4, 2.15, -roomD / 2 + 0.2, 0);
  addSconce(roomW / 2 - 0.2, 2.15, -0.6, -Math.PI / 2);

  // 7. Decorative North Wall Weapon Rack & Heraldic Shield
  const rackGroup = new THREE.Group();
  rackGroup.position.set(2.1, 2.05, -roomD / 2 + 0.24);
  const rackBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.12, 0.08)), darkWoodMat);
  rackGroup.add(rackBar);
  [-0.5, 0.5].forEach((sx) => {
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.92, 0.025)), steelMat);
    blade.position.set(sx, -0.1, 0.05);
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.045, 0.05)), brassMat);
    guard.position.set(sx, 0.26, 0.05);
    const hilt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8)), leatherMat);
    hilt.position.set(sx, 0.37, 0.05);
    rackGroup.add(blade, guard, hilt);
  });
  const shield = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16)), velvetMat);
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0, -0.05, 0.06);
  const shieldRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.028, 8, 20)), steelMat);
  shieldRim.position.set(0, -0.05, 0.08);
  const shieldBoss = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 10, 8)), brassMat);
  shieldBoss.position.set(0, -0.05, 0.09);
  rackGroup.add(shield, shieldRim, shieldBoss);
  scene.add(rackGroup);

  // 8. Hanging Forged Iron Chandelier
  const chandGroup = new THREE.Group();
  chandGroup.position.set(0, 3.38, 0.3);
  const chain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8)), ironMat);
  chain.position.y = 0.52;
  const wheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.055, 10, 28)), ironMat);
  wheel.rotation.x = Math.PI / 2;
  const innerRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.03, 8, 20)), brassMat);
  innerRing.rotation.x = Math.PI / 2;
  chandGroup.add(chain, wheel, innerRing);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.03, 0.82)), ironMat);
    spoke.position.set(Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41);
    spoke.rotation.y = -a + Math.PI / 2;
    const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.048, 0.18, 10)), parchmentMat);
    candle.position.set(Math.cos(a) * 0.82, 0.11, Math.sin(a) * 0.82);
    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.05, 0.13, 8)), emberMat);
    flame.position.set(Math.cos(a) * 0.82, 0.25, Math.sin(a) * 0.82);
    chandGroup.add(spoke, candle, flame);
  }
  scene.add(chandGroup);

  const disposeFloorMaps = () => {
    activeFloorMaps.map.dispose();
    activeFloorMaps.bumpMap?.dispose();
    activeFloorMaps.roughnessMap?.dispose();
  };
  const disposeWallMaps = () => {
    activeWallMaps.map.dispose();
    activeWallMaps.bumpMap?.dispose();
  };

  const setTextureQuality = (quality: TextureQuality) => {
    if (quality === currentQuality) return;
    currentQuality = quality;

    disposeFloorMaps();
    disposeWallMaps();

    activeFloorMaps = createFlagstoneTextures(maxAniso, quality);
    activeWallMaps = createAshlarWallTextures(maxAniso, quality);

    floorMat.map = activeFloorMaps.map;
    floorMat.bumpMap = activeFloorMaps.bumpMap;
    floorMat.bumpScale = quality === 'high' ? 0.035 : 0;
    floorMat.roughnessMap = activeFloorMaps.roughnessMap;
    floorMat.needsUpdate = true;

    wallMat.map = activeWallMaps.map;
    wallMat.bumpMap = activeWallMaps.bumpMap;
    wallMat.bumpScale = quality === 'high' ? 0.04 : 0;
    wallMat.needsUpdate = true;

    plazaMat.map = activeFloorMaps.map;
    plazaMat.needsUpdate = true;
  };

  return {
    mats: {
      timberMat,
      stoneTrimMat,
      ironMat,
      steelMat,
      brassMat,
      emberMat,
      parchmentMat,
      velvetMat,
      crystalMat,
      leatherMat,
    },
    torches,
    setTextureQuality,
    cleanup: () => {
      disposeFloorMaps();
      disposeWallMaps();
      disposables.forEach((d) => d.dispose());
    },
  };
}
