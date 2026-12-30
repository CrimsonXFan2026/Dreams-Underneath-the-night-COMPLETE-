import * as THREE from 'three';

export interface MillenniumTokenDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rewardCash: number;
}

export interface MillenniumCrateDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  kind: 'crate' | 'terminal' | 'radio';
}

export type MillenniumAction =
  | {
      id: `crate_${string}`;
      label: string;
      crate: MillenniumCrateDef;
    };

export interface MillenniumWorldHandle {
  update: (opts: {
    dt: number;
    time: number;
    px: number;
    py: number;
    pz: number;
    collectedTokenIds: string[];
    openedCrateIds: string[];
  }) => {
    newlyCollectedToken: MillenniumTokenDef | null;
    nearestAction: MillenniumAction | null;
    bounceBoostY: number;
  };
  getTokenPositions: () => MillenniumTokenDef[];
  dispose: () => void;
}

// Landmark centers
export const SKATE_PARK_POS = { x: 92, z: -22 };
export const LIGHTHOUSE_POS = { x: -148, z: 132 };
export const DRIVE_IN_POS = { x: -102, z: -24 };
export const OBSERVATORY_POS = { x: 96, z: 118 };

function isClearTownSpot(x: number, z: number): boolean {
  // Avoid main asphalt cross roads & loop highways
  if (Math.abs(x) < 19 || Math.abs(z) < 19) return false;
  if (Math.abs(Math.abs(x) - 110) < 14 || Math.abs(z + 96.5) < 8 || Math.abs(z - 102.5) < 7) return false;
  if (Math.abs(Math.abs(x) - 235.5) < 8 || Math.abs(Math.abs(z) - 235.5) < 8) return false;
  // Pizzeria
  if (x > -76 && x < -36 && z > -82 && z < -46) return false;
  // Diner
  if (x > 38 && x < 78 && z > -84 && z < -48) return false;
  // Bank
  if (x > 12 && x < 36 && z > 52 && z < 76) return false;
  // Hotel Lobby, Courtyard & 33-Story Tower
  if (x > 135 && x < 190 && z > 39 && z < 99) return false;
  if (x > 142 && x < 182 && z > 12 && z < 44) return false;
  // Houses & Shops
  if (x > 144 && x < 182 && z > -84 && z < -48) return false;
  if (x > -182 && x < -142 && z > 48 && z < 86) return false;
  if (x > 38 && x < 76 && z > 52 && z < 86) return false;
  // Lake water core
  if (x > -215 && x < -118 && z > 138 && z < 235) return false;
  // Micro-landmarks
  if (Math.hypot(x - SKATE_PARK_POS.x, z - SKATE_PARK_POS.z) < 16) return false;
  if (Math.hypot(x - DRIVE_IN_POS.x, z - DRIVE_IN_POS.z) < 16) return false;
  if (Math.hypot(x - OBSERVATORY_POS.x, z - OBSERVATORY_POS.z) < 16) return false;
  return true;
}

// Deterministic pseudo-random generator for reproducible 600+ town props
function seeded(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// 50 Collectible Golden Faz-Tokens placed across reachable landmarks & parks
export const MILLENNIUM_TOKENS: MillenniumTokenDef[] = Array.from({ length: 50 }, (_, idx) => {
  const presets: [number, number, number, string][] = [
    [SKATE_PARK_POS.x, 1.4, SKATE_PARK_POS.z, 'Skate Bowl Center Token'],
    [SKATE_PARK_POS.x + 8, 2.2, SKATE_PARK_POS.z - 5, 'Skate Ramp Crest Token'],
    [LIGHTHOUSE_POS.x, 1.4, LIGHTHOUSE_POS.z - 8, 'Pier Entrance Token'],
    [LIGHTHOUSE_POS.x, 1.4, LIGHTHOUSE_POS.z + 4, 'Lighthouse Deck Token'],
    [DRIVE_IN_POS.x, 1.4, DRIVE_IN_POS.z + 6, 'Drive-In Front Row Token'],
    [OBSERVATORY_POS.x, 1.4, OBSERVATORY_POS.z - 8, 'Observatory Plaza Token'],
    [OBSERVATORY_POS.x + 7, 1.4, OBSERVATORY_POS.z + 4, 'Telescope Pad Token'],
    [24, 1.3, 56, 'Faz-Bank Steps Token'],
    [-56, 1.3, -46, 'Pizzeria Marquee Token'],
    [58, 1.3, -52, "Joe's Diner Patio Token"],
  ];
  if (idx < presets.length) {
    const [x, y, z, label] = presets[idx];
    return { id: `tok_${idx + 1}`, label, x, y, z, rewardCash: 15 };
  }
  const angle = (idx / 50) * Math.PI * 2 * 3;
  const radius = 28 + ((idx * 17) % 145);
  let x = Math.cos(angle) * radius;
  let z = Math.sin(angle) * radius;
  if (!isClearTownSpot(x, z)) {
    x = (idx % 2 === 0 ? 1 : -1) * (32 + (idx % 6) * 14);
    z = (idx % 3 === 0 ? 1 : -1) * (28 + (idx % 5) * 15);
  }
  return {
    id: `tok_${idx + 1}`,
    label: `Golden Faz-Token #${idx + 1}`,
    x: Number(x.toFixed(1)),
    y: 1.35,
    z: Number(z.toFixed(1)),
    rewardCash: idx % 5 === 0 ? 25 : 15,
  };
});

// 35 Interactive 3D Supply Crates, Terminals & Lore Radios
export const MILLENNIUM_CRATES: MillenniumCrateDef[] = Array.from({ length: 35 }, (_, idx) => {
  const kinds: ('crate' | 'terminal' | 'radio')[] = ['crate', 'terminal', 'radio'];
  const kind = kinds[idx % 3];
  const titles = {
    crate: 'Faz-Supply Drop',
    terminal: 'Security Terminal',
    radio: 'Frequency Relay Radio',
  };
  const angle = (idx / 35) * Math.PI * 2 * 2.2 + 0.4;
  const dist = 24 + ((idx * 23) % 132);
  let x = Math.cos(angle) * dist;
  let z = Math.sin(angle) * dist;
  if (!isClearTownSpot(x, z)) {
    x = (idx % 2 === 0 ? 1 : -1) * (42 + (idx % 5) * 12);
    z = (idx % 3 === 0 ? -1 : 1) * (34 + (idx % 4) * 16);
  }
  return {
    id: `crate_${idx + 1}`,
    label: `${titles[kind]} #${idx + 1}`,
    x: Number(x.toFixed(1)),
    y: 0,
    z: Number(z.toFixed(1)),
    kind,
  };
});

function makeDriveInTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.5, '#1e1b4b');
    g.addColorStop(1, '#31102f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARLIGHT DRIVE-IN', 256, 98);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NOW SHOWING: NIGHTSHIFT HORIZON', 256, 148);
    ctx.fillStyle = '#f472b6';
    ctx.fillText('MILLENNIUM 1,000+ EDITION', 256, 186);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMillenniumWorld3D(
  scene: THREE.Scene,
  maxAniso: number
): MillenniumWorldHandle {
  const root = new THREE.Group();
  root.name = 'millennium_world_3d';
  scene.add(root);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // =========================================================================
  // 1. 120 INSTANCED COMPOSITE PINE TREES (Trunk + Lower Canopy + Upper Canopy)
  // =========================================================================
  const treeCoords: [number, number, number][] = [];
  for (let i = 0; i < 400 && treeCoords.length < 120; i++) {
    const x = (seeded(i * 3 + 1) - 0.5) * 420;
    const z = (seeded(i * 3 + 2) - 0.5) * 420;
    if (!isClearTownSpot(x, z)) continue;
    treeCoords.push([x, z, 0.82 + seeded(i * 3 + 3) * 0.55]);
  }
  const trunkMat = trackM(new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.9 }));
  const pineMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.78 }));
  const trunkInst = new THREE.InstancedMesh(trackG(new THREE.CylinderGeometry(0.24, 0.36, 2.6, 7)), trunkMat, treeCoords.length);
  const cone1Inst = new THREE.InstancedMesh(trackG(new THREE.ConeGeometry(1.75, 3.2, 7)), pineMat, treeCoords.length);
  const cone2Inst = new THREE.InstancedMesh(trackG(new THREE.ConeGeometry(1.22, 2.6, 7)), pineMat, treeCoords.length);
  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 1.3 * sc, tz);
    dummy.rotation.set(0, seeded(idx) * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 3.3 * sc, tz);
    dummy.updateMatrix();
    cone1Inst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 4.9 * sc, tz);
    dummy.updateMatrix();
    cone2Inst.setMatrixAt(idx, dummy.matrix);

    colorTmp.setHSL(0.36 + (seeded(idx + 9) - 0.5) * 0.05, 0.45, 0.22 + seeded(idx + 14) * 0.08);
    cone1Inst.setColorAt(idx, colorTmp);
    cone2Inst.setColorAt(idx, colorTmp);
  });
  [trunkInst, cone1Inst, cone2Inst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    root.add(m);
  });

  // =========================================================================
  // 2. 80 INSTANCED STREETLAMPS ALONG TOWN AVENUES
  // =========================================================================
  const lampPositions: [number, number, number][] = [];
  for (let i = -200; i <= 200; i += 22) {
    if (Math.abs(i) < 22) continue;
    lampPositions.push([15.5, i, 0]);
    lampPositions.push([-15.5, i, Math.PI]);
    if (lampPositions.length < 78) {
      lampPositions.push([i, 15.5, Math.PI / 2]);
      lampPositions.push([i, -15.5, -Math.PI / 2]);
    }
  }
  const lampCount = Math.min(80, lampPositions.length);
  const poleMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.35 }));
  const bulbMat = trackM(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const poleInst = new THREE.InstancedMesh(trackG(new THREE.CylinderGeometry(0.11, 0.16, 5.4, 8)), poleMat, lampCount);
  const bulbInst = new THREE.InstancedMesh(trackG(new THREE.BoxGeometry(0.45, 0.22, 0.45)), bulbMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const [lx, lz, rot] = lampPositions[i];
    dummy.position.set(lx, 2.7, lz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + Math.cos(rot) * 0.45, 5.35, lz - Math.sin(rot) * 0.45);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(i % 4 === 0 ? 0x38bdf8 : 0xfde047);
    bulbInst.setColorAt(i, colorTmp);
  }
  [poleInst, bulbInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    root.add(m);
  });

  // =========================================================================
  // 3. 90 URBAN STREETSCAPE PROPS (30 Cones, 30 Benches, 30 Neon Hydrants)
  // =========================================================================
  const coneInst = new THREE.InstancedMesh(
    trackG(new THREE.ConeGeometry(0.24, 0.65, 8)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })),
    30
  );
  const benchInst = new THREE.InstancedMesh(
    trackG(new THREE.BoxGeometry(1.9, 0.55, 0.65)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })),
    30
  );
  const bollardInst = new THREE.InstancedMesh(
    trackG(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 8)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, metalness: 0.35 })),
    30
  );
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const d1 = 22 + (i % 6) * 18;
    dummy.position.set(Math.cos(a) * d1, 0.325, Math.sin(a) * d1);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coneInst.setMatrixAt(i, dummy.matrix);

    const bx = i % 2 === 0 ? 17.5 : -17.5;
    const bz = -150 + i * 10.5;
    dummy.position.set(bx, 0.28, Math.abs(bz) < 19 ? bz + 26 : bz);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    benchInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(-17.2 + (i % 2) * 34.4, 0.425, -140 + i * 9.8);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  }
  [coneInst, benchInst, bollardInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    root.add(m);
  });

  // =========================================================================
  // 4. 180 ANIMATED FIREFLIES + 60 HOVERING SKY SECURITY DRONES
  // =========================================================================
  const fireflyCount = 180;
  const fireflyInst = new THREE.InstancedMesh(
    trackG(new THREE.SphereGeometry(0.08, 6, 6)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xfef08a })),
    fireflyCount
  );
  fireflyInst.frustumCulled = false;
  const fireflySeeds = Array.from({ length: fireflyCount }, (_, i) => ({
    cx: -165 + (seeded(i * 5 + 1) - 0.5) * 180,
    cz: 165 + (seeded(i * 5 + 2) - 0.5) * 180,
    cy: 1.0 + seeded(i * 5 + 3) * 4.2,
    rad: 2.0 + seeded(i * 5 + 4) * 6.5,
    spd: 0.7 + seeded(i * 5 + 5) * 1.4,
    phase: seeded(i * 7) * Math.PI * 2,
  }));
  root.add(fireflyInst);

  const droneCount = 60;
  const droneInst = new THREE.InstancedMesh(
    trackG(new THREE.OctahedronGeometry(0.45, 0)),
    trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
    droneCount
  );
  droneInst.frustumCulled = false;
  for (let i = 0; i < droneCount; i++) {
    colorTmp.setHex(i % 3 === 0 ? 0xf43f5e : i % 3 === 1 ? 0x38bdf8 : 0xa855f7);
    droneInst.setColorAt(i, colorTmp);
  }
  if (droneInst.instanceColor) droneInst.instanceColor.needsUpdate = true;
  root.add(droneInst);

  // =========================================================================
  // 5. 50 SPINNING GOLDEN FAZ-TOKENS + 35 INTERACTIVE CRATES / TERMINALS
  // =========================================================================
  const tokenGeo = trackG(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 16));
  tokenGeo.rotateX(Math.PI / 2);
  const tokenMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.18 })
  );
  const tokenMeshes = MILLENNIUM_TOKENS.map((def) => {
    const m = new THREE.Mesh(tokenGeo, tokenMat);
    m.position.set(def.x, def.y, def.z);
    root.add(m);
    return { def, mesh: m };
  });

  const crateBoxGeo = trackG(new THREE.BoxGeometry(0.95, 0.88, 0.95));
  const termGeo = trackG(new THREE.BoxGeometry(0.7, 1.55, 0.5));
  const radioGeo = trackG(new THREE.BoxGeometry(0.65, 0.48, 0.36));
  const crateMat = trackM(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55, metalness: 0.25 }));
  const termMat = trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.35 }));
  const radioMat = trackM(new THREE.MeshStandardMaterial({ color: 0x312e81, emissive: 0x9333ea, emissiveIntensity: 0.4, roughness: 0.4 }));
  const beaconMat = trackM(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const beaconGeo = trackG(new THREE.SphereGeometry(0.14, 8, 8));

  const crateEntries = MILLENNIUM_CRATES.map((def) => {
    const grp = new THREE.Group();
    grp.position.set(def.x, def.y, def.z);
    const body = new THREE.Mesh(
      def.kind === 'crate' ? crateBoxGeo : def.kind === 'terminal' ? termGeo : radioGeo,
      def.kind === 'crate' ? crateMat : def.kind === 'terminal' ? termMat : radioMat
    );
    body.position.y = def.kind === 'terminal' ? 0.78 : def.kind === 'crate' ? 0.44 : 0.24;
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = body.position.y * 2 + 0.35;
    grp.add(body, beacon);
    root.add(grp);
    return { def, grp, beacon };
  });

  // =========================================================================
  // 6. 4 NEW COMPOSITE 3D MICRO-LANDMARKS
  // =========================================================================
  const accentSteelMat = trackM(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));
  const neonPinkMat = trackM(new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  const neonCyanMat = trackM(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));

  // Landmark 1: Neon Skate & Stunt Park
  const skateGroup = new THREE.Group();
  skateGroup.position.set(SKATE_PARK_POS.x, 0, SKATE_PARK_POS.z);
  const skatePad = new THREE.Mesh(trackG(new THREE.BoxGeometry(22, 0.2, 22)), accentSteelMat);
  skatePad.position.y = 0.1;
  const ramp1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(6, 1.8, 7)), crateMat);
  ramp1.position.set(-6, 0.75, 0);
  ramp1.rotation.z = 0.28;
  const ramp2 = new THREE.Mesh(trackG(new THREE.BoxGeometry(6, 1.8, 7)), crateMat);
  ramp2.position.set(6, 0.75, 0);
  ramp2.rotation.z = -0.28;
  const grindRail = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.1, 0.1, 14, 10)), neonCyanMat);
  grindRail.rotation.x = Math.PI / 2;
  grindRail.position.set(0, 0.85, 0);
  const bouncePadSkate = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 16)), neonPinkMat);
  bouncePadSkate.position.set(0, 0.25, 6);
  skateGroup.add(skatePad, ramp1, ramp2, grindRail, bouncePadSkate);
  root.add(skateGroup);

  // Landmark 2: Whispering Lake Wooden Pier & Lighthouse
  const lhGroup = new THREE.Group();
  lhGroup.position.set(LIGHTHOUSE_POS.x, 0, LIGHTHOUSE_POS.z);
  const pierDeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.5, 0.35, 16)), trunkMat);
  pierDeck.position.set(0, 0.35, -3);
  const tower = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(1.2, 2.2, 16, 12)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }))
  );
  tower.position.set(0, 8, 5);
  const redBand = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(1.65, 1.85, 4, 12)),
    bollardInst.material as THREE.Material
  );
  redBand.position.set(0, 6.5, 5);
  const lanternBulb = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.9, 12, 12)), bulbMat);
  lanternBulb.position.set(0, 16.6, 5);
  const beaconBeam = new THREE.Mesh(
    trackG(new THREE.ConeGeometry(3.2, 18, 12, 1, true)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }))
  );
  beaconBeam.rotation.z = Math.PI / 2;
  beaconBeam.position.set(9, 16.6, 5);
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0, 16.6, 5);
  const beamRel = beaconBeam.clone();
  beamRel.position.set(9, 0, 0);
  lanternPivot.add(beamRel);
  lhGroup.add(pierDeck, tower, redBand, lanternBulb, lanternPivot);
  root.add(lhGroup);

  // Landmark 3: Starlight Drive-In Outdoor Theater
  const driveInGroup = new THREE.Group();
  driveInGroup.position.set(DRIVE_IN_POS.x, 0, DRIVE_IN_POS.z);
  const screenTex = makeDriveInTexture();
  screenTex.anisotropy = maxAniso;
  texs.push(screenTex);
  const scrFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(18, 10, 0.8)), accentSteelMat);
  scrFrame.position.set(0, 6.8, -6);
  const scrPlane = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(16.8, 8.6)),
    trackM(new THREE.MeshBasicMaterial({ map: screenTex, side: THREE.DoubleSide }))
  );
  scrPlane.position.set(0, 6.8, -5.5);
  const postL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.8, 12, 0.8)), accentSteelMat);
  postL.position.set(-8.6, 6, -6);
  const postR = postL.clone();
  postR.position.x = 8.6;
  driveInGroup.add(scrFrame, scrPlane, postL, postR);
  root.add(driveInGroup);

  // Landmark 4: Faz-Space Observatory & Super Bounce Pad
  const obsGroup = new THREE.Group();
  obsGroup.position.set(OBSERVATORY_POS.x, 0, OBSERVATORY_POS.z);
  const obsBase = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(5.5, 6.2, 5.5, 16)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.2 }))
  );
  obsBase.position.y = 2.75;
  const obsDome = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(5.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    accentSteelMat
  );
  obsDome.position.y = 5.4;
  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 8.2, 0);
  const dish = new THREE.Mesh(trackG(new THREE.ConeGeometry(2.6, 1.4, 14, 1, true)), neonCyanMat);
  dish.rotation.x = Math.PI * 0.7;
  dishPivot.add(dish);
  const bouncePadObs = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.7, 2.0, 0.35, 16)), neonCyanMat);
  bouncePadObs.position.set(0, 0.2, -9);
  obsGroup.add(obsBase, obsDome, dishPivot, bouncePadObs);
  root.add(obsGroup);

  const update: MillenniumWorldHandle['update'] = ({
    time,
    px,
    py,
    pz,
    collectedTokenIds,
    openedCrateIds,
  }) => {
    // Animate fireflies
    for (let i = 0; i < fireflyCount; i++) {
      const f = fireflySeeds[i];
      dummy.position.set(
        f.cx + Math.cos(time * f.spd + f.phase) * f.rad,
        f.cy + Math.sin(time * (f.spd * 1.3) + f.phase) * 0.9,
        f.cz + Math.sin(time * f.spd + f.phase) * f.rad
      );
      const s = 0.7 + 0.45 * Math.sin(time * 5 + f.phase);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fireflyInst.setMatrixAt(i, dummy.matrix);
    }
    fireflyInst.instanceMatrix.needsUpdate = true;

    // Animate sky security drones
    for (let i = 0; i < droneCount; i++) {
      const laneR = 45 + (i % 6) * 28;
      const spd = 0.14 + (i % 5) * 0.04;
      const ang = time * spd + i * 0.55;
      dummy.position.set(
        Math.cos(ang) * laneR,
        18 + (i % 4) * 6 + Math.sin(time * 2 + i) * 1.1,
        Math.sin(ang) * laneR
      );
      dummy.rotation.set(0, -ang, time * 1.6);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      droneInst.setMatrixAt(i, dummy.matrix);
    }
    droneInst.instanceMatrix.needsUpdate = true;

    // Rotate lighthouse beacon & observatory dish
    lanternPivot.rotation.y = time * 1.15;
    dishPivot.rotation.y = Math.sin(time * 0.4) * 0.85;

    // Check token pickups & spin
    let newlyCollectedToken: MillenniumTokenDef | null = null;
    for (const tm of tokenMeshes) {
      const collected = collectedTokenIds.includes(tm.def.id);
      tm.mesh.visible = !collected;
      if (collected) continue;
      tm.mesh.rotation.y = time * 2.6;
      tm.mesh.position.y = tm.def.y + Math.sin(time * 3 + tm.def.x) * 0.16;
      if (
        !newlyCollectedToken &&
        Math.abs(py - (tm.def.y - 1.2)) < 2.2 &&
        Math.hypot(px - tm.def.x, pz - tm.def.z) < 1.85
      ) {
        newlyCollectedToken = tm.def;
      }
    }

    // Check nearest interactive crate/terminal
    let nearestAction: MillenniumAction | null = null;
    let bestD = 3.1;
    for (const ce of crateEntries) {
      const opened = openedCrateIds.includes(ce.def.id);
      ce.beacon.visible = !opened;
      if (opened) continue;
      ce.beacon.position.y = (ce.def.kind === 'terminal' ? 1.85 : 1.2) + Math.sin(time * 4 + ce.def.x) * 0.1;
      const d = Math.hypot(px - ce.def.x, pz - ce.def.z);
      if (Math.abs(py - ce.def.y) < 2.2 && d < bestD) {
        bestD = d;
        nearestAction = {
          id: `crate_${ce.def.id}`,
          label: `Open ${ce.def.label} (E)`,
          crate: ce.def,
        };
      }
    }

    // Skate Park / Observatory Neon Bounce Pads!
    let bounceBoostY = 0;
    const dSkateBounce = Math.hypot(px - SKATE_PARK_POS.x, pz - (SKATE_PARK_POS.z + 6));
    const dObsBounce = Math.hypot(px - OBSERVATORY_POS.x, pz - (OBSERVATORY_POS.z - 9));
    if ((dSkateBounce < 1.9 || dObsBounce < 2.1) && py < 1.2) {
      bounceBoostY = dObsBounce < 2.1 ? 22 : 16;
    }

    return { newlyCollectedToken, nearestAction, bounceBoostY };
  };

  const dispose = () => {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return {
    update,
    getTokenPositions: () => MILLENNIUM_TOKENS,
    dispose,
  };
}
