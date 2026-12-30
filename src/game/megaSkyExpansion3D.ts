import * as THREE from 'three';
import {
  DayTimeMode,
  GpsWaypoint,
  Weather3DPreset,
  playChestSplashSound,
  playHeistWinSound,
  playSirenPulseSound,
  playZiplineWhooshSound,
} from './superWorld3DState';

export interface MegaSkyAction {
  id:
    | 'zip_down'
    | 'zip_up'
    | 'zip_exit'
    | 'coaster_board'
    | 'coaster_exit'
    | 'boat_board'
    | 'boat_exit'
    | 'bank_drill'
    | 'bank_loot';
  label: string;
  accent: string;
}

export interface MegaSkyUpdateResult {
  ziplinePos: { x: number; y: number; z: number; yaw: number } | null;
  ziplineFinished: boolean;
  coasterPos: { x: number; y: number; z: number; yaw: number; pitch: number } | null;
  boatChestAward: number;
  heistPayout: number;
  heistActiveDist: number | null;
  heistLabel: string | null;
  dayPhaseLabel: string;
}

export interface MegaSkyExpansionHandle {
  group: THREE.Group;
  getNearAction: (opts: {
    px: number;
    py: number;
    pz: number;
    onZipline: boolean;
    onCoaster: boolean;
    inBoat: boolean;
  }) => MegaSkyAction | null;
  startZipline: (fromRoof: boolean) => boolean;
  cancelZipline: () => { x: number; y: number; z: number };
  startBankDrill: () => string;
  grabBankLoot: () => string;
  getBoatPose: () => { x: number; y: number; z: number; yaw: number };
  setBoatPose: (x: number, z: number, yaw: number, riding: boolean) => void;
  setParachuteState: (open: boolean, px: number, py: number, pz: number, yaw: number, swayX: number) => void;
  update: (opts: {
    dt: number;
    time: number;
    px: number;
    py: number;
    pz: number;
    onZipline: boolean;
    onCoaster: boolean;
    inBoat: boolean;
    dayTimeMode: DayTimeMode;
    weather: Weather3DPreset;
    gpsWaypoint: GpsWaypoint | null;
  }) => MegaSkyUpdateResult;
  dispose: () => void;
}

export const ZIPLINE_ROOF_POS = { x: 135.5, y: 147.6, z: 42.0 };
export const ZIPLINE_PLAZA_POS = { x: -24.0, y: 1.8, z: -28.0 };
export const COASTER_DECK_POS = { x: 116.0, y: 0.4, z: 126.0 };
export const BOAT_SPAWN_POS = { x: -174.0, y: 0.25, z: 158.0 };
export const BANK_POS = { x: 24.0, y: 0, z: 64.0 };
export const BANK_VAULT_POS = { x: 24.0, y: 0, z: 60.2 };

// Lake navigable water bounds (extended lagoon East of original dock)
export const LAKE_BOUNDS = { minX: -194.5, maxX: -113.5, minZ: 153.5, maxZ: 186.5 };

const CHEST_COORDS = [
  { x: -186, z: 168 },
  { x: -168, z: 174 },
  { x: -184, z: 181 },
  { x: -145, z: 166 },
  { x: -128, z: 176 },
];

const _colDayBg = new THREE.Color(0x63a9e8);
const _colSunsetBg = new THREE.Color(0xd96b43);
const _colNightBg = new THREE.Color(0x060914);
const _colFogTmp = new THREE.Color();
const _colSkyTmp = new THREE.Color();
const _colGroundTmp = new THREE.Color();
const _colSunTmp = new THREE.Color();

const _colHemiDay = new THREE.Color(0xcceeff);
const _colHemiSunset = new THREE.Color(0xfdba74);
const _colHemiNight = new THREE.Color(0x415685);

const _colGrdDay = new THREE.Color(0x3a5a3a);
const _colGrdSunset = new THREE.Color(0x36221c);
const _colGrdNight = new THREE.Color(0x0b0d12);

const _colSunDay = new THREE.Color(0xfff7dc);
const _colSunSunset = new THREE.Color(0xff9b54);
const _colSunNight = new THREE.Color(0xa5b4fc);

const _ptA = new THREE.Vector3();
const _ptB = new THREE.Vector3();
const _dir = new THREE.Vector3();

function makeSignTex(
  w: number,
  h: number,
  title: string,
  sub: string,
  bg: string,
  accent: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, h * 0.45);
    ctx.fillStyle = accent;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(sub, w / 2, h * 0.78);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMegaSkyExpansion3D(
  scene: THREE.Scene,
  worldGroup: THREE.Group,
  maxAniso: number
): MegaSkyExpansionHandle {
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
    t.anisotropy = maxAniso;
    texs.push(t);
    return t;
  };

  // Find existing HemisphereLight & DirectionalLight inside worldGroup for Day/Night Cycle
  let hemiLight: THREE.HemisphereLight | null = null;
  let dirLight: THREE.DirectionalLight | null = null;
  worldGroup.traverse((obj) => {
    if (!hemiLight && obj instanceof THREE.HemisphereLight) hemiLight = obj;
    if (!dirLight && obj instanceof THREE.DirectionalLight) dirLight = obj;
  });

  // Shared PBR Materials
  const steelMat = trackM(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.25 }));
  const darkMetalMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.34 }));
  const goldMat = trackM(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.2 }));
  const woodMat = trackM(new THREE.MeshStandardMaterial({ color: 0x7c4a26, metalness: 0.05, roughness: 0.86 }));

  // =========================================================================
  // 1. COMPOSITE 3D PARACHUTE / GLIDER CANOPY (multi-panel nylon + risers)
  // =========================================================================
  const chuteGroup = new THREE.Group();
  chuteGroup.visible = false;
  const panelColors = [0xef4444, 0xf8fafc, 0x06b6d4, 0xfacc15, 0xef4444];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.26;
    const panel = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(1.15, 0.14, 2.3)),
      trackM(new THREE.MeshStandardMaterial({ color: panelColors[i], roughness: 0.72, metalness: 0.04 }))
    );
    panel.position.set(Math.sin(a) * 3.1, 3.35 - Math.abs(i - 2) * 0.22, 0);
    panel.rotation.z = -a * 0.85;
    chuteGroup.add(panel);
  }
  const riserMat = trackM(new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
  const riserTargets = [
    [-2.2, 3.15, -0.8],
    [2.2, 3.15, -0.8],
    [-2.2, 3.15, 0.8],
    [2.2, 3.15, 0.8],
  ];
  riserTargets.forEach(([tx, ty, tz]) => {
    const lineGeo = trackG(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.4, 0),
      new THREE.Vector3(tx, ty, tz),
    ]));
    chuteGroup.add(new THREE.Line(lineGeo, riserMat));
  });
  group.add(chuteGroup);

  // =========================================================================
  // 2. ROOFTOP ZIPLINE ACROSS TOWN (Hotel Terrace -> Central Plaza)
  // =========================================================================
  const zipStart = new THREE.Vector3(ZIPLINE_ROOF_POS.x, ZIPLINE_ROOF_POS.y + 3.2, ZIPLINE_ROOF_POS.z);
  const zipEnd = new THREE.Vector3(ZIPLINE_PLAZA_POS.x, ZIPLINE_PLAZA_POS.y + 3.4, ZIPLINE_PLAZA_POS.z);
  const zipMid = zipStart.clone().lerp(zipEnd, 0.5);
  zipMid.y -= 14; // natural steel cable sag
  const zipCurve = new THREE.QuadraticBezierCurve3(zipStart, zipMid, zipEnd);
  const zipCable = new THREE.Mesh(
    trackG(new THREE.TubeGeometry(zipCurve, 44, 0.14, 6, false)),
    trackM(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.25 }))
  );
  group.add(zipCable);

  const buildZipTower = (x: number, y: number, z: number, label: string, color: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const poleL = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18, 0.24, 4.2, 8)), steelMat);
    poleL.position.set(-1.1, 2.1, 0);
    const poleR = poleL.clone();
    poleR.position.x = 1.1;
    const beam = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.8, 0.35, 0.45)), darkMetalMat);
    beam.position.set(0, 3.85, 0);
    const beacon = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.26, 10, 10)),
      trackM(new THREE.MeshBasicMaterial({ color }))
    );
    beacon.position.set(0, 4.3, 0);
    const sign = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(3.2, 0.85)),
      trackM(new THREE.MeshBasicMaterial({ map: trackT(makeSignTex(256, 72, label, 'PRESS E TO ZIP', '#090d16', color === 0x38bdf8 ? '#38bdf8' : '#f59e0b')), side: THREE.DoubleSide }))
    );
    sign.position.set(0, 3.05, 0.3);
    g.add(poleL, poleR, beam, beacon, sign);
    group.add(g);
  };
  buildZipTower(ZIPLINE_ROOF_POS.x, ZIPLINE_ROOF_POS.y, ZIPLINE_ROOF_POS.z, 'SKY ZIPLINE ↓', 0x38bdf8);
  buildZipTower(ZIPLINE_PLAZA_POS.x, 0, ZIPLINE_PLAZA_POS.z, 'TOWER ZIP ↑', 0xf59e0b);

  const zipTrolley = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.65, 0.45, 0.65)),
    goldMat
  );
  zipTrolley.position.copy(zipStart);
  group.add(zipTrolley);

  let zipT = 0;
  let zipDir: 1 | -1 = 1;

  // =========================================================================
  // 3. RIDEABLE 3D ROLLER COASTER & BOARDWALK (x: 110..162, z: 114..166)
  // =========================================================================
  const coasterPts = [
    new THREE.Vector3(116, 2.2, 126),
    new THREE.Vector3(124, 14.5, 118),
    new THREE.Vector3(140, 29.0, 120),
    new THREE.Vector3(156, 9.5, 128),
    new THREE.Vector3(160, 19.5, 148),
    new THREE.Vector3(144, 5.2, 162),
    new THREE.Vector3(126, 13.0, 158),
    new THREE.Vector3(114, 4.5, 142),
  ];
  const coasterCurve = new THREE.CatmullRomCurve3(coasterPts, true, 'catmullrom', 0.5);
  const coasterTube = new THREE.Mesh(
    trackG(new THREE.TubeGeometry(coasterCurve, 120, 0.36, 8, true)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.4, metalness: 0.65, roughness: 0.3 }))
  );
  group.add(coasterTube);

  // Steel support columns around loop (instanced for speed)
  const supportSamples = 20;
  const colGeo = trackG(new THREE.CylinderGeometry(0.26, 0.36, 1, 6));
  const supportInst = new THREE.InstancedMesh(colGeo, darkMetalMat, supportSamples);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < supportSamples; i++) {
    coasterCurve.getPointAt(i / supportSamples, _ptA);
    const h = Math.max(1, _ptA.y);
    dummy.position.set(_ptA.x, h / 2, _ptA.z);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    supportInst.setMatrixAt(i, dummy.matrix);
  }
  supportInst.computeBoundingSphere();
  group.add(supportInst);

  // Boarding deck & arch
  const coasterDeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.2, 0.5, 6.2)), woodMat);
  coasterDeck.position.set(COASTER_DECK_POS.x, 0.25, COASTER_DECK_POS.z);
  const coasterSign = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(5.2, 1.5)),
    trackM(new THREE.MeshBasicMaterial({ map: trackT(makeSignTex(320, 96, 'FAZ-COASTER 3D', 'PRESS E TO RIDE', '#1c0a12', '#f43f5e')), side: THREE.DoubleSide }))
  );
  coasterSign.position.set(COASTER_DECK_POS.x, 3.8, COASTER_DECK_POS.z - 2.6);
  group.add(coasterDeck, coasterSign);

  // 3-Car Coaster Train
  const coasterCars: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const cg = new THREE.Group();
    const hull = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(1.45, 0.72, 2.1)),
      trackM(new THREE.MeshStandardMaterial({ color: i === 0 ? 0xfacc15 : 0xec4899, metalness: 0.45, roughness: 0.3 }))
    );
    hull.position.y = 0.58;
    const seat = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.18, 0.45, 0.35)), darkMetalMat);
    seat.position.set(0, 1.0, -0.55);
    cg.add(hull, seat);
    if (i === 0) {
      const lamp = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.18, 8, 8)),
        trackM(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
      );
      lamp.position.set(0, 0.65, 1.08);
      cg.add(lamp);
    }
    group.add(cg);
    coasterCars.push(cg);
  }
  let coasterT = 0;

  // =========================================================================
  // 4. WHISPERING LAKE LAGOON, COMPOSITE JET BOAT & TREASURE CHESTS
  // =========================================================================
  const lakeExtMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x0e4f78,
      emissive: 0x04243a,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.84,
      roughness: 0.14,
      metalness: 0.4,
    })
  );
  const lakeExt = new THREE.Mesh(trackG(new THREE.PlaneGeometry(86, 36)), lakeExtMat);
  lakeExt.rotation.x = -Math.PI / 2;
  lakeExt.position.set(-154, 0.08, 170);
  group.add(lakeExt);

  // Composite 6-part Jet Boat
  const boatGroup = new THREE.Group();
  let boatPos = { x: BOAT_SPAWN_POS.x, y: 0.24, z: BOAT_SPAWN_POS.z, yaw: Math.PI / 2 };
  let boatRiding = false;
  const boatHullMat = trackM(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25, metalness: 0.35 }));
  const hullBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.7, 0.52, 3.8)), boatHullMat);
  hullBase.position.y = 0.26;
  const bowCone = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.08, 1.6, 4)), boatHullMat);
  bowCone.rotation.x = -Math.PI / 2;
  bowCone.rotation.z = Math.PI / 4;
  bowCone.position.set(0, 0.34, -2.5);
  const windshield = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(1.36, 0.46, 0.16)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65, roughness: 0.1 }))
  );
  windshield.position.set(0, 0.72, -0.75);
  windshield.rotation.x = -0.35;
  const seatBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.38, 1.0)), darkMetalMat);
  seatBox.position.set(0, 0.48, 0.55);
  const motorBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.65, 0.5)), steelMat);
  motorBox.position.set(0, 0.55, 2.02);
  const boatLight = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.14, 8, 8)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
  );
  boatLight.position.set(0, 0.66, -1.9);
  boatGroup.add(hullBase, bowCone, windshield, seatBox, motorBox, boatLight);
  boatGroup.position.set(boatPos.x, boatPos.y, boatPos.z);
  boatGroup.rotation.y = boatPos.yaw;
  group.add(boatGroup);

  // 5 Bobbing Lake Treasure Chests (+$45 each, respawn after 45s)
  const chestMeshes: { mesh: THREE.Group; x: number; z: number; cooldown: number }[] = [];
  CHEST_COORDS.forEach((cc) => {
    const cg = new THREE.Group();
    const box = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.72, 0.85)), woodMat);
    box.position.y = 0.36;
    const band = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.2, 0.18, 0.9)), goldMat);
    band.position.y = 0.58;
    const glow = new THREE.Mesh(
      trackG(new THREE.RingGeometry(0.95, 1.32, 16)),
      trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }))
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.16;
    cg.add(box, band, glow);
    cg.position.set(cc.x, 0.1, cc.z);
    group.add(cg);
    chestMeshes.push({ mesh: cg, x: cc.x, z: cc.z, cooldown: 0 });
  });

  // =========================================================================
  // 5. FAZ-NATIONAL 3D BANK HEIST & POLICE ESCAPE (x: 24, z: 64)
  // =========================================================================
  const bankGroup = new THREE.Group();
  bankGroup.position.set(BANK_POS.x, 0, BANK_POS.z);
  const marbleMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55, metalness: 0.1 }));
  const bFloor = new THREE.Mesh(trackG(new THREE.BoxGeometry(16, 0.2, 14)), marbleMat);
  bFloor.position.y = 0.1;
  const bRoof = new THREE.Mesh(trackG(new THREE.BoxGeometry(16.8, 0.8, 14.8)), darkMetalMat);
  bRoof.position.y = 6.2;
  const bBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(16, 6, 0.6)), marbleMat);
  bBack.position.set(0, 3, 6.7);
  const bWest = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.6, 6, 14)), marbleMat);
  bWest.position.set(-7.7, 3, 0);
  const bEast = bWest.clone();
  bEast.position.x = 7.7;
  bankGroup.add(bFloor, bRoof, bBack, bWest, bEast);

  // Neoclassical facade columns framing open front entrance
  [-6.2, -3.2, 3.2, 6.2].forEach((cx) => {
    const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.45, 0.52, 6.0, 10)), marbleMat);
    col.position.set(cx, 3, -6.5);
    bankGroup.add(col);
  });

  const bankSign = new THREE.Mesh(
    trackG(new THREE.PlaneGeometry(11.5, 2.4)),
    trackM(new THREE.MeshBasicMaterial({ map: trackT(makeSignTex(384, 96, 'FAZ-NATIONAL BANK', 'PRESS E ON VAULT · $150', '#062014', '#22c55e')), side: THREE.DoubleSide }))
  );
  bankSign.rotation.y = Math.PI;
  bankSign.position.set(0, 5.2, -7.2);
  bankGroup.add(bankSign);

  // Hinged Steel Vault Door & Gold Loot Pile
  const vaultDoor = new THREE.Group();
  vaultDoor.position.set(-1.6, 0.2, 4.2);
  const vSlab = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.2, 3.4, 0.45)), steelMat);
  vSlab.position.set(1.6, 1.7, 0);
  const vWheel = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.55, 0.09, 8, 16)), goldMat);
  vWheel.position.set(1.6, 1.7, -0.28);
  vaultDoor.add(vSlab, vWheel);
  bankGroup.add(vaultDoor);

  const goldPile = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.7, 0.35, 0.42)), goldMat);
    bar.position.set((i % 3) * 0.78 - 0.78, 0.35 + Math.floor(i / 3) * 0.36, 5.4);
    goldPile.add(bar);
  }
  bankGroup.add(goldPile);

  // Police Siren Beacons on roof
  const sirenRedMat = trackM(new THREE.MeshBasicMaterial({ color: 0x330000 }));
  const sirenBlueMat = trackM(new THREE.MeshBasicMaterial({ color: 0x001133 }));
  const sirenRed = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.55, 10, 10)), sirenRedMat);
  sirenRed.position.set(-2.5, 7.0, -6.2);
  const sirenBlue = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.55, 10, 10)), sirenBlueMat);
  sirenBlue.position.set(2.5, 7.0, -6.2);
  bankGroup.add(sirenRed, sirenBlue);
  group.add(bankGroup);

  // Bank Heist state machine
  let bankPhase: 'ready' | 'open' | 'escaping' | 'cooldown' = 'ready';
  let bankCooldown = 0;
  let sirenClock = 0;

  // =========================================================================
  // 6. GPS WAYPOINT SKY BEAM (320m tall glowing pillar visible town-wide)
  // =========================================================================
  const gpsGroup = new THREE.Group();
  gpsGroup.visible = false;
  const gpsBeamMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const gpsBeam = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.1, 2.2, 320, 12, 1, true)), gpsBeamMat);
  gpsBeam.position.y = 160;
  const gpsRingMat = trackM(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  const gpsRing = new THREE.Mesh(trackG(new THREE.RingGeometry(2.0, 2.9, 24)), gpsRingMat);
  gpsRing.rotation.x = -Math.PI / 2;
  gpsRing.position.y = 0.25;
  gpsGroup.add(gpsBeam, gpsRing);
  group.add(gpsGroup);

  let dayCycleT = 0.85; // Start in atmospheric twilight/night

  const getNearAction: MegaSkyExpansionHandle['getNearAction'] = ({
    px,
    py,
    pz,
    onZipline,
    onCoaster,
    inBoat,
  }) => {
    if (onZipline) {
      return { id: 'zip_exit', label: 'Drop Off Zipline (E)', accent: '#38bdf8' };
    }
    if (onCoaster) {
      return { id: 'coaster_exit', label: 'Exit Roller Coaster (E)', accent: '#f43f5e' };
    }
    if (inBoat) {
      return { id: 'boat_exit', label: 'Exit Jet Boat (E)', accent: '#06b6d4' };
    }

    if (
      py >= ZIPLINE_ROOF_POS.y - 2.2 &&
      Math.hypot(px - ZIPLINE_ROOF_POS.x, pz - ZIPLINE_ROOF_POS.z) < 4.5
    ) {
      return { id: 'zip_down', label: 'Ride Sky Zipline to Plaza! (E)', accent: '#38bdf8' };
    }
    if (py < 3.0 && Math.hypot(px - ZIPLINE_PLAZA_POS.x, pz - ZIPLINE_PLAZA_POS.z) < 4.2) {
      return { id: 'zip_up', label: 'Ride Zipline UP to Hotel Roof! (E)', accent: '#f59e0b' };
    }
    if (py < 2.8 && Math.hypot(px - COASTER_DECK_POS.x, pz - COASTER_DECK_POS.z) < 5.0) {
      return { id: 'coaster_board', label: 'Ride 3D Roller Coaster! (E)', accent: '#f43f5e' };
    }
    if (py < 2.5 && Math.hypot(px - boatPos.x, pz - boatPos.z) < 5.6) {
      return { id: 'boat_board', label: 'Drive Lake Jet Boat (E)', accent: '#06b6d4' };
    }
    if (py < 2.5 && Math.hypot(px - BANK_VAULT_POS.x, pz - (BANK_VAULT_POS.z + 5.8)) < 5.2) {
      if (bankPhase === 'ready') {
        return { id: 'bank_drill', label: 'Crack Bank Vault! (Alarm) (E)', accent: '#ef4444' };
      }
      if (bankPhase === 'open') {
        return { id: 'bank_loot', label: 'Grab $150 Gold Loot Bag! (E)', accent: '#facc15' };
      }
    }
    return null;
  };

  return {
    group,
    getNearAction,
    startZipline: (fromRoof) => {
      zipT = fromRoof ? 0 : 1;
      zipDir = fromRoof ? 1 : -1;
      playZiplineWhooshSound();
      return true;
    },
    cancelZipline: () => {
      zipCurve.getPointAt(Math.max(0, Math.min(1, zipT)), _ptA);
      return { x: _ptA.x, y: Math.max(0, _ptA.y - 2.6), z: _ptA.z };
    },
    startBankDrill: () => {
      if (bankPhase !== 'ready') return 'Vault already cracked!';
      bankPhase = 'open';
      playSirenPulseSound();
      return 'ALARM! Vault cracked — grab the Gold Loot inside!';
    },
    grabBankLoot: () => {
      if (bankPhase !== 'open') return 'No loot available right now.';
      bankPhase = 'escaping';
      playSirenPulseSound();
      return 'HEIST! Got Gold Loot — escape 75m away from the Bank for $150!';
    },
    getBoatPose: () => ({ ...boatPos }),
    setBoatPose: (x, z, yaw, riding) => {
      boatPos = { x, y: 0.24, z, yaw };
      boatRiding = riding;
      boatGroup.position.set(x, 0.24, z);
      boatGroup.rotation.y = yaw;
    },
    setParachuteState: (open, px, py, pz, yaw, swayX) => {
      chuteGroup.visible = open;
      if (open) {
        chuteGroup.position.set(px, py, pz);
        chuteGroup.rotation.y = yaw;
        chuteGroup.rotation.z = swayX * 0.22;
      }
    },
    update: ({
      dt,
      time,
      px,
      py,
      pz,
      onZipline,
      onCoaster,
      inBoat,
      dayTimeMode,
      weather,
      gpsWaypoint,
    }) => {
      // 1. Zipline trolley ride
      let ziplinePos: MegaSkyUpdateResult['ziplinePos'] = null;
      let ziplineFinished = false;
      if (onZipline) {
        zipT += zipDir * dt * 0.24;
        if (zipT >= 1 || zipT <= 0) {
          zipT = Math.max(0, Math.min(1, zipT));
          ziplineFinished = true;
        }
        zipCurve.getPointAt(zipT, _ptA);
        zipCurve.getTangentAt(zipT, _dir);
        zipTrolley.position.copy(_ptA);
        const yaw = Math.atan2(-_dir.x * zipDir, -_dir.z * zipDir);
        ziplinePos = { x: _ptA.x, y: _ptA.y - 2.6, z: _ptA.z, yaw };
      }

      // 2. Roller coaster train animation
      coasterT = (coasterT + dt * (onCoaster ? 0.088 : 0.068)) % 1;
      let coasterPos: MegaSkyUpdateResult['coasterPos'] = null;
      coasterCars.forEach((cg, idx) => {
        const ct = (coasterT - idx * 0.018 + 1) % 1;
        coasterCurve.getPointAt(ct, _ptA);
        coasterCurve.getPointAt((ct + 0.008) % 1, _ptB);
        cg.position.copy(_ptA);
        cg.lookAt(_ptB);
        if (idx === 0 && onCoaster) {
          _dir.subVectors(_ptB, _ptA).normalize();
          coasterPos = {
            x: _ptA.x,
            y: _ptA.y + 1.45,
            z: _ptA.z,
            yaw: Math.atan2(-_dir.x, -_dir.z),
            pitch: Math.max(-0.9, Math.min(0.9, Math.asin(_dir.y))),
          };
        }
      });

      // 3. Lake boat gentle bob + treasure chest pickups
      if (!boatRiding) {
        boatGroup.position.y = 0.24 + Math.sin(time * 2.2) * 0.06;
      }
      let boatChestAward = 0;
      chestMeshes.forEach((ch, idx) => {
        if (ch.cooldown > 0) {
          ch.cooldown = Math.max(0, ch.cooldown - dt);
          ch.mesh.visible = ch.cooldown === 0;
        } else {
          ch.mesh.visible = true;
          ch.mesh.position.y = 0.12 + Math.sin(time * 2.5 + idx) * 0.14;
          ch.mesh.rotation.y += dt * 0.7;
          if (Math.hypot(px - ch.x, pz - ch.z) < (inBoat ? 4.4 : 2.8) && py < 2.5) {
            ch.cooldown = 45;
            ch.mesh.visible = false;
            boatChestAward += 45;
            playChestSplashSound();
          }
        }
      });

      // 4. Bank Vault door hinge, police sirens & escape payout
      const targetDoorRot = bankPhase === 'open' || bankPhase === 'escaping' ? -1.85 : 0;
      vaultDoor.rotation.y = THREE.MathUtils.damp(vaultDoor.rotation.y, targetDoorRot, 4.5, dt);
      goldPile.visible = bankPhase === 'open' || bankPhase === 'ready';

      let heistPayout = 0;
      let heistActiveDist: number | null = null;
      let heistLabel: string | null = null;

      if (bankPhase === 'open' || bankPhase === 'escaping') {
        sirenClock += dt;
        const flip = Math.floor(sirenClock * 4) % 2 === 0;
        sirenRedMat.color.setHex(flip ? 0xff2222 : 0x330000);
        sirenBlueMat.color.setHex(!flip ? 0x2288ff : 0x001133);
        if (bankPhase === 'escaping') {
          const d = Math.hypot(px - BANK_POS.x, pz - BANK_POS.z);
          heistActiveDist = Math.round(d);
          heistLabel = d >= 75 ? 'ESCAPED!' : `ESCAPE ${Math.round(75 - d)}m`;
          if (d >= 75) {
            heistPayout = 150;
            bankPhase = 'cooldown';
            bankCooldown = 45;
            playHeistWinSound();
          }
        }
      } else {
        sirenRedMat.color.setHex(0x330000);
        sirenBlueMat.color.setHex(0x001133);
        if (bankPhase === 'cooldown') {
          bankCooldown = Math.max(0, bankCooldown - dt);
          if (bankCooldown === 0) bankPhase = 'ready';
        }
      }

      // 5. GPS Sky Beam
      if (gpsWaypoint) {
        gpsGroup.visible = true;
        gpsGroup.position.set(gpsWaypoint.x, 0, gpsWaypoint.z);
        gpsBeamMat.color.set(gpsWaypoint.color);
        gpsRingMat.color.set(gpsWaypoint.color);
        const pulse = 0.22 + Math.sin(time * 3.5) * 0.08;
        gpsBeamMat.opacity = pulse;
        gpsRing.rotation.z += dt * 0.9;
      } else {
        gpsGroup.visible = false;
      }

      // 6. Smooth Full Day / Night Cycle
      if (dayTimeMode === 'auto') {
        dayCycleT = (dayCycleT + dt / 180) % 1; // 3-minute full cycle
      } else if (dayTimeMode === 'day') {
        dayCycleT = THREE.MathUtils.damp(dayCycleT, 0.25, 2.2, dt);
      } else if (dayTimeMode === 'sunset') {
        dayCycleT = THREE.MathUtils.damp(dayCycleT, 0.52, 2.2, dt);
      } else {
        dayCycleT = THREE.MathUtils.damp(dayCycleT, 0.85, 2.2, dt);
      }

      // Compute normalized blend weights: 0..0.4 Day, 0.4..0.62 Sunset, 0.62..1.0 Night
      let sunAmt = 0;
      let sunsetAmt = 0;
      let dayPhaseLabel = 'NIGHT';
      if (dayCycleT < 0.42) {
        sunAmt = 1;
        dayPhaseLabel = 'DAY';
      } else if (dayCycleT < 0.62) {
        const k = (dayCycleT - 0.42) / 0.2;
        sunAmt = 1 - k;
        sunsetAmt = Math.sin(k * Math.PI);
        dayPhaseLabel = 'SUNSET';
      } else if (dayCycleT > 0.92) {
        const k = (dayCycleT - 0.92) / 0.08;
        sunAmt = k * 0.35;
        sunsetAmt = k * 0.55;
        dayPhaseLabel = 'DAWN';
      }

      _colFogTmp.copy(_colNightBg).lerp(_colDayBg, sunAmt).lerp(_colSunsetBg, sunsetAmt * 0.72);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_colFogTmp, Math.min(1, dt * 3.0));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_colFogTmp, Math.min(1, dt * 3.0));
        const baseDensity = weather === 'fog' ? 0.011 : weather === 'rain' || weather === 'storm' ? 0.0052 : 0.0032;
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, baseDensity, 2.0, dt);
      }
      if (hemiLight) {
        _colSkyTmp.copy(_colHemiNight).lerp(_colHemiDay, sunAmt).lerp(_colHemiSunset, sunsetAmt * 0.65);
        _colGroundTmp.copy(_colGrdNight).lerp(_colGrdDay, sunAmt).lerp(_colGrdSunset, sunsetAmt * 0.5);
        hemiLight.color.lerp(_colSkyTmp, Math.min(1, dt * 3.0));
        hemiLight.groundColor.lerp(_colGroundTmp, Math.min(1, dt * 3.0));
        hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, 0.85 + sunAmt * 0.75 + sunsetAmt * 0.25, 2.0, dt);
      }
      if (dirLight) {
        _colSunTmp.copy(_colSunNight).lerp(_colSunDay, sunAmt).lerp(_colSunSunset, sunsetAmt * 0.75);
        dirLight.color.lerp(_colSunTmp, Math.min(1, dt * 3.0));
        dirLight.intensity = THREE.MathUtils.damp(dirLight.intensity, 0.92 + sunAmt * 0.95 + sunsetAmt * 0.35, 2.0, dt);
        const angle = dayCycleT * Math.PI * 2;
        dirLight.position.set(Math.cos(angle) * 110, 45 + Math.abs(Math.sin(angle)) * 85, -48);
      }

      return {
        ziplinePos,
        ziplineFinished,
        coasterPos,
        boatChestAward,
        heistPayout,
        heistActiveDist,
        heistLabel,
        dayPhaseLabel,
      };
    },
    dispose: () => {
      scene.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
