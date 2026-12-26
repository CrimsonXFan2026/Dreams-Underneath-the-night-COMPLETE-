import * as THREE from 'three';
import { WallBox, resolveCircleCollisions as baseResolveCircleCollisions } from './freeRoam3D';

export type { WallBox };

export interface FreedomWorld {
  group: THREE.Group;
  colliders: WallBox[];
  carGroup: THREE.Group;
  carWheels: THREE.Mesh[];
  headlightLeft: THREE.SpotLight;
  headlightRight: THREE.SpotLight;
  headlightTargetL: THREE.Object3D;
  headlightTargetR: THREE.Object3D;
  tailLightMat: THREE.MeshBasicMaterial;
  texturesToDispose: THREE.Texture[];
  geometriesToDispose: THREE.BufferGeometry[];
  materialsToDispose: THREE.Material[];
}

export const FREEDOM_BOUNDS = { minX: -290, maxX: 290, minZ: -290, maxZ: 290 };

export function resolveCircleCollisions(
  nx: number,
  nz: number,
  radius: number,
  colliders: WallBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } = FREEDOM_BOUNDS
): { x: number; z: number; hit: boolean } {
  return baseResolveCircleCollisions(nx, nz, radius, colliders, bounds);
}

export const FREEDOM_SPAWN = { x: 42, z: 36, yaw: Math.PI * 0.25 };
export const CAR_SPAWN = { x: 35, z: 36, yaw: Math.PI * 0.5 };

// Interactable spots are INSIDE the buildings — players must walk through the open doors!
export const WORK_SPOT = { x: -56, z: -72.5, label: "Clock In · Work Freddy's Pizzeria" };
export const EAT_SPOT = { x: 58, z: -71.5, label: "Order Meal · Joe's 24/7 Diner Counter" };
export const SLEEP_SPOT = { x: 56, z: 72.5, label: 'Sleep in Bed · Guard Apartment' };
export const SHOP_SPOT = { x: 162, z: -67.5, label: 'Nightshift Gear Shop (Inside Faz-Gear Supply)' };
export const MART_SPOT = { x: -58, z: 68.5, label: 'Buy Food & Snacks · Midnight Mart' };
export const HOUSE_SPOT = { x: -162, z: 65.5, label: 'Dream House Estate · Buy / Rest' };
export const HOTEL_SPOT = { x: 162, z: 66.5, label: 'Fazbear Grand Hotel · Room / Buy Hotel' };
export const TRUCK_FOOD_SPOT = { x: -175, z: -66.5, label: 'Route 87 Cafe · Food & Coffee' };
export const CABIN_SLEEP_SPOT = { x: -162, z: 146.5, label: 'Whispering Lake Cabin · Rest' };

export interface MapMarker {
  id: string;
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  color: string;
}

export const WORLD_MAP_MARKERS: MapMarker[] = [
  { id: 'work', label: "Freddy's Pizzeria (Work)", shortLabel: 'WORK', x: -56, z: -64, color: '#f59e0b' },
  { id: 'eat', label: "Joe's 24/7 Diner (Food)", shortLabel: 'DINER', x: 58, z: -62, color: '#38bdf8' },
  { id: 'sleep', label: 'Guard Apt (Sleep)', shortLabel: 'APT', x: 56, z: 64, color: '#34d399' },
  { id: 'mart', label: 'Midnight Mart (Food)', shortLabel: 'MART', x: -58, z: 64, color: '#c084fc' },
  { id: 'park', label: 'Central Plaza', shortLabel: 'PLAZA', x: 0, z: 0, color: '#cbd5e1' },
  { id: 'shop', label: 'Faz-Gear Shop (2D+3D)', shortLabel: 'SHOP', x: 162, z: -56, color: '#10b981' },
  { id: 'hotel', label: 'Fazbear Grand Hotel', shortLabel: 'HOTEL', x: 162, z: 58, color: '#fbbf24' },
  { id: 'house', label: 'Dream House Estate', shortLabel: 'HOUSE', x: -162, z: 58, color: '#a78bfa' },
  { id: 'truckstop', label: 'Route 87 Stop (Food)', shortLabel: 'TRUCK', x: -175, z: -62, color: '#fb7185' },
  { id: 'lake', label: 'Whispering Lake & Cabin', shortLabel: 'CABIN', x: -162, z: 144, color: '#60a5fa' },
  { id: 'tower', label: 'East Radio Overlook', shortLabel: 'TOWER', x: 175, z: 170, color: '#f87171' },
];

export const WORLD_ROAD_SEGMENTS: { x: number; z: number; w: number; h: number }[] = [
  { x: -290, z: -7, w: 580, h: 14 }, // Main E-W Blvd extending to map edge
  { x: -7, z: -290, w: 14, h: 580 }, // Main N-S Ave extending to map edge
  { x: -290, z: -102, w: 580, h: 11 }, // North Loop Highway
  { x: -290, z: 91, w: 580, h: 11 },   // South Loop Highway
  { x: -102, z: -290, w: 11, h: 580 }, // West Loop Highway
  { x: 91, z: -290, w: 11, h: 580 },   // East Loop Highway
  { x: -290, z: -200, w: 580, h: 11 }, // Outer North Frontier Ring
  { x: -290, z: 190, w: 580, h: 11 },  // Outer South Frontier Ring
  { x: -200, z: -290, w: 11, h: 580 }, // Outer West Frontier Ring
  { x: 190, z: -290, w: 11, h: 580 },  // Outer East Frontier Ring
];

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  textColor: string,
  subColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.textAlign = 'center';
  ctx.fillStyle = textColor;
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(title, 256, 86);
  ctx.fillStyle = subColor;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(subtitle, 256, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeAsphaltPbr(maxAniso: number) {
  const rand = seededRand(8701);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bctx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = 512;
  r.height = 512;
  const rctx = r.getContext('2d')!;

  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const sz = 1 + rand() * 2.4;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, y, sz, sz);
    const bv = bright ? 165 : 92;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, sz, sz);
  }
  // Damp tire specular streaks
  for (let i = 0; i < 16; i++) {
    rctx.fillStyle = 'rgba(72,72,72,0.45)';
    rctx.fillRect(rand() * 512, 0, 12 + rand() * 28, 512);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(24, 24);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(24, 24);
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(24, 24);
  roughnessMap.anisotropy = maxAniso;

  return { map, bumpMap, roughnessMap };
}

function makeBrickPbr(baseHex: string, mortarHex: string, maxAniso: number, repX = 4, repY = 2) {
  const rand = seededRand(4419);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#363636';
  bctx.fillRect(0, 0, 256, 256);

  const bw = 64;
  const bh = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (bw / 2);
    for (let col = -1; col < 5; col++) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(col * bw + offset + 3, row * bh + 3, bw - 6, bh - 6);
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.2})`;
      ctx.fillRect(col * bw + offset + 3, row * bh + 3, bw - 6, bh - 6);

      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(col * bw + offset + 3, row * bh + 3, bw - 6, bh - 6);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function makeCheckTileTex(darkHex: string, lightHex: string, maxAniso: number, rep = 6) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sz = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? darkHex : lightHex;
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x * sz + 1, y * sz + 1, sz - 2, sz - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rep, rep);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWoodFloorTex(maxAniso: number) {
  const rand = seededRand(9021);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4a301e';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    ctx.fillStyle = `rgba(0,0,0,${rand() * 0.16})`;
    ctx.fillRect(0, row * 32, 256, 30);
    ctx.fillStyle = '#24140a';
    ctx.fillRect(0, row * 32 + 30, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildCarMesh(
  paintHex: number,
  isSoftwareGl: boolean,
  withHeadlights: boolean
): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightLeft: THREE.SpotLight | null;
  headlightRight: THREE.SpotLight | null;
  headlightTargetL: THREE.Object3D | null;
  headlightTargetR: THREE.Object3D | null;
  tailLightMat: THREE.MeshBasicMaterial;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
} {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const g = <T extends THREE.BufferGeometry>(x: T) => {
    geos.push(x);
    return x;
  };
  const m = <T extends THREE.Material>(x: T) => {
    mats.push(x);
    return x;
  };

  const carGroup = new THREE.Group();
  const paintMat = m(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.25, metalness: 0.65 })
      : new THREE.MeshPhysicalMaterial({
          color: paintHex,
          roughness: 0.18,
          metalness: 0.55,
          clearcoat: 0.95,
          clearcoatRoughness: 0.12,
        })
  );
  const trimMat = m(new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.65, metalness: 0.35 }));
  const glassMat = m(
    new THREE.MeshPhysicalMaterial({
      color: 0x09121e,
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
    })
  );
  const tireMat = m(new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.88 }));
  const rimMat = m(new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.88, roughness: 0.2 }));

  const body = new THREE.Mesh(g(new THREE.BoxGeometry(2.15, 0.72, 4.5)), paintMat);
  body.position.set(0, 0.64, 0);
  body.castShadow = !isSoftwareGl;
  carGroup.add(body);

  const bumperF = new THREE.Mesh(g(new THREE.BoxGeometry(2.18, 0.26, 0.24)), trimMat);
  bumperF.position.set(0, 0.36, -2.26);
  carGroup.add(bumperF);

  const bumperR = new THREE.Mesh(g(new THREE.BoxGeometry(2.18, 0.26, 0.24)), trimMat);
  bumperR.position.set(0, 0.36, 2.26);
  carGroup.add(bumperR);

  const cabin = new THREE.Mesh(g(new THREE.BoxGeometry(1.82, 0.64, 2.35)), paintMat);
  cabin.position.set(0, 1.28, 0.22);
  cabin.castShadow = !isSoftwareGl;
  carGroup.add(cabin);

  const glassBand = new THREE.Mesh(g(new THREE.BoxGeometry(1.86, 0.48, 2.4)), glassMat);
  glassBand.position.set(0, 1.26, 0.22);
  carGroup.add(glassBand);

  const headLensMat = m(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  const lensGeo = g(new THREE.BoxGeometry(0.46, 0.2, 0.08));
  const lensL = new THREE.Mesh(lensGeo, headLensMat);
  lensL.position.set(-0.7, 0.7, -2.27);
  carGroup.add(lensL);
  const lensR = new THREE.Mesh(lensGeo, headLensMat);
  lensR.position.set(0.7, 0.7, -2.27);
  carGroup.add(lensR);

  const tailLightMat = m(new THREE.MeshBasicMaterial({ color: 0x991b1b }));
  const tailL = new THREE.Mesh(lensGeo, tailLightMat);
  tailL.position.set(-0.7, 0.74, 2.27);
  carGroup.add(tailL);
  const tailR = new THREE.Mesh(lensGeo, tailLightMat);
  tailR.position.set(0.7, 0.74, 2.27);
  carGroup.add(tailR);

  const wheelGeo = g(new THREE.CylinderGeometry(0.39, 0.39, 0.3, 18));
  const rimGeo = g(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12));
  const wheels: THREE.Mesh[] = [];
  const wheelCoords: [number, number][] = [
    [-1.02, -1.4],
    [1.02, -1.4],
    [-1.02, 1.4],
    [1.02, 1.4],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.39, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    w.add(rim);
    carGroup.add(w);
    wheels.push(w);
  });

  let headlightLeft: THREE.SpotLight | null = null;
  let headlightRight: THREE.SpotLight | null = null;
  let headlightTargetL: THREE.Object3D | null = null;
  let headlightTargetR: THREE.Object3D | null = null;

  if (withHeadlights) {
    headlightLeft = new THREE.SpotLight(0xfffbeb, 68, 52, Math.PI / 4.6, 0.55, 1.25);
    headlightLeft.position.set(-0.7, 0.76, -2.25);
    headlightTargetL = new THREE.Object3D();
    headlightTargetL.position.set(-1.1, 0.12, -24);
    carGroup.add(headlightTargetL);
    headlightLeft.target = headlightTargetL;
    carGroup.add(headlightLeft);

    headlightRight = new THREE.SpotLight(0xfffbeb, 68, 52, Math.PI / 4.6, 0.55, 1.25);
    headlightRight.position.set(0.7, 0.76, -2.25);
    headlightTargetR = new THREE.Object3D();
    headlightTargetR.position.set(1.1, 0.12, -24);
    carGroup.add(headlightTargetR);
    headlightRight.target = headlightTargetR;
    carGroup.add(headlightRight);
  }

  return {
    group: carGroup,
    wheels,
    headlightLeft,
    headlightRight,
    headlightTargetL,
    headlightTargetR,
    tailLightMat,
    geos,
    mats,
  };
}

export function buildFreedomWorld(maxAniso: number, isSoftwareGl: boolean): FreedomWorld {
  const group = new THREE.Group();
  const colliders: WallBox[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texturesToDispose.push(t);
    return t;
  };

  // Atmospheric Night Lighting + Moon + Starfield
  const hemi = new THREE.HemisphereLight(0x415685, 0x0b0d12, 0.85);
  group.add(hemi);

  const moon = new THREE.DirectionalLight(0xa5b4fc, 0.92);
  moon.position.set(55, 76, -48);
  if (!isSoftwareGl) {
    moon.castShadow = true;
    moon.shadow.mapSize.set(1536, 1536);
    moon.shadow.camera.near = 10;
    moon.shadow.camera.far = 360;
    moon.shadow.camera.left = -200;
    moon.shadow.camera.right = 200;
    moon.shadow.camera.top = 200;
    moon.shadow.camera.bottom = -200;
    moon.shadow.bias = -0.0005;
  }
  group.add(moon);

  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(7.2, 22, 22)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xe0e7ff, fog: false }))
  );
  moonMesh.position.set(110, 115, -210);
  group.add(moonMesh);

  // Subtle star dome points
  const starPositions: number[] = [];
  const starRand = seededRand(1987);
  for (let i = 0; i < 520; i++) {
    const theta = starRand() * Math.PI * 2;
    const phi = starRand() * Math.PI * 0.42;
    const rad = 340;
    starPositions.push(
      Math.cos(theta) * Math.cos(phi) * rad,
      Math.sin(phi) * rad + 26,
      Math.sin(theta) * Math.cos(phi) * rad
    );
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    trackMat(new THREE.PointsMaterial({ color: 0xcbd5e1, size: 1.15, fog: false }))
  );
  group.add(stars);

  // Ground Grass Terrain (Expansive 580m x 580m Frontier beyond town)
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d1710, roughness: 0.96, metalness: 0.02 })
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(580, 580)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Hyper-Realistic Asphalt Roads & Boulevards
  const roadPbr = makeAsphaltPbr(maxAniso);
  trackTex(roadPbr.map);
  trackTex(roadPbr.bumpMap);
  trackTex(roadPbr.roughnessMap);

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      bumpMap: roadPbr.bumpMap,
      bumpScale: 0.03,
      roughnessMap: roadPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.1,
    })
  );

  // Main Cross Boulevards + Outer Loop Roads
  const addRoad = (cx: number, cz: number, sx: number, sz: number, yOff = 0.02) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, 0.04, sz)), roadMat);
    m.position.set(cx, yOff, cz);
    m.receiveShadow = true;
    group.add(m);
  };
  addRoad(0, 0, 580, 14, 0.02);      // Main E-W Blvd extending to map edge
  addRoad(0, 0, 14, 580, 0.022);     // Main N-S Ave extending to map edge
  addRoad(0, -96.5, 580, 11, 0.021); // North Inner Highway
  addRoad(0, 96.5, 580, 11, 0.021);  // South Inner Highway
  addRoad(-96.5, 0, 11, 580, 0.023); // West Inner Highway
  addRoad(96.5, 0, 11, 580, 0.023);  // East Inner Highway
  addRoad(0, -195.5, 580, 11, 0.021); // Outer Frontier North Ring
  addRoad(0, 195.5, 580, 11, 0.021);  // Outer Frontier South Ring
  addRoad(-195.5, 0, 11, 580, 0.023); // Outer Frontier West Ring
  addRoad(195.5, 0, 11, 580, 0.023);  // Outer Frontier East Ring

  // Road Lines (Yellow centerlines + crosswalks)
  const yellowStripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const whiteStripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  const dashEW = trackGeo(new THREE.BoxGeometry(3.0, 0.02, 0.24));
  const dashNS = trackGeo(new THREE.BoxGeometry(0.24, 0.02, 3.0));

  for (let d = -278; d <= 278; d += 9) {
    if (
      Math.abs(d) > 8 &&
      Math.abs(Math.abs(d) - 96.5) > 7 &&
      Math.abs(Math.abs(d) - 195.5) > 7
    ) {
      const m1 = new THREE.Mesh(dashEW, yellowStripeMat);
      m1.position.set(d, 0.048, 0);
      group.add(m1);
      const m2 = new THREE.Mesh(dashNS, yellowStripeMat);
      m2.position.set(0, 0.048, d);
      group.add(m2);
    }
    if (Math.abs(d) > 8) {
      const outerN = new THREE.Mesh(dashEW, yellowStripeMat);
      outerN.position.set(d, 0.048, -96.5);
      group.add(outerN);
      const outerS = new THREE.Mesh(dashEW, yellowStripeMat);
      outerS.position.set(d, 0.048, 96.5);
      group.add(outerS);
      const outerW = new THREE.Mesh(dashNS, yellowStripeMat);
      outerW.position.set(-96.5, 0.048, d);
      group.add(outerW);
      const outerE = new THREE.Mesh(dashNS, yellowStripeMat);
      outerE.position.set(96.5, 0.048, d);
      group.add(outerE);

      const farN = new THREE.Mesh(dashEW, yellowStripeMat);
      farN.position.set(d, 0.048, -195.5);
      group.add(farN);
      const farS = new THREE.Mesh(dashEW, yellowStripeMat);
      farS.position.set(d, 0.048, 195.5);
      group.add(farS);
      const farW = new THREE.Mesh(dashNS, yellowStripeMat);
      farW.position.set(-195.5, 0.048, d);
      group.add(farW);
      const farE = new THREE.Mesh(dashNS, yellowStripeMat);
      farE.position.set(195.5, 0.048, d);
      group.add(farE);
    }
  }

  // Zebra crosswalk bars at central intersection
  const crossGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.02, 3.2));
  for (let k = -5; k <= 5; k += 1.6) {
    const c1 = new THREE.Mesh(crossGeo, whiteStripeMat);
    c1.position.set(k, 0.049, -9.2);
    group.add(c1);
    const c2 = new THREE.Mesh(crossGeo, whiteStripeMat);
    c2.position.set(k, 0.049, 9.2);
    group.add(c2);
  }

  // Concrete Parking Pads & Sidewalks
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.88, metalness: 0.05 })
  );
  const addPad = (cx: number, cz: number, sx: number, sz: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, 0.05, sz)), mat);
    mesh.position.set(cx, 0.02, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addPad(-56, -34, 42, 30, roadMat);  // Pizzeria parking lot
  addPad(58, -34, 34, 28, roadMat);   // Diner parking lot
  addPad(46, 38, 28, 24, concreteMat); // Home driveway & front yard
  addPad(-58, 36, 34, 26, roadMat);   // Midnight Mart forecourt

  // Painted parking stalls at Freddy's Pizzeria
  const stallGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.02, 5.2));
  for (let sx = -72; sx <= -40; sx += 4.2) {
    const st = new THREE.Mesh(stallGeo, whiteStripeMat);
    st.position.set(sx, 0.05, -24);
    group.add(st);
  }

  // Helper to place solid wall boxes
  const addWallBox = (
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    baseY = 0
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), mat);
    mesh.position.set(cx, baseY + sy / 2, cz);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (baseY < 2.2) {
      colliders.push({
        minX: cx - sx / 2,
        maxX: cx + sx / 2,
        minZ: cz - sz / 2,
        maxZ: cz + sz / 2,
      });
    }
    return mesh;
  };

  // Perimeter Frontier Guardrails at the outer edge of the 580m x 580m map (-290..290)
  const guardRailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f434a, roughness: 0.5, metalness: 0.65 }));
  const mapSpan = FREEDOM_BOUNDS.maxX - FREEDOM_BOUNDS.minX + 4;
  addWallBox(0, FREEDOM_BOUNDS.minZ - 1, mapSpan, 1.5, 2, guardRailMat);
  addWallBox(0, FREEDOM_BOUNDS.maxZ + 1, mapSpan, 1.5, 2, guardRailMat);
  addWallBox(FREEDOM_BOUNDS.minX - 1, 0, 2, 1.5, mapSpan, guardRailMat);
  addWallBox(FREEDOM_BOUNDS.maxX + 1, 0, 2, 1.5, mapSpan, guardRailMat);

  // =========================================================================
  // 1. ENTERABLE FREDDY'S PIZZERIA (NW District: x -72..-40, z -79..-49)
  //    Open 5m Front Entrance at x = -56, z = -49 -> Walk inside to WORK_SPOT!
  // =========================================================================
  const pizzBrick = makeBrickPbr('#592522', '#211111', maxAniso, 4, 2);
  trackTex(pizzBrick.map);
  trackTex(pizzBrick.bumpMap);
  const pizzWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: pizzBrick.map,
      bumpMap: pizzBrick.bumpMap,
      bumpScale: 0.05,
      roughness: 0.84,
      metalness: 0.05,
    })
  );
  const roofDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x131317, roughness: 0.8 }));
  const pizzFloorTex = trackTex(makeCheckTileTex('#16161a', '#cfc9be', maxAniso, 7));
  const pizzFloorMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({ map: pizzFloorTex, roughness: 0.65, metalness: 0.12 })
      : new THREE.MeshPhysicalMaterial({
          map: pizzFloorTex,
          roughness: 0.42,
          metalness: 0.15,
          clearcoat: 0.7,
        })
  );

  // Interior floor & roof
  const pizzFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(31.5, 29.5)), pizzFloorMat);
  pizzFloor.rotation.x = -Math.PI / 2;
  pizzFloor.position.set(-56, 0.04, -64);
  pizzFloor.receiveShadow = true;
  group.add(pizzFloor);

  const pizzRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(33, 0.7, 31)), roofDarkMat);
  pizzRoof.position.set(-56, 6.2, -64);
  group.add(pizzRoof);

  // 4 Outer walls with wide front doorway gap at (-58.6 .. -53.4) on South wall (z = -49)
  addWallBox(-56, -78.8, 32, 6.0, 0.8, pizzWallMat); // Back North
  addWallBox(-71.8, -64, 0.8, 6.0, 30, pizzWallMat); // West
  addWallBox(-40.2, -64, 0.8, 6.0, 30, pizzWallMat); // East
  addWallBox(-65.3, -49.2, 13.4, 6.0, 0.8, pizzWallMat); // Front Left
  addWallBox(-46.7, -49.2, 13.4, 6.0, 0.8, pizzWallMat); // Front Right
  addWallBox(-56, -49.2, 5.4, 2.2, 0.8, pizzWallMat, 3.8); // Doorway lintel above head!

  const pizzSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(14, 3.6)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture("FREDDY'S PIZZERIA", 'ENTER TO CLOCK IN', '#180807', '#f59e0b', '#fde68a', '#fbbf24')
        ),
      })
    )
  );
  pizzSign.position.set(-56, 4.9, -48.68);
  group.add(pizzSign);

  // Interior Pizzeria Props: Show stage, Security Desk (WORK_SPOT), Arcade cabinets, Dining tables
  const woodTex = trackTex(makeWoodFloorTex(maxAniso));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 }));
  const stageDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 0.55, 3.6)), woodMat);
  stageDeck.position.set(-64, 0.28, -74.8);
  group.add(stageDeck);

  // Security Clock-In Desk INSIDE Pizzeria (at x: -56, z: -76.2)
  const deskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.45, metalness: 0.5 }));
  addWallBox(-56, -76.3, 4.6, 1.05, 1.4, deskMat);
  const clockInScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.7, 0.9)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(makeSignTexture('NIGHT SHIFT', 'CLOCK IN HERE', '#1d0e04', '#f59e0b', '#fef3c7', '#fbbf24')),
      })
    )
  );
  clockInScreen.position.set(-56, 1.65, -75.56);
  group.add(clockInScreen);

  const workRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.32, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }))
  );
  workRing.rotation.x = -Math.PI / 2;
  workRing.position.set(WORK_SPOT.x, 0.06, WORK_SPOT.z);
  group.add(workRing);

  const pizzExtLight = new THREE.PointLight(0xf59e0b, 38, 34, 1.4);
  pizzExtLight.position.set(-56, 4.6, -45.5);
  group.add(pizzExtLight);
  const pizzIntLight = new THREE.PointLight(0xffedd5, 36, 36, 1.4);
  pizzIntLight.position.set(-56, 5.1, -64);
  group.add(pizzIntLight);

  // =========================================================================
  // 2. ENTERABLE JOE'S 24/7 DINER (NE District: x 46..70, z -76..-48)
  //    Open Entrance at x = 58, z = -48 -> Walk inside to EAT_SPOT!
  // =========================================================================
  const dinerBrick = makeBrickPbr('#1e3d4f', '#0d1b24', maxAniso, 4, 2);
  trackTex(dinerBrick.map);
  trackTex(dinerBrick.bumpMap);
  const dinerWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: dinerBrick.map,
      bumpMap: dinerBrick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.72,
      metalness: 0.14,
    })
  );
  const dinerFloorTex = trackTex(makeCheckTileTex('#0d1c24', '#bae6fd', maxAniso, 6));
  const dinerFloorMat = trackMat(new THREE.MeshStandardMaterial({ map: dinerFloorTex, roughness: 0.48, metalness: 0.15 }));

  const dinerFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(23.5, 27.5)), dinerFloorMat);
  dinerFloor.rotation.x = -Math.PI / 2;
  dinerFloor.position.set(58, 0.04, -62);
  dinerFloor.receiveShadow = true;
  group.add(dinerFloor);

  const dinerRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(25, 0.65, 29)), roofDarkMat);
  dinerRoof.position.set(58, 5.5, -62);
  group.add(dinerRoof);

  addWallBox(58, -75.8, 24, 5.4, 0.8, dinerWallMat); // North
  addWallBox(46.2, -62, 0.8, 5.4, 28, dinerWallMat); // West
  addWallBox(69.8, -62, 0.8, 5.4, 28, dinerWallMat); // East
  addWallBox(50.8, -48.2, 9.6, 5.4, 0.8, dinerWallMat); // Front Left
  addWallBox(65.2, -48.2, 9.6, 5.4, 0.8, dinerWallMat); // Front Right
  addWallBox(58, -48.2, 4.8, 1.9, 0.8, dinerWallMat, 3.5); // Lintel

  const dinerAwning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(25, 0.5, 2.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }))
  );
  dinerAwning.position.set(58, 3.6, -47.0);
  group.add(dinerAwning);

  const dinerSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.5, 3.1)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture("JOE'S 24/7 DINER", 'WALK IN TO EAT', '#061a24', '#38bdf8', '#e0f2fe', '#38bdf8')
        ),
      })
    )
  );
  dinerSign.position.set(58, 4.85, -47.68);
  group.add(dinerSign);

  // Order Counter & Red Diner Booths INSIDE Joe's Diner
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 }));
  const boothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 }));
  addWallBox(58, -73.3, 12, 1.1, 1.5, chromeMat); // Counter
  addWallBox(50.5, -56, 3.2, 0.9, 2.2, boothMat);
  addWallBox(65.5, -56, 3.2, 0.9, 2.2, boothMat);
  addWallBox(50.5, -63, 3.2, 0.9, 2.2, boothMat);
  addWallBox(65.5, -63, 3.2, 0.9, 2.2, boothMat);

  const menuBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.2, 1.4)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(makeSignTexture('DINER MENU', 'BURGERS · FRIES · PIZZA $10', '#061a24', '#38bdf8', '#f0f9ff', '#7dd3fc')),
      })
    )
  );
  menuBoard.position.set(58, 2.8, -75.32);
  group.add(menuBoard);

  const eatRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.32, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }))
  );
  eatRing.rotation.x = -Math.PI / 2;
  eatRing.position.set(EAT_SPOT.x, 0.06, EAT_SPOT.z);
  group.add(eatRing);

  const dinerExtLight = new THREE.PointLight(0x38bdf8, 32, 32, 1.4);
  dinerExtLight.position.set(58, 4.2, -45.0);
  group.add(dinerExtLight);
  const dinerIntLight = new THREE.PointLight(0xe0f2fe, 34, 34, 1.4);
  dinerIntLight.position.set(58, 4.6, -62);
  group.add(dinerIntLight);

  // =========================================================================
  // 3. ENTERABLE GUARD'S HOUSE / APARTMENT (SE District: x 46..66, z 52..76)
  //    Open Front Door at x = 56, z = 52 -> Walk inside to Bed (SLEEP_SPOT)!
  // =========================================================================
  const homeBrick = makeBrickPbr('#475569', '#1e293b', maxAniso, 4, 2);
  trackTex(homeBrick.map);
  trackTex(homeBrick.bumpMap);
  const homeWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: homeBrick.map,
      bumpMap: homeBrick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.85,
    })
  );
  const homeFloorMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 }));

  const homeFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(19.5, 23.5)), homeFloorMat);
  homeFloor.rotation.x = -Math.PI / 2;
  homeFloor.position.set(56, 0.04, 64);
  homeFloor.receiveShadow = true;
  group.add(homeFloor);

  const homeRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(16.8, 4.6, 4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.88 }))
  );
  homeRoof.rotation.y = Math.PI / 4;
  homeRoof.position.set(56, 7.2, 64);
  group.add(homeRoof);

  addWallBox(56, 75.8, 20, 5.0, 0.8, homeWallMat); // Back South
  addWallBox(46.2, 64, 0.8, 5.0, 24, homeWallMat); // West
  addWallBox(65.8, 64, 0.8, 5.0, 24, homeWallMat); // East
  addWallBox(50.2, 52.2, 8.2, 5.0, 0.8, homeWallMat); // Front West (facing street -Z)
  addWallBox(61.8, 52.2, 8.2, 5.0, 0.8, homeWallMat); // Front East
  addWallBox(56, 52.2, 4.0, 1.8, 0.8, homeWallMat, 3.2); // Lintel

  const homeSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.8, 2.4)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('GUARD APARTMENT', 'ENTER HOUSE TO SLEEP', '#0b1322', '#34d399', '#ecfdf5', '#6ee7b7')
        ),
      })
    )
  );
  homeSign.rotation.y = Math.PI;
  homeSign.position.set(56, 4.2, 51.68);
  group.add(homeSign);

  // Furnished Living & Bedroom Props INSIDE Guard House (Bed at z: 73.5)
  const bedFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.7 }));
  const blanketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.85 }));
  const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
  addWallBox(56, 73.8, 2.8, 0.55, 2.4, bedFrameMat); // Bed base
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.3, 2.2)), blanketMat);
  mattress.position.set(56, 0.68, 73.8);
  group.add(mattress);
  const pillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.2, 0.55)), pillowMat);
  pillow.position.set(56, 0.88, 74.55);
  group.add(pillow);

  const sleepRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.32, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide }))
  );
  sleepRing.rotation.x = -Math.PI / 2;
  sleepRing.position.set(SLEEP_SPOT.x, 0.06, SLEEP_SPOT.z);
  group.add(sleepRing);

  const homeExtLight = new THREE.PointLight(0x34d399, 28, 28, 1.4);
  homeExtLight.position.set(56, 3.8, 49.0);
  group.add(homeExtLight);
  const homeIntLight = new THREE.PointLight(0xfef3c7, 30, 30, 1.4);
  homeIntLight.position.set(56, 4.4, 64);
  group.add(homeIntLight);

  // =========================================================================
  // 4. ENTERABLE MIDNIGHT MART & GAS STATION (SW District: x -69..-47, z 56..72)
  //    Open 4.8m Doorway at x = -58, z = 56 -> Walk inside to buy food!
  // =========================================================================
  const martMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b2438, roughness: 0.82 }));
  const martFloorTex = trackTex(makeCheckTileTex('#160f24', '#d8b4fe', maxAniso, 5));
  const martFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(21.5, 15.5)),
    trackMat(new THREE.MeshStandardMaterial({ map: martFloorTex, roughness: 0.5 }))
  );
  martFloor.rotation.x = -Math.PI / 2;
  martFloor.position.set(-58, 0.04, 64);
  martFloor.receiveShadow = true;
  group.add(martFloor);

  const martRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(23, 0.65, 17)), roofDarkMat);
  martRoof.position.set(-58, 5.7, 64);
  group.add(martRoof);

  addWallBox(-58, 71.8, 22, 5.5, 0.8, martMat); // Back South
  addWallBox(-68.6, 64, 0.8, 5.5, 16, martMat); // West
  addWallBox(-47.4, 64, 0.8, 5.5, 16, martMat); // East
  addWallBox(-64.5, 56.2, 9.0, 5.5, 0.8, martMat); // Front Left
  addWallBox(-51.5, 56.2, 9.0, 5.5, 0.8, martMat); // Front Right
  addWallBox(-58, 56.2, 4.8, 2.0, 0.8, martMat, 3.5); // Lintel

  addWallBox(-58, 70.2, 11, 1.1, 1.3, chromeMat); // Checkout & Snack Counter
  addWallBox(-65.5, 64, 1.6, 2.1, 8, boothMat); // Snack aisle shelf

  const martRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.32, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide }))
  );
  martRing.rotation.x = -Math.PI / 2;
  martRing.position.set(MART_SPOT.x, 0.06, MART_SPOT.z);
  group.add(martRing);

  const martSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11, 2.8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('MIDNIGHT MART', 'WALK IN · BUY FOOD', '#180f24', '#c084fc', '#f3e8ff', '#d8b4fe')
        ),
      })
    )
  );
  martSign.rotation.y = Math.PI;
  martSign.position.set(-58, 4.6, 55.68);
  group.add(martSign);

  // Fuel canopy & pumps outside Midnight Mart
  const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.55, 8)), martMat);
  canopy.position.set(-58, 4.2, 42);
  group.add(canopy);
  addWallBox(-63, 42, 0.6, 4.2, 0.6, chromeMat);
  addWallBox(-53, 42, 0.6, 4.2, 0.6, chromeMat);
  const martLight = new THREE.PointLight(0xc084fc, 30, 32, 1.5);
  martLight.position.set(-58, 3.8, 42);
  group.add(martLight);
  const martIntLight = new THREE.PointLight(0xf3e8ff, 30, 26, 1.4);
  martIntLight.position.set(-58, 4.6, 64);
  group.add(martIntLight);

  // Extra Outer Skyline Buildings along Loop Roads for big-city driving scale
  const officeBrickMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 }));
  const cityBlocks: [number, number, number, number, number][] = [
    [-118, -118, 22, 14, 20],
    [118, -118, 22, 16, 22],
    [-118, 118, 20, 12, 20],
    [118, 118, 24, 18, 20],
    [0, -118, 26, 11, 18],
    [-118, 0, 18, 12, 26],
    [118, 0, 18, 13, 26],
    [0, 118, 26, 10, 18],
  ];
  cityBlocks.forEach(([bx, bz, sx, sy, sz]) => {
    addWallBox(bx, bz, sx, sy, sz, officeBrickMat);
  });

  // Streetlights with Volumetric Halos across all long streets
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 6.4, 8));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 }));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.32, 10, 10));
  const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  const haloGeo = trackGeo(new THREE.ConeGeometry(2.6, 5.2, 12, 1, true));
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const lampSpots: [number, number][] = [];
  for (let d = -84; d <= 84; d += 28) {
    if (Math.abs(d) < 10) continue;
    lampSpots.push([d, -7.8], [d, 7.8], [-7.8, d], [7.8, d]);
  }
  lampSpots.push([-90, -52], [-90, 52], [90, -52], [90, 52]);

  lampSpots.forEach(([lx, lz], idx) => {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(lx, 3.2, lz);
    group.add(pole);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(lx, 6.45, lz);
    group.add(bulb);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(lx, 3.8, lz);
    group.add(halo);

    if (idx % 3 === 0) {
      const pl = new THREE.PointLight(0xfde68a, 18, 24, 1.5);
      pl.position.set(lx, 5.8, lz);
      group.add(pl);
    }
  });

  // Neighborhood Trees
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 3.0, 8));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 }));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(2.1, 1));
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x143820, roughness: 0.9 }));

  const treeSpots: [number, number][] = [
    [-26, -24],
    [26, -24],
    [-26, 24],
    [24, 24],
    [-82, -24],
    [82, -24],
    [-82, 24],
    [82, 24],
    [-26, -78],
    [26, -78],
    [-26, 78],
    [26, 78],
  ];
  treeSpots.push(
    [-150, -30],
    [150, -24],
    [-155, 130],
    [-198, 140],
    [-204, 175],
    [-150, 198],
    [142, 145],
    [215, 145],
    [142, -135],
    [-142, -135]
  );
  treeSpots.forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(tx, 1.5, tz);
    group.add(trunk);
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.set(tx, 3.9, tz);
    group.add(crown);
    colliders.push({ minX: tx - 0.65, maxX: tx + 0.65, minZ: tz - 0.65, maxZ: tz + 0.65 });
  });

  // =========================================================================
  // 5. BEYOND TOWN: ENTERABLE FAZ-GEAR NIGHTSHIFT SHOP (East Outskirts x: 162, z: -56)
  //    Open 5m Front Entrance at x = 162, z = -41 -> Walk inside to SHOP_SPOT!
  // =========================================================================
  addPad(162, -26, 36, 26, roadMat);
  const shopBrick = makeBrickPbr('#144736', '#0a241b', maxAniso, 4, 2);
  trackTex(shopBrick.map);
  trackTex(shopBrick.bumpMap);
  const shopWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: shopBrick.map,
      bumpMap: shopBrick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.72,
      metalness: 0.14,
    })
  );
  const shopFloorTex = trackTex(makeCheckTileTex('#09211a', '#a7f3d0', maxAniso, 6));
  const shopFloorMat = trackMat(new THREE.MeshStandardMaterial({ map: shopFloorTex, roughness: 0.48, metalness: 0.12 }));

  const shopFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(25.5, 29.5)), shopFloorMat);
  shopFloor.rotation.x = -Math.PI / 2;
  shopFloor.position.set(162, 0.04, -56);
  shopFloor.receiveShadow = true;
  group.add(shopFloor);

  const shopRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(27, 0.7, 31)), roofDarkMat);
  shopRoof.position.set(162, 5.6, -56);
  group.add(shopRoof);

  addWallBox(162, -70.8, 26, 5.5, 0.8, shopWallMat); // Back North
  addWallBox(149.2, -56, 0.8, 5.5, 30, shopWallMat); // West
  addWallBox(174.8, -56, 0.8, 5.5, 30, shopWallMat); // East
  addWallBox(154.3, -41.2, 10.6, 5.5, 0.8, shopWallMat); // Front Left
  addWallBox(169.7, -41.2, 10.6, 5.5, 0.8, shopWallMat); // Front Right
  addWallBox(162, -41.2, 5.2, 2.0, 0.8, shopWallMat, 3.5); // Doorway Lintel

  const shopSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13.5, 3.4)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('FAZ-GEAR SHOP', '2D & 3D NIGHTSHIFT GEAR', '#041f16', '#10b981', '#ecfdf5', '#6ee7b7')
        ),
      })
    )
  );
  shopSign.position.set(162, 4.75, -40.68);
  group.add(shopSign);

  addWallBox(162, -70.0, 12, 1.1, 1.5, chromeMat); // Gear counter
  const shopCounterBoard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.2, 1.6)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('NIGHTSHIFT SUPPLY', 'BATTERIES · WRENCH · COOLERS', '#052419', '#10b981', '#ecfdf5', '#34d399')
        ),
      })
    )
  );
  shopCounterBoard.position.set(162, 2.9, -70.32);
  group.add(shopCounterBoard);

  const shopRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.0, 1.4, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }))
  );
  shopRing.rotation.x = -Math.PI / 2;
  shopRing.position.set(SHOP_SPOT.x, 0.06, SHOP_SPOT.z);
  group.add(shopRing);

  const shopExtLight = new THREE.PointLight(0x10b981, 36, 36, 1.4);
  shopExtLight.position.set(162, 4.4, -38.0);
  group.add(shopExtLight);
  const shopIntLight = new THREE.PointLight(0xd1fae5, 36, 34, 1.4);
  shopIntLight.position.set(162, 4.7, -56);
  group.add(shopIntLight);

  // =========================================================================
  // 6. OUTER WORLD ENTERABLE BUILDINGS:
  //    ROUTE 87 TRUCK STOP CAFE, WHISPERING LAKE CABIN, GRAND HOTEL, DREAM HOUSE
  // =========================================================================
  // Enterable Route 87 Truck Stop (West Outskirts x: -175, z: -62, open door at z: -54)
  addPad(-175, -34, 38, 30, roadMat);
  const truckBrick = makeBrickPbr('#4a2029', '#1c0b0f', maxAniso, 4, 2);
  trackTex(truckBrick.map);
  trackTex(truckBrick.bumpMap);
  const truckMat = trackMat(new THREE.MeshStandardMaterial({ map: truckBrick.map, bumpMap: truckBrick.bumpMap, roughness: 0.8 }));
  const truckFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(23.5, 15.5)), dinerFloorMat);
  truckFloor.rotation.x = -Math.PI / 2;
  truckFloor.position.set(-175, 0.04, -62);
  group.add(truckFloor);
  const truckRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(25, 0.65, 17)), roofDarkMat);
  truckRoof.position.set(-175, 5.4, -62);
  group.add(truckRoof);
  addWallBox(-175, -69.8, 24, 5.2, 0.8, truckMat); // North Back
  addWallBox(-186.6, -62, 0.8, 5.2, 16, truckMat); // West
  addWallBox(-163.4, -62, 0.8, 5.2, 16, truckMat); // East
  addWallBox(-182.0, -54.2, 9.6, 5.2, 0.8, truckMat); // Front Left
  addWallBox(-168.0, -54.2, 9.6, 5.2, 0.8, truckMat); // Front Right
  addWallBox(-175, -54.2, 4.8, 1.8, 0.8, truckMat, 3.4); // Lintel
  addWallBox(-175, -68.2, 10, 1.1, 1.3, chromeMat); // Counter

  const truckRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.32, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xfb7185, side: THREE.DoubleSide }))
  );
  truckRing.rotation.x = -Math.PI / 2;
  truckRing.position.set(TRUCK_FOOD_SPOT.x, 0.06, TRUCK_FOOD_SPOT.z);
  group.add(truckRing);

  const truckCanopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.6, 10)), boothMat);
  truckCanopy.position.set(-175, 4.5, -34);
  group.add(truckCanopy);
  addWallBox(-182, -34, 0.7, 4.5, 0.7, chromeMat);
  addWallBox(-168, -34, 0.7, 4.5, 0.7, chromeMat);
  const truckSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13, 3.0)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('ROUTE 87 CAFE', 'WALK IN · FOOD & COFFEE', '#20090f', '#fb7185', '#ffe4e6', '#fda4af')
        ),
      })
    )
  );
  truckSign.position.set(-175, 4.4, -53.68);
  group.add(truckSign);
  const truckLight = new THREE.PointLight(0xfb7185, 32, 36, 1.4);
  truckLight.position.set(-175, 4.1, -34);
  group.add(truckLight);
  const truckIntLight = new THREE.PointLight(0xffe4e6, 28, 26, 1.4);
  truckIntLight.position.set(-175, 4.4, -62);
  group.add(truckIntLight);

  // Enterable Fazbear Grand Hotel (East District: x 146..178, z 44..72, Open Lobby Door at x: 162, z: 44)
  addPad(162, 28, 36, 30, roadMat);
  const hotelBrick = makeBrickPbr('#433818', '#1f1909', maxAniso, 4, 2);
  trackTex(hotelBrick.map);
  trackTex(hotelBrick.bumpMap);
  const hotelWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hotelBrick.map,
      bumpMap: hotelBrick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.68,
      metalness: 0.16,
    })
  );
  const hotelFloorTex = trackTex(makeCheckTileTex('#1b1307', '#fde68a', maxAniso, 6));
  const hotelFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(31.5, 27.5)),
    trackMat(new THREE.MeshStandardMaterial({ map: hotelFloorTex, roughness: 0.45, metalness: 0.15 }))
  );
  hotelFloor.rotation.x = -Math.PI / 2;
  hotelFloor.position.set(162, 0.04, 58);
  group.add(hotelFloor);
  const hotelRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(33, 3.2, 29)), hotelWallMat);
  hotelRoof.position.set(162, 7.2, 58);
  group.add(hotelRoof);
  addWallBox(162, 71.8, 32, 5.6, 0.8, hotelWallMat); // Back South
  addWallBox(146.2, 58, 0.8, 5.6, 28, hotelWallMat); // West
  addWallBox(177.8, 58, 0.8, 5.6, 28, hotelWallMat); // East
  addWallBox(152.7, 44.2, 13.4, 5.6, 0.8, hotelWallMat); // Front West
  addWallBox(171.3, 44.2, 13.4, 5.6, 0.8, hotelWallMat); // Front East
  addWallBox(162, 44.2, 5.6, 2.0, 0.8, hotelWallMat, 3.6); // Doorway Lintel
  addWallBox(162, 69.2, 13, 1.15, 1.4, bedFrameMat); // Reception Desk
  addWallBox(151, 66, 2.6, 0.7, 2.4, bedFrameMat); // Suite Bed Left
  addWallBox(173, 66, 2.6, 0.7, 2.4, bedFrameMat); // Suite Bed Right

  const hotelSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(14.5, 3.6)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('FAZBEAR GRAND HOTEL', 'BOOK ROOM OR BUY HOTEL', '#1c1204', '#fbbf24', '#fef3c7', '#fcd34d')
        ),
      })
    )
  );
  hotelSign.rotation.y = Math.PI;
  hotelSign.position.set(162, 5.2, 43.68);
  group.add(hotelSign);

  const hotelRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.0, 1.42, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }))
  );
  hotelRing.rotation.x = -Math.PI / 2;
  hotelRing.position.set(HOTEL_SPOT.x, 0.06, HOTEL_SPOT.z);
  group.add(hotelRing);

  const hotelExtLight = new THREE.PointLight(0xfbbf24, 36, 38, 1.4);
  hotelExtLight.position.set(162, 4.6, 40.5);
  group.add(hotelExtLight);
  const hotelIntLight = new THREE.PointLight(0xfef3c7, 36, 34, 1.4);
  hotelIntLight.position.set(162, 5.0, 58);
  group.add(hotelIntLight);

  // Enterable Dream House Estate (West District: x -174..-150, z 46..70, Open Door at x: -162, z: 46)
  addPad(-162, 32, 30, 26, roadMat);
  const houseBrick = makeBrickPbr('#3b2f59', '#191428', maxAniso, 4, 2);
  trackTex(houseBrick.map);
  trackTex(houseBrick.bumpMap);
  const houseWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: houseBrick.map,
      bumpMap: houseBrick.bumpMap,
      bumpScale: 0.04,
      roughness: 0.78,
    })
  );
  const houseFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(23.5, 23.5)), homeFloorMat);
  houseFloor.rotation.x = -Math.PI / 2;
  houseFloor.position.set(-162, 0.04, 58);
  group.add(houseFloor);
  const houseRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(18.5, 4.8, 4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.85 }))
  );
  houseRoof.rotation.y = Math.PI / 4;
  houseRoof.position.set(-162, 7.6, 58);
  group.add(houseRoof);
  addWallBox(-162, 69.8, 24, 5.2, 0.8, houseWallMat); // Back South
  addWallBox(-173.6, 58, 0.8, 5.2, 24, houseWallMat); // West
  addWallBox(-150.4, 58, 0.8, 5.2, 24, houseWallMat); // East
  addWallBox(-168.4, 46.2, 10.6, 5.2, 0.8, houseWallMat); // Front Left
  addWallBox(-155.6, 46.2, 10.6, 5.2, 0.8, houseWallMat); // Front Right
  addWallBox(-162, 46.2, 4.6, 1.9, 0.8, houseWallMat, 3.3); // Lintel
  addWallBox(-162, 67.8, 3.2, 0.6, 2.5, bedFrameMat); // Master Bed
  addWallBox(-169.5, 62, 1.6, 2.2, 1.6, chromeMat); // Kitchen Fridge

  const houseSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.5, 2.9)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeSignTexture('DREAM HOUSE ESTATE', 'WALK IN · BUY HOUSE $300', '#160d2e', '#a78bfa', '#f5f3ff', '#c4b5fd')
        ),
      })
    )
  );
  houseSign.rotation.y = Math.PI;
  houseSign.position.set(-162, 4.4, 45.68);
  group.add(houseSign);

  const houseRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.36, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xa78bfa, side: THREE.DoubleSide }))
  );
  houseRing.rotation.x = -Math.PI / 2;
  houseRing.position.set(HOUSE_SPOT.x, 0.06, HOUSE_SPOT.z);
  group.add(houseRing);

  const houseExtLight = new THREE.PointLight(0xa78bfa, 32, 32, 1.4);
  houseExtLight.position.set(-162, 4.2, 42.5);
  group.add(houseExtLight);
  const houseIntLight = new THREE.PointLight(0xfef3c7, 32, 30, 1.4);
  houseIntLight.position.set(-162, 4.6, 58);
  group.add(houseIntLight);

  // Whispering Lake & Enterable Woods Cabin (SW Wilderness x: -162, z: 144, open door at z: 139)
  const lakeWater = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(38, 38)),
    trackMat(
      isSoftwareGl
        ? new THREE.MeshStandardMaterial({ color: 0x0b2a4a, roughness: 0.2, metalness: 0.35 })
        : new THREE.MeshPhysicalMaterial({ color: 0x0b2a4a, roughness: 0.12, metalness: 0.35, clearcoat: 0.9 })
    )
  );
  lakeWater.rotation.x = -Math.PI / 2;
  lakeWater.position.set(-178, 0.05, 170);
  group.add(lakeWater);

  const dock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.25, 11)), woodMat);
  dock.position.set(-178, 0.26, 152);
  group.add(dock);

  const cabinFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.5, 9.5)), homeFloorMat);
  cabinFloor.rotation.x = -Math.PI / 2;
  cabinFloor.position.set(-162, 0.04, 144);
  group.add(cabinFloor);
  addWallBox(-162, 148.8, 12, 4.2, 0.7, woodMat); // Back South
  addWallBox(-167.6, 144, 0.7, 4.2, 10, woodMat); // West
  addWallBox(-156.4, 144, 0.7, 4.2, 10, woodMat); // East
  addWallBox(-165.6, 139.2, 4.6, 4.2, 0.7, woodMat); // Front Left
  addWallBox(-158.4, 139.2, 4.6, 4.2, 0.7, woodMat); // Front Right
  addWallBox(-162, 139.2, 3.6, 1.4, 0.7, woodMat, 2.8); // Lintel
  const cabinRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(9.2, 3.2, 4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.9 }))
  );
  cabinRoof.rotation.y = Math.PI / 4;
  cabinRoof.position.set(-162, 5.8, 144);
  group.add(cabinRoof);
  const cabinRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.85, 1.2, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x60a5fa, side: THREE.DoubleSide }))
  );
  cabinRing.rotation.x = -Math.PI / 2;
  cabinRing.position.set(CABIN_SLEEP_SPOT.x, 0.06, CABIN_SLEEP_SPOT.z);
  group.add(cabinRing);
  const cabinLight = new THREE.PointLight(0x60a5fa, 28, 34, 1.4);
  cabinLight.position.set(-162, 3.8, 143);
  group.add(cabinLight);

  // East Highway Radio Tower & Overlook (SE Frontier x: 175, z: 170)
  addPad(175, 170, 26, 26, concreteMat);
  addWallBox(175, 170, 5.5, 1.2, 5.5, guardRailMat);
  const towerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.35 }));
  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 1.8, 36, 4)), towerMat);
  spire.position.set(175, 19.2, 170);
  group.add(spire);
  const beacon = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.85, 12, 12)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false }))
  );
  beacon.position.set(175, 37.6, 170);
  group.add(beacon);
  const towerLight = new THREE.PointLight(0xf87171, 34, 42, 1.4);
  towerLight.position.set(175, 14, 170);
  group.add(towerLight);

  // 7. DRIVABLE HYPER-REALISTIC 3D CAR
  const carBuilt = buildCarMesh(0x991b1b, isSoftwareGl, true);
  carBuilt.group.position.set(CAR_SPAWN.x, 0, CAR_SPAWN.z);
  carBuilt.group.rotation.y = CAR_SPAWN.yaw;
  group.add(carBuilt.group);
  carBuilt.geos.forEach((g) => geometriesToDispose.push(g));
  carBuilt.mats.forEach((m) => materialsToDispose.push(m));

  return {
    group,
    colliders,
    carGroup: carBuilt.group,
    carWheels: carBuilt.wheels,
    headlightLeft: carBuilt.headlightLeft!,
    headlightRight: carBuilt.headlightRight!,
    headlightTargetL: carBuilt.headlightTargetL!,
    headlightTargetR: carBuilt.headlightTargetR!,
    tailLightMat: carBuilt.tailLightMat,
    texturesToDispose,
    geometriesToDispose,
    materialsToDispose,
  };
}
