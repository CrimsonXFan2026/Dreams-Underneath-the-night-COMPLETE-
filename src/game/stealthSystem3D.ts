import * as THREE from 'three';
import { WallBox } from './freedom3D';

export interface HidingLockerDef {
  id: string;
  label: string;
  zone: string;
  x: number;
  y: number;
  z: number;
  /** Facing angle in radians (0 = faces +Z, PI = faces -Z, PI/2 = faces +X, -PI/2 = faces -X) */
  facingYaw: number;
}

/**
 * Physical 3D hiding lockers distributed across key town landmarks so stealth
 * works in the Pizzeria, Hotel Lobby, Faz-National Bank, and Central Precinct.
 */
export const HIDING_LOCKERS: HidingLockerDef[] = [
  {
    id: 'piz_west',
    label: 'Pizzeria West Hall Locker',
    zone: 'Pizzeria West Hall',
    x: -68.1,
    y: 0,
    z: -56.2,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'piz_east',
    label: 'Pizzeria East Hall Locker',
    zone: 'Pizzeria East Hall',
    x: -43.9,
    y: 0,
    z: -58.5,
    facingYaw: -Math.PI / 2,
  },
  {
    id: 'piz_back',
    label: 'Pizzeria Backroom Locker',
    zone: 'Pizzeria Backroom',
    x: -67.6,
    y: 0,
    z: -72.8,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'piz_stage',
    label: 'Stage Side Alcove Locker',
    zone: 'Pizzeria Stage Alcove',
    x: -44.1,
    y: 0,
    z: -72.2,
    facingYaw: -Math.PI / 2,
  },
  {
    id: 'hotel_lobby',
    label: 'Hotel Lobby Locker',
    zone: 'Hotel Lobby',
    x: 157.8,
    y: 0,
    z: 62.0,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'bank_vault',
    label: 'Bank Vault Hall Locker',
    zone: 'Faz-National Bank',
    x: 17.5,
    y: 0,
    z: 62.4,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'town_precinct',
    label: 'Central Office Locker',
    zone: 'Town Precinct',
    x: -27.8,
    y: 0,
    z: 50.5,
    facingYaw: Math.PI,
  },
];

/**
 * Compute world-space camera position & outward yaw when peeking from inside a locker.
 * Camera yaw in this engine uses fwd = (-sin(yaw), -cos(yaw)).
 */
export function getLockerPeekPose(locker: HidingLockerDef): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  const dirX = Math.sin(locker.facingYaw);
  const dirZ = Math.cos(locker.facingYaw);
  // Looking outward along (dirX, dirZ) => -sin(yaw) = dirX, -cos(yaw) = dirZ
  const yaw = Math.atan2(-dirX, -dirZ);
  return {
    x: locker.x + dirX * 0.28,
    y: locker.y + 1.56,
    z: locker.z + dirZ * 0.28,
    yaw,
  };
}

/**
 * Compute exit position directly in front of the locker door.
 */
export function getLockerExitPos(locker: HidingLockerDef): {
  x: number;
  y: number;
  z: number;
} {
  const dirX = Math.sin(locker.facingYaw);
  const dirZ = Math.cos(locker.facingYaw);
  return {
    x: locker.x + dirX * 1.28,
    y: locker.y,
    z: locker.z + dirZ * 1.28,
  };
}

/**
 * Fast sampled line-of-sight test against solid wall colliders (ignoring tiny low props).
 */
export function canBotSeePlayer(
  botX: number,
  botZ: number,
  playerX: number,
  playerZ: number,
  colliders: WallBox[],
  range = 20
): boolean {
  const dx = playerX - botX;
  const dz = playerZ - botZ;
  const dist = Math.hypot(dx, dz);
  if (dist > range) return false;
  if (dist < 1.8) return true;

  const steps = Math.max(4, Math.min(28, Math.ceil(dist / 0.85)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = botX + dx * t;
    const sz = botZ + dz * t;
    for (let c = 0; c < colliders.length; c++) {
      const box = colliders[c];
      if (sx > box.minX + 0.08 && sx < box.maxX - 0.08 && sz > box.minZ + 0.08 && sz < box.maxZ - 0.08) {
        return false;
      }
    }
  }
  return true;
}

interface LockerMeshEntry {
  def: HidingLockerDef;
  group: THREE.Group;
  doorPivot: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
  openAmt: number;
  targetOpen: number;
  bangShake: number;
  alertState: 'idle' | 'motion' | 'danger';
}

export interface StealthLockersSystem {
  lockers: HidingLockerDef[];
  getNearestLocker: (px: number, py: number, pz: number, maxDist?: number) => HidingLockerDef | null;
  getLockerById: (id: string | null) => HidingLockerDef | null;
  setLockerDoorOpen: (id: string, open: boolean) => void;
  setLockerStatus: (id: string, status: 'idle' | 'motion' | 'danger') => void;
  triggerLockerShake: (id: string, strength?: number) => void;
  update: (dt: number, time: number) => void;
  dispose: () => void;
}

function makeLockerDoorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Brushed slate industrial metal
    const grad = ctx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.45, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle metallic vertical grain
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < 256; x += 6) {
      ctx.fillRect(x, 0, 1, 512);
    }

    // Outer door bevel
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 492);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 224, 480);

    // Top louvered peek vents (signature silhouette)
    for (let i = 0; i < 6; i++) {
      const y = 78 + i * 24;
      ctx.fillStyle = '#020617';
      ctx.fillRect(42, y, 172, 13);
      ctx.fillStyle = '#475569';
      ctx.fillRect(42, y + 13, 172, 3);
    }

    // Bottom vents
    for (let i = 0; i < 4; i++) {
      const y = 376 + i * 22;
      ctx.fillStyle = '#020617';
      ctx.fillRect(42, y, 172, 11);
      ctx.fillStyle = '#334155';
      ctx.fillRect(42, y + 11, 172, 2);
    }

    // Crisp yellow/black hazard hide emblem
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(68, 256, 120, 44);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(68, 256, 120, 44);
    ctx.fillStyle = '#fcd34d';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HIDE [E]', 128, 285);

    // Small nameplate strip
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(96, 36, 64, 16);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('LOCKER', 128, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStealthLockers3D(
  scene: THREE.Scene,
  maxAniso: number
): StealthLockersSystem {
  const root = new THREE.Group();
  root.name = 'stealth_lockers_3d';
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

  const doorTex = makeLockerDoorTexture();
  doorTex.anisotropy = maxAniso;
  texs.push(doorTex);

  const bodyMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 })
  );
  const innerMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.9, side: THREE.DoubleSide })
  );
  const doorFrontMat = trackM(
    new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.4, metalness: 0.6 })
  );
  const handleMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 })
  );
  const trimMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5, metalness: 0.2 })
  );

  // Shared geometries for fast instancing footprint
  const sideGeo = trackG(new THREE.BoxGeometry(0.08, 2.35, 0.88));
  const backGeo = trackG(new THREE.BoxGeometry(1.06, 2.35, 0.08));
  const capGeo = trackG(new THREE.BoxGeometry(1.12, 0.1, 0.92));
  const doorGeo = trackG(new THREE.BoxGeometry(0.96, 2.18, 0.06));
  const handleGeo = trackG(new THREE.BoxGeometry(0.05, 0.26, 0.09));
  const stripGeo = trackG(new THREE.BoxGeometry(1.08, 0.06, 0.08));
  const ledGeo = trackG(new THREE.BoxGeometry(0.18, 0.06, 0.06));

  const entries: LockerMeshEntry[] = HIDING_LOCKERS.map((def) => {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);
    group.rotation.y = def.facingYaw;

    // Outer steel shell (open front for peekable interior)
    const leftWall = new THREE.Mesh(sideGeo, bodyMat);
    leftWall.position.set(-0.49, 1.175, 0);
    const rightWall = new THREE.Mesh(sideGeo, bodyMat);
    rightWall.position.set(0.49, 1.175, 0);
    const backWall = new THREE.Mesh(backGeo, bodyMat);
    backWall.position.set(0, 1.175, -0.4);
    const backInner = new THREE.Mesh(backGeo, innerMat);
    backInner.position.set(0, 1.175, -0.35);
    const roof = new THREE.Mesh(capGeo, bodyMat);
    roof.position.set(0, 2.36, 0);
    const floor = new THREE.Mesh(capGeo, bodyMat);
    floor.position.set(0, 0.05, 0);
    const hazardTop = new THREE.Mesh(stripGeo, trimMat);
    hazardTop.position.set(0, 2.28, 0.44);

    // Subtle status LED above door (green=safe, amber=motion, red=danger/banging)
    const ledMat = trackM(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(0, 2.36, 0.46);

    // Hinged door pivoting from left front jamb
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.48, 1.17, 0.42);
    const doorPanel = new THREE.Mesh(doorGeo, doorFrontMat);
    doorPanel.position.set(0.48, 0, 0);
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(0.84, 0.02, 0.06);
    doorPivot.add(doorPanel, handle);

    group.add(leftWall, rightWall, backWall, backInner, roof, floor, hazardTop, ledMesh, doorPivot);
    root.add(group);

    return {
      def,
      group,
      doorPivot,
      ledMat,
      openAmt: 0,
      targetOpen: 0,
      bangShake: 0,
      alertState: 'idle',
    };
  });

  const entryMap = new Map<string, LockerMeshEntry>();
  entries.forEach((e) => entryMap.set(e.def.id, e));

  const getNearestLocker = (px: number, py: number, pz: number, maxDist = 2.9): HidingLockerDef | null => {
    let best: HidingLockerDef | null = null;
    let bestD = maxDist;
    for (const e of entries) {
      if (Math.abs(py - e.def.y) > 2.4) continue;
      const d = Math.hypot(px - e.def.x, pz - e.def.z);
      if (d < bestD) {
        bestD = d;
        best = e.def;
      }
    }
    return best;
  };

  const getLockerById = (id: string | null): HidingLockerDef | null => {
    if (!id) return null;
    return entryMap.get(id)?.def ?? null;
  };

  const setLockerDoorOpen = (id: string, open: boolean) => {
    const e = entryMap.get(id);
    if (e) e.targetOpen = open ? 1 : 0;
  };

  const setLockerStatus = (id: string, status: 'idle' | 'motion' | 'danger') => {
    const e = entryMap.get(id);
    if (e) e.alertState = status;
  };

  const triggerLockerShake = (id: string, strength = 1) => {
    const e = entryMap.get(id);
    if (e) e.bangShake = Math.min(1.2, Math.max(e.bangShake, strength));
  };

  const update = (dt: number, time: number) => {
    for (const e of entries) {
      e.openAmt += (e.targetOpen - e.openAmt) * Math.min(1, dt * 8.5);
      // Swing outward to left
      const shakeAngle = e.bangShake > 0.01 ? Math.sin(time * 52) * 0.08 * e.bangShake : 0;
      e.doorPivot.rotation.y = -e.openAmt * 1.65 + shakeAngle;

      if (e.bangShake > 0) {
        e.bangShake = Math.max(0, e.bangShake - dt * 2.2);
        e.group.position.x = e.def.x + (Math.random() - 0.5) * 0.05 * e.bangShake;
        e.group.position.z = e.def.z + (Math.random() - 0.5) * 0.05 * e.bangShake;
      } else {
        e.group.position.x = e.def.x;
        e.group.position.z = e.def.z;
      }

      if (e.alertState === 'danger') {
        e.ledMat.color.setHex(Math.sin(time * 18) > 0 ? 0xef4444 : 0x450a0a);
      } else if (e.alertState === 'motion') {
        e.ledMat.color.setHex(0xf59e0b);
      } else {
        e.ledMat.color.setHex(0x22c55e);
      }
    }
  };

  const dispose = () => {
    scene.remove(root);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return {
    lockers: HIDING_LOCKERS,
    getNearestLocker,
    getLockerById,
    setLockerDoorOpen,
    setLockerStatus,
    triggerLockerShake,
    update,
    dispose,
  };
}
