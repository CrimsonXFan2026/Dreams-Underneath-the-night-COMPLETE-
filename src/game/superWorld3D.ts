import * as THREE from 'three';
import {
  FurnitureKind,
  PetHatId,
  PetId,
  PlacedFurnitureItem,
  Weather3DPreset,
  playBandShowNote,
  playBounceSound,
  playFireworkSound,
  playStunZapSound,
  playThunderSound,
  playTrickComboSound,
  playVentClankSound,
} from './superWorld3DState';

export interface SuperWorldAction {
  id: string;
  label: string;
  accent: string;
}

export interface SuperWorldUpdateResult {
  bounceVy: number | null;
  trickAward: { label: string; cash: number } | null;
  inRooftopPool: boolean;
  ferrisSeatPos: { x: number; y: number; z: number; yaw: number } | null;
  lightningFlash: number;
  showtimeReward: boolean;
}

export interface SuperWorld3DHandle {
  group: THREE.Group;
  getSurfaceY: (px: number, py: number, pz: number, inVent: boolean) => number;
  getNearAction: (opts: {
    px: number;
    py: number;
    pz: number;
    inHelicopter: boolean;
    inVent: boolean;
    onFerris: boolean;
    guardDuty: boolean;
  }) => SuperWorldAction | null;
  launchFirework: (x?: number, z?: number) => void;
  startStageShow: () => boolean;
  getHeliPose: () => { x: number; y: number; z: number; yaw: number };
  setHeliPose: (x: number, y: number, z: number, yaw: number, flying: boolean) => void;
  getVentTeleports: () => { id: string; label: string; x: number; z: number }[];
  getNearestVentIndex: (px: number, pz: number) => number;
  arrestRogueBot: (px: number, pz: number) => boolean;
  update: (opts: {
    dt: number;
    time: number;
    px: number;
    py: number;
    pz: number;
    yaw: number;
    vy: number;
    hoverboardOn: boolean;
    driving: boolean;
    inHelicopter: boolean;
    inVent: boolean;
    onFerris: boolean;
    bodyPose: 'none' | 'sit' | 'sleep';
    petId: PetId;
    petHat: PetHatId;
    weather: Weather3DPreset;
    placedFurniture: PlacedFurnitureItem[];
  }) => SuperWorldUpdateResult;
  dispose: () => void;
}

const ROOF_Y = 147.6;
const VENT_FLOOR_Y = 3.25;

// Coordinates carefully placed in open town zones so nothing blocks buildings
const HELI_GROUND_PAD = { x: 124, y: 0, z: 76 };
const ROOFTOP_PORTAL_DOWN = { x: 162.5, y: ROOF_Y, z: 48.0 };
const ROOFTOP_PORTAL_UP = { x: 162.0, y: 140.8, z: 79.0 }; // Floor 33 north corridor outside elevator
const FERRIS_POS = { x: 112, z: 92 };
const FERRIS_DECK = { x: 112, z: 83.2 };
const STAGE_BTN_POS = { x: -64, z: -71.0 };
const PRECINCT_POS = { x: -24, z: 54 };
const BREAKOUT_VENT_POS = { x: -24, z: 58.2 };
const BREAKOUT_EXIT_POS = { x: -24, z: 62.6 };
const FOOD_TRUCK_POS = { x: -96, z: -64 };
const DRIVEIN_POS = { x: -108, z: -76 };
const FIREWORK_PAD_POS = { x: 0, z: -24 };

const VENT_SPOTS = [
  { id: 'office', label: 'Security Office Vent', x: -53.2, z: -72.0 },
  { id: 'stage', label: 'Backstage Vent', x: -68.5, z: -76.0 },
  { id: 'dining', label: 'Dining Hall Vent', x: -43.5, z: -61.0 },
  { id: 'alley', label: 'Outside Alley Vent', x: -73.8, z: -58.5 },
];

const TRAMPOLINES = [
  { x: -14, z: -16, color: 0x22d3ee },
  { x: -8, z: -16, color: 0xec4899 },
  { x: -11, z: -10.5, color: 0x4ade80 },
];

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSuperWorld3D(scene: THREE.Scene): SuperWorld3DHandle {
  const group = new THREE.Group();
  scene.add(group);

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
  const trackT = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // Shared PBR Materials (varied roughness & metalness)
  const metalDark = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 })
  );
  const metalSteel = trackM(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.24 })
  );
  const woodDeckMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x7c5334, metalness: 0.05, roughness: 0.82 })
  );
  const glassMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.36,
      roughness: 0.12,
      metalness: 0.35,
    })
  );

  // =========================================================================
  // 1. HOTEL ROOFTOP SKY POOL & HELIPAD (Floor 33+, y = 147.6) + HELICOPTER
  //    Expanded 64m x 84m cantilevered sky terrace clearing 33-story wing & roof!
  // =========================================================================
  const rooftopGroup = new THREE.Group();
  rooftopGroup.position.set(162.5, ROOF_Y, 74);
  const roofSlab = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(64, 0.55, 84)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.65, metalness: 0.2 }))
  );
  roofSlab.position.y = -0.28;
  rooftopGroup.add(roofSlab);

  // Extended low glass perimeter border well outside the hotel wing walls (x: 130.5..194.5, z: 32..116)
  const railN = new THREE.Mesh(trackG(new THREE.BoxGeometry(64, 0.9, 0.16)), glassMat);
  railN.position.set(0, 0.45, -41.9);
  const railS = railN.clone();
  railS.position.z = 41.9;
  const railW = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.16, 0.9, 84)), glassMat);
  railW.position.set(-31.9, 0.45, 0);
  const railE = railW.clone();
  railE.position.x = 31.9;
  rooftopGroup.add(railN, railS, railW, railE);

  // Glowing Turquoise Swimming Pool (world x: 155.3..169.7, z: 54.3..67.7)
  const poolBasin = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(15.2, 0.35, 14.2)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 }))
  );
  poolBasin.position.set(0, 0.04, -13);
  const poolWaterMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  const poolWater = new THREE.Mesh(trackG(new THREE.PlaneGeometry(14.4, 13.4, 12, 12)), poolWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, 0.26, -13);
  const floatRing1 = new THREE.Mesh(
    trackG(new THREE.TorusGeometry(0.65, 0.22, 10, 20)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }))
  );
  floatRing1.rotation.x = Math.PI / 2;
  floatRing1.position.set(-3.2, 0.32, -14.2);
  const floatRing2 = new THREE.Mesh(
    trackG(new THREE.TorusGeometry(0.65, 0.22, 10, 20)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }))
  );
  floatRing2.rotation.x = Math.PI / 2;
  floatRing2.position.set(3.4, 0.32, -11.4);
  rooftopGroup.add(poolBasin, poolWater, floatRing1, floatRing2);

  // Poolside loungers
  for (let i = 0; i < 3; i++) {
    const lz = -16.5 + i * 3.5;
    const chair = new THREE.Group();
    const frame = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.24, 2.0)), woodDeckMat);
    frame.position.y = 0.22;
    const cushion = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.95, 0.12, 1.85)),
      trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }))
    );
    cushion.position.y = 0.38;
    const back = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.95, 0.55, 0.14)),
      trackM(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 }))
    );
    back.position.set(0, 0.62, -0.82);
    back.rotation.x = -0.35;
    chair.add(frame, cushion, back);
    chair.position.set(11.5, 0, lz);
    chair.rotation.y = -Math.PI / 2;
    rooftopGroup.add(chair);
  }

  // Rooftop Helipad Circle ("H") on south sky deck (world z: 102)
  const roofPad = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(6.4, 6.8, 0.16, 24)),
    metalDark
  );
  roofPad.position.set(0, 0.08, 28.0);
  const roofPadRing = new THREE.Mesh(
    trackG(new THREE.RingGeometry(5.3, 5.9, 24)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }))
  );
  roofPadRing.rotation.x = -Math.PI / 2;
  roofPadRing.position.set(0, 0.18, 28.0);
  rooftopGroup.add(roofPad, roofPadRing);

  // Rooftop portal arch (Roof <-> Floor 33) at north end (world x: 162.5, z: 48.0)
  const roofArch = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(3.2, 2.8, 0.45)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.5 }))
  );
  roofArch.position.set(0, 1.4, -26.0);
  rooftopGroup.add(roofArch);
  group.add(rooftopGroup);

  // Ground Helipad Shuttle (x: 138, z: 78)
  const groundPad = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(4.6, 4.8, 0.18, 24)),
    metalDark
  );
  groundPad.position.set(HELI_GROUND_PAD.x, 0.09, HELI_GROUND_PAD.z);
  const groundPadRing = new THREE.Mesh(
    trackG(new THREE.RingGeometry(3.8, 4.3, 24)),
    trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }))
  );
  groundPadRing.rotation.x = -Math.PI / 2;
  groundPadRing.position.set(HELI_GROUND_PAD.x, 0.2, HELI_GROUND_PAD.z);
  group.add(groundPad, groundPadRing);

  // Composite 8-Part 3D Flyable Helicopter
  const heliGroup = new THREE.Group();
  let heliPos = { x: HELI_GROUND_PAD.x, y: 0.18, z: HELI_GROUND_PAD.z, yaw: -Math.PI / 4 };
  let heliFlying = false;
  const heliBodyMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.55, roughness: 0.28 })
  );
  const heliCabin = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.75, 1.35, 3.1)), heliBodyMat);
  heliCabin.position.y = 1.1;
  const heliNose = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.86, 12, 10)), glassMat);
  heliNose.scale.set(0.95, 0.85, 1.15);
  heliNose.position.set(0, 1.12, -1.35);
  const heliTail = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.36, 2.7)), heliBodyMat);
  heliTail.position.set(0, 1.25, 2.6);
  const heliFin = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.14, 0.95, 0.65)), metalDark);
  heliFin.position.set(0, 1.65, 3.75);
  const skidL = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8)), metalSteel);
  skidL.rotation.x = Math.PI / 2;
  skidL.position.set(-0.85, 0.12, -0.1);
  const skidR = skidL.clone();
  skidR.position.x = 0.85;
  const rotorHub = new THREE.Group();
  rotorHub.position.set(0, 1.95, 0);
  const blade1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.8, 0.05, 0.24)), metalDark);
  const blade2 = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.24, 0.05, 5.8)), metalDark);
  rotorHub.add(blade1, blade2);
  const tailRotor = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.06, 1.1, 0.14)), metalSteel);
  tailRotor.position.set(0.24, 1.68, 3.85);
  heliGroup.add(heliCabin, heliNose, heliTail, heliFin, skidL, skidR, rotorHub, tailRotor);
  heliGroup.position.set(heliPos.x, heliPos.y, heliPos.z);
  heliGroup.rotation.y = heliPos.yaw;
  group.add(heliGroup);

  // =========================================================================
  // 2. WALKABLE 3D VENT CRAWL NETWORK (Pizzeria Overhead Ducts at y = 3.25)
  // =========================================================================
  const ventGroup = new THREE.Group();
  const ductMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.75,
      roughness: 0.35,
      side: THREE.DoubleSide,
    })
  );
  const grateMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.65 })
  );

  // Main spine East-West duct (x: -74..-43, z: -68) + branches to all 4 vents
  const addDuctSegment = (cx: number, cz: number, sx: number, sz: number) => {
    const floor = new THREE.Mesh(trackG(new THREE.BoxGeometry(sx, 0.1, sz)), ductMat);
    floor.position.set(cx, VENT_FLOOR_Y - 0.05, cz);
    const ceil = floor.clone();
    ceil.position.y = VENT_FLOOR_Y + 1.35;
    ventGroup.add(floor, ceil);
  };
  addDuctSegment(-58.5, -67.5, 32, 3.0); // Main E-W spine
  addDuctSegment(-53.2, -70.0, 2.8, 7.0); // Office branch
  addDuctSegment(-68.5, -72.0, 2.8, 10.5); // Backstage branch
  addDuctSegment(-43.5, -64.5, 2.8, 8.5); // Dining branch
  addDuctSegment(-73.8, -63.0, 2.8, 10.0); // Alley escape branch

  const ventFans: THREE.Mesh[] = [];
  VENT_SPOTS.forEach((v) => {
    const floorPad = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.1, 1.5)), grateMat);
    floorPad.position.set(v.x, 0.06, v.z);
    const upperPad = floorPad.clone();
    upperPad.position.set(v.x, VENT_FLOOR_Y + 0.03, v.z);
    const fan = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.12, 0.24)), metalSteel);
    fan.position.set(v.x, VENT_FLOOR_Y + 1.24, v.z);
    ventFans.push(fan);
    ventGroup.add(floorPad, upperPad, fan);
  });
  group.add(ventGroup);

  // =========================================================================
  // 3. 3D PET / PLUSHIE COMPANION RIG
  // =========================================================================
  const petGroup = new THREE.Group();
  const petBodyMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
  const petAccentMat = trackM(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 }));
  const petEyeMat = trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

  const pBody = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18, 0.21, 0.36, 10)), petBodyMat);
  pBody.position.y = 0.26;
  const pHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.22, 12, 10)), petBodyMat);
  pHead.position.y = 0.56;
  const pSnout = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.1, 10, 8)), petAccentMat);
  pSnout.position.set(0, 0.52, -0.18);
  const pEarL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.08, 0.18, 0.06)), petAccentMat);
  pEarL.position.set(-0.14, 0.78, 0);
  const pEarR = pEarL.clone();
  pEarR.position.x = 0.14;
  const pEyeL = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.035, 8, 8)), petEyeMat);
  pEyeL.position.set(-0.08, 0.6, -0.19);
  const pEyeR = pEyeL.clone();
  pEyeR.position.x = 0.08;
  const pTopHat = new THREE.Group();
  const pBrim = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10)), metalDark);
  const pCrown = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.1, 0.11, 0.16, 10)), metalDark);
  pCrown.position.y = 0.09;
  pTopHat.add(pBrim, pCrown);
  pTopHat.position.set(0, 0.76, 0);

  const pGoldCrown = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.14, 0.11, 0.14, 6)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }))
  );
  pGoldCrown.position.set(0, 0.79, 0);

  const pShades = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.07, 0.06)), metalDark);
  pShades.position.set(0, 0.6, -0.2);

  petGroup.add(pBody, pHead, pSnout, pEarL, pEarR, pEyeL, pEyeR, pTopHat, pGoldCrown, pShades);
  group.add(petGroup);

  // =========================================================================
  // 4. 3D PIZZERIA STAGE SHOW BAND (Freddy, Bonnie, Chica @ x: -64, z: -74.8)
  // =========================================================================
  const stageGroup = new THREE.Group();
  stageGroup.position.set(-64, 0.56, -74.8);
  const makePerformer = (color: number, propColor: number, xOff: number, isBunny = false) => {
    const g = new THREE.Group();
    const m = trackM(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.18 }));
    const pm = trackM(new THREE.MeshStandardMaterial({ color: propColor, roughness: 0.35, metalness: 0.45 }));
    const torso = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.75, 0.95, 0.48)), m);
    torso.position.y = 1.25;
    const legs = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.62, 0.78, 0.38)), m);
    legs.position.y = 0.4;
    const head = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.34, 12, 10)), m);
    head.position.y = 1.98;
    const earL = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.11, isBunny ? 0.42 : 0.16, 0.08)),
      m
    );
    earL.position.set(-0.22, isBunny ? 2.42 : 2.28, 0);
    const earR = earL.clone();
    earR.position.x = 0.22;
    const prop = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.2, 0.75, 0.16)), pm);
    prop.position.set(0.42, 1.25, 0.32);
    g.add(legs, torso, head, earL, earR, prop);
    g.position.set(xOff, 0, 0);
    return g;
  };
  const bandFreddy = makePerformer(0x7c441e, 0x111827, 0);
  const bandBonnie = makePerformer(0x4f46e5, 0xdc2626, -2.5, true);
  const bandChica = makePerformer(0xeab308, 0xf43f5e, 2.5);
  const stageLightA = new THREE.PointLight(0xf59e0b, 4, 16);
  stageLightA.position.set(-2.5, 3.6, 2.0);
  const stageLightB = new THREE.PointLight(0xec4899, 4, 16);
  stageLightB.position.set(2.5, 3.6, 2.0);
  const showBtn = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.35, 0.4, 0.9, 12)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7 }))
  );
  showBtn.position.set(0, 0.15, 3.8);
  stageGroup.add(bandFreddy, bandBonnie, bandChica, stageLightA, stageLightB, showBtn);
  group.add(stageGroup);

  let showTimer = 0;
  let showMusicClock = 0;
  let showNoteStep = 0;

  // =========================================================================
  // 5. CUSTOM 3D FURNITURE BUILDER LAYER
  // =========================================================================
  const furnitureGroup = new THREE.Group();
  group.add(furnitureGroup);
  const renderedFurnIds = new Map<string, THREE.Group>();

  const buildFurnitureMesh = (kind: FurnitureKind): THREE.Group => {
    const fg = new THREE.Group();
    if (kind === 'sofa') {
      const fab = trackM(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 }));
      const base = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 0.45, 0.95)), fab);
      base.position.y = 0.23;
      const back = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.2, 0.65, 0.22)), fab);
      back.position.set(0, 0.68, -0.36);
      const armL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.55, 0.95)), fab);
      armL.position.set(-1.0, 0.52, 0);
      const armR = armL.clone();
      armR.position.x = 1.0;
      fg.add(base, back, armL, armR);
    } else if (kind === 'tv') {
      const stand = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.6, 0.5, 0.45)), woodDeckMat);
      stand.position.y = 0.25;
      const screen = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(1.85, 1.05, 0.1)),
        trackM(new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.75 }))
      );
      screen.position.y = 1.08;
      fg.add(stand, screen);
    } else if (kind === 'arcade') {
      const cab = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.85, 1.85, 0.8)), metalDark);
      cab.position.y = 0.92;
      const crt = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.68, 0.52, 0.08)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xc084fc, emissiveIntensity: 0.85 }))
      );
      crt.position.set(0, 1.32, 0.4);
      fg.add(cab, crt);
    } else if (kind === 'disco') {
      const pad = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(1.5, 1.5, 0.08, 16)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.8 }))
      );
      pad.position.y = 0.04;
      const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8)), metalSteel);
      pole.position.y = 1.2;
      const orb = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.32, 10, 10)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.95, roughness: 0.1 }))
      );
      orb.position.y = 2.45;
      fg.add(pad, pole, orb);
    } else if (kind === 'rug') {
      const r = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(2.8, 0.04, 1.9)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.95 }))
      );
      r.position.y = 0.03;
      fg.add(r);
    } else if (kind === 'lamp') {
      const pole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.16, 1.75, 8)), metalSteel);
      pole.position.y = 0.88;
      const shade = new THREE.Mesh(
        trackG(new THREE.ConeGeometry(0.38, 0.42, 12)),
        trackM(new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 }))
      );
      shade.position.y = 1.85;
      fg.add(pole, shade);
    } else if (kind === 'bunkbed') {
      const f = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.3, 1.9, 2.2)), woodDeckMat);
      f.position.y = 0.95;
      const m1 = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(1.18, 0.22, 2.0)),
        trackM(new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.8 }))
      );
      m1.position.y = 0.45;
      const m2 = m1.clone();
      m2.position.y = 1.48;
      fg.add(f, m1, m2);
    } else {
      const fr = new THREE.Mesh(
        trackG(new THREE.BoxGeometry(0.85, 1.55, 0.8)),
        trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 }))
      );
      fr.position.y = 0.78;
      fg.add(fr);
    }
    return fg;
  };

  // =========================================================================
  // 6. DYNAMIC 3D WEATHER PARTICLES (SNOW + LIGHTNING)
  // =========================================================================
  const SNOW_COUNT = 420;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 60;
    snowPos[i * 3 + 1] = Math.random() * 24;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const snowGeo = trackG(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    trackM(new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.28, transparent: true, opacity: 0.85 }))
  );
  snowPoints.visible = false;
  group.add(snowPoints);

  let thunderTimer = 4;
  let flashLevel = 0;

  // =========================================================================
  // 7. 3D SKATEPARK, RAMPS & GRIND RAIL (x: 24..44, z: -42..-24)
  // =========================================================================
  const skateGroup = new THREE.Group();
  const rampMat = trackM(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.25 })
  );
  const rampTrim = trackM(
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  // Launch kicker ramp facing North/South at x: 34, z: -33
  const kicker = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.5, 0.3, 8.2)), rampMat);
  kicker.position.set(34, 0.9, -33);
  kicker.rotation.x = 0.25;
  const kickerStripe = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.6, 0.12, 8.3)), rampTrim);
  kickerStripe.position.set(34, 1.02, -33);
  kickerStripe.rotation.x = 0.25;
  // Quarter-pipe deck East side (x: 42, z: -33)
  const qPipe = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.2, 2.2, 12)), rampMat);
  qPipe.position.set(42, 1.1, -33);
  // Neon Grind Rail (x: 27, z: -39..-25, y = 1.15)
  const railBar = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.12, 0.12, 14, 10)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.8 }))
  );
  railBar.rotation.x = Math.PI / 2;
  railBar.position.set(27, 1.15, -32);
  skateGroup.add(kicker, kickerStripe, qPipe, railBar);
  group.add(skateGroup);
  let lastTrickAt = 0;

  // =========================================================================
  // 8. 3D POLICE PRECINCT & BREAKOUT JAIL CELL (x: -24, z: 54)
  // =========================================================================
  const jailGroup = new THREE.Group();
  jailGroup.position.set(PRECINCT_POS.x, 0, PRECINCT_POS.z);
  const jailFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.5, 0.18, 9.5)), metalDark);
  jailFloor.position.y = 0.08;
  const backWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.5, 3.6, 0.35)), metalDark);
  backWall.position.set(0, 1.8, 4.6);
  const leftWall = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.35, 3.6, 9.5)), metalDark);
  leftWall.position.set(-4.6, 1.8, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = 4.6;
  jailGroup.add(jailFloor, backWall, leftWall, rightWall);
  // Front iron bars
  for (let i = -3.8; i <= 3.8; i += 0.95) {
    if (Math.abs(i) < 1.0) continue; // open cell doorway
    const bar = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 3.5, 8)), metalSteel);
    bar.position.set(i, 1.75, -4.5);
    jailGroup.add(bar);
  }
  // Loose Breakout Vent Grate inside back of cell
  const escapeGrate = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 0.9, 0.45)), grateMat);
  escapeGrate.position.set(0, 0.55, 4.35);
  jailGroup.add(escapeGrate);
  // Rogue Practice Animatronic Suspect outside precinct
  const rogueBot = new THREE.Group();
  const rogueMat = trackM(new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.45 }));
  const rBody = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.8, 1.1, 0.5)), rogueMat);
  rBody.position.y = 1.05;
  const rHead = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.36, 10, 10)), rogueMat);
  rHead.position.y = 1.85;
  rogueBot.add(rBody, rHead);
  rogueBot.position.set(-29.5, 0, 50.0);
  group.add(jailGroup, rogueBot);
  let rogueStunnedTimer = 0;

  // =========================================================================
  // 9. 3D FERRIS WHEEL AT WHISPERING LAKE (x: 112, z: 92)
  // =========================================================================
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(FERRIS_POS.x, 0, FERRIS_POS.z);
  const legL = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.25, 0.35, 13.5, 8)), metalSteel);
  legL.position.set(-3.2, 6.2, 0);
  legL.rotation.z = -0.22;
  const legR = legL.clone();
  legR.position.x = 3.2;
  legR.rotation.z = 0.22;
  const ferrisDeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.5, 0.35, 4.2)), woodDeckMat);
  ferrisDeck.position.set(0, 0.2, -8.8);
  ferrisGroup.add(legL, legR, ferrisDeck);

  const ferrisWheelRot = new THREE.Group();
  ferrisWheelRot.position.set(0, 12.2, 0);
  const rim1 = new THREE.Mesh(
    trackG(new THREE.TorusGeometry(9.6, 0.24, 10, 32)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.7 }))
  );
  ferrisWheelRot.add(rim1);
  const gondolas: THREE.Group[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.08, 0.08, 19.2, 6)), metalSteel);
    spoke.rotation.z = a;
    ferrisWheelRot.add(spoke);

    const gond = new THREE.Group();
    gond.position.set(Math.cos(a) * 9.6, Math.sin(a) * 9.6, 0);
    const cabin = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(1.75, 1.35, 1.75)),
      trackM(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xfacc15, roughness: 0.35 }))
    );
    cabin.position.y = -0.85;
    gond.add(cabin);
    ferrisWheelRot.add(gond);
    gondolas.push(gond);
  }
  ferrisGroup.add(ferrisWheelRot);
  group.add(ferrisGroup);

  // =========================================================================
  // 10. 3D NEON TRAMPOLINE PARK (x: -14..-8, z: -16..-10.5)
  // =========================================================================
  TRAMPOLINES.forEach((tr) => {
    const tg = new THREE.Group();
    const frame = new THREE.Mesh(trackG(new THREE.TorusGeometry(2.15, 0.16, 8, 22)), metalDark);
    frame.rotation.x = Math.PI / 2;
    frame.position.y = 0.45;
    const matBounce = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(2.05, 2.05, 0.12, 20)),
      trackM(new THREE.MeshStandardMaterial({ color: tr.color, emissive: tr.color, emissiveIntensity: 0.55 }))
    );
    matBounce.position.y = 0.44;
    tg.add(frame, matBounce);
    tg.position.set(tr.x, 0, tr.z);
    group.add(tg);
  });

  // =========================================================================
  // 11. 3D FIREWORKS LAUNCHER PAD & EXPLOSION PARTICLES
  // =========================================================================
  const fwPad = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(1.8, 2.1, 0.28, 16)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.65 }))
  );
  fwPad.position.set(FIREWORK_PAD_POS.x, 0.14, FIREWORK_PAD_POS.z);
  group.add(fwPad);

  interface ActiveFirework {
    group: THREE.Points;
    velocities: Float32Array;
    life: number;
  }
  const activeFireworks: ActiveFirework[] = [];

  const launchFirework = (x = FIREWORK_PAD_POS.x, z = FIREWORK_PAD_POS.z) => {
    playFireworkSound();
    const count = 48;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const topY = 18 + Math.random() * 8;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = topY;
      pos[i * 3 + 2] = z;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = 7 + Math.random() * 7;
      vel[i * 3] = Math.sin(ph) * Math.cos(th) * spd;
      vel[i * 3 + 1] = Math.cos(ph) * spd;
      vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * spd;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const hues = [0x38bdf8, 0xfacc15, 0xf43f5e, 0x4ade80, 0xc084fc];
    const pm = new THREE.PointsMaterial({
      color: hues[Math.floor(Math.random() * hues.length)],
      size: 0.45,
      transparent: true,
      opacity: 1,
    });
    const pts = new THREE.Points(fg, pm);
    group.add(pts);
    activeFireworks.push({ group: pts, velocities: vel, life: 1.8 });
  };

  // =========================================================================
  // 12. 3D DRIVE-IN MOVIE SCREEN & TACO/SNACK TRUCK
  // =========================================================================
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 144;
  const screenCtx = screenCanvas.getContext('2d');
  const screenTex = trackT(new THREE.CanvasTexture(screenCanvas));
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const driveInScreen = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(14, 7.8)),
    trackM(new THREE.MeshBasicMaterial({ map: screenTex }))
  );
  driveInScreen.position.set(DRIVEIN_POS.x, 5.4, DRIVEIN_POS.z);
  const driveInFrame = new THREE.Mesh(trackG(new THREE.BoxGeometry(14.8, 8.6, 0.5)), metalDark);
  driveInFrame.position.set(DRIVEIN_POS.x, 5.4, DRIVEIN_POS.z - 0.35);
  group.add(driveInFrame, driveInScreen);

  // Street Food Truck at x: -96, z: -64
  const truckGroup = new THREE.Group();
  truckGroup.position.set(FOOD_TRUCK_POS.x, 0, FOOD_TRUCK_POS.z);
  const truckBody = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(4.8, 2.5, 2.4)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }))
  );
  truckBody.position.y = 1.6;
  const truckSign = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(3.4, 0.9)),
    trackM(
      new THREE.MeshBasicMaterial({
        map: trackT(
          makeCanvasTex(256, 72, (c) => {
            c.fillStyle = '#090d16';
            c.fillRect(0, 0, 256, 72);
            c.fillStyle = '#facc15';
            c.font = 'bold 28px sans-serif';
            c.textAlign = 'center';
            c.fillText('FAZ-TACOS & ICE', 128, 46);
          })
        ),
      })
    )
  );
  truckSign.position.set(0, 2.6, 1.24);
  truckGroup.add(truckBody, truckSign);
  group.add(truckGroup);

  const _tmpWPos = new THREE.Vector3();
  let movieFrame = 0;

  // Surface elevation provider (Rooftop Pool + Skatepark Ramps + Grind Rail + Vent Ducts)
  const getSurfaceY: SuperWorld3DHandle['getSurfaceY'] = (px, py, pz, inVent) => {
    if (inVent) return VENT_FLOOR_Y;

    // Expanded Hotel Rooftop Sky Terrace Deck (y = ROOF_Y = 147.6)
    if (py >= ROOF_Y - 2.4 && px >= 130.5 && px <= 194.5 && pz >= 32.0 && pz <= 116.0) {
      // Pool dip (x: 155.3..169.7, z: 54.3..67.7)
      if (px >= 155.3 && px <= 169.7 && pz >= 54.3 && pz <= 67.7) {
        return ROOF_Y - 0.72;
      }
      return ROOF_Y;
    }

    // Skatepark Launch Kicker Ramp (x: 30.7..37.3, z: -37.1..-28.9)
    if (px >= 30.6 && px <= 37.4 && pz >= -37.2 && pz <= -28.8) {
      const t = (37.2 - pz) / 8.4; // rises toward north
      return Math.max(0, t * 2.0);
    }
    // Skatepark Quarter-pipe deck (x: 39.8..44.2, z: -39..-27)
    if (px >= 39.8 && px <= 44.2 && pz >= -39.0 && pz <= -27.0) {
      return 2.2;
    }
    // Neon Grind Rail (x: 26.2..27.8, z: -39..-25)
    if (px >= 26.1 && px <= 27.9 && pz >= -39.0 && pz <= -25.0 && py >= 0.4) {
      return 1.25;
    }

    return 0;
  };

  const getNearestVentIndex = (px: number, pz: number): number => {
    let best = 0;
    let bestD = 9999;
    VENT_SPOTS.forEach((v, idx) => {
      const d = Math.hypot(px - v.x, pz - v.z);
      if (d < bestD) {
        bestD = d;
        best = idx;
      }
    });
    return best;
  };

  const getNearAction: SuperWorld3DHandle['getNearAction'] = ({
    px,
    py,
    pz,
    inHelicopter,
    inVent,
    onFerris,
    guardDuty,
  }) => {
    if (inHelicopter) {
      return { id: 'heli_exit', label: 'Land & Exit Helicopter (E)', accent: '#ef4444' };
    }
    if (onFerris) {
      return { id: 'ferris_exit', label: 'Step Off Ferris Wheel (E)', accent: '#ec4899' };
    }
    if (inVent) {
      const v = VENT_SPOTS[getNearestVentIndex(px, pz)];
      if (Math.hypot(px - v.x, pz - v.z) < 2.9) {
        return { id: 'vent_exit', label: `Drop Out: ${v.label} (E)`, accent: '#f59e0b' };
      }
      return null;
    }

    if (Math.hypot(px - heliPos.x, pz - heliPos.z) < 4.5 && Math.abs(py - heliPos.y) < 3.6) {
      return { id: 'heli_board', label: 'Fly 3D Helicopter (E)', accent: '#ef4444' };
    }
    if (py >= ROOF_Y - 1.5 && Math.hypot(px - ROOFTOP_PORTAL_DOWN.x, pz - ROOFTOP_PORTAL_DOWN.z) < 3.4) {
      return { id: 'roof_down', label: 'Stairs Down to Hotel Floor 33 (E)', accent: '#38bdf8' };
    }
    if (Math.abs(py - ROOFTOP_PORTAL_UP.y) < 2.5 && Math.hypot(px - ROOFTOP_PORTAL_UP.x, pz - ROOFTOP_PORTAL_UP.z) < 3.4) {
      return { id: 'roof_up', label: 'Climb to Floor 33+ Rooftop Pool & Helipad (E)', accent: '#38bdf8' };
    }
    if (py < 2.2) {
      const v = VENT_SPOTS[getNearestVentIndex(px, pz)];
      if (Math.hypot(px - v.x, pz - v.z) < 2.7) {
        return { id: 'vent_enter', label: `Crawl Into ${v.label} (E)`, accent: '#f59e0b' };
      }
      if (Math.hypot(px - STAGE_BTN_POS.x, pz - STAGE_BTN_POS.z) < 3.1) {
        return { id: 'stage_show', label: 'Start 3D Pizzeria Stage Show! (E)', accent: '#fbbf24' };
      }
      if (Math.hypot(px - FERRIS_DECK.x, pz - FERRIS_DECK.z) < 4.2) {
        return { id: 'ferris_board', label: 'Ride 3D Ferris Wheel (E)', accent: '#ec4899' };
      }
      if (Math.hypot(px - BREAKOUT_VENT_POS.x, pz - BREAKOUT_VENT_POS.z) < 2.9) {
        return { id: 'jail_breakout', label: 'Pry Jail Breakout Vent (E)', accent: '#22d3ee' };
      }
      if (
        guardDuty &&
        rogueStunnedTimer <= 0 &&
        Math.hypot(px - rogueBot.position.x, pz - rogueBot.position.z) < 3.8
      ) {
        return { id: 'arrest_rogue', label: 'Cuff Rogue Suspect (+$25) (E)', accent: '#38bdf8' };
      }
      if (Math.hypot(px - FIREWORK_PAD_POS.x, pz - FIREWORK_PAD_POS.z) < 3.2) {
        return { id: 'firework_pad', label: 'Launch 3D Fireworks! (E)', accent: '#f43f5e' };
      }
      if (Math.hypot(px - FOOD_TRUCK_POS.x, pz - (FOOD_TRUCK_POS.z + 2.2)) < 4.2) {
        return { id: 'food_truck_taco', label: 'Buy Super Taco (+Speed, $10) (E)', accent: '#f97316' };
      }
    }
    return null;
  };

  const arrestRogueBot = (px: number, pz: number) => {
    if (Math.hypot(px - rogueBot.position.x, pz - rogueBot.position.z) > 4.2) return false;
    playStunZapSound();
    rogueStunnedTimer = 8;
    return true;
  };

  const update: SuperWorld3DHandle['update'] = ({
    dt,
    time,
    px,
    py,
    pz,
    yaw,
    vy,
    hoverboardOn,
    driving,
    inHelicopter,
    inVent,
    onFerris,
    bodyPose,
    petId,
    petHat,
    weather,
    placedFurniture,
  }) => {
    // 1. Rooftop Pool Ripples & Floaties
    floatRing1.position.y = 0.3 + Math.sin(time * 2.2) * 0.05;
    floatRing2.position.y = 0.3 + Math.cos(time * 2.0) * 0.05;
    const inRooftopPool =
      py >= ROOF_Y - 1.5 && px >= 155.3 && px <= 169.7 && pz >= 54.3 && pz <= 67.7;

    // 2. Helicopter Rotor Spin
    if (inHelicopter || heliFlying) {
      rotorHub.rotation.y += dt * 24;
      tailRotor.rotation.x += dt * 26;
    } else {
      rotorHub.rotation.y += dt * 0.5;
    }

    // 3. Vent Fans
    ventFans.forEach((f, idx) => {
      f.rotation.y += dt * (4.5 + idx);
    });

    // 4. 3D Pet Companion Update
    petGroup.visible = petId !== 'none' && !inVent;
    if (petGroup.visible) {
      const colMap: Record<PetId, { body: number; accent: number }> = {
        helpy: { body: 0xf8fafc, accent: 0xec4899 },
        bonnie: { body: 0x7c3aed, accent: 0xa78bfa },
        foxy: { body: 0xdc2626, accent: 0xf59e0b },
        fredbear: { body: 0xfbbf24, accent: 0x451a03 },
        none: { body: 0xffffff, accent: 0xffffff },
      };
      petBodyMat.color.setHex(colMap[petId].body);
      petAccentMat.color.setHex(colMap[petId].accent);
      pTopHat.visible = petHat === 'tophat';
      pGoldCrown.visible = petHat === 'crown';
      pShades.visible = petHat === 'shades';

      const sideX = inHelicopter ? 0.9 : 0.88;
      const goalX = px + Math.cos(yaw) * sideX;
      const goalZ = pz - Math.sin(yaw) * sideX;
      const goalY =
        bodyPose === 'sleep'
          ? py + 0.05
          : inRooftopPool
          ? ROOF_Y + 0.12 + Math.sin(time * 3) * 0.05
          : py + Math.abs(Math.sin(time * 6)) * (driving || inHelicopter ? 0.04 : 0.16);
      petGroup.position.x = THREE.MathUtils.damp(petGroup.position.x, goalX, 8, dt);
      petGroup.position.y = THREE.MathUtils.damp(petGroup.position.y, goalY, 9, dt);
      petGroup.position.z = THREE.MathUtils.damp(petGroup.position.z, goalZ, 8, dt);
      petGroup.rotation.y = yaw;
    }

    // 5. Pizzeria Stage Band Showtime
    let showtimeReward = false;
    if (showTimer > 0) {
      showTimer = Math.max(0, showTimer - dt);
      showMusicClock += dt;
      if (showMusicClock >= 0.28) {
        showMusicClock = 0;
        playBandShowNote(showNoteStep++);
      }
      bandFreddy.rotation.y = Math.sin(time * 5) * 0.28;
      bandFreddy.position.y = Math.abs(Math.sin(time * 6)) * 0.14;
      bandBonnie.rotation.z = Math.sin(time * 7) * 0.12;
      bandChica.rotation.y = Math.cos(time * 5.5) * 0.3;
      stageLightA.intensity = 9 + Math.sin(time * 12) * 5;
      stageLightB.intensity = 9 + Math.cos(time * 11) * 5;
      if (showTimer === 0) showtimeReward = true;
    } else {
      bandFreddy.rotation.y = Math.sin(time * 0.9) * 0.08;
      bandBonnie.rotation.z = 0;
      bandChica.rotation.y = 0;
      stageLightA.intensity = 3.2;
      stageLightB.intensity = 3.2;
    }

    // 6. Sync Custom Placed 3D Furniture
    const activeIds = new Set(placedFurniture.map((f) => f.id));
    renderedFurnIds.forEach((mesh, id) => {
      if (!activeIds.has(id)) {
        furnitureGroup.remove(mesh);
        renderedFurnIds.delete(id);
      }
    });
    placedFurniture.forEach((item) => {
      if (!renderedFurnIds.has(item.id)) {
        const m = buildFurnitureMesh(item.kind);
        m.position.set(item.x, item.y, item.z);
        m.rotation.y = item.yaw;
        furnitureGroup.add(m);
        renderedFurnIds.set(item.id, m);
      }
    });

    // 7. Dynamic 3D Snow & Thunder Lightning
    snowPoints.visible = weather === 'snow';
    if (snowPoints.visible) {
      const arr = snowGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        arr[i * 3 + 1] -= dt * 3.4;
        arr[i * 3] += Math.sin(time + i) * dt * 0.6;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 22;
      }
      snowGeo.attributes.position.needsUpdate = true;
      snowPoints.position.set(px, Math.max(0, py - 2), pz);
    }

    if (weather === 'storm') {
      thunderTimer -= dt;
      if (thunderTimer <= 0) {
        thunderTimer = 6 + Math.random() * 7;
        flashLevel = 1.0;
        playThunderSound();
      }
    }
    flashLevel = Math.max(0, flashLevel - dt * 2.4);

    // 8. Skatepark Trick Combos
    let trickAward: { label: string; cash: number } | null = null;
    const onGrindRail = px >= 26.0 && px <= 28.0 && pz >= -39.0 && pz <= -25.0 && py >= 0.85;
    const offKickerJump =
      px >= 30.2 && px <= 37.8 && pz >= -40.5 && pz <= -28.0 && vy > 3.2;
    if ((hoverboardOn && (onGrindRail || offKickerJump)) && time - lastTrickAt > 2.2) {
      lastTrickAt = time;
      playTrickComboSound();
      trickAward = onGrindRail
        ? { label: 'NEON 50-50 RAIL GRIND!', cash: 25 }
        : { label: '360 KICKFLIP LAUNCH!', cash: 20 };
    }

    // 9. Police Suspect Patrol & Stun Animation
    if (rogueStunnedTimer > 0) {
      rogueStunnedTimer = Math.max(0, rogueStunnedTimer - dt);
      rogueBot.rotation.x = Math.PI / 2;
      rogueBot.position.y = 0.35;
    } else {
      rogueBot.rotation.x = 0;
      rogueBot.position.y = 0;
      rogueBot.position.x = -29.5 + Math.sin(time * 0.9) * 3.2;
      rogueBot.rotation.y = Math.cos(time * 0.9) > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // 10. Ferris Wheel Rotation & Upright Gondolas
    ferrisWheelRot.rotation.z += dt * 0.22;
    gondolas.forEach((g) => {
      g.rotation.z = -ferrisWheelRot.rotation.z;
    });
    let ferrisSeatPos: SuperWorldUpdateResult['ferrisSeatPos'] = null;
    if (onFerris) {
      gondolas[0].getWorldPosition(_tmpWPos);
      ferrisSeatPos = {
        x: _tmpWPos.x,
        y: _tmpWPos.y - 1.35,
        z: _tmpWPos.z,
        yaw: 0,
      };
    }

    // 11. Trampoline Bounce Pad
    let bounceVy: number | null = null;
    if (py <= 0.75 && vy <= 0.5 && !inVent && !inHelicopter) {
      for (const tr of TRAMPOLINES) {
        if (Math.hypot(px - tr.x, pz - tr.z) < 2.15) {
          bounceVy = 18.5;
          playBounceSound();
          break;
        }
      }
    }

    // 12. Fireworks Particles
    for (let i = activeFireworks.length - 1; i >= 0; i--) {
      const fw = activeFireworks[i];
      fw.life -= dt;
      const arr = fw.group.geometry.attributes.position.array as Float32Array;
      for (let j = 0; j < arr.length / 3; j++) {
        arr[j * 3] += fw.velocities[j * 3] * dt;
        arr[j * 3 + 1] += fw.velocities[j * 3 + 1] * dt;
        arr[j * 3 + 2] += fw.velocities[j * 3 + 2] * dt;
        fw.velocities[j * 3 + 1] -= 5.8 * dt;
      }
      fw.group.geometry.attributes.position.needsUpdate = true;
      (fw.group.material as THREE.PointsMaterial).opacity = Math.max(0, fw.life / 1.8);
      if (fw.life <= 0) {
        group.remove(fw.group);
        fw.group.geometry.dispose();
        (fw.group.material as THREE.Material).dispose();
        activeFireworks.splice(i, 1);
      }
    }

    // 13. Drive-In Animated Movie Screen
    movieFrame += dt;
    if (screenCtx && Math.floor(movieFrame * 12) !== Math.floor((movieFrame - dt) * 12)) {
      const t = movieFrame;
      screenCtx.fillStyle = '#090d16';
      screenCtx.fillRect(0, 0, 256, 144);
      screenCtx.fillStyle = '#1e1b4b';
      screenCtx.fillRect(10, 10, 236, 124);
      // Dancing pixel bear silhouette
      const bx = 128 + Math.sin(t * 3) * 42;
      const by = 78 + Math.abs(Math.cos(t * 6)) * -14;
      screenCtx.fillStyle = '#d97706';
      screenCtx.beginPath();
      screenCtx.arc(bx, by, 20, 0, Math.PI * 2);
      screenCtx.fill();
      screenCtx.fillStyle = '#fbbf24';
      screenCtx.font = 'bold 14px monospace';
      screenCtx.textAlign = 'center';
      screenCtx.fillText('FREDDY & FRIENDS SHOW', 128, 126);
      screenTex.needsUpdate = true;
    }

    return {
      bounceVy,
      trickAward,
      inRooftopPool,
      ferrisSeatPos,
      lightningFlash: flashLevel,
      showtimeReward,
    };
  };

  return {
    group,
    getSurfaceY,
    getNearAction,
    launchFirework,
    startStageShow: () => {
      if (showTimer > 0) return false;
      showTimer = 14;
      showNoteStep = 0;
      return true;
    },
    getHeliPose: () => ({ ...heliPos }),
    setHeliPose: (x, y, z, yaw, flying) => {
      heliPos = { x, y, z, yaw };
      heliFlying = flying;
      heliGroup.position.set(x, y, z);
      heliGroup.rotation.y = yaw;
    },
    getVentTeleports: () => VENT_SPOTS,
    getNearestVentIndex,
    arrestRogueBot,
    update,
    dispose: () => {
      activeFireworks.forEach((fw) => {
        fw.group.geometry.dispose();
        (fw.group.material as THREE.Material).dispose();
      });
      scene.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

export { playVentClankSound, HELI_GROUND_PAD, ROOFTOP_PORTAL_DOWN, ROOFTOP_PORTAL_UP, BREAKOUT_EXIT_POS, FERRIS_DECK };
