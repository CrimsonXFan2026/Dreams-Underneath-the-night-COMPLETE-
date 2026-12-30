import * as THREE from 'three';

export interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface LockerDef {
  id: string;
  label: string;
  x: number;
  z: number;
  facingY: number; // rotation Y radians
  frontX: number; // standing spot in front of locker
  frontZ: number;
}

export type OfficeDoorId = 'left' | 'right' | 'back';

export interface OfficeDoorObj {
  id: OfficeDoorId;
  label: string;
  mesh: THREE.Mesh;
  statusMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  collider: WallBox;
  openY: number;
  closedY: number;
}

export type TaskKind = 'clean' | 'fix' | 'repair';

export interface TaskDef {
  id: string;
  label: string;
  kind: TaskKind;
  x: number;
  z: number;
}

export interface TaskObj {
  id: string;
  beaconMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  propGroup: THREE.Group;
}

export interface FreeRoamWorld {
  group: THREE.Group;
  colliders: WallBox[];
  lockers: LockerDef[];
  officeDoors: OfficeDoorObj[];
  taskObjects: TaskObj[];
  roomLights: THREE.PointLight[];
  hemiLight: THREE.HemisphereLight;
  moonLight: THREE.DirectionalLight;
  powerResetLight: THREE.PointLight;
  powerResetMat: THREE.MeshBasicMaterial;
  cameraDeskPos: THREE.Vector3;
  exitDoorPos: THREE.Vector3;
  ceilingFan: THREE.Object3D;
  exitLight: THREE.PointLight;
  exitSignMat: THREE.MeshBasicMaterial;
  exitSignLockedTex: THREE.CanvasTexture;
  exitSignOpenTex: THREE.CanvasTexture;
  flickerLights: { light: THREE.PointLight; base: number; speed: number; phase: number }[];
  texturesToDispose: THREE.Texture[];
  geometriesToDispose: THREE.BufferGeometry[];
  materialsToDispose: THREE.Material[];
}

export const WORLD_BOUNDS = { minX: -35.1, maxX: 35.1, minZ: -33.1, maxZ: 34.9 };
export const CEILING_H = 4.45;
export const OFFICE_SPAWN_POS = { x: 0, z: 9.8, yaw: 0 };
export const EXIT_DOOR_POS = { x: 0, z: 34.3 };
export const CAMERA_DESK_INTERACT = { x: 0, z: 8.6 };
export const VENT_PANEL_INTERACT = { x: 2.95, z: 8.2 };
export const POWER_PANEL_INTERACT = { x: 4.35, z: 8.2 };
export const SHOWSTAGE_POWER_RESET_POS = { x: 0, z: -32.2 };

export const OFFICE_BOUNDS = { minX: -5.45, maxX: 5.45, minZ: 6.05, maxZ: 12.55 };
export function isInsideOffice(x: number, z: number): boolean {
  return (
    x >= OFFICE_BOUNDS.minX &&
    x <= OFFICE_BOUNDS.maxX &&
    z >= OFFICE_BOUNDS.minZ &&
    z <= OFFICE_BOUNDS.maxZ
  );
}

/** Outside doorstep positions where animatronics stand & wait 10s when player is inside the office. */
export const OFFICE_DOOR_WAIT_SPOTS: Record<OfficeDoorId, { x: number; z: number; label: string }> = {
  left: { x: -7.1, z: 8.8, label: 'Left Door' },
  right: { x: 7.1, z: 8.8, label: 'Right Door' },
  back: { x: 0, z: 14.3, label: 'Back Door' },
};

export const PIZZERIA_TASKS: TaskDef[] = [
  { id: 'clean_dining', label: 'Clean Dining Spill', kind: 'clean', x: 0, z: -11.5 },
  { id: 'clean_kitchen', label: 'Clean Kitchen Mess', kind: 'clean', x: 25.5, z: 1.5 },
  { id: 'fix_arcade', label: 'Fix Arcade Cabinet', kind: 'fix', x: 24.2, z: -26.4 },
  { id: 'repair_prize', label: 'Repair Prize Wiring', kind: 'repair', x: -25.5, z: 30.2 },
  { id: 'fix_parts', label: 'Fix Parts Generator', kind: 'fix', x: -25.5, z: 1.6 },
  { id: 'repair_stage', label: 'Repair Stage Spotlight', kind: 'repair', x: -6.5, z: -22.2 },
];

export interface OfficeDoorSpot {
  id: OfficeDoorId;
  label: string;
  x: number;
  z: number;
  sx: number;
  sz: number;
  btnInX: number;
  btnInZ: number;
  btnOutX: number;
  btnOutZ: number;
}

export const OFFICE_DOOR_SPOTS: OfficeDoorSpot[] = [
  {
    id: 'left',
    label: 'Left Door',
    x: -5.5,
    z: 8.8,
    sx: 0.34,
    sz: 2.9,
    btnInX: -5.12,
    btnInZ: 7.38,
    btnOutX: -5.88,
    btnOutZ: 7.38,
  },
  {
    id: 'right',
    label: 'Right Door',
    x: 5.5,
    z: 8.8,
    sx: 0.34,
    sz: 2.9,
    btnInX: 5.12,
    btnInZ: 7.38,
    btnOutX: 5.88,
    btnOutZ: 7.38,
  },
  {
    id: 'back',
    label: 'Back Door',
    x: 0,
    z: 12.6,
    sx: 3.5,
    sz: 0.34,
    btnInX: 1.95,
    btnInZ: 12.22,
    btnOutX: 1.95,
    btnOutZ: 12.98,
  },
];

export const PATROL_WAYPOINTS: { x: number; z: number }[] = [
  { x: 0, z: -19.5 },     // Show Stage front
  { x: 0, z: -31.2 },     // Backstage behind Show Stage
  { x: -9.5, z: -17.0 },  // Dining NW
  { x: 9.5, z: -17.0 },   // Dining NE
  { x: 0, z: -8.0 },      // Dining Center
  { x: -10.5, z: -4.0 },  // Dining West
  { x: 10.5, z: -4.0 },   // Dining East
  { x: -24.5, z: -19.5 }, // Pirate Cove interior
  { x: 24.5, z: -19.5 },  // Arcade Room interior
  { x: -11.0, z: 9.0 },   // Left Office Hallway
  { x: 11.0, z: 9.0 },    // Right Office Hallway
  { x: -25.0, z: 6.5 },   // Parts & Service interior
  { x: 25.0, z: 6.5 },    // Kitchen interior
  { x: -25.0, z: 26.0 },  // Prize Corner interior
  { x: 25.0, z: 26.0 },   // Party Rooms interior
  { x: -10.0, z: 24.0 },  // Grand Lobby West
  { x: 10.0, z: 24.0 },   // Grand Lobby East
  { x: 0, z: 16.5 },      // Behind Security Office back door
  { x: 0, z: 9.8 },       // Inside Security Office
];

export const FREE_ROAM_SPAWN_SPOTS: { x: number; z: number; nextWp: number }[] = [
  { x: 0, z: -2.0, nextWp: 3 },        // Dining Center north of office
  { x: -11.0, z: 9.0, nextWp: 8 },     // Left Office Hallway
  { x: 11.0, z: 9.0, nextWp: 9 },      // Right Office Hallway
  { x: -10.5, z: -6.5, nextWp: 4 },    // Dining West
  { x: 10.5, z: -6.5, nextWp: 5 },     // Dining East
  { x: 25.0, z: -18.5, nextWp: 7 },    // Arcade Room
  { x: -24.5, z: -18.5, nextWp: 6 },   // Pirate Cove
  { x: -24.5, z: 6.5, nextWp: 10 },    // Parts & Service
  { x: 24.5, z: 6.5, nextWp: 11 },     // Kitchen
  { x: -24.5, z: 26.0, nextWp: 12 },   // Prize Corner
  { x: 24.5, z: 26.0, nextWp: 13 },    // Party Rooms
  { x: -10.0, z: 24.5, nextWp: 14 },   // Grand Lobby West
  { x: 10.0, z: 24.5, nextWp: 15 },    // Grand Lobby East
  { x: 0, z: -20.5, nextWp: 0 },       // Show Stage front
];

export const LOCKERS: LockerDef[] = [
  { id: 'office_locker', label: 'Office Locker', x: -4.25, z: 11.1, facingY: Math.PI / 2, frontX: -2.9, frontZ: 11.1 },
  { id: 'dining_w_locker', label: 'West Dining Locker', x: -14.2, z: -6.0, facingY: Math.PI / 2, frontX: -12.7, frontZ: -6.0 },
  { id: 'dining_e_locker', label: 'East Dining Locker', x: 14.2, z: -6.0, facingY: -Math.PI / 2, frontX: 12.7, frontZ: -6.0 },
  { id: 'cove_locker', label: 'Pirate Cove Locker', x: -34.4, z: -19.5, facingY: Math.PI / 2, frontX: -32.9, frontZ: -19.5 },
  { id: 'arcade_locker', label: 'Arcade Locker', x: 34.4, z: -15.5, facingY: -Math.PI / 2, frontX: 32.9, frontZ: -15.5 },
  { id: 'parts_locker', label: 'Parts Locker', x: -34.4, z: 6.5, facingY: Math.PI / 2, frontX: -32.9, frontZ: 6.5 },
  { id: 'kitchen_locker', label: 'Kitchen Locker', x: 34.4, z: 6.5, facingY: -Math.PI / 2, frontX: 32.9, frontZ: 6.5 },
  { id: 'prize_locker', label: 'Prize Corner Locker', x: -34.4, z: 26.5, facingY: Math.PI / 2, frontX: -32.9, frontZ: 26.5 },
  { id: 'party_locker', label: 'Party Room Locker', x: 34.4, z: 26.5, facingY: -Math.PI / 2, frontX: 32.9, frontZ: 26.5 },
  { id: 'hall_w_locker', label: 'West Hall Locker', x: -14.2, z: 20.5, facingY: Math.PI / 2, frontX: -12.7, frontZ: 20.5 },
  { id: 'lobby_w_locker', label: 'South West Locker', x: -10.5, z: 33.8, facingY: Math.PI, frontX: -10.5, frontZ: 32.2 },
  { id: 'lobby_e_locker', label: 'South East Locker', x: 10.5, z: 33.8, facingY: Math.PI, frontX: 10.5, frontZ: 32.2 },
];

export function resolveCircleCollisions(
  nx: number,
  nz: number,
  radius: number,
  colliders: WallBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } = WORLD_BOUNDS
): { x: number; z: number; hit: boolean } {
  let x = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, nx));
  let z = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, nz));
  let hit = x !== nx || z !== nz;

  // Two passes resolve tight corners cleanly so nobody clips through walls
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const penL = Math.abs(x - b.minX);
          const penR = Math.abs(b.maxX - x);
          const penT = Math.abs(z - b.minZ);
          const penB = Math.abs(b.maxZ - z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) x = b.minX - radius;
          else if (m === penR) x = b.maxX + radius;
          else if (m === penT) z = b.minZ - radius;
          else z = b.maxZ + radius;
        }
      }
    }
  }
  return { x, z, hit };
}

function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: WallBox
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;

  const clip = (p: number, q: number) => {
    if (Math.abs(p) < 1e-6) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    clip(-dx, ax - box.minX) &&
    clip(dx, box.maxX - ax) &&
    clip(-dz, az - box.minZ) &&
    clip(dz, box.maxZ - az)
  ) {
    return t1 >= t0;
  }
  return false;
}

export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  wallBoxes: WallBox[]
): boolean {
  for (let i = 0; i < wallBoxes.length; i++) {
    if (segmentIntersectsBox(ax, az, bx, bz, wallBoxes[i])) return false;
  }
  return true;
}

export function worldPosToCamId(
  x: number,
  z: number
): 'CAM_1A' | 'CAM_1B' | 'CAM_2A' | 'CAM_2B' | 'CAM_3' {
  if (z < -20.5 && Math.abs(x) < 13) return 'CAM_1A';
  if (x < -15.5 && z < -4) return 'CAM_3';
  if (x < -5.5 && z >= -4) return 'CAM_2A';
  if (x > 5.5 && z >= -4) return 'CAM_2B';
  return 'CAM_1B';
}

// ---- Deterministic PRNG so textures always look cohesive ----
function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createCheckeredFloorTextures(maxAniso: number) {
  const rand = seededRand(1987);
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(512, 512);
  const [r, rctx] = makeCanvas(512, 512);

  const tiles = 4;
  const size = 512 / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 0;
      const base = dark ? 24 : 186;
      const tint = Math.floor(rand() * 14 - 7);
      ctx.fillStyle = dark
        ? `rgb(${base + tint}, ${base + tint}, ${base + tint + 4})`
        : `rgb(${base + tint}, ${base - 6 + tint}, ${base - 14 + tint})`;
      ctx.fillRect(x * size, y * size, size, size);

      // Subtle scuff marks & grime
      for (let i = 0; i < 42; i++) {
        const px = x * size + rand() * size;
        const py = y * size + rand() * size;
        const rad = 2 + rand() * 16;
        ctx.fillStyle = dark
          ? `rgba(70,64,58,${rand() * 0.09})`
          : `rgba(38,32,26,${rand() * 0.12})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grout seams
      ctx.strokeStyle = 'rgba(10, 10, 12, 0.88)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x * size + 2, y * size + 2, size - 4, size - 4);

      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(x * size, y * size, size, size);
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 6;
      bctx.strokeRect(x * size + 2, y * size + 2, size - 4, size - 4);

      // Scuffed glossy diner tile roughness
      const rg = dark ? 85 : 112;
      rctx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rctx.fillRect(x * size, y * size, size, size);
      for (let i = 0; i < 30; i++) {
        const px = x * size + rand() * size;
        const py = y * size + rand() * size;
        rctx.fillStyle = `rgba(210,210,210,${rand() * 0.25})`;
        rctx.fillRect(px, py, 6 + rand() * 24, 2 + rand() * 5);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(13, 12);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(13, 12);
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(13, 12);
  roughnessMap.anisotropy = maxAniso;

  return { map, bumpMap, roughnessMap };
}

function createWallTextures(maxAniso: number) {
  const rand = seededRand(1993);
  const [c, ctx] = makeCanvas(512, 512);
  const [b, bctx] = makeCanvas(512, 512);

  // Upper peeling plaster wall
  ctx.fillStyle = '#332f31';
  ctx.fillRect(0, 0, 512, 320);

  // Vertical grime streaks from ceiling
  for (let i = 0; i < 90; i++) {
    const x = rand() * 512;
    const h = 40 + rand() * 250;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(10,8,8,${0.25 + rand() * 0.35})`);
    grad.addColorStop(1, 'rgba(10,8,8,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 2 + rand() * 8, h);
  }

  // Pizzeria checkered red/black/white accent stripe
  const stripeY = 266;
  const sq = 32;
  for (let x = 0; x < 512; x += sq) {
    ctx.fillStyle = (x / sq) % 2 === 0 ? '#7a1c1c' : '#cfc5b6';
    ctx.fillRect(x, stripeY, sq, 26);
    ctx.fillStyle = (x / sq) % 2 === 0 ? '#181416' : '#7a1c1c';
    ctx.fillRect(x, stripeY + 26, sq, 26);
  }
  ctx.fillStyle = '#141214';
  ctx.fillRect(0, stripeY - 4, 512, 4);
  ctx.fillRect(0, stripeY + 52, 512, 6);

  // Lower concrete wainscot
  ctx.fillStyle = '#262326';
  ctx.fillRect(0, 324, 512, 188);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? 0 : 75}, ${rand() > 0.5 ? 0 : 70}, ${rand() > 0.5 ? 0 : 65}, ${rand() * 0.14})`;
    ctx.fillRect(rand() * 512, rand() * 512, 4 + rand() * 20, 3 + rand() * 14);
  }

  // Baseboard molding
  ctx.fillStyle = '#100e10';
  ctx.fillRect(0, 480, 512, 32);

  // Bump map
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const v = 95 + Math.floor(rand() * 80);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 10, 3 + rand() * 10);
  }
  bctx.fillStyle = '#c0c0c0';
  bctx.fillRect(0, stripeY - 4, 512, 62);
  bctx.fillStyle = '#dcdcdc';
  bctx.fillRect(0, 480, 512, 32);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createCeilingTexture(maxAniso: number) {
  const rand = seededRand(1983);
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#17171a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Water stains & stipple
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(45,42,38,${rand() * 0.25})`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  ctx.fillStyle = 'rgba(28, 22, 16, 0.26)';
  ctx.beginPath();
  ctx.arc(170, 72, 46, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 13);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodTexture(maxAniso: number) {
  const rand = seededRand(2014);
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.floor(rand() * 22 - 11);
    ctx.fillStyle = `rgba(${58 + shade}, ${34 + Math.floor(shade * 0.6)}, ${20 + Math.floor(shade * 0.4)}, 0.45)`;
    ctx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = 'rgba(12,6,2,0.55)';
    ctx.fillRect(0, i * 64, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createLockerDoorTexture(maxAniso: number) {
  const rand = seededRand(404);
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#34414e';
  ctx.fillRect(0, 0, 256, 512);

  // Brushed vertical streaks & wear
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 256, 0, 1 + rand() * 2, 512);
  }

  // Border inset
  ctx.strokeStyle = '#182028';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 492);

  // Louvered vent slats top & bottom
  for (let s = 0; s < 6; s++) {
    const y = 66 + s * 18;
    ctx.fillStyle = '#0a0e12';
    ctx.fillRect(52, y, 152, 8);
    ctx.fillStyle = '#5a6e82';
    ctx.fillRect(52, y + 8, 152, 3);
  }
  for (let s = 0; s < 4; s++) {
    const y = 400 + s * 16;
    ctx.fillStyle = '#0a0e12';
    ctx.fillRect(52, y, 152, 7);
    ctx.fillStyle = '#5a6e82';
    ctx.fillRect(52, y + 7, 152, 2);
  }

  // Number plate & rust flecks
  ctx.fillStyle = '#1f2830';
  ctx.fillRect(92, 22, 72, 28);
  ctx.fillStyle = '#d9ccb2';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HIDE', 128, 42);

  for (let i = 0; i < 38; i++) {
    ctx.fillStyle = `rgba(92, 46, 24, ${rand() * 0.25})`;
    ctx.fillRect(rand() * 256, 400 + rand() * 112, 5 + rand() * 18, 4 + rand() * 12);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCurtainTexture(baseHex: string, foldHex: string, maxAniso: number) {
  const [c, ctx] = makeCanvas(256, 256);
  const folds = 8;
  const fw = 256 / folds;
  for (let i = 0; i < folds; i++) {
    const grad = ctx.createLinearGradient(i * fw, 0, (i + 1) * fw, 0);
    grad.addColorStop(0, foldHex);
    grad.addColorStop(0.5, baseHex);
    grad.addColorStop(1, foldHex);
    ctx.fillStyle = grad;
    ctx.fillRect(i * fw, 0, fw, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignTexture(text: string, sub: string, bg: string, fg: string, maxAniso: number) {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, sub ? 66 : 82);
  if (sub) {
    ctx.font = 'bold 26px monospace';
    ctx.globalAlpha = 0.9;
    ctx.fillText(sub, 256, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCrtMonitorTexture(maxAniso: number) {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#04110b';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 176);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('CAM 1A LIVE', 22, 42);
  ctx.fillStyle = 'rgba(52,211,153,0.18)';
  for (let y = 16; y < 180; y += 8) ctx.fillRect(16, y, 224, 2);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PRESS CAMERAS', 22, 152);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createHazardDoorTexture(maxAniso: number) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#333b45';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle steel ribs
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#1f252c';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = '#485361';
    ctx.fillRect(0, y + 5, 256, 3);
  }
  // Bottom yellow/black industrial caution band
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 204, 256, 52);
  ctx.fillStyle = '#d99b18';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 24, 256);
    ctx.lineTo(x + 56, 204);
    ctx.lineTo(x + 32, 204);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createArcadeScreenTexture(colorHex: string, title: string, maxAniso: number) {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = colorHex;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 64, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(28, 78, 72, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Loads an animatronic sprite and edge-floodfills only the connected pure-black outer
 * background to alpha=0 while keeping dark body parts, outlines, and eyes solid.
 * Caches finished HTMLCanvasElements (NOT WebGL textures) so each renderer mount
 * safely creates fresh GPU textures without blank frames or stale context bugs.
 */
const keyedCanvasCache = new Map<string, HTMLCanvasElement>();
const keyedCanvasLoading = new Set<string>();

export function requestKeyedSpriteCanvas(url: string): HTMLCanvasElement | null {
  const cached = keyedCanvasCache.get(url);
  if (cached) return cached;

  if (keyedCanvasLoading.has(url)) return null;
  keyedCanvasLoading.add(url);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = img.naturalWidth || 128;
    const h = img.naturalHeight || 128;
    const [canvas, ctx] = makeCanvas(w, h);
    ctx.drawImage(img, 0, 0, w, h);

    try {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // Gentle edge flood-fill removes only connected outer near-black background pixels
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let qHead = 0;
      let qTail = 0;

      const isBgBlack = (idx: number) => {
        const p = idx * 4;
        return d[p + 3] < 20 || (d[p] <= 10 && d[p + 1] <= 10 && d[p + 2] <= 10);
      };

      const push = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const idx = y * w + x;
        if (visited[idx]) return;
        if (!isBgBlack(idx)) return;
        visited[idx] = 1;
        queue[qTail++] = idx;
      };

      for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        push(0, y);
        push(w - 1, y);
      }

      while (qHead < qTail) {
        const idx = queue[qHead++];
        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        push(x - 1, y);
        push(x + 1, y);
        push(x, y - 1);
        push(x, y + 1);
      }

      // Gently lift dark animatronic silhouettes so they read clearly in dim hallways
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0) {
          d[i] = Math.min(255, Math.round(d[i] * 1.28 + 10));
          d[i + 1] = Math.min(255, Math.round(d[i + 1] * 1.28 + 10));
          d[i + 2] = Math.min(255, Math.round(d[i + 2] * 1.28 + 10));
        }
      }

      ctx.putImageData(imgData, 0, 0);
    } catch {
      // If pixel read ever fails, keep the raw drawn sprite canvas intact
    }

    keyedCanvasCache.set(url, canvas);
    keyedCanvasLoading.delete(url);
  };
  img.onerror = () => {
    keyedCanvasLoading.delete(url);
  };
  img.src = url;
  return null;
}

export function preloadSpriteFrames(urls: string[]) {
  for (let i = 0; i < urls.length; i++) {
    requestKeyedSpriteCanvas(urls[i]);
  }
}

export function buildFreeRoamWorld(maxAniso: number, isSoftwareGl: boolean): FreeRoamWorld {
  const group = new THREE.Group();
  const colliders: WallBox[] = [];
  const texturesToDispose: THREE.Texture[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const flickerLights: FreeRoamWorld['flickerLights'] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T) => {
    materialsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T) => {
    texturesToDispose.push(t);
    return t;
  };

  // Procedural PBR Textures
  const floorTex = createCheckeredFloorTextures(maxAniso);
  trackTex(floorTex.map);
  trackTex(floorTex.bumpMap);
  trackTex(floorTex.roughnessMap);

  const wallTex = createWallTextures(maxAniso);
  trackTex(wallTex.map);
  trackTex(wallTex.bumpMap);

  const ceilingTex = trackTex(createCeilingTexture(maxAniso));
  const woodTex = trackTex(createWoodTexture(maxAniso));
  const lockerDoorTex = trackTex(createLockerDoorTexture(maxAniso));
  const redCurtainTex = trackTex(createCurtainTexture('#6e1218', '#260406', maxAniso));
  const purpleCurtainTex = trackTex(createCurtainTexture('#3f1c63', '#160726', maxAniso));
  const crtTex = trackTex(createCrtMonitorTexture(maxAniso));

  const exitSignLockedTex = trackTex(createSignTexture('EXIT', 'LOCKED · 8 AM', '#260606', '#f87171', maxAniso));
  const exitSignOpenTex = trackTex(createSignTexture('EXIT', 'OPEN · ESCAPE', '#042414', '#4ade80', maxAniso));

  // Shared Hyper-Realistic PBR Materials (scuffed glossy clearcoat tile floor on hardware GL)
  const floorMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          map: floorTex.map,
          bumpMap: floorTex.bumpMap,
          bumpScale: 0.04,
          roughnessMap: floorTex.roughnessMap,
          roughness: 0.72,
          metalness: 0.14,
        })
      : new THREE.MeshPhysicalMaterial({
          map: floorTex.map,
          bumpMap: floorTex.bumpMap,
          bumpScale: 0.045,
          roughnessMap: floorTex.roughnessMap,
          roughness: 0.58,
          metalness: 0.14,
          clearcoat: 0.55,
          clearcoatRoughness: 0.28,
          envMapIntensity: 1.35,
        })
  );

  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ceilingTex,
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const woodMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          map: woodTex,
          roughness: 0.58,
          metalness: 0.06,
        })
      : new THREE.MeshPhysicalMaterial({
          map: woodTex,
          roughness: 0.5,
          metalness: 0.06,
          clearcoat: 0.28,
          clearcoatRoughness: 0.45,
        })
  );

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222a33,
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const lockerBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26313c,
      roughness: 0.36,
      metalness: 0.84,
    })
  );

  const lockerDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: lockerDoorTex,
      roughness: 0.34,
      metalness: 0.78,
    })
  );

  // Floor & Ceiling (Huge 72m x 70m Pizzeria including Backstage behind Show Stage)
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(74, 72)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 1);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle ambient floor light pools under stage & hall fixtures for depth anchoring
  const poolGeo = trackGeo(new THREE.CircleGeometry(3.6, 20));
  const stagePoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const hallPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  [
    { x: 0, z: -18.5, mat: stagePoolMat },
    { x: -12, z: -2, mat: hallPoolMat },
    { x: 12, z: -2, mat: hallPoolMat },
    { x: 0, z: 14.5, mat: hallPoolMat },
  ].forEach((p) => {
    const disc = new THREE.Mesh(poolGeo, p.mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(p.x, 0.015, p.z);
    group.add(disc);
  });

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(74, 72)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CEILING_H, 1);
  group.add(ceiling);

  // Helper to build textured walls with accurate AABB collision
  const addWall = (cx: number, cz: number, sx: number, sz: number, height = CEILING_H, solid = true) => {
    const wallMapClone = trackTex(wallTex.map.clone());
    wallMapClone.needsUpdate = true;
    wallMapClone.repeat.set(Math.max(1, Math.round(Math.max(sx, sz) / 4)), 1);

    const wallBumpClone = trackTex(wallTex.bumpMap.clone());
    wallBumpClone.needsUpdate = true;
    wallBumpClone.repeat.copy(wallMapClone.repeat);

    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: wallMapClone,
        bumpMap: wallBumpClone,
        bumpScale: 0.04,
        roughness: 0.86,
        metalness: 0.06,
      })
    );

    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, height, sz)), mat);
    mesh.position.set(cx, height / 2, cz);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (solid) {
      colliders.push({
        minX: cx - sx / 2,
        maxX: cx + sx / 2,
        minZ: cz - sz / 2,
        maxZ: cz + sz / 2,
      });
    }
    return mesh;
  };

  // ---- Outer Perimeter Walls (Big 72m x 70m Pizzeria with Backstage corridor behind Show Stage) ----
  addWall(0, -34.0, 72.8, 0.6);    // North wall (leaves walkable backstage behind stage!)
  addWall(-36.0, 1.0, 0.6, 70.6);  // West
  addWall(36.0, 1.0, 0.6, 70.6);   // East
  // Keep north wall behind Pirate Cove & Arcade wings solid while leaving central backstage open (-15.5..15.5)
  addWall(-26.0, -30.0, 20.0, 0.5);
  addWall(26.0, -30.0, 20.0, 0.5);
  // South wall split around Exit Double Doors (-2.4..2.4 at z = 36.0)
  addWall(-19.2, 36.0, 33.6, 0.6);
  addWall(19.2, 36.0, 33.6, 0.6);
  addWall(0, 36.0, 4.8, 0.6, 1.25, false).position.y = CEILING_H - 0.625;

  // ---- Grand Show Stage Platform (Walkable Backstage Corridor behind it z = -33.2..-28.2) ----
  const stageDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.0, 0.6, 4.4)), woodMat);
  stageDeck.position.set(0, 0.3, -26.0);
  stageDeck.receiveShadow = true;
  stageDeck.castShadow = !isSoftwareGl;
  group.add(stageDeck);
  colliders.push({ minX: -7.0, maxX: 7.0, minZ: -28.2, maxZ: -23.8 });

  const redCurtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: redCurtainTex,
      roughness: 0.9,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const stageLeftCurtain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 4.0)), redCurtainMat);
  stageLeftCurtain.position.set(-6.4, 2.3, -23.9);
  stageLeftCurtain.rotation.y = 0.28;
  group.add(stageLeftCurtain);
  const stageRightCurtain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 4.0)), redCurtainMat);
  stageRightCurtain.position.set(6.4, 2.3, -23.9);
  stageRightCurtain.rotation.y = -0.28;
  group.add(stageRightCurtain);

  // ---- Main Power Reset Breaker Box behind the Show Stage (North Backstage Wall) ----
  const breakerHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.9, 0.45)), darkSteelMat);
  breakerHousing.position.set(0, 1.45, -33.5);
  group.add(breakerHousing);
  const powerResetSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.25, 0.65)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('MAIN POWER', 'RESET BREAKER', '#2b0709', '#fca5a5', maxAniso)) }))
  );
  powerResetSign.position.set(0, 1.75, -33.26);
  group.add(powerResetSign);
  const powerResetMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const powerResetOrb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.28, 0.14)), powerResetMat);
  powerResetOrb.position.set(0, 1.15, -33.24);
  group.add(powerResetOrb);
  const powerResetLight = new THREE.PointLight(0x22c55e, 3.5, 9, 2);
  powerResetLight.position.set(0, 1.65, -32.6);
  group.add(powerResetLight);

  const stageSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 1.35)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('SHOW STAGE', '', '#1d0808', '#fbbf24', maxAniso)) }))
  );
  stageSign.position.set(0, 3.65, -23.5);
  group.add(stageSign);

  // ---- Big Pirate Cove (North-West Wing, wide doorway z: -22.5..-16.5) ----
  addWall(-16.0, -26.25, 0.5, 7.5);
  addWall(-16.0, -13.25, 0.5, 6.5);
  addWall(-26.0, -10.0, 20.0, 0.5);
  const purpleCurtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: purpleCurtainTex,
      roughness: 0.92,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  const coveCurtainL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 4.0)), purpleCurtainMat);
  coveCurtainL.position.set(-28.4, 2.0, -24.2);
  coveCurtainL.rotation.y = 0.42;
  group.add(coveCurtainL);
  const coveCurtainR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 4.0)), purpleCurtainMat);
  coveCurtainR.position.set(-23.6, 2.0, -24.2);
  coveCurtainR.rotation.y = -0.42;
  group.add(coveCurtainR);
  const coveSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.0)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('PIRATE COVE', 'OUT OF ORDER', '#1c0c2e', '#c084fc', maxAniso)) }))
  );
  coveSign.position.set(-15.7, 3.4, -19.5);
  coveSign.rotation.y = Math.PI / 2;
  group.add(coveSign);

  // ---- Big Arcade Room (North-East Wing, wide doorway z: -22.5..-16.5) ----
  addWall(16.0, -26.25, 0.5, 7.5);
  addWall(16.0, -13.25, 0.5, 6.5);
  addWall(26.0, -10.0, 20.0, 0.5);
  const arcadeSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 1.0)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('ARCADE', 'PLAY ZONE', '#09182e', '#38bdf8', maxAniso)) }))
  );
  arcadeSign.position.set(15.7, 3.4, -19.5);
  arcadeSign.rotation.y = -Math.PI / 2;
  group.add(arcadeSign);

  const arcadeBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1e29, roughness: 0.48, metalness: 0.35 }));
  const arcadeDefs: [number, string, string][] = [
    [19.0, '#38bdf8', 'PAC-BYTE'],
    [21.6, '#f43f5e', 'NIGHT RUN'],
    [24.2, '#fbbf24', 'PIZZA ZAP'],
    [26.8, '#4ade80', 'FREDDY 87'],
    [29.4, '#c084fc', 'STAR HOP'],
    [32.0, '#fb923c', 'BYTE BITE'],
  ];
  arcadeDefs.forEach(([ax, hex, title]) => {
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 2.28, 1.08)), arcadeBodyMat);
    cab.position.set(ax, 1.14, -28.6);
    cab.castShadow = !isSoftwareGl;
    group.add(cab);
    const scr = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.88, 0.74)),
      trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createArcadeScreenTexture(hex, title, maxAniso)) }))
    );
    scr.position.set(ax, 1.5, -28.04);
    group.add(scr);
    colliders.push({ minX: ax - 0.62, maxX: ax + 0.62, minZ: -29.2, maxZ: -28.0 });
  });

  // ---- Big Parts & Service (Mid-West Wing, wide doorway z: 3.5..9.5) ----
  addWall(-16.0, -0.25, 0.5, 7.5);
  addWall(-16.0, 12.75, 0.5, 6.5);
  addWall(-26.0, -4.0, 20.0, 0.5);
  addWall(-26.0, 16.0, 20.0, 0.5);
  const partsSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.0, 0.95)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('PARTS & SVC', 'STAFF ONLY', '#24130a', '#fb923c', maxAniso)) }))
  );
  partsSign.position.set(-15.7, 3.4, 6.5);
  partsSign.rotation.y = Math.PI / 2;
  group.add(partsSign);
  const benchW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.95, 1.35)), darkSteelMat);
  benchW.position.set(-25.5, 0.475, -1.6);
  group.add(benchW);
  colliders.push({ minX: -29.1, maxX: -21.9, minZ: -2.3, maxZ: -0.9 });

  // ---- Big Kitchen & Storage (Mid-East Wing, wide doorway z: 3.5..9.5) ----
  addWall(16.0, -0.25, 0.5, 7.5);
  addWall(16.0, 12.75, 0.5, 6.5);
  addWall(26.0, -4.0, 20.0, 0.5);
  addWall(26.0, 16.0, 20.0, 0.5);
  const kitchenSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 0.95)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('KITCHEN', 'EMPLOYEES', '#0c1f17', '#4ade80', maxAniso)) }))
  );
  kitchenSign.position.set(15.7, 3.4, 6.5);
  kitchenSign.rotation.y = -Math.PI / 2;
  group.add(kitchenSign);
  const counterE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.95, 1.35)), darkSteelMat);
  counterE.position.set(25.5, 0.475, -1.6);
  group.add(counterE);
  colliders.push({ minX: 21.9, maxX: 29.1, minZ: -2.3, maxZ: -0.9 });

  // ---- NEW Wing: Prize Corner (South-West Wing, wide doorway z: 23.0..29.0) ----
  addWall(-16.0, 20.5, 0.5, 5.0);
  addWall(-16.0, 32.5, 0.5, 7.0);
  addWall(-26.0, 18.0, 20.0, 0.5);
  const prizeSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.0, 0.95)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('PRIZE CORNER', 'TICKETS', '#24122e', '#f472b6', maxAniso)) }))
  );
  prizeSign.position.set(-15.7, 3.4, 26.0);
  prizeSign.rotation.y = Math.PI / 2;
  group.add(prizeSign);
  const prizeCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.05, 1.4)), woodMat);
  prizeCounter.position.set(-25.5, 0.525, 32.6);
  group.add(prizeCounter);
  colliders.push({ minX: -28.9, maxX: -22.1, minZ: 31.9, maxZ: 33.3 });
  const giftMatA = trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 }));
  const giftMatB = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 }));
  for (let g = 0; g < 4; g++) {
    const gift = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.65, 0.65)), g % 2 === 0 ? giftMatA : giftMatB);
    gift.position.set(-27.8 + g * 1.5, 1.38, 32.6);
    group.add(gift);
  }

  // ---- NEW Wing: Party Rooms (South-East Wing, wide doorway z: 23.0..29.0) ----
  addWall(16.0, 20.5, 0.5, 5.0);
  addWall(16.0, 32.5, 0.5, 7.0);
  addWall(26.0, 18.0, 20.0, 0.5);
  const partySign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.0, 0.95)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('PARTY ROOMS', 'CELEBRATE', '#1e1b08', '#facc15', maxAniso)) }))
  );
  partySign.position.set(15.7, 3.4, 26.0);
  partySign.rotation.y = -Math.PI / 2;
  group.add(partySign);
  for (const [px, pz] of [[24.5, 22.8], [24.5, 30.2]] as [number, number][]) {
    const pTable = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.86, 1.6)), woodMat);
    pTable.position.set(px, 0.43, pz);
    group.add(pTable);
    colliders.push({ minX: px - 2.1, maxX: px + 2.1, minZ: pz - 0.85, maxZ: pz + 0.85 });
  }

  // ---- Security Office (Center-South, enterable from Left, Right, AND Back!) ----
  addWall(0, 6.0, 11.4, 0.46);
  // Left wall with doorway gap z: 7.35..10.25
  addWall(-5.5, 6.675, 0.46, 1.35);
  addWall(-5.5, 11.425, 0.46, 2.35);
  // Right wall with doorway gap z: 7.35..10.25
  addWall(5.5, 6.675, 0.46, 1.35);
  addWall(5.5, 11.425, 0.46, 2.35);
  // Back wall split around wide BACK ENTRANCE DOORWAY x: -1.75..1.75
  addWall(-3.625, 12.6, 3.75, 0.46);
  addWall(3.625, 12.6, 3.75, 0.46);
  addWall(0, 12.6, 3.5, 0.46, 1.05, false).position.y = CEILING_H - 0.525;

  const backDoorSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.3, 0.9)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('OFFICE', 'BACK ENTRANCE', '#16110c', '#f59e0b', maxAniso)) }))
  );
  backDoorSign.position.set(0, 3.35, 12.89);
  group.add(backDoorSign);

  // ---- 3 Closable Hazard-Striped Security Doors (buttons on BOTH inside & outside!) ----
  const hazardDoorTex = trackTex(createHazardDoorTexture(maxAniso));
  const hazardDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardDoorTex,
      roughness: 0.36,
      metalness: 0.82,
    })
  );

  const officeDoors: OfficeDoorObj[] = OFFICE_DOOR_SPOTS.map((dc) => {
    const doorMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(dc.sx, 3.35, dc.sz)),
      hazardDoorMat
    );
    const closedY = 1.675;
    const openY = 4.78;
    doorMesh.position.set(dc.x, openY, dc.z);
    doorMesh.castShadow = !isSoftwareGl;
    doorMesh.receiveShadow = true;
    group.add(doorMesh);

    // Status button boxes on BOTH sides of each doorway (Green = Open, Red = Closed)
    const statusMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    for (const [bx, bz] of [[dc.btnInX, dc.btnInZ], [dc.btnOutX, dc.btnOutZ]]) {
      const btnHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.46, 0.28)), darkSteelMat);
      btnHousing.position.set(bx, 1.38, bz);
      group.add(btnHousing);
      const btnGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.24, 0.31)), statusMat);
      btnGlow.position.set(bx, 1.38, bz);
      group.add(btnGlow);
    }

    return {
      id: dc.id,
      label: dc.label,
      mesh: doorMesh,
      statusMat,
      x: dc.x,
      z: dc.z,
      collider: {
        minX: dc.x - dc.sx / 2 - 0.1,
        maxX: dc.x + dc.sx / 2 + 0.1,
        minZ: dc.z - dc.sz / 2 - 0.1,
        maxZ: dc.z + dc.sz / 2 + 0.1,
      },
      openY,
      closedY,
    };
  });

  // ---- Security Office Camera Desk + CRT Monitors + Blue Vent Terminal ----
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.14, 1.15)), woodMat);
  deskTop.position.set(0, 0.88, 7.2);
  deskTop.castShadow = !isSoftwareGl;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  for (const lx of [-1.75, 1.75]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.88, 1.0)), darkSteelMat);
    leg.position.set(lx, 0.44, 7.2);
    deskGroup.add(leg);
  }

  const crtBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.45, metalness: 0.55 }));
  const crtScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: crtTex }));
  for (const [mx, my, rotY] of [
    [-1.0, 1.32, 0.22],
    [0, 1.32, 0],
    [1.0, 1.32, -0.22],
  ] as [number, number, number][]) {
    const monitor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.58, 0.6)), crtBodyMat);
    monitor.position.set(mx, my, 7.12);
    monitor.rotation.y = rotY;
    deskGroup.add(monitor);
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.64, 0.44)), crtScreenMat);
    screen.position.set(mx, my, 7.43);
    screen.rotation.y = rotY;
    deskGroup.add(screen);
  }
  group.add(deskGroup);
  colliders.push({ minX: -2.05, maxX: 2.05, minZ: 6.55, maxZ: 7.82 });

  // Blue Vent Control Terminal & Red Power Panel Terminal side-by-side inside Security Office
  const ventBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.72, 0.48)), darkSteelMat);
  ventBox.position.set(2.95, 1.25, 6.62);
  group.add(ventBox);
  const ventScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.66, 0.48)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('VENTS', 'CHECK DUCTS', '#031333', '#38bdf8', maxAniso)) }))
  );
  ventScreen.position.set(2.95, 1.25, 6.88);
  group.add(ventScreen);

  // Red Power Generator & Flashlight Reboot Terminal (2D tablet!) right next to Vent Cams
  const powerBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.72, 0.48)), darkSteelMat);
  powerBox.position.set(4.35, 1.25, 6.62);
  group.add(powerBox);
  const powerScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.66, 0.48)),
    trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createSignTexture('POWER', 'GEN / REBOOT', '#2b0608', '#f87171', maxAniso)) }))
  );
  powerScreen.position.set(4.35, 1.25, 6.88);
  group.add(powerScreen);

  // Ceiling fan inside Security Office
  const ceilingFan = new THREE.Group();
  ceilingFan.position.set(0, CEILING_H - 0.52, 9.8);
  const fanHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12)), darkSteelMat);
  ceilingFan.add(fanHub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.03, 0.22)), darkSteelMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.cos((i * Math.PI) / 2) * 0.62, 0, Math.sin((i * Math.PI) / 2) * 0.62);
    ceilingFan.add(blade);
  }
  group.add(ceilingFan);

  // ---- Composite Dining Tables (Expanded Dining Hall) ----
  const runnerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c1d1f, roughness: 0.9, metalness: 0.02 }));
  const chairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.5, metalness: 0.55 }));
  const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.6, metalness: 0.1 }));

  const tablePositions: [number, number][] = [
    [-7.2, -19.5], [7.2, -19.5],
    [-7.2, -14.0], [7.2, -14.0],
    [-7.2, -8.5],  [7.2, -8.5],
    [-7.2, -3.0],  [7.2, -3.0],
    [-7.2, 1.8],   [7.2, 1.8],
    [-7.2, 22.0],  [7.2, 22.0],
  ];
  tablePositions.forEach(([tx, tz]) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);

    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.1, 1.4)), woodMat);
    top.position.y = 0.78;
    top.castShadow = !isSoftwareGl;
    top.receiveShadow = true;
    tGroup.add(top);

    const runner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.42, 0.02, 0.46)), runnerMat);
    runner.position.y = 0.84;
    tGroup.add(runner);

    for (const [lx, lz] of [[-1.4, -0.52], [1.4, -0.52], [-1.4, 0.52], [1.4, 0.52]]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 8)), chairMat);
      leg.position.set(lx, 0.39, lz);
      tGroup.add(leg);
    }

    for (const hx of [-0.95, 0.85]) {
      const hat = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.28, 10)), hatMat);
      hat.position.set(hx, 0.98, 0.18 * (hx > 0 ? 1 : -1));
      tGroup.add(hat);
    }

    // Realistic paper pizza tray & soda cups
    const tray = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.03, 14)), chairMat);
    tray.position.set(0, 0.86, 0);
    tGroup.add(tray);

    group.add(tGroup);
    colliders.push({ minX: tx - 1.75, maxX: tx + 1.75, minZ: tz - 0.74, maxZ: tz + 0.74 });
  });

  // ---- Structural Pillars (Grand Lobby & Dining corners) ----
  const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x201e22, roughness: 0.88, metalness: 0.08 }));
  for (const [px, pz] of [[-12.8, -1.0], [12.8, -1.0], [-12.8, 15.0], [12.8, 15.0], [-8.2, 29.0], [8.2, 29.0]]) {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, CEILING_H, 0.95)), pillarMat);
    pillar.position.set(px, CEILING_H / 2, pz);
    pillar.castShadow = !isSoftwareGl;
    pillar.receiveShadow = true;
    group.add(pillar);
    colliders.push({ minX: px - 0.5, maxX: px + 0.5, minZ: pz - 0.5, maxZ: pz + 0.5 });
  }

  // ---- 8 Big Steel Hiding Lockers ----
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.48, depthWrite: false })
  );
  LOCKERS.forEach((lk) => {
    const lGroup = new THREE.Group();
    lGroup.position.set(lk.x, 0, lk.z);
    lGroup.rotation.y = lk.facingY;

    const shadowPad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.7, 1.5)), contactShadowMat);
    shadowPad.rotation.x = -Math.PI / 2;
    shadowPad.position.set(0, 0.015, 0.15);
    lGroup.add(shadowPad);

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.12, 0.96)), darkSteelMat);
    plinth.position.y = 0.06;
    lGroup.add(plinth);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 2.38, 0.98)), lockerBodyMat);
    body.position.y = 1.31;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    lGroup.add(body);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.12, 1.04)), darkSteelMat);
    cap.position.y = 2.55;
    lGroup.add(cap);

    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 2.24, 0.06)), lockerDoorMat);
    door.position.set(0, 1.31, 0.51);
    lGroup.add(door);

    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.09)), darkSteelMat);
    handle.position.set(0.38, 1.25, 0.56);
    lGroup.add(handle);

    group.add(lGroup);
    colliders.push({
      minX: lk.x - 0.68,
      maxX: lk.x + 0.68,
      minZ: lk.z - 0.68,
      maxZ: lk.z + 0.68,
    });
  });

  // ---- Restaurant Exit Double Doors (Grand South Wall at z = 35.95) ----
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1620,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
    })
  );
  const doorFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b434d, roughness: 0.28, metalness: 0.88 }));

  for (const dx of [-1.12, 1.12]) {
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 3.05, 0.14)), doorFrameMat);
    panel.position.set(dx, 1.525, 35.92);
    group.add(panel);
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.52, 1.92)), glassMat);
    pane.position.set(dx, 1.8, 35.82);
    pane.rotation.y = Math.PI;
    group.add(pane);
    const pushBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.1, 0.14)), doorFrameMat);
    pushBar.position.set(dx, 1.1, 35.75);
    group.add(pushBar);
  }

  const exitSignMat = trackMat(new THREE.MeshBasicMaterial({ map: exitSignLockedTex }));
  const exitSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 0.95)), exitSignMat);
  exitSign.position.set(0, 3.6, 35.62);
  exitSign.rotation.y = Math.PI;
  group.add(exitSign);

  // ---- 6 Interactive 3D Task Stations (Cleaning, Fixing, Repairs) ----
  const taskObjects: TaskObj[] = [];
  const spillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a1c,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
    })
  );
  const coneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 }));
  const panelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.4, metalness: 0.78 }));

  PIZZERIA_TASKS.forEach((t) => {
    const propGroup = new THREE.Group();
    propGroup.position.set(t.x, 0, t.z);

    const isClean = t.kind === 'clean';
    const beaconColor = isClean ? 0x38bdf8 : 0xf59e0b;
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: beaconColor }));

    if (isClean) {
      const puddle = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.15, 18)), spillMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.y = 0.02;
      propGroup.add(puddle);

      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.72, 4)), coneMat);
      cone.position.set(0.65, 0.36, -0.55);
      cone.rotation.y = Math.PI / 4;
      propGroup.add(cone);

      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.04, 8, 24)), beaconMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.04;
      propGroup.add(ring);
    } else {
      const stand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.45, 0.65)), panelMat);
      stand.position.y = 0.725;
      stand.castShadow = !isSoftwareGl;
      propGroup.add(stand);

      const orb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.08)), beaconMat);
      orb.position.set(0, 1.12, 0.34);
      propGroup.add(orb);
      const orbBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.08)), beaconMat);
      orbBack.position.set(0, 1.12, -0.34);
      propGroup.add(orbBack);
    }

    const beaconTop = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), beaconMat);
    beaconTop.position.set(0, 1.95, 0);
    propGroup.add(beaconTop);

    const light = new THREE.PointLight(beaconColor, 8.5, 9, 2);
    light.position.set(0, 1.65, 0);
    propGroup.add(light);

    group.add(propGroup);
    taskObjects.push({ id: t.id, beaconMat, light, propGroup });
  });

  // ---- Darker, Moodier Atmospheric Lighting Rig across Big 72m x 66m Wings ----
  const hemi = new THREE.HemisphereLight(0x283652, 0x110c08, 0.46);
  group.add(hemi);

  const moonKey = new THREE.DirectionalLight(0x9bb8e8, 0.32);
  moonKey.position.set(14, 24, -8);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.camera.near = 1;
    moonKey.shadow.camera.far = 95;
    moonKey.shadow.camera.left = -38;
    moonKey.shadow.camera.right = 38;
    moonKey.shadow.camera.top = 38;
    moonKey.shadow.camera.bottom = -38;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.03;
  }
  group.add(moonKey);

  const fixtureMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6c89a }));
  const pointConfigs: { x: number; z: number; color: number; intensity: number; dist: number; speed: number }[] = [
    { x: 0, z: -24.0, color: 0xffb36b, intensity: 24, dist: 24, speed: 5.5 },   // Show Stage
    { x: 0, z: -9.5, color: 0xffe0b2, intensity: 20, dist: 25, speed: 2.8 },    // Grand Dining Hall
    { x: 0, z: 9.2, color: 0xc2ead8, intensity: 15, dist: 15, speed: 4.1 },     // Security Office
    { x: 0, z: 24.0, color: 0xffe8c2, intensity: 17, dist: 22, speed: 3.1 },    // Grand South Lobby
    { x: -26.0, z: -20.0, color: 0xc084fc, intensity: 18, dist: 22, speed: 6.2 }, // Pirate Cove
    { x: 26.0, z: -20.0, color: 0x38bdf8, intensity: 18, dist: 22, speed: 3.4 },  // Arcade
    { x: -26.0, z: 6.5, color: 0xfb923c, intensity: 16, dist: 20, speed: 4.8 },   // Parts & Service
    { x: 26.0, z: 6.5, color: 0x4ade80, intensity: 16, dist: 20, speed: 3.9 },    // Kitchen
    { x: -26.0, z: 26.5, color: 0xf472b6, intensity: 16, dist: 20, speed: 5.0 },  // Prize Corner
    { x: 26.0, z: 26.5, color: 0xfacc15, intensity: 16, dist: 20, speed: 4.4 },   // Party Rooms
  ];
  // ---- Overhead Steel Ceiling Ductwork & Pipes for realistic industrial depth ----
  const ductMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x333c46, roughness: 0.36, metalness: 0.78 }));
  const ductSpans: [number, number, number, number][] = [
    [0, -6, 0.9, 52],
    [-19, 0, 0.75, 58],
    [19, 0, 0.75, 58],
    [0, 18, 66, 0.75],
    [0, -14, 66, 0.75],
  ];
  ductSpans.forEach(([dx, dz, sx, sz]) => {
    const duct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, 0.36, sz)), ductMat);
    duct.position.set(dx, CEILING_H - 0.22, dz);
    group.add(duct);
  });

  const roomLights: THREE.PointLight[] = [];
  const lightBeamGeo = trackGeo(new THREE.ConeGeometry(2.8, 3.6, 16, 1, true));
  pointConfigs.forEach((cfg, idx) => {
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.12, 0.42)), ductMat);
    housing.position.set(cfg.x, CEILING_H - 0.06, cfg.z);
    group.add(housing);
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.06, 0.28)), fixtureMat);
    bulb.position.set(cfg.x, CEILING_H - 0.1, cfg.z);
    group.add(bulb);

    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const beam = new THREE.Mesh(lightBeamGeo, beamMat);
    beam.position.set(cfg.x, CEILING_H - 1.9, cfg.z);
    group.add(beam);

    const pLight = new THREE.PointLight(cfg.color, cfg.intensity * 1.15, cfg.dist, 1.85);
    pLight.position.set(cfg.x, CEILING_H - 0.45, cfg.z);
    group.add(pLight);
    roomLights.push(pLight);
    flickerLights.push({ light: pLight, base: cfg.intensity * 1.15, speed: cfg.speed, phase: idx * 2.1 });
  });

  const exitLight = new THREE.PointLight(0xef4444, 22, 16, 2);
  exitLight.position.set(0, 3.2, 34.4);
  group.add(exitLight);

  return {
    group,
    colliders,
    lockers: LOCKERS,
    officeDoors,
    taskObjects,
    roomLights,
    hemiLight: hemi,
    moonLight: moonKey,
    powerResetLight,
    powerResetMat,
    cameraDeskPos: new THREE.Vector3(CAMERA_DESK_INTERACT.x, 0, CAMERA_DESK_INTERACT.z),
    exitDoorPos: new THREE.Vector3(EXIT_DOOR_POS.x, 0, EXIT_DOOR_POS.z),
    ceilingFan,
    exitLight,
    exitSignMat,
    exitSignLockedTex,
    exitSignOpenTex,
    flickerLights,
    texturesToDispose,
    geometriesToDispose,
    materialsToDispose,
  };
}
