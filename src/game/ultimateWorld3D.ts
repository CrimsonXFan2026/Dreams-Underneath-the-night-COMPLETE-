import * as THREE from 'three';
import {
  RACE_CHECKPOINTS,
  TOWN_RINGS,
  TREASURE_CHESTS,
} from './ultimatePack';

export interface UltimateWorldHandle {
  group: THREE.Group;
  update: (opts: {
    dt: number;
    time: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    playerYaw: number;
    driving: boolean;
    collectedRings: number[];
    dugTreasures: number[];
    detectorOn: boolean;
    hoverboardOn: boolean;
    partyModeOn: boolean;
    deliveryTarget: { x: number; z: number } | null;
    raceCheckpointIdx: number | null;
  }) => {
    ringCollectedId: number | null;
    treasureFound: { id: number; name: string; reward: number } | null;
    nearestTreasureDist: number | null;
    deliveryReached: boolean;
    raceGateHit: boolean;
  };
  dispose: () => void;
}

const HOUSE_POS = { x: -162, z: 65.5 };
const HOTEL_POS = { x: 162, z: 66.5 };

export function createUltimateWorldLayer(scene: THREE.Scene): UltimateWorldHandle {
  const group = new THREE.Group();
  scene.add(group);

  // 1. 50 Shiny Floating Town Rings
  const ringGeo = new THREE.TorusGeometry(0.62, 0.14, 8, 18);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.15,
  });
  const ringMeshes: { id: number; x: number; z: number; mesh: THREE.Mesh }[] = TOWN_RINGS.map((r) => {
    const m = new THREE.Mesh(ringGeo, ringMat);
    m.position.set(r.x, 1.35, r.z);
    group.add(m);
    return { id: r.id, x: r.x, z: r.z, mesh: m };
  });

  // 2. Buried Treasure Hint Rings (only glow when Metal Detector is ON)
  const chestGeo = new THREE.RingGeometry(0.6, 1.15, 20);
  const chestMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  const treasureMeshes = TREASURE_CHESTS.map((t) => {
    const m = new THREE.Mesh(chestGeo, chestMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(t.x, 0.12, t.z);
    m.visible = false;
    group.add(m);
    return { def: t, mesh: m };
  });

  // 3. Pizza Delivery Beacon
  const deliveryBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  deliveryBeam.visible = false;
  group.add(deliveryBeam);

  // 4. Street Race Checkpoint Gate
  const raceGate = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.35, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
  );
  raceGate.position.y = 4.2;
  raceGate.visible = false;
  group.add(raceGate);

  // 5. House Party DJ Booth Disco Lights & Confetti (at Dream House + Grand Hotel)
  const discoGroup = new THREE.Group();
  const discoLights = [HOUSE_POS, HOTEL_POS].map((pos) => {
    const pt = new THREE.PointLight(0xec4899, 10, 26);
    pt.position.set(pos.x, 5.2, pos.z);
    discoGroup.add(pt);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf0abfc })
    );
    ball.position.set(pos.x, 4.7, pos.z);
    discoGroup.add(ball);
    return { pt, ball };
  });

  const confettiCount = 60;
  const confettiGeo = new THREE.BufferGeometry();
  const confettiPos = new Float32Array(confettiCount * 3);
  for (let i = 0; i < confettiCount; i++) {
    const anchor = i % 2 === 0 ? HOUSE_POS : HOTEL_POS;
    confettiPos[i * 3] = anchor.x + (Math.random() - 0.5) * 14;
    confettiPos[i * 3 + 1] = 1 + Math.random() * 5;
    confettiPos[i * 3 + 2] = anchor.z + (Math.random() - 0.5) * 14;
  }
  confettiGeo.setAttribute('position', new THREE.BufferAttribute(confettiPos, 3));
  const confettiPts = new THREE.Points(
    confettiGeo,
    new THREE.PointsMaterial({ color: 0xfde047, size: 0.32, transparent: true, opacity: 0.9 })
  );
  discoGroup.add(confettiPts);
  discoGroup.visible = false;
  group.add(discoGroup);

  // 6. Pocket Hoverboard deck hovering right below the player when active
  const boardGroup = new THREE.Group();
  const boardDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.08, 1.35),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    })
  );
  const boardGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 1.55),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  boardGlow.rotation.x = -Math.PI / 2;
  boardGlow.position.y = -0.09;
  boardGroup.add(boardDeck, boardGlow);
  boardGroup.visible = false;
  group.add(boardGroup);

  const update: UltimateWorldHandle['update'] = (opts) => {
    const {
      dt,
      time,
      playerX,
      playerY,
      playerZ,
      playerYaw,
      driving,
      collectedRings,
      dugTreasures,
      detectorOn,
      hoverboardOn,
      partyModeOn,
      deliveryTarget,
      raceCheckpointIdx,
    } = opts;

    let ringCollectedId: number | null = null;
    for (const r of ringMeshes) {
      const done = collectedRings.includes(r.id);
      r.mesh.visible = !done;
      if (!done) {
        r.mesh.rotation.y = time * 2.2 + r.id;
        r.mesh.position.y = 1.3 + Math.sin(time * 3 + r.id) * 0.22;
        if (ringCollectedId === null && Math.hypot(playerX - r.x, playerZ - r.z) < (driving ? 3.2 : 2.3)) {
          ringCollectedId = r.id;
          r.mesh.visible = false;
        }
      }
    }

    let nearestTreasureDist: number | null = null;
    let treasureFound: { id: number; name: string; reward: number } | null = null;
    for (const t of treasureMeshes) {
      const dug = dugTreasures.includes(t.def.id);
      if (dug || !detectorOn) {
        t.mesh.visible = false;
        continue;
      }
      const d = Math.hypot(playerX - t.def.x, playerZ - t.def.z);
      if (nearestTreasureDist === null || d < nearestTreasureDist) {
        nearestTreasureDist = d;
      }
      t.mesh.visible = d < 18;
      if (t.mesh.visible) {
        const sc = 0.85 + Math.sin(time * 7) * 0.22;
        t.mesh.scale.set(sc, sc, 1);
      }
      if (d < 2.3 && !treasureFound) {
        treasureFound = { id: t.def.id, name: t.def.name, reward: t.def.reward };
        t.mesh.visible = false;
      }
    }

    let deliveryReached = false;
    if (deliveryTarget) {
      deliveryBeam.visible = true;
      deliveryBeam.position.set(deliveryTarget.x, 11, deliveryTarget.z);
      deliveryBeam.rotation.y = time * 1.4;
      if (Math.hypot(playerX - deliveryTarget.x, playerZ - deliveryTarget.z) < (driving ? 6.5 : 4.5)) {
        deliveryReached = true;
      }
    } else {
      deliveryBeam.visible = false;
    }

    let raceGateHit = false;
    if (raceCheckpointIdx !== null && raceCheckpointIdx >= 0 && raceCheckpointIdx < RACE_CHECKPOINTS.length) {
      const cp = RACE_CHECKPOINTS[raceCheckpointIdx];
      raceGate.visible = true;
      raceGate.position.set(cp.x, 4.2, cp.z);
      raceGate.rotation.y = time * 0.9;
      if (Math.hypot(playerX - cp.x, playerZ - cp.z) < 7.5) {
        raceGateHit = true;
      }
    } else {
      raceGate.visible = false;
    }

    discoGroup.visible = partyModeOn;
    if (partyModeOn) {
      const hue = (time * 0.45) % 1;
      discoLights.forEach((d, idx) => {
        d.pt.color.setHSL((hue + idx * 0.5) % 1, 0.9, 0.58);
        (d.ball.material as THREE.MeshBasicMaterial).color.copy(d.pt.color);
      });
      const attr = confettiGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < confettiCount; i++) {
        arr[i * 3 + 1] -= dt * 2.1;
        if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 5.6;
      }
      attr.needsUpdate = true;
    }

    boardGroup.visible = hoverboardOn && !driving;
    if (boardGroup.visible) {
      boardGroup.position.set(playerX, playerY + 0.16 + Math.sin(time * 6) * 0.04, playerZ);
      boardGroup.rotation.y = playerYaw;
    }

    return {
      ringCollectedId,
      treasureFound,
      nearestTreasureDist,
      deliveryReached,
      raceGateHit,
    };
  };

  const dispose = () => {
    ringGeo.dispose();
    ringMat.dispose();
    chestGeo.dispose();
    chestMat.dispose();
    confettiGeo.dispose();
    scene.remove(group);
  };

  return { group, update, dispose };
}
