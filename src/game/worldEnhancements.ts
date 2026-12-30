import * as THREE from 'three';
import {
  DECOR_CATALOG,
  DecorItemDef,
  EmoteId,
  LORE_TAPES,
  SECRET_BACKROOM_SPOT,
  TimeCycleMode,
  WeatherMode,
} from './progression';
import { audioEngine } from './audio';

// Dream House & Fazbear Grand Hotel interior anchor positions (matching freedom3D.ts)
const HOUSE_ANCHOR = { x: -162, z: 65.5 };
const HOTEL_ANCHOR = { x: 162, z: 66.5 };

export interface WorldEnhancementsHandle {
  group: THREE.Group;
  tapeMeshes: Map<string, THREE.Group>;
  barrierMesh: THREE.Mesh;
  chestMesh: THREE.Mesh;
  statueGroup: THREE.Group;
  decorMeshes: Map<string, THREE.Group>;
  rainPoints: THREE.Points;
  rainPositions: Float32Array;
  lightningFlash: number;
  ambientLightRef: THREE.HemisphereLight;
  moonLightRef: THREE.DirectionalLight;
  update: (opts: {
    dt: number;
    time: number;
    playerX: number;
    playerZ: number;
    collectedTapes: string[];
    ownedDecor: string[];
    secretOpen: boolean;
    chestClaimed: boolean;
    weatherMode: WeatherMode;
    timeMode: TimeCycleMode;
    scene: THREE.Scene;
  }) => { effectiveWeather: 'clear' | 'rain' | 'storm' | 'outage' };
  dispose: () => void;
}

function makeDecorMesh(item: DecorItemDef): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: item.color,
    roughness: 0.45,
    metalness: item.kind === 'gold_statue' || item.kind === 'chandelier' ? 0.72 : 0.18,
  });

  if (item.kind === 'sofa') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.05), baseMat);
    seat.position.y = 0.35;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.28), baseMat);
    back.position.set(0, 0.78, -0.4);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 1.05), baseMat);
    armL.position.set(-1.18, 0.6, 0);
    const armR = armL.clone();
    armR.position.x = 1.18;
    g.add(seat, back, armL, armR);
  } else if (item.kind === 'mini_arcade' || item.kind === 'jukebox') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.85), baseMat);
    body.position.y = 1.0;
    const screenMat = new THREE.MeshBasicMaterial({
      color: item.kind === 'jukebox' ? 0xfbbf24 : 0x38bdf8,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.62), screenMat);
    screen.position.set(0, 1.32, 0.44);
    g.add(body, screen);
  } else if (item.kind === 'neon_sign') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.7, 0.14),
      new THREE.MeshBasicMaterial({ color: item.color })
    );
    frame.position.y = 2.6;
    g.add(frame);
  } else if (item.kind === 'palm') {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.26, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
    );
    pot.position.y = 0.28;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 1.3, 6),
      new THREE.MeshStandardMaterial({ color: 0x92400e })
    );
    trunk.position.y = 1.0;
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.1, 7), baseMat);
    leaves.position.y = 1.9;
    g.add(pot, trunk, leaves);
  } else if (item.kind === 'chandelier') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 18), baseMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 4.2;
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), bulbMat);
      bulb.position.set(Math.cos(ang) * 1.15, 4.3, Math.sin(ang) * 1.15);
      g.add(bulb);
    }
    g.add(ring);
  } else if (item.kind === 'pizza_table') {
    const tbl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 })
    );
    tbl.position.y = 0.85;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.3, 0.85, 8),
      baseMat
    );
    leg.position.y = 0.42;
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 10), baseMat);
    pie.position.y = 0.96;
    g.add(tbl, leg, pie);
  } else {
    // gold_statue
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.9, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 })
    );
    pedestal.position.y = 0.45;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8), baseMat);
    torso.position.y = 1.32;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), baseMat);
    head.position.y = 1.98;
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), baseMat);
    earL.position.set(-0.24, 2.22, 0);
    const earR = earL.clone();
    earR.position.x = 0.24;
    g.add(pedestal, torso, head, earL, earR);
  }

  const anchor = item.property === 'hotel' ? HOTEL_ANCHOR : HOUSE_ANCHOR;
  g.position.set(anchor.x + item.offsetX, 0, anchor.z + item.offsetZ);
  return g;
}

export function createWorldEnhancements(scene: THREE.Scene): WorldEnhancementsHandle {
  const group = new THREE.Group();

  // Subtle dynamic fill lights for weather/day-night cycle
  const ambientLightRef = new THREE.HemisphereLight(0x9ec5ff, 0x141726, 0.38);
  const moonLightRef = new THREE.DirectionalLight(0xc7d2fe, 0.45);
  moonLightRef.position.set(55, 85, 35);
  group.add(ambientLightRef, moonLightRef);

  // 1. SECRET GOLDEN BACKROOM behind Freddy's Pizzeria (x: -56, z: -87)
  const roomGroup = new THREE.Group();
  roomGroup.position.set(SECRET_BACKROOM_SPOT.x, 0, SECRET_BACKROOM_SPOT.z);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c1226, roughness: 0.75 });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x140d1e, roughness: 0.45, metalness: 0.25 });

  const backFloor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.2, 8.5), floorMat);
  backFloor.position.set(0, 0.05, 0.5);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 0.4), wallMat);
  backWall.position.set(0, 2.6, -3.6);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 8.5), wallMat);
  leftWall.position.set(-5.1, 2.6, 0.5);
  const rightWall = leftWall.clone();
  rightWall.position.x = 5.1;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.35, 8.8), wallMat);
  roof.position.set(0, 5.2, 0.5);
  const neonFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), trimMat);
  neonFrameL.position.set(-2.2, 2.2, 4.8);
  const neonFrameR = neonFrameL.clone();
  neonFrameR.position.x = 2.2;
  const neonTop = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.24, 0.22), trimMat);
  neonTop.position.set(0, 4.4, 4.8);
  roomGroup.add(backFloor, backWall, leftWall, rightWall, roof, neonFrameL, neonFrameR, neonTop);

  // Shimmering barrier door that opens when code 4040 is entered or all 6 tapes found
  const barrierMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 4.2, 0.2),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  barrierMesh.position.set(0, 2.1, 4.8);
  roomGroup.add(barrierMesh);

  // Golden Trophy Bear Statue inside the Secret Backroom
  const statueGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.85,
    roughness: 0.22,
    emissive: 0x78350f,
    emissiveIntensity: 0.4,
  });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.8), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  ped.position.y = 0.4;
  const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 1.15, 10), goldMat);
  sBody.position.y = 1.4;
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), goldMat);
  sHead.position.y = 2.35;
  const sEarL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), goldMat);
  sEarL.position.set(-0.34, 2.72, 0);
  const sEarR = sEarL.clone();
  sEarR.position.x = 0.34;
  const sHat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x09090b })
  );
  sHat.position.y = 2.86;
  statueGroup.add(ped, sBody, sHead, sEarL, sEarR, sHat);
  statueGroup.position.set(0, 0, -1.3);
  roomGroup.add(statueGroup);

  // One-time golden prize chest in the backroom
  const chestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.68, 0.72),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      metalness: 0.6,
      roughness: 0.3,
    })
  );
  chestMesh.position.set(0, 0.45, 1.1);
  roomGroup.add(chestMesh);

  group.add(roomGroup);

  // 2. 6 SPINNING LORE TAPE PICKUPS around town
  const tapeMeshes = new Map<string, THREE.Group>();
  for (const tape of LORE_TAPES) {
    const tg = new THREE.Group();
    const cassette = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.14, 0.4),
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: new THREE.Color(tape.accent),
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.16, 0.22),
      new THREE.MeshBasicMaterial({ color: tape.accent })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 18),
      new THREE.MeshBasicMaterial({ color: tape.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.9;
    tg.add(cassette, label, ring);
    tg.position.set(tape.x, 1.15, tape.z);
    tapeMeshes.set(tape.id, tg);
    group.add(tg);
  }

  // 3. House & Hotel Decorations (created lazily when owned)
  const decorMeshes = new Map<string, THREE.Group>();

  // 4. 3D Rain Particle System following the player
  const RAIN_COUNT = 520;
  const rainPositions = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 64;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0x93c5fd,
    size: 0.22,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  group.add(rainPoints);

  scene.add(group);

  let lightningFlash = 0;
  let autoWeatherTimer = 0;
  let autoWeatherState: 'clear' | 'rain' | 'storm' | 'outage' = 'clear';
  const tempBg = new THREE.Color();
  const cDay = new THREE.Color(0x28436d);
  const cSunset = new THREE.Color(0x3a1f3d);
  const cMidnight = new THREE.Color(0x060914);
  const cStorm = new THREE.Color(0x090f1a);
  const cOutage = new THREE.Color(0x020204);
  const cFlash = new THREE.Color(0x93c5fd);

  const update: WorldEnhancementsHandle['update'] = ({
    dt,
    time,
    playerX,
    playerZ,
    collectedTapes,
    ownedDecor,
    secretOpen,
    chestClaimed,
    weatherMode,
    timeMode,
    scene: activeScene,
  }) => {
    // Rotate Lore Tapes and hide collected ones
    for (const tape of LORE_TAPES) {
      const m = tapeMeshes.get(tape.id);
      if (!m) continue;
      const done = collectedTapes.includes(tape.id);
      m.visible = !done;
      if (!done) {
        m.position.y = 1.15 + Math.sin(time * 2.8 + tape.x) * 0.16;
        m.rotation.y = time * 1.8;
      }
    }

    // Secret Backroom door & chest animation
    barrierMesh.visible = !secretOpen;
    if (!secretOpen) {
      const mat = barrierMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.48 + Math.sin(time * 3.5) * 0.14;
    }
    chestMesh.visible = secretOpen && !chestClaimed;
    if (chestMesh.visible) {
      chestMesh.position.y = 0.45 + Math.sin(time * 3) * 0.05;
    }
    statueGroup.rotation.y = Math.sin(time * 0.8) * 0.22;

    // Sync owned House & Hotel 3D decorations
    for (const def of DECOR_CATALOG) {
      const owned = ownedDecor.includes(def.id);
      if (owned && !decorMeshes.has(def.id)) {
        const mesh = makeDecorMesh(def);
        decorMeshes.set(def.id, mesh);
        group.add(mesh);
      } else if (decorMeshes.has(def.id)) {
        decorMeshes.get(def.id)!.visible = owned;
      }
    }

    // Effective weather determination
    let effectiveWeather: 'clear' | 'rain' | 'storm' | 'outage' = 'clear';
    if (weatherMode === 'auto') {
      autoWeatherTimer += dt;
      if (autoWeatherTimer > 45) {
        autoWeatherTimer = 0;
        const r = Math.random();
        if (r < 0.55) autoWeatherState = 'clear';
        else if (r < 0.78) autoWeatherState = 'rain';
        else if (r < 0.92) autoWeatherState = 'storm';
        else autoWeatherState = 'outage';
      }
      effectiveWeather = autoWeatherState;
    } else {
      effectiveWeather = weatherMode;
    }

    // Sky & Time-of-day blending
    if (timeMode === 'day') {
      tempBg.copy(cDay);
      ambientLightRef.intensity = 0.95;
      moonLightRef.intensity = 0.95;
    } else if (timeMode === 'sunset') {
      tempBg.copy(cSunset);
      ambientLightRef.intensity = 0.62;
      moonLightRef.intensity = 0.68;
    } else if (timeMode === 'midnight') {
      tempBg.copy(cMidnight);
      ambientLightRef.intensity = 0.34;
      moonLightRef.intensity = 0.42;
    } else {
      // Gentle 3-minute auto cycle between sunset/midnight/dusk
      const phase = (Math.sin(time * 0.035) + 1) * 0.5;
      tempBg.copy(cMidnight).lerp(cSunset, phase * 0.65);
      ambientLightRef.intensity = 0.35 + phase * 0.3;
      moonLightRef.intensity = 0.42 + phase * 0.35;
    }

    // Rain / Storm / Power Outage visual effects
    const isRaining = effectiveWeather === 'rain' || effectiveWeather === 'storm';
    rainPoints.visible = isRaining;
    if (isRaining) {
      const posAttr = rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = effectiveWeather === 'storm' ? 32 : 22;
      for (let i = 0; i < RAIN_COUNT; i++) {
        arr[i * 3 + 1] -= fallSpeed * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3] = playerX + (Math.random() - 0.5) * 60;
          arr[i * 3 + 1] = 24 + Math.random() * 8;
          arr[i * 3 + 2] = playerZ + (Math.random() - 0.5) * 60;
        }
      }
      posAttr.needsUpdate = true;
      tempBg.lerp(cStorm, 0.45);
    }

    if (effectiveWeather === 'storm') {
      if (lightningFlash <= 0 && Math.random() < dt * 0.18) {
        lightningFlash = 0.25;
        audioEngine.playThunderRumble();
      }
      if (lightningFlash > 0) {
        lightningFlash = Math.max(0, lightningFlash - dt);
        tempBg.lerp(cFlash, Math.min(0.65, lightningFlash * 2.4));
        ambientLightRef.intensity = 1.6;
      }
    } else if (effectiveWeather === 'outage') {
      const flicker = Math.sin(time * 27) * Math.sin(time * 13) > 0.65 ? 0.3 : 0.04;
      tempBg.copy(cOutage);
      ambientLightRef.intensity = flicker;
      moonLightRef.intensity = flicker * 0.8;
    } else {
      lightningFlash = 0;
    }

    if (activeScene.background instanceof THREE.Color) {
      activeScene.background.copy(tempBg);
    }
    if (activeScene.fog instanceof THREE.FogExp2) {
      activeScene.fog.color.copy(tempBg);
      activeScene.fog.density =
        effectiveWeather === 'outage'
          ? 0.022
          : effectiveWeather === 'storm'
          ? 0.0115
          : effectiveWeather === 'rain'
          ? 0.0095
          : 0.0068;
    }

    return { effectiveWeather };
  };

  const dispose = () => {
    rainGeo.dispose();
    rainMat.dispose();
    scene.remove(group);
  };

  return {
    group,
    tapeMeshes,
    barrierMesh,
    chestMesh,
    statueGroup,
    decorMeshes,
    rainPoints,
    rainPositions,
    lightningFlash,
    ambientLightRef,
    moonLightRef,
    update,
    dispose,
  };
}

// Smoothly animate player arms/body when an emote is active
export function applyAvatarEmotePose(
  leftArmPivot: THREE.Object3D | undefined,
  rightArmPivot: THREE.Object3D | undefined,
  bodyGroup: THREE.Object3D | undefined,
  emote: EmoteId,
  time: number
): boolean {
  if (!emote || emote === 'none') return false;
  if (emote === 'wave') {
    if (rightArmPivot) {
      rightArmPivot.rotation.z = -2.45 + Math.sin(time * 9.5) * 0.38;
      rightArmPivot.rotation.x = -0.2;
    }
    if (leftArmPivot) {
      leftArmPivot.rotation.z = 0.08;
      leftArmPivot.rotation.x = Math.sin(time * 2) * 0.05;
    }
    return true;
  }
  if (emote === 'dance') {
    if (leftArmPivot) {
      leftArmPivot.rotation.x = -1.6 + Math.sin(time * 8) * 0.65;
      leftArmPivot.rotation.z = 0.55 + Math.cos(time * 8) * 0.25;
    }
    if (rightArmPivot) {
      rightArmPivot.rotation.x = -1.6 - Math.sin(time * 8) * 0.65;
      rightArmPivot.rotation.z = -0.55 - Math.cos(time * 8) * 0.25;
    }
    if (bodyGroup) {
      bodyGroup.position.y = Math.abs(Math.sin(time * 8)) * 0.22;
    }
    return true;
  }
  if (emote === 'sit') {
    if (bodyGroup) {
      bodyGroup.position.y = -0.45;
    }
    if (leftArmPivot) leftArmPivot.rotation.x = -0.5;
    if (rightArmPivot) rightArmPivot.rotation.x = -0.5;
    return true;
  }
  if (emote === 'guitar') {
    if (leftArmPivot) {
      leftArmPivot.rotation.x = -1.05;
      leftArmPivot.rotation.z = -0.45;
    }
    if (rightArmPivot) {
      rightArmPivot.rotation.x = -0.9 + Math.sin(time * 14) * 0.32;
      rightArmPivot.rotation.z = 0.35;
    }
    if (bodyGroup) {
      bodyGroup.position.y = Math.abs(Math.sin(time * 7)) * 0.08;
    }
    return true;
  }
  return false;
}
