import * as THREE from 'three';
import { buildHumanAvatarMesh } from './avatarSkins';

export type SittingBotVariant = 'gold' | 'freddy' | 'bonnie' | 'chica';
export type PlayerBodyPose = 'none' | 'sit' | 'sit_bed' | 'sleep';

export interface BedSeatSpot {
  id: string;
  label: string;
  x: number;
  seatY: number;
  z: number;
  yaw: number; // Facing direction when seated on the bed
  sleepHeadZOffset: number; // Offset from z toward pillow
}

export interface SittingBotSpot {
  id: string;
  name: string;
  variant: SittingBotVariant;
  x: number;
  seatY: number;
  z: number;
  yaw: number;
}

export const SITTING_BOT_VARIANTS: { id: SittingBotVariant; label: string }[] = [
  { id: 'gold', label: 'Golden Fredbear' },
  { id: 'freddy', label: 'Freddy Fazbear' },
  { id: 'bonnie', label: 'Bonnie the Bunny' },
  { id: 'chica', label: 'Chica the Chicken' },
];

export const STATIC_SITTING_BOTS: SittingBotSpot[] = [
  {
    id: 'office_gold',
    name: 'Golden Fredbear',
    variant: 'gold',
    x: -63.4,
    seatY: 0.04,
    z: -72.8,
    yaw: 0.55,
  },
  {
    id: 'hotel_sofa_freddy',
    name: 'Freddy (Hotel Lounge)',
    variant: 'freddy',
    x: 149.4,
    seatY: 0.72,
    z: 51.0,
    yaw: 0,
  },
  {
    id: 'house_bed_bonnie',
    name: 'Bonnie (Dream Bed)',
    variant: 'bonnie',
    x: -160.85,
    seatY: 0.66,
    z: 67.35,
    yaw: -2.4,
  },
];

export function getNearestBed(
  px: number,
  py: number,
  pz: number,
  activeHotelFloor: number
): { bed: BedSeatSpot; dist: number } | null {
  const candidates: BedSeatSpot[] = [
    {
      id: 'apt_bed',
      label: 'Guard Apartment Bed',
      x: 56.0,
      seatY: 0.84,
      z: 73.5,
      yaw: 0,
      sleepHeadZOffset: 0.55,
    },
    {
      id: 'house_bed',
      label: 'Dream House Master Bed',
      x: -162.0,
      seatY: 0.74,
      z: 67.55,
      yaw: 0,
      sleepHeadZOffset: 0.55,
    },
    {
      id: 'cabin_bed',
      label: 'Lake Cabin Bed',
      x: -162.0,
      seatY: 0.64,
      z: 146.35,
      yaw: 0,
      sleepHeadZOffset: 0.45,
    },
  ];

  // Add the 5 hotel suite beds on the currently streamed 3D hotel floor
  const floorBaseY = (Math.max(1, activeHotelFloor) - 1) * 4.4;
  for (let i = 0; i < 5; i++) {
    const cx = 140 + i * 9 + 4.5;
    candidates.push({
      id: `hotel_bed_${activeHotelFloor}_${i}`,
      label: `Hotel Suite ${activeHotelFloor}0${i + 1} Bed`,
      x: cx,
      seatY: floorBaseY + 0.81,
      z: 90.9,
      yaw: 0,
      sleepHeadZOffset: 0.55,
    });
  }

  let best: { bed: BedSeatSpot; dist: number } | null = null;
  for (const b of candidates) {
    if (Math.abs(py - (b.seatY - 0.7)) > 2.6) continue;
    const d = Math.hypot(px - b.x, pz - b.z);
    if (d < 3.8 && (!best || d < best.dist)) {
      best = { bed: b, dist: d };
    }
  }
  return best;
}

interface SittingAnimatronicRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftEyeMat: THREE.MeshStandardMaterial;
  rightEyeMat: THREE.MeshStandardMaterial;
}

function createSittingAnimatronicRig(
  variant: SittingBotVariant,
  isSoftwareGl: boolean,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[]
): SittingAnimatronicRig {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const makeMat = (color: number, roughness = 0.72, metalness = 0.14, emissive = 0) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity: emissive ? 1.2 : 0,
      })
    );

  const palette: Record<
    SittingBotVariant,
    {
      fur: number;
      belly: number;
      accent: number;
      hat: number;
      isBunny?: boolean;
      isBird?: boolean;
      eyeGlow: number;
    }
  > = {
    gold: {
      fur: 0xd9a72e,
      belly: 0xfef08a,
      accent: 0x3b0764,
      hat: 0x1e1b4b,
      eyeGlow: 0xfef9c3,
    },
    freddy: {
      fur: 0x7c4a26,
      belly: 0xb98558,
      accent: 0x111827,
      hat: 0x09090b,
      eyeGlow: 0x38bdf8,
    },
    bonnie: {
      fur: 0x4f46e5,
      belly: 0xa5b4fc,
      accent: 0xdc2626,
      hat: 0x4338ca,
      isBunny: true,
      eyeGlow: 0xf43f5e,
    },
    chica: {
      fur: 0xfacc15,
      belly: 0xfef3c7,
      accent: 0xf97316,
      hat: 0xeab308,
      isBird: true,
      eyeGlow: 0xc084fc,
    },
  };
  const pal = palette[variant];
  const furMat = makeMat(pal.fur, 0.78, 0.08);
  const bellyMat = makeMat(pal.belly, 0.82, 0.05);
  const accentMat = makeMat(pal.accent, 0.45, 0.25);
  const hatMat = makeMat(pal.hat, 0.4, 0.35);
  const endoMat = makeMat(0x475569, 0.35, 0.82);
  const blackMat = makeMat(0x09090b, 0.3, 0.4);
  const eyeSocketMat = makeMat(0x050507, 0.5, 0.1);
  const leftEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.eyeGlow,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const rightEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pal.eyeGlow,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  const group = new THREE.Group();

  // Pelvis seated cleanly at origin (y = 0 = seat surface)
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.34)), furMat);
  pelvis.position.set(0, 0.11, 0.02);
  group.add(pelvis);

  // Seated thighs stretched forward (-Z) + angled shins & feet
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.095, 0.44, isSoftwareGl ? 8 : 12));
  const kneeGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 8));
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.085, 0.38, isSoftwareGl ? 8 : 12));
  const footGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.11, 0.28));
  [-0.145, 0.145].forEach((lx) => {
    const thigh = new THREE.Mesh(thighGeo, furMat);
    thigh.rotation.x = Math.PI * 0.47;
    thigh.position.set(lx, 0.12, -0.22);
    group.add(thigh);

    const knee = new THREE.Mesh(kneeGeo, endoMat);
    knee.position.set(lx, 0.11, -0.44);
    group.add(knee);

    const shin = new THREE.Mesh(shinGeo, furMat);
    shin.rotation.x = -0.18;
    shin.position.set(lx, -0.07, -0.47);
    group.add(shin);

    const foot = new THREE.Mesh(footGeo, pal.isBird ? accentMat : endoMat);
    foot.position.set(lx, -0.25, -0.55);
    group.add(foot);
  });

  // Torso + Belly Patch + Bowtie/Bib
  const torso = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.56, isSoftwareGl ? 8 : 12)),
    furMat
  );
  torso.position.set(0, 0.46, 0.03);
  group.add(torso);

  const belly = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.22, 0.42, isSoftwareGl ? 8 : 12)),
    bellyMat
  );
  belly.position.set(0, 0.44, -0.08);
  group.add(belly);

  const bowtie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.09, 0.07)), accentMat);
  bowtie.position.set(0, 0.67, -0.22);
  group.add(bowtie);

  // Slumped Arms
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.29, 0.68, 0.02);
    const shoulder = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), endoMat);
    armPivot.add(shoulder);
    const upper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.072, 0.34, 8)), furMat);
    upper.position.set(side * 0.03, -0.19, -0.04);
    upper.rotation.x = 0.24;
    upper.rotation.z = side * -0.18;
    armPivot.add(upper);
    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), furMat);
    hand.position.set(side * 0.06, -0.37, -0.12);
    armPivot.add(hand);
    group.add(armPivot);
    return armPivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Neck + Articulated Head
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8)), endoMat);
  neck.position.set(0, 0.78, 0.01);
  group.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.98, 0.0);
  // Signature slumped tilt for sitting Fredbear/animatronics
  headGroup.rotation.set(0.18, 0, variant === 'gold' ? 0.14 : -0.06);

  const cranium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.38)), furMat);
  headGroup.add(cranium);

  // Snout / Beak
  if (pal.isBird) {
    const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.22, 6)), accentMat);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, -0.05, -0.26);
    headGroup.add(beak);
  } else {
    const snout = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.18)), bellyMat);
    snout.position.set(0, -0.06, -0.22);
    headGroup.add(snout);
    const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), blackMat);
    nose.position.set(0, -0.01, -0.31);
    headGroup.add(nose);
  }

  // Lower Jaw
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.14, -0.05);
  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.26)), bellyMat);
  jaw.position.set(0, 0, -0.09);
  jawGroup.add(jaw);
  headGroup.add(jawGroup);

  // Eye Sockets + Glowing Pupils
  [-0.1, 0.1].forEach((ex, i) => {
    const sock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 10)), eyeSocketMat);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(ex, 0.05, -0.185);
    headGroup.add(sock);

    const pupil = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.028, 8, 8)),
      i === 0 ? leftEyeMat : rightEyeMat
    );
    pupil.position.set(ex, 0.05, -0.205);
    headGroup.add(pupil);
  });

  // Ears + Top Hat
  if (pal.isBunny) {
    [-0.13, 0.13].forEach((ex) => {
      const ear = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.34, 0.06)), furMat);
      ear.position.set(ex, 0.34, 0.02);
      ear.rotation.z = ex < 0 ? 0.16 : -0.16;
      headGroup.add(ear);
    });
  } else if (!pal.isBird) {
    [-0.22, 0.22].forEach((ex) => {
      const ear = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.045, 10)), furMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(ex, 0.18, 0.01);
      headGroup.add(ear);
    });
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12)), hatMat);
    brim.position.set(0, 0.2, 0);
    headGroup.add(brim);
    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.13, 0.18, 12)), hatMat);
    top.position.set(0, 0.29, 0);
    headGroup.add(top);
  }

  group.add(headGroup);

  return { group, headGroup, jawGroup, leftArm, rightArm, leftEyeMat, rightEyeMat };
}

function makeZzzTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = '900 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText('Z', 64, 66);
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('Z', 64, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SittingBedSystemHandle {
  update: (opts: {
    dt: number;
    time: number;
    pose: PlayerBodyPose;
    anchorX: number;
    anchorY: number;
    anchorZ: number;
    anchorYaw: number;
    sitBotEnabled: boolean;
    sitBotVariant: SittingBotVariant;
    avatarSkin: string;
  }) => void;
  getNearStaticBot: (px: number, py: number, pz: number) => SittingBotSpot | null;
  triggerBoop: (id: string) => void;
  dispose: () => void;
}

export function createSittingBedSystem(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  initialSkin: string
): SittingBedSystemHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Extra physical cozy details: Lake Cabin Timber Cot + Dream House Mattress Top + Pillow
  const cabinWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.78 }));
  const cabinBlanketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 }));
  const houseBlanketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.85 }));
  const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));

  const cabinFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.44, 2.5)), cabinWoodMat);
  cabinFrame.position.set(-162.0, 0.22, 146.35);
  group.add(cabinFrame);
  const cabinMattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.22, 2.3)), cabinBlanketMat);
  cabinMattress.position.set(-162.0, 0.53, 146.35);
  group.add(cabinMattress);
  const cabinPillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.16, 0.5)), pillowMat);
  cabinPillow.position.set(-162.0, 0.70, 147.1);
  group.add(cabinPillow);

  const houseMattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 0.24, 2.3)), houseBlanketMat);
  houseMattress.position.set(-162.0, 0.62, 67.8);
  group.add(houseMattress);
  const housePillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.18, 0.52)), pillowMat);
  housePillow.position.set(-162.0, 0.79, 68.55);
  group.add(housePillow);

  // Static World Sitting Animatronics
  const boopTimers = new Map<string, number>();
  const staticRigs = STATIC_SITTING_BOTS.map((spot) => {
    const rig = createSittingAnimatronicRig(spot.variant, isSoftwareGl, geos, mats);
    rig.group.position.set(spot.x, spot.seatY, spot.z);
    rig.group.rotation.y = spot.yaw;
    group.add(rig.group);
    return { spot, rig };
  });

  // Companion Sitting Animatronic (can sit right beside you on top of any bed or floor!)
  const companionGroup = new THREE.Group();
  companionGroup.visible = false;
  group.add(companionGroup);
  const companionVariants: Record<SittingBotVariant, SittingAnimatronicRig> = {
    gold: createSittingAnimatronicRig('gold', isSoftwareGl, geos, mats),
    freddy: createSittingAnimatronicRig('freddy', isSoftwareGl, geos, mats),
    bonnie: createSittingAnimatronicRig('bonnie', isSoftwareGl, geos, mats),
    chica: createSittingAnimatronicRig('chica', isSoftwareGl, geos, mats),
  };
  (Object.keys(companionVariants) as SittingBotVariant[]).forEach((v) => {
    companionGroup.add(companionVariants[v].group);
  });

  // Local Player 3D Avatar (rendered during Sit, Sit on Bed, and Sleeping Animation)
  const avatarPivot = new THREE.Group();
  avatarPivot.visible = false;
  group.add(avatarPivot);
  let activeSkin = initialSkin;
  let avatarMesh = buildHumanAvatarMesh(activeSkin, isSoftwareGl);
  avatarPivot.add(avatarMesh.group);

  // Floating 3D Sleeping "Zzz" Sprites
  const zTex = makeZzzTexture();
  texs.push(zTex);
  const zSprites: THREE.Sprite[] = [0, 1, 2].map(() => {
    const sm = trackMat(
      new THREE.SpriteMaterial({
        map: zTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    sp.visible = false;
    group.add(sp);
    return sp;
  });

  scene.add(group);

  return {
    update: ({
      dt,
      time,
      pose,
      anchorX,
      anchorY,
      anchorZ,
      anchorYaw,
      sitBotEnabled,
      sitBotVariant,
      avatarSkin,
    }) => {
      if (avatarSkin !== activeSkin) {
        avatarPivot.remove(avatarMesh.group);
        avatarMesh.geos.forEach((g) => g.dispose());
        avatarMesh.mats.forEach((m) => m.dispose());
        activeSkin = avatarSkin;
        avatarMesh = buildHumanAvatarMesh(activeSkin, isSoftwareGl);
        avatarPivot.add(avatarMesh.group);
      }

      // Animate static sitting animatronics in the world
      for (const item of staticRigs) {
        const boopLeft = Math.max(0, (boopTimers.get(item.spot.id) ?? 0) - dt);
        boopTimers.set(item.spot.id, boopLeft);
        const twitch = Math.sin(time * 2.1 + item.spot.x) * 0.04;
        item.rig.headGroup.rotation.y = twitch + (boopLeft > 0 ? Math.sin(time * 24) * 0.14 : 0);
        item.rig.jawGroup.rotation.x = boopLeft > 0 ? 0.35 : 0.06 + Math.max(0, Math.sin(time * 1.4)) * 0.06;
        const glow = boopLeft > 0 ? 3.2 : 1.1 + Math.sin(time * 3.1) * 0.35;
        item.rig.leftEyeMat.emissiveIntensity = glow;
        item.rig.rightEyeMat.emissiveIntensity = glow;
      }

      // Update Local Player 3D Body Pose
      if (pose === 'none') {
        avatarPivot.visible = false;
        zSprites.forEach((sp) => {
          sp.visible = false;
        });
      } else if (pose === 'sleep') {
        avatarPivot.visible = true;
        avatarPivot.position.set(anchorX, anchorY + 0.18, anchorZ);
        avatarPivot.rotation.set(0, anchorYaw, 0);

        // Lie flat on back facing sky (+Y) with gentle breathing
        avatarMesh.group.position.set(0, 0, -0.68);
        avatarMesh.group.rotation.set(-Math.PI * 0.5, 0, 0);
        avatarMesh.leftLegPivot.rotation.set(0.05, 0, 0.06);
        avatarMesh.rightLegPivot.rotation.set(0.05, 0, -0.06);
        const breath = Math.sin(time * 2.1);
        avatarMesh.leftArmPivot.rotation.set(0.18, 0, 0.22 + breath * 0.03);
        avatarMesh.rightArmPivot.rotation.set(0.18, 0, -0.22 - breath * 0.03);
        avatarMesh.group.scale.set(1, 1 + breath * 0.02, 1 + breath * 0.03);

        // Animate 3D "Zzz" drifting upwards from sleeping head
        zSprites.forEach((sp, idx) => {
          const cycle = (time * 0.55 + idx * 0.33) % 1;
          sp.visible = true;
          const fade = cycle < 0.2 ? cycle / 0.2 : 1 - (cycle - 0.2) / 0.8;
          (sp.material as THREE.SpriteMaterial).opacity = Math.max(0, fade * 0.92);
          const sc = 0.28 + cycle * 0.26;
          sp.scale.set(sc, sc, 1);
          sp.position.set(
            anchorX + Math.sin(time * 2 + idx * 2) * 0.14,
            anchorY + 0.45 + cycle * 1.15,
            anchorZ + 0.55
          );
        });
      } else {
        // Seated on ground ('sit') or on top of bed ('sit_bed')
        avatarPivot.visible = true;
        avatarPivot.position.set(anchorX, anchorY, anchorZ);
        avatarPivot.rotation.set(0, anchorYaw, 0);
        avatarMesh.group.scale.set(1, 1, 1);
        avatarMesh.group.position.set(0, -0.58, 0);
        avatarMesh.group.rotation.set(Math.sin(time * 2.0) * 0.025, 0, 0);
        // Swing legs forward along -Z cleanly over bed/seat edge
        avatarMesh.leftLegPivot.rotation.set(Math.PI * 0.47, 0, 0.04);
        avatarMesh.rightLegPivot.rotation.set(Math.PI * 0.47, 0, -0.04);
        avatarMesh.leftArmPivot.rotation.set(0.32 + Math.sin(time * 1.7) * 0.04, 0, 0.16);
        avatarMesh.rightArmPivot.rotation.set(0.32 - Math.sin(time * 1.7) * 0.04, 0, -0.16);
        zSprites.forEach((sp) => {
          sp.visible = false;
        });
      }

      // Toggleable Sitting Animatronic Companion (sits beside you on top of bed or beside player!)
      if (sitBotEnabled) {
        companionGroup.visible = true;
        const cosY = Math.cos(anchorYaw);
        const sinY = Math.sin(anchorYaw);
        const sideOffset = 0.78;
        companionGroup.position.set(
          anchorX + cosY * sideOffset,
          anchorY,
          anchorZ - sinY * sideOffset
        );
        companionGroup.rotation.y = anchorYaw;
        (Object.keys(companionVariants) as SittingBotVariant[]).forEach((v) => {
          const rig = companionVariants[v];
          rig.group.visible = v === sitBotVariant;
          if (v === sitBotVariant) {
            rig.headGroup.rotation.y = Math.sin(time * 1.6) * 0.12;
            rig.jawGroup.rotation.x = 0.08 + Math.max(0, Math.sin(time * 2.1)) * 0.08;
            rig.leftArm.rotation.z = Math.sin(time * 1.8) * 0.05;
            rig.rightArm.rotation.z = -Math.sin(time * 1.8) * 0.05;
          }
        });
      } else {
        companionGroup.visible = false;
      }
    },
    getNearStaticBot: (px, py, pz) => {
      for (const s of STATIC_SITTING_BOTS) {
        if (Math.abs(py - s.seatY) < 2.2 && Math.hypot(px - s.x, pz - s.z) < 2.7) {
          return s;
        }
      }
      return null;
    },
    triggerBoop: (id) => {
      boopTimers.set(id, 1.5);
    },
    dispose: () => {
      scene.remove(group);
      avatarMesh.geos.forEach((g) => g.dispose());
      avatarMesh.mats.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
