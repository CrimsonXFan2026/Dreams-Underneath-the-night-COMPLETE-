import * as THREE from 'three';
import {
  BUDDY_CATALOG,
  BuddyId,
  CarId,
  TownEventId,
  TrailId,
  getTrailHex,
} from './megaPack';

export interface MeteorOrb {
  id: number;
  x: number;
  z: number;
  mesh: THREE.Mesh;
  collected: boolean;
}

export interface MegaWorldHandle {
  group: THREE.Group;
  buddyGroup: THREE.Group;
  underglowMesh: THREE.Mesh;
  lightbarGroup: THREE.Group;
  bossGroup: THREE.Group;
  trailParticles: THREE.Mesh[];
  getActiveMeteorOrbs: () => MeteorOrb[];
  spawnMeteorOrbs: () => void;
  clearMeteorOrbs: () => void;
  collectMeteorOrb: (id: number) => boolean;
  update: (opts: {
    dt: number;
    time: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    playerYaw: number;
    driving: boolean;
    carId: CarId;
    carPaint: number;
    underglowOn: boolean;
    underglowColor: number;
    buddyId: BuddyId;
    trailId: TrailId;
    activeEvent: TownEventId | null;
  }) => { collectedMeteor: boolean; bossHit: boolean };
  dispose: () => void;
}

const TRAIL_COUNT = 16;

function buildBuddyMesh(id: Exclude<BuddyId, 'none'>): THREE.Group {
  const def = BUDDY_CATALOG.find((b) => b.id === id) || BUDDY_CATALOG[0];
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.bodyColor, roughness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.4 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: def.eyeColor });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.36), bodyMat);
  torso.position.y = 0.28;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), bodyMat);
  head.position.y = 0.72;
  const earGeo =
    id === 'mini_bonnie'
      ? new THREE.BoxGeometry(0.11, 0.36, 0.1)
      : new THREE.SphereGeometry(0.1, 8, 8);
  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(-0.2, 0.98, 0);
  const earR = earL.clone();
  earR.position.x = 0.2;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat);
  eyeL.position.set(-0.1, 0.74, 0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;

  g.add(torso, head, earL, earR, eyeL, eyeR);

  if (id === 'mini_freddy' || id === 'mini_fredbear') {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 8), accentMat);
    hat.position.y = 1.05;
    g.add(hat);
  } else if (id === 'mini_chica') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), accentMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.68, 0.32);
    g.add(beak);
  } else if (id === 'mini_foxy') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), accentMat);
    patch.position.set(0.1, 0.74, 0.26);
    g.add(patch);
  } else if (id === 'mini_bonnie') {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), accentMat);
    bow.position.set(0, 0.5, 0.2);
    g.add(bow);
  }
  return g;
}

export function createMegaWorldLayer(scene: THREE.Scene, carGroup: THREE.Group): MegaWorldHandle {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Mini Animatronic Buddy container (rebuilt cleanly only when activeBuddy changes)
  const buddyGroup = new THREE.Group();
  let builtBuddyId: BuddyId = 'none';
  let buddyMesh: THREE.Group | null = null;
  group.add(buddyGroup);

  // 2. Car Neon Underglow & Cruiser Roof Lightbar attached directly to world.carGroup
  const underglowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 4.9), underglowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.06;
  underglowMesh.visible = false;
  carGroup.add(underglowMesh);

  const lightbarGroup = new THREE.Group();
  const barRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.16, 0.26),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  barRed.position.x = -0.32;
  const barBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.16, 0.26),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  barBlue.position.x = 0.32;
  lightbarGroup.add(barRed, barBlue);
  lightbarGroup.position.set(0, 1.56, -0.1);
  lightbarGroup.visible = false;
  carGroup.add(lightbarGroup);

  // Cache original car body materials so paint tint updates cleanly without breaking glass/tires
  const carPaintMats: THREE.MeshStandardMaterial[] = [];
  carGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      const m = obj.material;
      if (m.metalness >= 0.25 && m.roughness <= 0.65 && obj.geometry instanceof THREE.BoxGeometry) {
        carPaintMats.push(m);
      }
    }
  });
  let lastPaint = -1;

  // 3. Wardrobe Trail Particles
  const trailGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const trailParticles: THREE.Mesh[] = [];
  const trailAges = new Float32Array(TRAIL_COUNT);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const m = new THREE.Mesh(trailGeo, trailMat);
    m.visible = false;
    group.add(m);
    trailParticles.push(m);
    trailAges[i] = 1;
  }
  let trailSpawnIdx = 0;
  let trailClock = 0;

  // 4. Giant Golden Freddy Boss Event Entity
  const bossGroup = new THREE.Group();
  const bossMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.85,
  });
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 4.2, 12), bossMat);
  bBody.position.y = 2.4;
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 14), bossMat);
  bHead.position.y = 5.6;
  const bEarL = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), bossMat);
  bEarL.position.set(-1.2, 6.9, 0);
  const bEarR = bEarL.clone();
  bEarR.position.x = 1.2;
  const bEyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), bEyeMat);
  bEyeL.position.set(-0.5, 5.7, 1.32);
  const bEyeR = bEyeL.clone();
  bEyeR.position.x = 0.5;
  bossGroup.add(bBody, bHead, bEarL, bEarR, bEyeL, bEyeR);
  bossGroup.visible = false;
  group.add(bossGroup);

  // 5. Meteor Cash Drop orbs
  let meteorOrbs: MeteorOrb[] = [];
  const orbGeo = new THREE.OctahedronGeometry(0.68, 0);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
    metalness: 0.7,
    roughness: 0.2,
  });

  const clearMeteorOrbs = () => {
    meteorOrbs.forEach((o) => group.remove(o.mesh));
    meteorOrbs = [];
  };

  const spawnMeteorOrbs = () => {
    clearMeteorOrbs();
    const spots = [
      { x: 10, z: 12 },
      { x: -12, z: 10 },
      { x: 16, z: -14 },
      { x: -14, z: -12 },
      { x: 2, z: 22 },
      { x: 0, z: -20 },
    ];
    spots.forEach((sp, i) => {
      const m = new THREE.Mesh(orbGeo, orbMat);
      m.position.set(sp.x, 12 + i * 2.5, sp.z);
      group.add(m);
      meteorOrbs.push({ id: i, x: sp.x, z: sp.z, mesh: m, collected: false });
    });
  };

  const collectMeteorOrb = (id: number): boolean => {
    const found = meteorOrbs.find((o) => o.id === id && !o.collected);
    if (!found) return false;
    found.collected = true;
    found.mesh.visible = false;
    return true;
  };

  let lastBossHitAt = 0;

  const update: MegaWorldHandle['update'] = (opts) => {
    const {
      dt,
      time,
      playerX,
      playerY,
      playerZ,
      playerYaw,
      driving,
      carId,
      carPaint,
      underglowOn,
      underglowColor,
      buddyId,
      trailId,
      activeEvent,
    } = opts;

    // 1. Update Mini Buddy
    if (buddyId !== builtBuddyId) {
      if (buddyMesh) buddyGroup.remove(buddyMesh);
      buddyMesh = null;
      builtBuddyId = buddyId;
      if (buddyId !== 'none') {
        buddyMesh = buildBuddyMesh(buddyId);
        buddyGroup.add(buddyMesh);
      }
    }
    if (buddyMesh && !driving) {
      buddyGroup.visible = true;
      const goalX = playerX + Math.cos(playerYaw) * 1.15 + Math.sin(playerYaw) * 0.9;
      const goalZ = playerZ - Math.sin(playerYaw) * 1.15 + Math.cos(playerYaw) * 0.9;
      buddyGroup.position.x = THREE.MathUtils.damp(buddyGroup.position.x, goalX, 6.5, dt);
      buddyGroup.position.z = THREE.MathUtils.damp(buddyGroup.position.z, goalZ, 6.5, dt);
      buddyGroup.position.y = playerY + 0.55 + Math.sin(time * 4.2) * 0.16;
      buddyGroup.rotation.y = playerYaw + Math.PI;
    } else {
      buddyGroup.visible = false;
    }

    // 2. Update Car Paint, Neon Underglow & Cruiser Lightbar
    if (carPaint !== lastPaint && carPaintMats.length > 0) {
      lastPaint = carPaint;
      carPaintMats.forEach((m) => m.color.setHex(carPaint));
    }
    underglowMesh.visible = underglowOn || carId === 'cruiser';
    if (underglowMesh.visible) {
      underglowMat.color.setHex(carId === 'cruiser' && !underglowOn ? 0x38bdf8 : underglowColor);
      underglowMat.opacity = 0.36 + Math.sin(time * 5) * 0.12;
    }
    lightbarGroup.visible = carId === 'cruiser';
    if (lightbarGroup.visible) {
      const flash = Math.sin(time * 12) > 0;
      (barRed.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0xff2222 : 0x551111);
      (barBlue.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0x112255 : 0x38bdf8);
    }

    // 3. Update Wardrobe Particle Trail
    if (trailId !== 'none') {
      trailMat.color.setHex(getTrailHex(trailId));
      trailClock += dt;
      if (trailClock > 0.065) {
        trailClock = 0;
        const p = trailParticles[trailSpawnIdx % TRAIL_COUNT];
        trailSpawnIdx += 1;
        p.position.set(
          playerX + (Math.random() - 0.5) * 0.35,
          playerY + (driving ? 0.3 : 0.4 + Math.random() * 0.45),
          playerZ + (Math.random() - 0.5) * 0.35
        );
        p.scale.setScalar(1);
        p.visible = true;
        trailAges[(trailSpawnIdx - 1) % TRAIL_COUNT] = 0;
      }
    }
    for (let i = 0; i < TRAIL_COUNT; i++) {
      if (trailAges[i] < 1) {
        trailAges[i] = Math.min(1, trailAges[i] + dt * 1.4);
        const s = 1 - trailAges[i];
        trailParticles[i].scale.setScalar(Math.max(0.05, s));
        trailParticles[i].position.y += dt * 0.55;
        if (trailAges[i] >= 1) trailParticles[i].visible = false;
      }
    }

    // 4. Update Meteor Cash Drops
    let collectedMeteor = false;
    if (activeEvent === 'meteor_drop') {
      for (const orb of meteorOrbs) {
        if (orb.collected) continue;
        orb.mesh.position.y = Math.max(1.25 + Math.sin(time * 3.5 + orb.id) * 0.25, orb.mesh.position.y - dt * 9);
        orb.mesh.rotation.y += dt * 2.2;
        if (orb.mesh.position.y <= 2.4 && Math.hypot(playerX - orb.x, playerZ - orb.z) < 2.6) {
          orb.collected = true;
          orb.mesh.visible = false;
          collectedMeteor = true;
        }
      }
    }

    // 5. Update Golden Freddy Boss
    let bossHit = false;
    bossGroup.visible = activeEvent === 'golden_boss';
    if (bossGroup.visible) {
      const ang = time * 0.55;
      bossGroup.position.set(Math.cos(ang) * 26, 0, Math.sin(ang) * 26);
      bossGroup.lookAt(playerX, 0, playerZ);
      if (time - lastBossHitAt > 3.5 && Math.hypot(playerX - bossGroup.position.x, playerZ - bossGroup.position.z) < 4.2) {
        lastBossHitAt = time;
        bossHit = true;
      }
    }

    return { collectedMeteor, bossHit };
  };

  const dispose = () => {
    clearMeteorOrbs();
    orbGeo.dispose();
    orbMat.dispose();
    trailGeo.dispose();
    trailMat.dispose();
    underglowMesh.geometry.dispose();
    underglowMat.dispose();
    carGroup.remove(underglowMesh);
    carGroup.remove(lightbarGroup);
    scene.remove(group);
  };

  return {
    group,
    buddyGroup,
    underglowMesh,
    lightbarGroup,
    bossGroup,
    trailParticles,
    getActiveMeteorOrbs: () => meteorOrbs,
    spawnMeteorOrbs,
    clearMeteorOrbs,
    collectMeteorOrb,
    update,
    dispose,
  };
}
