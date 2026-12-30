import * as THREE from 'three';
import { WallBox, resolveCircleCollisions } from './freedom3D';
import { preloadSpriteFrames, requestKeyedSpriteCanvas } from './freeRoam3D';
import { canBotSeePlayer, HIDING_LOCKERS } from './stealthSystem3D';
import { ANIMATRONIC_NAMES, AnimatronicId, getSpriteFrame } from './types';

export interface RpStealthInput {
  isHiding: boolean;
  hidingLockerId: string | null;
  hidingLockerPos: { x: number; z: number } | null;
  holdingBreath: boolean;
  /** Set on the single frame the player climbs inside a locker */
  justHidLockerId: string | null;
  /** True if the player slammed the locker while sprinting */
  loudSlam: boolean;
  /** Set on the frame breath exhausts & player gasps loudly */
  gaspedThisFrame: boolean;
  blackoutActive: boolean;
}

export interface RpAnimatronicStepEvent {
  id: AnimatronicId;
  dist: number;
}

export interface RpAnimatronicUpdateResult {
  killedBy: string | null;
  nearestDist: number;
  nearestBotId: AnimatronicId | null;
  bangingLockerId: string | null;
  bangingByName: string | null;
  yankedFromLockerBy: string | null;
  sawHideBy: string | null;
  motionAlertLabel: string | null;
  stepEvents: RpAnimatronicStepEvent[];
}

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
  hasKnife: boolean;
  stunTimer: number;
  patrolWait: number;
  aggro: boolean;
  // Stealth & locker-catch state
  alertLockerId: string | null;
  alertX: number;
  alertZ: number;
  alertTimer: number;
  sawPlayerHide: boolean;
  bangTimer: number;
  bangPulseAccum: number;
  stepAccum: number;
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  knifeMesh: THREE.Group;
  appliedUrl: string;
  walkPhase: number;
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
    colliders: WallBox[],
    stealth?: RpStealthInput
  ) => RpAnimatronicUpdateResult;
  flashStun: (playerX: number, playerZ: number, playerYaw: number) => string | null;
  dispose: () => void;
}

type BotZone = 'pizzeria' | 'hotel' | 'bank_town';

const RP_BOT_DEFS: {
  id: AnimatronicId;
  homeX: number;
  homeZ: number;
  speed: number;
  fooledByMask: boolean;
  zone: BotZone;
}[] = [
  { id: 'freddy', homeX: -56, homeZ: -69, speed: 4.9, fooledByMask: true, zone: 'pizzeria' },
  { id: 'bonnie', homeX: -63, homeZ: -63, speed: 5.2, fooledByMask: true, zone: 'pizzeria' },
  { id: 'chica', homeX: -49, homeZ: -63, speed: 5.0, fooledByMask: true, zone: 'pizzeria' },
  { id: 'foxy', homeX: -56, homeZ: -58, speed: 6.1, fooledByMask: false, zone: 'pizzeria' },
  { id: 'springtrap', homeX: -62, homeZ: -71, speed: 5.4, fooledByMask: false, zone: 'pizzeria' },
  { id: 'w_golden_freddy', homeX: 160, homeZ: 60, speed: 5.3, fooledByMask: false, zone: 'hotel' },
  { id: 'n_freddy', homeX: 14, homeZ: 58, speed: 5.5, fooledByMask: true, zone: 'bank_town' },
];

export function isInsidePizzeria(x: number, z: number): boolean {
  return x >= -70.5 && x <= -41.5 && z >= -76.5 && z <= -50.5;
}

function isInsideZone(x: number, z: number, zone: BotZone): boolean {
  if (zone === 'pizzeria') return isInsidePizzeria(x, z);
  if (zone === 'hotel') return x >= 150 && x <= 169 && z >= 51 && z <= 73;
  return x >= -33 && x <= 33 && z >= 46 && z <= 71;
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
  const knifeHandleGeo = new THREE.BoxGeometry(0.08, 0.08, 0.24);
  const knifeBladeGeo = new THREE.BoxGeometry(0.03, 0.08, 0.42);
  const knifeHandleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 });
  const knifeBladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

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

    const knifeMesh = new THREE.Group();
    const handle = new THREE.Mesh(knifeHandleGeo, knifeHandleMat);
    knifeMesh.add(handle);
    const blade = new THREE.Mesh(knifeBladeGeo, knifeBladeMat);
    blade.position.set(0, 0, -0.32);
    knifeMesh.add(blade);
    knifeMesh.position.set(0.65, -0.1, 0.25);
    knifeMesh.rotation.set(-0.2, 0, -0.2);
    knifeMesh.visible = false;
    spriteMesh.add(knifeMesh);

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
      hasKnife: false,
      stunTimer: 0,
      patrolWait: 0.5 + Math.random() * 1.5,
      aggro: false,
      alertLockerId: null,
      alertX: def.homeX,
      alertZ: def.homeZ,
      alertTimer: 0,
      sawPlayerHide: false,
      bangTimer: 0,
      bangPulseAccum: 0,
      stepAccum: Math.random() * 0.4,
      spriteMesh,
      spriteMat,
      knifeMesh,
      appliedUrl: '',
      walkPhase: Math.random() * Math.PI * 2,
    };
  });

  const botZones = new Map<AnimatronicId, BotZone>(RP_BOT_DEFS.map((d) => [d.id, d.zone]));

  const pickPatrolPoint = (bot: RpAnimatronicEntity) => {
    const z = botZones.get(bot.id) || 'pizzeria';
    if (z === 'hotel') {
      bot.targetX = 152 + Math.random() * 15;
      bot.targetZ = 53 + Math.random() * 17;
    } else if (z === 'bank_town') {
      bot.targetX = -30 + Math.random() * 60;
      bot.targetZ = 48 + Math.random() * 20;
    } else {
      bot.targetX = -67 + Math.random() * 22;
      bot.targetZ = -73 + Math.random() * 18;
    }
  };

  let motionAlertCooldown = 0;

  const update: RpAnimatronicSystem['update'] = (
    dt,
    playerX,
    playerZ,
    workingRp,
    maskOn,
    paused,
    camera,
    spriteClock,
    colliders,
    stealth
  ) => {
    let killedBy: string | null = null;
    let nearestDist = 999;
    let nearestBotId: AnimatronicId | null = null;
    let bangingLockerId: string | null = null;
    let bangingByName: string | null = null;
    let yankedFromLockerBy: string | null = null;
    let sawHideBy: string | null = null;
    let motionAlertLabel: string | null = null;
    const stepEvents: RpAnimatronicStepEvent[] = [];

    if (motionAlertCooldown > 0) motionAlertCooldown = Math.max(0, motionAlertCooldown - dt);

    const isHiding = Boolean(stealth?.isHiding);
    const hidingLockerId = stealth?.hidingLockerId ?? null;
    const hidingLockerPos = stealth?.hidingLockerPos ?? null;
    const holdingBreath = Boolean(stealth?.holdingBreath);
    const justHidLockerId = stealth?.justHidLockerId ?? null;
    const loudSlam = Boolean(stealth?.loudSlam);
    const gaspedThisFrame = Boolean(stealth?.gaspedThisFrame);
    const blackoutBoost = stealth?.blackoutActive ? 1.12 : 1.0;

    // On the exact frame the player climbs into a locker: check line-of-sight & loud slam!
    if (justHidLockerId && hidingLockerPos) {
      for (const bot of entities) {
        if (bot.stunTimer > 0) continue;
        const losRange = bot.id === 'foxy' ? 24 : 18;
        const saw = canBotSeePlayer(bot.x, bot.z, hidingLockerPos.x, hidingLockerPos.z, colliders, losRange);
        const dist = Math.hypot(hidingLockerPos.x - bot.x, hidingLockerPos.z - bot.z);

        // If Foxy or any bot literally saw you jump in, OR you slammed the door sprinting within 18m:
        if (saw || (loudSlam && dist < 19)) {
          bot.alertLockerId = justHidLockerId;
          bot.alertX = hidingLockerPos.x;
          bot.alertZ = hidingLockerPos.z;
          bot.alertTimer = 11;
          bot.sawPlayerHide = saw;
          bot.bangTimer = 0;
          bot.bangPulseAccum = 0;
          if (saw && (!sawHideBy || bot.id === 'foxy')) {
            sawHideBy = bot.name;
          }
        }
      }
    }

    // If player gasped from running out of breath inside a locker, nearby bots immediately hear it
    if (isHiding && gaspedThisFrame && hidingLockerId && hidingLockerPos) {
      for (const bot of entities) {
        if (bot.stunTimer > 0) continue;
        const d = Math.hypot(hidingLockerPos.x - bot.x, hidingLockerPos.z - bot.z);
        if (d < 16) {
          bot.alertLockerId = hidingLockerId;
          bot.alertX = hidingLockerPos.x;
          bot.alertZ = hidingLockerPos.z;
          bot.alertTimer = 9;
          bot.sawPlayerHide = true;
          bot.bangTimer = 0;
          if (!sawHideBy) sawHideBy = bot.name;
        }
      }
    }

    const inPizzeriaZone = xInPizzeriaArea(playerX, playerZ);
    const frameTick = Math.floor(spriteClock * 6);

    for (const bot of entities) {
      bot.knifeMesh.visible = bot.hasKnife;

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

      const bobY = Math.sin(bot.walkPhase) * 0.04;
      bot.spriteMesh.position.set(bot.x, 1.32 + bobY, bot.z);
      bot.spriteMesh.lookAt(camera.position.x, 1.32 + bobY, camera.position.z);

      if (paused) continue;

      if (bot.stunTimer > 0) {
        bot.stunTimer = Math.max(0, bot.stunTimer - dt);
        bot.alertTimer = 0;
        bot.sawPlayerHide = false;
        bot.bangTimer = 0;
        continue;
      }

      const dPlayer = Math.hypot(playerX - bot.x, playerZ - bot.z);
      if (dPlayer < nearestDist) {
        nearestDist = dPlayer;
        nearestBotId = bot.id;
      }

      // Security camera motion alert when a bot slips near ANY of the 7 town lockers
      if (motionAlertCooldown <= 0 && (inPizzeriaZone || isHiding || dPlayer < 36)) {
        for (const lk of HIDING_LOCKERS) {
          if (Math.hypot(bot.x - lk.x, bot.z - lk.z) < 4.8 && dPlayer < 32) {
            motionAlertLabel = `CAM MOTION: ${bot.name} near ${lk.zone}`;
            motionAlertCooldown = 10.0;
            break;
          }
        }
      }

      // Clear stale locker alert if player exited the locker
      if (!isHiding && bot.alertLockerId) {
        bot.alertLockerId = null;
        bot.sawPlayerHide = false;
        bot.bangTimer = 0;
        bot.alertTimer = 0;
      }

      // While player hides inside a locker NOT holding breath, bots passing close hear breathing!
      if (
        isHiding &&
        hidingLockerId &&
        hidingLockerPos &&
        !holdingBreath &&
        !bot.alertLockerId &&
        dPlayer < (bot.id === 'foxy' ? 6.8 : 5.4)
      ) {
        bot.alertLockerId = hidingLockerId;
        bot.alertX = hidingLockerPos.x;
        bot.alertZ = hidingLockerPos.z;
        bot.alertTimer = 8;
        bot.sawPlayerHide = false;
      }

      if (bot.alertTimer > 0) {
        bot.alertTimer = Math.max(0, bot.alertTimer - dt);
        if (bot.alertTimer === 0) {
          bot.alertLockerId = null;
          bot.sawPlayerHide = false;
          bot.bangTimer = 0;
        }
      }

      const investigatingLocker = Boolean(isHiding && bot.alertLockerId && hidingLockerId === bot.alertLockerId);

      const myZone = botZones.get(bot.id) || 'pizzeria';
      const inOwnZone = isInsideZone(playerX, playerZ, myZone);
      const seesTarget =
        !isHiding &&
        (inOwnZone || (myZone === 'pizzeria' && inPizzeriaZone) || (workingRp && dPlayer < 32)) &&
        !(maskOn && bot.fooledByMask);

      if (bot.hasKnife && seesTarget && dPlayer < (workingRp ? 30 : 22)) {
        bot.aggro = true;
      } else if (!bot.hasKnife || isHiding || (!inOwnZone && (!workingRp || dPlayer > 36))) {
        bot.aggro = false;
      }

      let gx = bot.targetX;
      let gz = bot.targetZ;
      let speed = bot.baseSpeed * 0.45 * blackoutBoost;
      let moving = false;

      if (investigatingLocker && hidingLockerPos) {
        const dLocker = Math.hypot(hidingLockerPos.x - bot.x, hidingLockerPos.z - bot.z);
        if (dLocker <= 1.95) {
          // Arrived right outside the locker! Bang on the door!
          bangingLockerId = bot.alertLockerId;
          bangingByName = bot.name;
          bot.bangTimer += dt;
          bot.bangPulseAccum += dt;
          // If the bot saw the player hide (especially Foxy!) OR player still refuses to hold breath:
          const yankLimit = bot.sawPlayerHide ? (bot.id === 'foxy' ? 1.55 : 1.95) : 3.2;
          if (!bot.sawPlayerHide && holdingBreath && bot.bangTimer > 1.8) {
            // Player hid unseen and stayed totally silent -> bot gives up & leaves!
            bot.alertLockerId = null;
            bot.alertTimer = 0;
            bot.bangTimer = 0;
            pickPatrolPoint(bot);
          } else if (bot.bangTimer >= yankLimit) {
            yankedFromLockerBy = bot.name;
            bot.alertLockerId = null;
            bot.alertTimer = 0;
            bot.bangTimer = 0;
            bot.sawPlayerHide = false;
          }
          continue;
        } else {
          // Route through Pizzeria open doorway if crossing threshold
          const botInside = myZone === 'pizzeria' && isInsidePizzeria(bot.x, bot.z);
          const targetInside = myZone === 'pizzeria' && isInsidePizzeria(hidingLockerPos.x, hidingLockerPos.z);
          if (myZone === 'pizzeria' && botInside !== targetInside && Math.hypot(bot.x - -56, bot.z - -51.5) > 2.2) {
            gx = -56;
            gz = -51.5;
          } else {
            gx = hidingLockerPos.x;
            gz = hidingLockerPos.z;
          }
          speed = bot.baseSpeed * (bot.id === 'foxy' ? 1.18 : 0.96) * blackoutBoost;
          moving = true;
        }
      } else if (bot.aggro && bot.hasKnife && seesTarget) {
        const botInside = myZone === 'pizzeria' && isInsidePizzeria(bot.x, bot.z);
        const targetInside = myZone === 'pizzeria' && isInsidePizzeria(playerX, playerZ);
        if (myZone === 'pizzeria' && botInside !== targetInside && Math.hypot(bot.x - -56, bot.z - -51.5) > 2.2) {
          gx = -56;
          gz = -51.5;
        } else {
          gx = playerX;
          gz = playerZ;
        }
        speed = bot.baseSpeed * (workingRp ? 1.05 : 0.92) * blackoutBoost;
        moving = true;
      } else {
        if (!isInsideZone(bot.x, bot.z, myZone)) {
          if (myZone === 'hotel') {
            gx = 160;
            gz = 60;
          } else if (myZone === 'bank_town') {
            gx = 14;
            gz = 58;
          } else {
            gx = -56;
            gz = -53;
          }
          speed = bot.baseSpeed * 0.72 * blackoutBoost;
          moving = true;
        } else if (Math.hypot(bot.x - bot.targetX, bot.z - bot.targetZ) < 1.2) {
          bot.patrolWait -= dt;
          if (bot.patrolWait <= 0) {
            pickPatrolPoint(bot);
            bot.patrolWait = 1.2 + Math.random() * 2.0;
          }
          continue;
        } else {
          moving = true;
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
        bot.walkPhase += dt * (bot.aggro || investigatingLocker ? 11 : 6);

        if (moving) {
          const stepInterval =
            bot.id === 'foxy'
              ? investigatingLocker || bot.aggro
                ? 0.24
                : 0.42
              : investigatingLocker || bot.aggro
              ? 0.38
              : 0.64;
          bot.stepAccum += dt;
          if (bot.stepAccum >= stepInterval) {
            bot.stepAccum = 0;
            if (dPlayer < 25) {
              stepEvents.push({ id: bot.id, dist: dPlayer });
            }
          }
        }
      }

      // Animatronics cannot kill open-world players unless holding a knife
      if (bot.hasKnife && !isHiding) {
        const dAfter = Math.hypot(playerX - bot.x, playerZ - bot.z);
        if (dAfter < 1.38 && bot.aggro && !(maskOn && bot.fooledByMask)) {
          killedBy = bot.name;
        }
      }
    }

    return {
      killedBy,
      nearestDist,
      nearestBotId,
      bangingLockerId,
      bangingByName,
      yankedFromLockerBy,
      sawHideBy,
      motionAlertLabel,
      stepEvents,
    };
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
        bot.alertLockerId = null;
        bot.sawPlayerHide = false;
        bot.bangTimer = 0;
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
    knifeHandleGeo.dispose();
    knifeBladeGeo.dispose();
    knifeHandleMat.dispose();
    knifeBladeMat.dispose();
  };

  return { entities, update, flashStun, dispose };
}

function xInPizzeriaArea(x: number, z: number): boolean {
  return x >= -71 && x <= -41 && z >= -77 && z <= -46;
}
