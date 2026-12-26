import * as THREE from 'three';
import { WallBox, resolveCircleCollisions } from './freedom3D';
import { preloadSpriteFrames, requestKeyedSpriteCanvas } from './freeRoam3D';
import { ANIMATRONIC_NAMES, AnimatronicId, getSpriteFrame } from './types';

export interface RpAnimatronicEntity {
  id: AnimatronicId;
  name: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  baseSpeed: number;
  fooledByMask: boolean;
  stunTimer: number;
  patrolWait: number;
  aggro: boolean;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  appliedUrl: string;
}

export interface RpAnimatronicSystem {
  entities: RpAnimatronicEntity[];
  update: (
    dt: number,
    playerX: number,
    playerZ: number,
    workingRp: boolean,
    maskOn: boolean,
    paused: boolean,
    camera: THREE.Camera,
    spriteClock: number,
    colliders: WallBox[]
  ) => { killedBy: string | null; nearestDist: number };
  flashStun: (playerX: number, playerZ: number, playerYaw: number) => string | null;
  dispose: () => void;
}

const RP_BOT_DEFS: {
  id: AnimatronicId;
  homeX: number;
  homeZ: number;
  speed: number;
  fooledByMask: boolean;
}[] = [
  { id: 'freddy', homeX: -56, homeZ: -69, speed: 4.9, fooledByMask: true },
  { id: 'bonnie', homeX: -63, homeZ: -63, speed: 5.2, fooledByMask: true },
  { id: 'chica', homeX: -49, homeZ: -63, speed: 5.0, fooledByMask: true },
  { id: 'foxy', homeX: -56, homeZ: -58, speed: 6.1, fooledByMask: false },
  { id: 'springtrap', homeX: -62, homeZ: -71, speed: 5.4, fooledByMask: false },
];

export function isInsidePizzeria(x: number, z: number): boolean {
  return x >= -70.5 && x <= -41.5 && z >= -76.5 && z <= -50.5;
}

export function createRpAnimatronicSystem(
  scene: THREE.Scene,
  maxAniso: number
): RpAnimatronicSystem {
  const preloadUrls = RP_BOT_DEFS.flatMap((d) => [
    getSpriteFrame(d.id, 'walk', 0),
    getSpriteFrame(d.id, 'flash', 0),
  ]);
  preloadSpriteFrames(preloadUrls);

  const spriteTexMap = new Map<string, THREE.CanvasTexture>();
  const planeGeo = new THREE.PlaneGeometry(1.9, 2.55);

  const getFreshTex = (url: string): THREE.CanvasTexture | null => {
    const existing = spriteTexMap.get(url);
    if (existing) return existing;
    const canvas = requestKeyedSpriteCanvas(url);
    if (!canvas) return null;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    spriteTexMap.set(url, tex);
    return tex;
  };

  const entities: RpAnimatronicEntity[] = RP_BOT_DEFS.map((def) => {
    const spriteMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      alphaTest: 0.06,
      side: THREE.DoubleSide,
      fog: false,
    });
    const spriteMesh = new THREE.Mesh(planeGeo, spriteMat);
    spriteMesh.position.set(def.homeX, 1.32, def.homeZ);
    scene.add(spriteMesh);

    return {
      id: def.id,
      name: ANIMATRONIC_NAMES[def.id],
      x: def.homeX,
      z: def.homeZ,
      homeX: def.homeX,
      homeZ: def.homeZ,
      targetX: def.homeX,
      targetZ: def.homeZ,
      baseSpeed: def.speed,
      fooledByMask: def.fooledByMask,
      stunTimer: 0,
      patrolWait: 0.5 + Math.random() * 1.5,
      aggro: false,
      spriteMesh,
      spriteMat,
      appliedUrl: '',
    };
  });

  const pickPatrolPoint = (bot: RpAnimatronicEntity) => {
    bot.targetX = -67 + Math.random() * 22;
    bot.targetZ = -73 + Math.random() * 18;
  };

  const update: RpAnimatronicSystem['update'] = (
    dt,
    playerX,
    playerZ,
    workingRp,
    maskOn,
    paused,
    camera,
    spriteClock,
    colliders
  ) => {
    let killedBy: string | null = null;
    let nearestDist = 999;

    const inPizzeriaZone = xInPizzeriaArea(playerX, playerZ);
    const frameTick = Math.floor(spriteClock * 6);

    for (const bot of entities) {
      const url = getSpriteFrame(bot.id, bot.stunTimer > 0 ? 'flash' : 'walk', frameTick);
      if (url !== bot.appliedUrl) {
        const tex = getFreshTex(url);
        if (tex) {
          bot.spriteMat.map = tex;
          bot.spriteMat.opacity = 1;
          bot.spriteMat.needsUpdate = true;
          bot.appliedUrl = url;
        }
      }

      bot.spriteMesh.position.set(bot.x, 1.32, bot.z);
      bot.spriteMesh.lookAt(camera.position.x, 1.32, camera.position.z);

      if (paused) continue;

      if (bot.stunTimer > 0) {
        bot.stunTimer = Math.max(0, bot.stunTimer - dt);
        continue;
      }

      const dPlayer = Math.hypot(playerX - bot.x, playerZ - bot.z);
      if (dPlayer < nearestDist) nearestDist = dPlayer;

      const seesTarget =
        (inPizzeriaZone || (workingRp && dPlayer < 32)) && !(maskOn && bot.fooledByMask);

      if (seesTarget && dPlayer < (workingRp ? 30 : 20)) {
        bot.aggro = true;
      } else if (!inPizzeriaZone && (!workingRp || dPlayer > 36)) {
        bot.aggro = false;
      }

      let gx = bot.targetX;
      let gz = bot.targetZ;
      let speed = bot.baseSpeed * 0.45;

      if (bot.aggro && seesTarget) {
        // Guide through Pizzeria open doorway at x = -56, z = -51 if crossing threshold
        const botInside = isInsidePizzeria(bot.x, bot.z);
        const targetInside = isInsidePizzeria(playerX, playerZ);
        if (botInside !== targetInside && Math.hypot(bot.x - -56, bot.z - -51.5) > 2.2) {
          gx = -56;
          gz = -51.5;
        } else {
          gx = playerX;
          gz = playerZ;
        }
        speed = bot.baseSpeed * (workingRp ? 1.05 : 0.92);
      } else {
        if (!isInsidePizzeria(bot.x, bot.z)) {
          gx = -56;
          gz = -53;
          speed = bot.baseSpeed * 0.72;
        } else if (Math.hypot(bot.x - bot.targetX, bot.z - bot.targetZ) < 1.2) {
          bot.patrolWait -= dt;
          if (bot.patrolWait <= 0) {
            pickPatrolPoint(bot);
            bot.patrolWait = 1.2 + Math.random() * 2.0;
          }
          continue;
        }
      }

      const dx = gx - bot.x;
      const dz = gz - bot.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        const step = Math.min(len, speed * dt);
        const resolved = resolveCircleCollisions(
          bot.x + (dx / len) * step,
          bot.z + (dz / len) * step,
          0.48,
          colliders
        );
        bot.x = resolved.x;
        bot.z = resolved.z;
      }

      // Kill check even in RP!
      const dAfter = Math.hypot(playerX - bot.x, playerZ - bot.z);
      if (dAfter < 1.38 && bot.aggro && !(maskOn && bot.fooledByMask)) {
        killedBy = bot.name;
      }
    }

    return { killedBy, nearestDist };
  };

  const flashStun: RpAnimatronicSystem['flashStun'] = (playerX, playerZ, playerYaw) => {
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    let hitName: string | null = null;
    for (const bot of entities) {
      const dx = bot.x - playerX;
      const dz = bot.z - playerZ;
      const d = Math.hypot(dx, dz);
      if (d > 14) continue;
      const dot = d > 0.01 ? (dx * fwdX + dz * fwdZ) / d : 1;
      if (dot > 0.35 || d < 3.5) {
        bot.stunTimer = 5.0;
        bot.aggro = false;
        hitName = bot.name;
      }
    }
    return hitName;
  };

  const dispose = () => {
    for (const bot of entities) {
      scene.remove(bot.spriteMesh);
      bot.spriteMat.dispose();
    }
    spriteTexMap.forEach((t) => t.dispose());
    spriteTexMap.clear();
    planeGeo.dispose();
  };

  return { entities, update, flashStun, dispose };
}

function xInPizzeriaArea(x: number, z: number): boolean {
  return x >= -71 && x <= -41 && z >= -77 && z <= -46;
}
