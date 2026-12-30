import * as THREE from 'three';
import {
  ElevatorStatus,
  HOTEL_MAX_FLOOR,
  HOTEL_MIN_FLOOR,
  HOTEL_ROOMS_PER_FLOOR,
  getFloorTheme,
  getRoomNumber,
  getRoomSafeReward,
  loadHotelState,
  markSafeLooted,
  patchHotelState,
  playElevatorAlarm,
  playElevatorDing,
  playHotelTone,
  playKnockSound,
  setHotelRole,
  setRoomVibe,
  toggleClaimRoom,
  toggleLockRoom,
} from './hotelSystem';
import { OnlineHotelRoomClaim } from './onlineSync';
import { WallBox, resolveCircleCollisions } from './freedom3D';

export const HOTEL_FLOOR_HEIGHT = 4.4;

export interface Hotel3DAction {
  id: string;
  label: string;
  badgeColor: string;
}

export interface HotelWorld3DHandle {
  group: THREE.Group;
  lobbyWallColliders: WallBox[];
  update: (dt: number, px: number, py: number, pz: number) => void;
  getSurfaceY: (px: number, py: number, pz: number) => number;
  isUpperHotelZone: (px: number, py: number, pz: number) => boolean;
  isInsideCab: (px: number, py: number, pz: number) => boolean;
  resolveUpperCollisions: (
    nx: number,
    ny: number,
    nz: number,
    radius: number
  ) => { x: number; z: number; hit: boolean };
  setOnlineRoomContext: (myUid: string | null, claims: Map<number, OnlineHotelRoomClaim>) => void;
  enforceRoomBarrier: (
    px: number,
    py: number,
    pz: number
  ) => { pushed: boolean; x: number; z: number; ownerName?: string; roomNum?: number };
  getNearAction: (px: number, py: number, pz: number, ownedHotel: boolean) => Hotel3DAction | null;
  triggerAction: (
    actionId: string,
    deps: {
      ownedHotel: boolean;
      onSleep: (source: string) => void;
      onRoomService: (cost: number, label: string) => boolean;
      onAwardCash: (amount: number, reason: string) => void;
      onRentRoom?: (roomNum: number) => boolean | Promise<boolean>;
      onManageSuite?: (roomNum: number) => void;
      onPlayArcade?: () => void;
      onPlayJukebox?: (roomNum: number) => void;
      onNotify: (msg: string) => void;
    }
  ) => void;
  goToFloor: (floor: number, onNotify?: (msg: string) => void) => void;
  escapeHatch: (onNotify?: (msg: string) => void) => { x: number; y: number; z: number };
  getCabState: () => {
    currentFloor: number;
    targetFloor: number;
    status: ElevatorStatus;
    cabY: number;
    role: 'guest' | 'owner' | 'mechanic';
    doorsOpen: boolean;
    alarmOn: boolean;
  };
  dispose: () => void;
}

function makeFloorSignTex(
  top: string,
  bottom: string,
  bg: string,
  accent: string,
  w = 512,
  h = 160
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText(top.slice(0, 26), w / 2, 68);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(bottom.slice(0, 34), w / 2, 122);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHotelWorld3D(scene: THREE.Scene): HotelWorld3DHandle {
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
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // Initial synchronized state
  const initSt = loadHotelState();
  let cabY = (initSt.currentFloor - 1) * HOTEL_FLOOR_HEIGHT;
  let cabVel = 0;
  let targetFloor = initSt.targetFloor || initSt.currentFloor;
  let activeFloor = initSt.currentFloor;
  let doorSlide = initSt.doorsOpen ? 1 : 0;
  let lastDisplayKey = '';
  let lastRenderedFloor = -1;
  let openRoomDoors = new Set<number>();
  let onlineUid: string | null = null;
  let onlineClaims = new Map<number, OnlineHotelRoomClaim>();

  const canEnterOnlineClaim = (claim: OnlineHotelRoomClaim | undefined): boolean => {
    if (!claim || !onlineUid) return true;
    if (claim.ownerUid === onlineUid) return true;
    if (claim.openParty) return true;
    if (!claim.locked) return true;
    if (Array.isArray(claim.guestUids) && claim.guestUids.includes(onlineUid)) return true;
    return false;
  };

  // =========================================================================
  // 1. LOBBY MECHANIC CONTROL ROOM (Ground Floor East: x 169.6..177.2, z 50..63)
  // =========================================================================
  const lobbyWallColliders: WallBox[] = [];
  const addLobbyWall = (
    cx: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    bottomY = 0
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(cx, bottomY + sy / 2, cz);
    group.add(m);
    if (bottomY < 2.2) {
      lobbyWallColliders.push({
        minX: cx - sx / 2,
        maxX: cx + sx / 2,
        minZ: cz - sz / 2,
        maxZ: cz + sz / 2,
      });
    }
  };

  // Ground-level exterior wall colliders for the 33-story tower wing (x 139.2..185.8, z 76.6..95.6)
  lobbyWallColliders.push(
    { minX: 139.2, maxX: 140.0, minZ: 76.6, maxZ: 95.6 }, // West tower wall
    { minX: 185.0, maxX: 185.8, minZ: 76.6, maxZ: 95.6 }, // East tower wall
    { minX: 139.2, maxX: 185.8, minZ: 94.8, maxZ: 95.6 }, // South tower wall
    { minX: 139.2, maxX: 159.4, minZ: 76.6, maxZ: 77.15 }, // North-west flanking shaft
    { minX: 164.6, maxX: 185.8, minZ: 76.6, maxZ: 77.15 } // North-east flanking shaft
  );

  const ctrlWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.72, metalness: 0.25 })
  );
  const ctrlGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.15,
      metalness: 0.4,
      transparent: true,
      opacity: 0.24,
    })
  );
  // North, South, and West partition walls (West has open 3.2m doorway at z 54.9..58.1)
  addLobbyWall(173.4, 50.0, 7.6, 4.2, 0.35, ctrlWallMat); // North
  addLobbyWall(173.4, 63.0, 7.6, 4.2, 0.35, ctrlWallMat); // South
  addLobbyWall(169.6, 52.4, 0.35, 1.1, 4.8, ctrlWallMat); // West low window sill
  addLobbyWall(169.6, 52.4, 0.35, 1.2, 4.8, ctrlWallMat, 3.0); // West header
  const ctrlWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.9, 4.6)), ctrlGlassMat);
  ctrlWin.position.set(169.6, 2.05, 52.4);
  group.add(ctrlWin);
  addLobbyWall(169.6, 60.5, 0.35, 4.2, 5.0, ctrlWallMat); // West south jamb
  addLobbyWall(169.6, 56.5, 0.35, 1.2, 3.2, ctrlWallMat, 3.0); // Doorway lintel

  const ctrlSignMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.4, 0.9)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(
          makeFloorSignTex('MECHANIC CONTROL', 'ELEVATOR BREAKERS', '#220b05', '#fb923c')
        ),
        side: THREE.DoubleSide,
      })
    )
  );
  ctrlSignMesh.rotation.y = -Math.PI / 2;
  ctrlSignMesh.position.set(169.38, 3.6, 56.5);
  group.add(ctrlSignMesh);

  // Control Room Desk & 5 Interactive 3D Consoles
  const deskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.45, metalness: 0.55 }));
  addLobbyWall(176.2, 56.5, 1.3, 1.05, 9.2, deskMat);

  const makePedestal = (
    x: number,
    z: number,
    color: number,
    title: string,
    sub: string,
    y = 1.05
  ) => {
    const colMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.34, y, 12)),
      deskMat
    );
    colMesh.position.set(x, y / 2, z);
    group.add(colMesh);

    const orb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.2, 12, 12)),
      trackMat(new THREE.MeshBasicMaterial({ color }))
    );
    orb.position.set(x, y + 0.2, z);
    group.add(orb);

    const lbl = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.5, 0.48)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: trackTex(makeFloorSignTex(title, sub, '#0c0d12', `#${color.toString(16).padStart(6, '0')}`, 320, 110)),
          side: THREE.DoubleSide,
        })
      )
    );
    lbl.position.set(x, y + 0.72, z);
    lbl.rotation.y = -Math.PI / 2;
    group.add(lbl);

    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.6, 0.85, 20)),
      trackMat(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }))
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.06, z);
    group.add(ring);
  };

  makePedestal(172.0, 51.6, 0x38bdf8, 'MECHANIC BADGE', 'EQUIP / UNEQUIP', 1.1);
  makePedestal(175.4, 52.8, 0xef4444, 'FREE FALL', 'DROP ELEVATOR!', 1.15);
  makePedestal(175.4, 56.5, 0xf59e0b, 'MAKE STUCK', 'JAM ELEVATOR', 1.15);
  makePedestal(175.4, 60.2, 0x22c55e, 'REPAIR (+$45)', 'FIX ELEVATOR', 1.15);
  makePedestal(172.0, 61.3, 0xe879f9, 'SHAFT LIGHTS', 'TOGGLE ALARM', 1.1);

  const ctrlLight = new THREE.PointLight(0xff9a3c, 18, 15, 1.5);
  ctrlLight.position.set(173.4, 3.6, 56.5);
  group.add(ctrlLight);

  // =========================================================================
  // 2. FULL 33-STORY SKYSCRAPER SHELL & GLASS ELEVATOR SHAFT
  // =========================================================================
  const totalHeight = HOTEL_MAX_FLOOR * HOTEL_FLOOR_HEIGHT; // 145.2m
  const towerShellMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x20180e, roughness: 0.6, metalness: 0.25 })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.72 })
  );
  const glassShaftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      metalness: 0.3,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    })
  );

  // Exterior corner columns & facade slabs around the 33-story wing (x 139.5..185.5, z 77..95.5)
  const wingCols: [number, number][] = [
    [139.6, 77.2],
    [185.4, 77.2],
    [139.6, 95.4],
    [185.4, 95.4],
    [159.0, 77.2],
    [165.0, 77.2],
  ];
  wingCols.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.9, totalHeight + 2, 0.9)),
      goldTrimMat
    );
    col.position.set(cx, (totalHeight + 2) / 2, cz);
    group.add(col);
  });

  // Left & Right solid exterior wing walls (x = 139.6, x = 185.4) from Floor 1..33
  const westWingWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.6, totalHeight, 18.6)),
    towerShellMat
  );
  westWingWall.position.set(139.5, totalHeight / 2, 86.2);
  group.add(westWingWall);

  const eastWingWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.6, totalHeight, 18.6)),
    towerShellMat
  );
  eastWingWall.position.set(185.5, totalHeight / 2, 86.2);
  group.add(eastWingWall);

  // North corridor exterior wall flanking the elevator shaft (x 139.6..159.1 & 164.9..185.4 at z = 77)
  const northLeftFacade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.5, totalHeight, 0.6)),
    towerShellMat
  );
  northLeftFacade.position.set(149.35, totalHeight / 2, 76.9);
  group.add(northLeftFacade);

  const northRightFacade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(20.5, totalHeight, 0.6)),
    towerShellMat
  );
  northRightFacade.position.set(175.15, totalHeight / 2, 76.9);
  group.add(northRightFacade);

  // South exterior panoramic glass facade (z = 95.3) + golden floor divider bands for ALL 33 stories!
  const southGlassCurtain = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(45.8, totalHeight)),
    glassShaftMat
  );
  southGlassCurtain.position.set(162.5, totalHeight / 2, 95.3);
  group.add(southGlassCurtain);

  const bandColors = [0xfbbf24, 0x38bdf8, 0xe879f9, 0xf87171, 0xfde047];
  const bandMats = bandColors.map((col) =>
    trackMat(new THREE.MeshBasicMaterial({ color: col }))
  );
  for (let f = 1; f <= HOTEL_MAX_FLOOR; f++) {
    const fy = (f - 1) * HOTEL_FLOOR_HEIGHT;
    const bandMat =
      f === 33
        ? bandMats[4]
        : f >= 28
        ? bandMats[0]
        : f >= 19
        ? bandMats[3]
        : f >= 11
        ? bandMats[2]
        : f >= 2
        ? bandMats[1]
        : bandMats[0];
    // Exterior horizontal spandrel & illuminated window strip on North & South faces
    const northStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(46.2, 0.48, 0.25)),
      bandMat
    );
    northStrip.position.set(162.5, fy + 0.24, 76.72);
    group.add(northStrip);

    const southStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(46.2, 0.52, 0.25)),
      bandMat
    );
    southStrip.position.set(162.5, fy + 0.26, 95.42);
    group.add(southStrip);

    // Individual floor plaque inside glass elevator shaft so you watch floor numbers fly past!
    const shaftPlaque = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.4, 0.5)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: trackTex(
            makeFloorSignTex(`${f}F`, f === 33 ? 'CROWN' : 'FLOOR', '#0b0e14', '#fbbf24', 180, 72)
          ),
          side: THREE.DoubleSide,
        })
      )
    );
    shaftPlaque.position.set(159.35, fy + 2.5, 74.4);
    shaftPlaque.rotation.y = Math.PI / 2;
    group.add(shaftPlaque);
  }

  // Rooftop Crown Sign + Beacon
  const towerTopRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(46.8, 1.4, 19.4)),
    goldTrimMat
  );
  towerTopRoof.position.set(162.5, totalHeight + 0.7, 86.2);
  group.add(towerTopRoof);

  // Glass Elevator Shaft Enclosure (x 159.1..164.9, z 71.8..77.0)
  const shaftLeftGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, totalHeight + 1.5, 5.2)),
    glassShaftMat
  );
  shaftLeftGlass.position.set(159.15, (totalHeight + 1.5) / 2, 74.4);
  group.add(shaftLeftGlass);

  const shaftRightGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, totalHeight + 1.5, 5.2)),
    glassShaftMat
  );
  shaftRightGlass.position.set(164.85, (totalHeight + 1.5) / 2, 74.4);
  group.add(shaftRightGlass);

  // Shaft North exterior glass above Floor 1 doorway (y = 4.2..145.2 at z = 71.8)
  const shaftNorthUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, totalHeight - 4.0, 0.2)),
    glassShaftMat
  );
  shaftNorthUpper.position.set(162.0, 4.0 + (totalHeight - 4.0) / 2, 71.85);
  group.add(shaftNorthUpper);

  // =========================================================================
  // 3. MOVING 3D ELEVATOR CAB (x 159.4..164.6, z 72.0..76.8)
  // =========================================================================
  const cabGroup = new THREE.Group();
  const cabBrassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9b7427, roughness: 0.3, metalness: 0.78 })
  );
  const cabCarpetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c1d1d, roughness: 0.88 })
  );
  const cabFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.2, 4.6)), cabCarpetMat);
  cabFloor.position.set(162.0, -0.09, 74.4);
  cabGroup.add(cabFloor);

  const cabCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.2, 4.6)), cabBrassMat);
  cabCeiling.position.set(162.0, 3.85, 74.4);
  cabGroup.add(cabCeiling);

  // Panoramic glass side walls inside cab so you see 3D world rising/falling!
  const cabLeftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.8, 4.5)), glassShaftMat);
  cabLeftGlass.position.set(159.5, 1.9, 74.4);
  cabGroup.add(cabLeftGlass);
  const cabRightGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.8, 4.5)), glassShaftMat);
  cabRightGlass.position.set(164.5, 1.9, 74.4);
  cabGroup.add(cabRightGlass);

  // Sliding Brass Doors on North (z = 72.15) & South (z = 76.65)
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc29338, roughness: 0.35, metalness: 0.7, transparent: true, opacity: 0.88 })
  );
  const doorNL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 3.6, 0.14)), doorMat);
  const doorNR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 3.6, 0.14)), doorMat);
  const doorSL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 3.6, 0.14)), doorMat);
  const doorSR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 3.6, 0.14)), doorMat);
  doorNL.position.set(160.75, 1.8, 72.15);
  doorNR.position.set(163.25, 1.8, 72.15);
  doorSL.position.set(160.75, 1.8, 76.65);
  doorSR.position.set(163.25, 1.8, 76.65);
  cabGroup.add(doorNL, doorNR, doorSL, doorSR);

  // Inside Cab: UP Pedestal (West), DOWN Pedestal (East), LED Display Banner
  const makeCabBtn = (x: number, z: number, col: number, top: string, sub: string) => {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.15, 0.32)), cabBrassMat);
    post.position.set(x, 0.58, z);
    cabGroup.add(post);
    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)),
      trackMat(new THREE.MeshBasicMaterial({ color: col }))
    );
    pad.position.set(x, 1.24, z);
    cabGroup.add(pad);
    const sign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.9, 0.34)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: trackTex(makeFloorSignTex(top, sub, '#0b0e14', `#${col.toString(16).padStart(6, '0')}`, 220, 88)),
          side: THREE.DoubleSide,
        })
      )
    );
    sign.position.set(x, 1.62, z);
    sign.rotation.y = x < 162 ? Math.PI / 2 : -Math.PI / 2;
    cabGroup.add(sign);
  };
  makeCabBtn(159.95, 74.4, 0x38bdf8, '▲ GO UP', 'PRESS E');
  makeCabBtn(164.05, 74.4, 0xfbbf24, '▼ GO DOWN', 'PRESS E');

  const cabDisplayMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: trackTex(makeFloorSignTex('FLOOR 01 / 33', 'NORMAL', '#0b0e14', '#34d399')),
      side: THREE.DoubleSide,
    })
  );
  const cabDisplayTop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.8, 0.72)), cabDisplayMat);
  cabDisplayTop.position.set(162.0, 3.3, 72.3);
  cabDisplayTop.rotation.y = Math.PI;
  cabGroup.add(cabDisplayTop);
  const cabDisplayBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.8, 0.72)), cabDisplayMat);
  cabDisplayBack.position.set(162.0, 3.3, 76.5);
  cabGroup.add(cabDisplayBack);

  const cabLight = new THREE.PointLight(0xfef3c7, 22, 12, 1.5);
  cabLight.position.set(162.0, 3.4, 74.4);
  cabGroup.add(cabLight);
  cabGroup.position.y = cabY;
  group.add(cabGroup);

  // =========================================================================
  // 4. DYNAMIC 3D FLOOR CORRIDOR + 5 FURNISHED 3D SUITES (floorWingGroup)
  //    Spans x = 140..185, z = 77..95, moves cleanly to activeFloor Y!
  // =========================================================================
  const floorWingGroup = new THREE.Group();
  const hallCarpetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.85 }));
  const suiteWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.75 }));
  const suiteCeilingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.85 }));
  const bedWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.7 }));
  const bedSheetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
  const safeSteelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 }));

  // Corridor + 5 Rooms continuous floor & ceiling slab
  const wingFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(45.2, 0.24, 18.2)), hallCarpetMat);
  wingFloor.position.set(162.5, -0.11, 86.1);
  floorWingGroup.add(wingFloor);

  const wingCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(45.2, 0.24, 18.2)), suiteCeilingMat);
  wingCeiling.position.set(162.5, HOTEL_FLOOR_HEIGHT - 0.14, 86.1);
  floorWingGroup.add(wingCeiling);

  const hallLight = new THREE.PointLight(0xfef3c7, 26, 36, 1.4);
  hallLight.position.set(162.5, 3.6, 80.0);
  floorWingGroup.add(hallLight);

  // Corridor Call-Elevator Button just outside South elevator door
  const callPedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 1.1, 0.45)), cabBrassMat);
  callPedestal.position.set(165.4, 0.55, 77.6);
  floorWingGroup.add(callPedestal);
  const callPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.32, 0.32)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
  );
  callPad.position.set(165.4, 1.24, 77.6);
  floorWingGroup.add(callPad);

  // Build 5 complete 3D hotel suites side by side (x 140..185, z 83..95, each 9m wide x 12m deep)
  const roomSignMats: THREE.MeshBasicMaterial[] = [];
  const roomDoorPivots: THREE.Group[] = [];
  const roomDoorLights: THREE.PointLight[] = [];
  const roomCenters: number[] = [];
  const suiteNeonMats: THREE.MeshBasicMaterial[] = [];
  const suiteJukeboxes: THREE.Group[] = [];
  const suiteArcades: THREE.Group[] = [];
  const suiteCanopies: THREE.Group[] = [];
  const suiteTablets: THREE.Mesh[] = [];

  for (let i = 0; i < HOTEL_ROOMS_PER_FLOOR; i++) {
    const x0 = 140 + i * 9;
    const cx = x0 + 4.5;
    roomCenters.push(cx);

    // Dividing partition walls between suites
    if (i > 0) {
      const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 4.1, 12.0)), suiteWallMat);
      div.position.set(x0, 2.05, 89.0);
      floorWingGroup.add(div);
    }

    // Front suite wall at z = 83 with 2.4m doorway centered at cx
    const wallLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 4.1, 0.3)), suiteWallMat);
    wallLeft.position.set(x0 + 1.65, 2.05, 83.0);
    floorWingGroup.add(wallLeft);

    const wallRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 4.1, 0.3)), suiteWallMat);
    wallRight.position.set(x0 + 7.35, 2.05, 83.0);
    floorWingGroup.add(wallRight);

    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 1.1, 0.3)), suiteWallMat);
    lintel.position.set(cx, 3.55, 83.0);
    floorWingGroup.add(lintel);

    // Room number plaque above door
    const sMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: trackTex(makeFloorSignTex(`ROOM ${101 + i}`, 'SUITE', '#111827', '#fbbf24', 256, 88)),
      })
    );
    roomSignMats.push(sMat);
    const sMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 0.65)), sMat);
    sMesh.rotation.y = Math.PI;
    sMesh.position.set(cx, 3.55, 82.82);
    floorWingGroup.add(sMesh);

    // Swinging 3D Door Pivot
    const pivot = new THREE.Group();
    pivot.position.set(cx - 1.15, 0, 83.0);
    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 2.95, 0.14)), bedWoodMat);
    doorLeaf.position.set(1.125, 1.48, 0);
    pivot.add(doorLeaf);
    const knob = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.08, 8, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
    );
    knob.position.set(2.05, 1.35, -0.1);
    pivot.add(knob);
    floorWingGroup.add(pivot);
    roomDoorPivots.push(pivot);

    // Furnished Suite Interior: 3D Bed + Pillows
    const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.55, 2.9)), bedWoodMat);
    bedFrame.position.set(cx, 0.28, 91.2);
    floorWingGroup.add(bedFrame);
    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.28, 2.7)), bedSheetMat);
    mattress.position.set(cx, 0.65, 91.2);
    floorWingGroup.add(mattress);
    const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.35, 0.22)), bedWoodMat);
    headboard.position.set(cx, 0.72, 92.65);
    floorWingGroup.add(headboard);

    // 3D Mini-Safe (West corner of room)
    const safeBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.9, 0.85)), safeSteelMat);
    safeBox.position.set(cx - 2.9, 0.45, 92.6);
    floorWingGroup.add(safeBox);
    const safeDial = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
    );
    safeDial.rotation.x = Math.PI / 2;
    safeDial.position.set(cx - 2.9, 0.5, 92.15);
    floorWingGroup.add(safeDial);

    // 3D Room Service Table & Mood Lamp (East corner of room)
    const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.75, 0.9)), bedWoodMat);
    table.position.set(cx + 2.9, 0.38, 92.6);
    floorWingGroup.add(table);
    const lampShade = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.32, 0.42, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
    );
    lampShade.position.set(cx + 2.9, 1.15, 92.6);
    floorWingGroup.add(lampShade);

    const rLight = new THREE.PointLight(0xfef3c7, 12, 12, 1.5);
    rLight.position.set(cx, 3.2, 88.8);
    floorWingGroup.add(rLight);
    roomDoorLights.push(rLight);

    // 3D Suite Ceiling Neon Cove Strip
    const neonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    suiteNeonMats.push(neonMat);
    const neonStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.1, 0.12)), neonMat);
    neonStrip.position.set(cx, 3.92, 94.3);
    floorWingGroup.add(neonStrip);

    // Wall Suite Control Tablet right inside doorway (for owner to open Suite Upgrades & Guest Keys)
    const tabletMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.44, 0.08)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
    );
    tabletMesh.position.set(cx - 2.1, 1.52, 83.22);
    tabletMesh.visible = false;
    floorWingGroup.add(tabletMesh);
    suiteTablets.push(tabletMesh);

    // Upgradeable 3D Suite Jukebox (West wall inside suite)
    const jukeGroup = new THREE.Group();
    jukeGroup.position.set(cx - 3.3, 0, 86.2);
    const jukeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.95, 0.85)), bedWoodMat);
    jukeBody.position.y = 0.98;
    const jukeEq = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.75, 0.65)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xe879f9 }))
    );
    jukeEq.rotation.y = Math.PI / 2;
    jukeEq.position.set(0.57, 1.32, 0);
    jukeGroup.add(jukeBody, jukeEq);
    jukeGroup.visible = false;
    floorWingGroup.add(jukeGroup);
    suiteJukeboxes.push(jukeGroup);

    // Upgradeable 3D Suite Arcade TV Console (East wall inside suite)
    const arcGroup = new THREE.Group();
    arcGroup.position.set(cx + 3.3, 0, 86.2);
    const arcBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.05, 0.95)), safeSteelMat);
    arcBody.position.y = 1.02;
    const arcScr = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.72, 0.56)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
    );
    arcScr.rotation.y = -Math.PI / 2;
    arcScr.position.set(-0.49, 1.38, 0);
    arcGroup.add(arcBody, arcScr);
    arcGroup.visible = false;
    floorWingGroup.add(arcGroup);
    suiteArcades.push(arcGroup);

    // Upgradeable Royal Canopy Bed Posts & Crown Trim
    const canopyGroup = new THREE.Group();
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.82, roughness: 0.25 }));
    [
      [cx - 1.25, 89.8],
      [cx + 1.25, 89.8],
      [cx - 1.25, 92.6],
      [cx + 1.25, 92.6],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8)), goldMat);
      post.position.set(px, 1.65, pz);
      canopyGroup.add(post);
    });
    const canopyTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.14, 3.0)), goldMat);
    canopyTop.position.set(cx, 2.75, 91.2);
    canopyGroup.add(canopyTop);
    canopyGroup.visible = false;
    floorWingGroup.add(canopyGroup);
    suiteCanopies.push(canopyGroup);
  }

  floorWingGroup.position.y = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
  group.add(floorWingGroup);
  scene.add(group);

  const refreshCabSign = () => {
    const st = loadHotelState();
    const key = `${st.currentFloor}-${st.elevatorStatus}-${st.repairProgress}`;
    if (key === lastDisplayKey) return;
    lastDisplayKey = key;
    const statusLabel =
      st.elevatorStatus === 'freefall'
        ? 'FREE FALL!'
        : st.elevatorStatus === 'broken'
        ? `BROKEN (${st.repairProgress}%)`
        : st.elevatorStatus === 'stuck'
        ? `STUCK (${st.repairProgress}%)`
        : st.elevatorStatus === 'moving'
        ? `TO ${targetFloor}F`
        : 'NORMAL';
    const col =
      st.elevatorStatus === 'freefall' || st.elevatorStatus === 'broken'
        ? '#f87171'
        : st.elevatorStatus === 'stuck'
        ? '#fbbf24'
        : '#34d399';
    const nextTex = trackTex(
      makeFloorSignTex(
        `FLOOR ${st.currentFloor < 10 ? `0${st.currentFloor}` : st.currentFloor} / 33`,
        statusLabel,
        '#090b12',
        col
      )
    );
    if (cabDisplayMat.map) {
      cabDisplayMat.map.dispose();
    }
    cabDisplayMat.map = nextTex;
    cabDisplayMat.needsUpdate = true;
  };

  const refreshFloorWingTheme = (f: number, force = false) => {
    if (!force && f === lastRenderedFloor) return;
    lastRenderedFloor = f;
    const t = getFloorTheme(f);
    hallCarpetMat.color.set(t.carpet);
    hallLight.color.set(t.accent);
    const st = loadHotelState();
    const NEON_HEX: Record<string, number> = {
      amber: 0xfbbf24,
      cyan: 0x38bdf8,
      pink: 0xe879f9,
      emerald: 0x34d399,
      crimson: 0xf87171,
      gold: 0xfef08a,
    };

    for (let i = 0; i < HOTEL_ROOMS_PER_FLOOR; i++) {
      const rNum = getRoomNumber(f, i + 1);
      const claim = onlineClaims.get(rNum);
      let subLabel = 'OPEN SUITE';
      let plaqueAccent = t.accent;

      if (onlineUid !== null) {
        if (claim) {
          if (claim.ownerUid === onlineUid) {
            subLabel = claim.openParty ? 'YOUR SUITE · PARTY' : 'YOUR SUITE';
            plaqueAccent = '#34d399';
          } else if (canEnterOnlineClaim(claim)) {
            subLabel = claim.openParty ? `${claim.ownerName.toUpperCase()} · PARTY` : `${claim.ownerName.toUpperCase()} · KEY OK`;
            plaqueAccent = '#38bdf8';
          } else {
            openRoomDoors.delete(i);
            subLabel = `${claim.ownerName.toUpperCase()} · LOCKED`;
            plaqueAccent = '#f87171';
          }
        } else {
          subLabel = 'RENT $1,500';
          plaqueAccent = '#fbbf24';
        }
      } else {
        const locked = st.lockedRooms.includes(rNum);
        const claimed = st.claimedRooms.includes(rNum);
        subLabel = locked ? 'LOCKED' : claimed ? 'CLAIMED' : 'OPEN SUITE';
        plaqueAccent = locked ? '#f87171' : claimed ? '#34d399' : t.accent;
      }

      if (suiteNeonMats[i]) {
        const hex = claim?.suiteNeon ? (NEON_HEX[claim.suiteNeon] ?? 0xfbbf24) : 0xfbbf24;
        suiteNeonMats[i].color.setHex(hex);
      }
      if (suiteJukeboxes[i]) suiteJukeboxes[i].visible = Boolean(claim?.hasJukebox);
      if (suiteArcades[i]) suiteArcades[i].visible = Boolean(claim?.hasArcadeTv);
      if (suiteCanopies[i]) suiteCanopies[i].visible = Boolean(claim?.hasLuxuryBed);
      if (suiteTablets[i]) suiteTablets[i].visible = Boolean(claim && onlineUid && claim.ownerUid === onlineUid);

      const nextTex = trackTex(
        makeFloorSignTex(
          `ROOM ${rNum}`,
          subLabel,
          '#111827',
          plaqueAccent,
          256,
          88
        )
      );
      if (roomSignMats[i].map) roomSignMats[i].map!.dispose();
      roomSignMats[i].map = nextTex;
      roomSignMats[i].needsUpdate = true;
    }
  };
  refreshFloorWingTheme(activeFloor);
  refreshCabSign();

  const setOnlineRoomContext = (myUid: string | null, claims: Map<number, OnlineHotelRoomClaim>) => {
    onlineUid = myUid;
    onlineClaims = new Map(claims);
    refreshFloorWingTheme(activeFloor, true);
  };

  const enforceRoomBarrier = (
    px: number,
    py: number,
    pz: number
  ): { pushed: boolean; x: number; z: number; ownerName?: string; roomNum?: number } => {
    if (!onlineUid) return { pushed: false, x: px, z: pz };
    const wingY = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
    if (Math.abs(py - wingY) > 2.4) return { pushed: false, x: px, z: pz };
    if (pz < 82.85 || pz > 95.6 || px < 140 || px > 185) {
      return { pushed: false, x: px, z: pz };
    }
    const idx = Math.min(HOTEL_ROOMS_PER_FLOOR - 1, Math.max(0, Math.floor((px - 140) / 9)));
    const rNum = getRoomNumber(activeFloor, idx + 1);
    const claim = onlineClaims.get(rNum);
    if (claim && !canEnterOnlineClaim(claim)) {
      openRoomDoors.delete(idx);
      return {
        pushed: true,
        x: 140 + idx * 9 + 4.5,
        z: 81.9,
        ownerName: claim.ownerName,
        roomNum: rNum,
      };
    }
    return { pushed: false, x: px, z: pz };
  };

  const isInsideCab = (px: number, py: number, pz: number) =>
    px >= 159.3 &&
    px <= 164.7 &&
    pz >= 71.9 &&
    pz <= 76.9 &&
    Math.abs(py - cabY) < 2.8;

  const isUpperHotelZone = (px: number, py: number, pz: number) => {
    if (py >= totalHeight + 0.5) return false;
    if (py >= 2.2 && px >= 139.0 && px <= 186.0 && pz >= 71.5 && pz <= 96.0) return true;
    if (px >= 159.0 && px <= 165.0 && pz >= 71.6 && pz <= 77.2) return true;
    if (activeFloor === 1 && px >= 139.2 && px <= 185.8 && pz >= 76.8 && pz <= 95.8) return true;
    return false;
  };

  const getSurfaceY = (px: number, py: number, pz: number): number => {
    if (isInsideCab(px, py, pz)) return cabY;
    if (px >= 139.4 && px <= 185.6 && pz >= 76.8 && pz <= 95.6) {
      const wingY = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
      if (Math.abs(py - wingY) <= 2.4) return wingY;
    }
    return 0;
  };

  const resolveUpperCollisions = (
    nx: number,
    ny: number,
    nz: number,
    radius: number
  ): { x: number; z: number; hit: boolean } => {
    const st = loadHotelState();
    const boxes: WallBox[] = [];

    // Elevator shaft west/east walls (x 159.2 and 164.8, z 71.8..77.0)
    boxes.push({ minX: 158.9, maxX: 159.4, minZ: 71.8, maxZ: 77.0 });
    boxes.push({ minX: 164.6, maxX: 165.1, minZ: 71.8, maxZ: 77.0 });

    const onFloor1 = Math.abs(cabY) < 0.45 && Math.abs(ny) < 2.2;
    const doorsOpenLobby = doorSlide > 0.55 && st.currentFloor === 1 && st.doorsOpen;
    const doorsOpenHall =
      doorSlide > 0.55 && st.doorsOpen && Math.abs(cabY - (activeFloor - 1) * HOTEL_FLOOR_HEIGHT) < 0.45;

    // North cab door (Lobby side z = 72.1) — closed if upper floor or doors shut
    if (!doorsOpenLobby && (!onFloor1 || st.elevatorStatus !== 'normal')) {
      boxes.push({ minX: 159.3, maxX: 164.7, minZ: 71.8, maxZ: 72.25 });
    }
    // South cab door (Corridor side z = 76.7)
    if (!doorsOpenHall) {
      boxes.push({ minX: 159.3, maxX: 164.7, minZ: 76.55, maxZ: 77.1 });
    }

    // Active Upper Wing (Corridor + 5 Suites: x 140..185, z 77..95)
    if (nz >= 76.3 || ny >= 2.0) {
      // North corridor exterior walls flanking elevator opening (140..159.3 & 164.7..185)
      boxes.push({ minX: 139.2, maxX: 159.4, minZ: 76.6, maxZ: 77.15 });
      boxes.push({ minX: 164.6, maxX: 185.8, minZ: 76.6, maxZ: 77.15 });
      // Wing outer West/East/South glass curtain walls
      boxes.push({ minX: 139.2, maxX: 140.0, minZ: 76.6, maxZ: 95.6 });
      boxes.push({ minX: 185.0, maxX: 185.8, minZ: 76.6, maxZ: 95.6 });
      boxes.push({ minX: 139.2, maxX: 185.8, minZ: 94.8, maxZ: 95.6 });

      for (let i = 0; i < HOTEL_ROOMS_PER_FLOOR; i++) {
        const x0 = 140 + i * 9;
        const cx = x0 + 4.5;
        const rNum = getRoomNumber(activeFloor, i + 1);
        const claim = onlineClaims.get(rNum);
        const blockedByOwner = Boolean(claim && onlineUid && !canEnterOnlineClaim(claim));

        if (i > 0) {
          boxes.push({ minX: x0 - 0.18, maxX: x0 + 0.18, minZ: 83.0, maxZ: 95.2 });
        }
        // Wall sections left & right of 2.4m doorway
        boxes.push({ minX: x0, maxX: cx - 1.2, minZ: 82.82, maxZ: 83.18 });
        boxes.push({ minX: cx + 1.2, maxX: x0 + 9, minZ: 82.82, maxZ: 83.18 });

        if (blockedByOwner) {
          openRoomDoors.delete(i);
          // Solid door + full room volume blocker so players cannot walk into other players' rooms
          boxes.push({ minX: x0, maxX: x0 + 9, minZ: 82.82, maxZ: 95.5 });
        } else if (!openRoomDoors.has(i)) {
          // Closed room door collider
          boxes.push({ minX: cx - 1.2, maxX: cx + 1.2, minZ: 82.85, maxZ: 83.15 });
        }
        // Bed collider inside room
        boxes.push({ minX: cx - 1.3, maxX: cx + 1.3, minZ: 89.7, maxZ: 92.8 });
      }
    }

    return resolveCircleCollisions(nx, nz, radius, boxes, {
      minX: 139.4,
      maxX: 185.6,
      minZ: 44.0,
      maxZ: 95.4,
    });
  };

  const goToFloor = (destRaw: number, onNotify?: (msg: string) => void) => {
    const dest = Math.min(HOTEL_MAX_FLOOR, Math.max(HOTEL_MIN_FLOOR, Math.round(destRaw)));
    const st = loadHotelState();
    if (st.elevatorStatus === 'stuck') {
      playElevatorAlarm();
      onNotify?.('Elevator is STUCK! Go to Mechanic Control Room to repair or use Exit Hatch!');
      return;
    }
    if (st.elevatorStatus === 'broken') {
      playElevatorAlarm();
      onNotify?.('Elevator is BROKEN! Repair it inside the Mechanic Control Room!');
      return;
    }
    if (st.elevatorStatus === 'freefall') return;

    if (dest === st.currentFloor && Math.abs(cabY - (dest - 1) * HOTEL_FLOOR_HEIGHT) < 0.25) {
      patchHotelState({ doorsOpen: true, elevatorStatus: 'normal', lastEvent: `Doors open on Floor ${dest}.` });
      playElevatorDing();
      return;
    }

    targetFloor = dest;
    patchHotelState({
      targetFloor: dest,
      elevatorStatus: 'moving',
      doorsOpen: false,
      lastEvent: `Riding elevator to Floor ${dest}...`,
    });
    playHotelTone(dest > st.currentFloor ? 330 : 245, 0.16, 'triangle', 0.06);
  };

  const escapeHatch = (onNotify?: (msg: string) => void) => {
    const st = loadHotelState();
    const nearest = Math.min(
      HOTEL_MAX_FLOOR,
      Math.max(HOTEL_MIN_FLOOR, Math.round(cabY / HOTEL_FLOOR_HEIGHT) + 1)
    );
    activeFloor = nearest;
    floorWingGroup.position.y = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
    refreshFloorWingTheme(activeFloor);
    onNotify?.(
      st.elevatorStatus === 'broken'
        ? `Climbed out broken elevator onto Floor ${nearest}!`
        : `Exited stuck elevator onto Floor ${nearest} hallway!`
    );
    return {
      x: 162.0,
      y: (nearest - 1) * HOTEL_FLOOR_HEIGHT,
      z: 78.2,
    };
  };

  const update = (dt: number, px: number, py: number, pz: number) => {
    const st = loadHotelState();

    // Update elevator physics & motion
    if (st.elevatorStatus === 'moving') {
      const destY = (targetFloor - 1) * HOTEL_FLOOR_HEIGHT;
      const diff = destY - cabY;
      const dist = Math.abs(diff);
      const maxSpd = dist > 26 ? 18.0 : dist > 10 ? 11.5 : 7.5;
      const step = Math.sign(diff) * Math.min(dist, maxSpd * dt);
      cabY += step;

      const curF = Math.min(
        HOTEL_MAX_FLOOR,
        Math.max(HOTEL_MIN_FLOOR, Math.round(cabY / HOTEL_FLOOR_HEIGHT) + 1)
      );
      if (curF !== st.currentFloor) {
        patchHotelState({ currentFloor: curF });
      }
      if (dist <= 0.08) {
        cabY = destY;
        activeFloor = targetFloor;
        floorWingGroup.position.y = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
        refreshFloorWingTheme(activeFloor);
        patchHotelState({
          currentFloor: targetFloor,
          targetFloor,
          elevatorStatus: 'normal',
          doorsOpen: true,
          lastEvent: `Arrived on Floor ${targetFloor} · ${getFloorTheme(targetFloor).label}`,
        });
        playElevatorDing();
      }
    } else if (st.elevatorStatus === 'freefall') {
      cabVel = Math.min(36, cabVel + 22 * dt);
      cabY = Math.max(0, cabY - cabVel * dt);
      const curF = Math.min(
        HOTEL_MAX_FLOOR,
        Math.max(HOTEL_MIN_FLOOR, Math.round(cabY / HOTEL_FLOOR_HEIGHT) + 1)
      );
      if (curF !== st.currentFloor) {
        patchHotelState({ currentFloor: curF });
      }
      if (cabY <= 0.02) {
        cabY = 0;
        cabVel = 0;
        activeFloor = 1;
        floorWingGroup.position.y = 0;
        refreshFloorWingTheme(1);
        playHotelTone(72, 0.55, 'sawtooth', 0.14);
        patchHotelState({
          currentFloor: 1,
          targetFloor: 1,
          elevatorStatus: 'broken',
          doorsOpen: false,
          alarmOn: true,
          repairProgress: 0,
          lastEvent: 'CRASH! Elevator hit Floor 1 — Repair needed in Mechanic Control Room!',
        });
      }
    } else {
      cabVel = 0;
      if (st.elevatorStatus === 'normal') {
        cabY = THREE.MathUtils.lerp(cabY, (st.currentFloor - 1) * HOTEL_FLOOR_HEIGHT, Math.min(1, dt * 8));
      }
      // If player is walking on activeFloor wing, keep wing aligned to activeFloor
      if (pz > 76.5 && py >= 0) {
        floorWingGroup.position.y = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
        refreshFloorWingTheme(activeFloor);
      }
    }

    cabGroup.position.y = cabY;

    // Sliding elevator doors animation
    const wantOpen = st.doorsOpen && st.elevatorStatus === 'normal';
    doorSlide = THREE.MathUtils.lerp(doorSlide, wantOpen ? 1 : 0, Math.min(1, dt * 6));
    const offset = doorSlide * 2.1;
    // Front doors open on Floor 1
    const frontFactor = st.currentFloor === 1 ? offset : 0;
    doorNL.position.x = 160.75 - frontFactor;
    doorNR.position.x = 163.25 + frontFactor;
    // Back doors open on every floor to the 5-room hallway
    doorSL.position.x = 160.75 - offset;
    doorSR.position.x = 163.25 + offset;

    // Cab & Control Room hazard lights
    const flash = st.alarmOn && Math.sin(performance.now() * 0.014) > 0;
    cabLight.color.setHex(
      flash ? 0xef4444 : st.shaftLightsOn ? 0xfef3c7 : 0x334155
    );
    cabLight.intensity = st.shaftLightsOn || flash ? 24 : 5;
    ctrlLight.color.setHex(flash ? 0xef4444 : 0xff9a3c);

    // Animate 5 Room Doors swinging open/closed cleanly
    for (let i = 0; i < HOTEL_ROOMS_PER_FLOOR; i++) {
      const targetAngle = openRoomDoors.has(i) ? -Math.PI * 0.48 : 0;
      roomDoorPivots[i].rotation.y = THREE.MathUtils.lerp(
        roomDoorPivots[i].rotation.y,
        targetAngle,
        Math.min(1, dt * 9)
      );
      const rNum = getRoomNumber(activeFloor, i + 1);
      const vibe = st.roomVibes[String(rNum)] || getFloorTheme(activeFloor).defaultVibe;
      roomDoorLights[i].color.setHex(
        vibe === 'neon'
          ? 0xe879f9
          : vibe === 'haunted'
          ? 0xf87171
          : vibe === 'gold'
          ? 0xfde047
          : 0xfef3c7
      );
    }

    // Silence unused param lint when pz is outside
    if (px < -99999) return;
    refreshCabSign();
  };

  const getNearAction = (
    px: number,
    py: number,
    pz: number,
    ownedHotel: boolean
  ): Hotel3DAction | null => {
    const st = loadHotelState();

    // 1. Inside Floor 1 Mechanic Control Room
    if (py < 2.4 && px >= 169.5 && px <= 178 && pz >= 49.5 && pz <= 63.5) {
      if (Math.hypot(px - 172.0, pz - 51.6) < 2.1) {
        return {
          id: 'ctrl_role',
          label:
            st.role === 'mechanic'
              ? 'Mechanic Badge Active · Switch Guest (E)'
              : 'Equip Mechanic Badge (E)',
          badgeColor: '#38bdf8',
        };
      }
      if (Math.hypot(px - 175.4, pz - 52.8) < 2.1) {
        return {
          id: 'ctrl_freefall',
          label:
            st.role === 'mechanic'
              ? 'Trigger Elevator FREE FALL! (E)'
              : 'FREE FALL Console [Need Mechanic] (E)',
          badgeColor: '#ef4444',
        };
      }
      if (Math.hypot(px - 175.4, pz - 56.5) < 2.1) {
        return {
          id: 'ctrl_stuck',
          label:
            st.role === 'mechanic'
              ? 'Make Elevator STUCK Mid-Shaft (E)'
              : 'Stuck Breaker [Need Mechanic] (E)',
          badgeColor: '#f59e0b',
        };
      }
      if (Math.hypot(px - 175.4, pz - 60.2) < 2.1) {
        return {
          id: 'ctrl_repair',
          label: `Repair Elevator (${st.repairProgress}% -> +$45) (E)`,
          badgeColor: '#22c55e',
        };
      }
      if (Math.hypot(px - 172.0, pz - 61.3) < 2.1) {
        return {
          id: 'ctrl_lights',
          label: `Toggle Shaft Lights & Alarm (${st.shaftLightsOn ? 'ON' : 'OFF'}) (E)`,
          badgeColor: '#e879f9',
        };
      }
    }

    // 2. Inside Moving 3D Elevator Cab
    if (isInsideCab(px, py, pz)) {
      if (Math.hypot(px - 159.95, pz - 74.4) < 1.85) {
        return {
          id: 'cab_up',
          label: `▲ Elevator Up to Floor ${Math.min(33, st.currentFloor + 1)} (E)`,
          badgeColor: '#38bdf8',
        };
      }
      if (Math.hypot(px - 164.05, pz - 74.4) < 1.85) {
        return {
          id: 'cab_down',
          label: `▼ Elevator Down to Floor ${Math.max(1, st.currentFloor - 1)} (E)`,
          badgeColor: '#fbbf24',
        };
      }
    }

    // 2b. Ground Floor Lobby Elevator Archway Call Button (when elevator is upstairs or doors shut)
    if (
      py < 2.2 &&
      Math.hypot(px - 162.0, pz - 70.9) < 2.6 &&
      (st.currentFloor !== 1 || !st.doorsOpen || st.elevatorStatus !== 'normal')
    ) {
      return {
        id: 'lobby_call_elev',
        label:
          st.elevatorStatus === 'stuck' || st.elevatorStatus === 'broken'
            ? `Elevator ${st.elevatorStatus.toUpperCase()} — Fix in Control Room`
            : `Call 3D Elevator to Lobby (Currently ${st.currentFloor}F) (E)`,
        badgeColor: '#fbbf24',
      };
    }

    // 3. Corridor Call Elevator Button outside cab on active floor
    const wingY = (activeFloor - 1) * HOTEL_FLOOR_HEIGHT;
    if (Math.abs(py - wingY) < 2.2) {
      if (Math.hypot(px - 165.4, pz - 77.6) < 2.4) {
        return {
          id: 'hall_call_elev',
          label: `Call 3D Elevator to Floor ${activeFloor} (E)`,
          badgeColor: '#fbbf24',
        };
      }

      // Check 5 room doors, beds, safes, and lamps!
      for (let i = 0; i < HOTEL_ROOMS_PER_FLOOR; i++) {
        const cx = roomCenters[i];
        const rNum = getRoomNumber(activeFloor, i + 1);
        const locked = st.lockedRooms.includes(rNum);
        const claim = onlineClaims.get(rNum);

        // Room Doorway
        if (Math.hypot(px - cx, pz - 83.0) < 2.15) {
          const isOpen = openRoomDoors.has(i);
          if (onlineUid !== null) {
            if (claim && !canEnterOnlineClaim(claim)) {
              return {
                id: `room_door_${i}`,
                label: `Room ${rNum} (${claim.ownerName}'s Room) · Knock (E)`,
                badgeColor: '#f87171',
              };
            }
            if (claim && claim.ownerUid !== onlineUid) {
              return {
                id: `room_door_${i}`,
                label: `${isOpen ? 'Close' : 'Open'} ${claim.ownerName}'s Suite ${rNum} (${claim.openParty ? 'Party Open' : 'Guest Key'}) (E)`,
                badgeColor: '#38bdf8',
              };
            }
            if (!claim) {
              return {
                id: `room_door_${i}`,
                label: `Rent Private Room ${rNum} ($1,500) (E)`,
                badgeColor: '#fbbf24',
              };
            }
            return {
              id: `room_door_${i}`,
              label: `${isOpen ? 'Close' : 'Open'} Your Room ${rNum} Door (E)`,
              badgeColor: '#34d399',
            };
          }
          return {
            id: `room_door_${i}`,
            label: locked && !ownedHotel && st.role !== 'mechanic'
              ? `Room ${rNum} Locked · Knock (E)`
              : `${isOpen ? 'Close' : 'Open'} Room ${rNum} Door (E)`,
            badgeColor: '#fbbf24',
          };
        }
        // Inside room interactions
        if (pz > 83.2 && px >= cx - 4.4 && px <= cx + 4.4) {
          if (claim && onlineUid && claim.ownerUid === onlineUid && Math.hypot(px - (cx - 2.1), pz - 83.6) < 1.95) {
            return {
              id: `room_manage_${i}`,
              label: `Manage Room ${rNum} (Guest Keys, Party & Upgrades) (E)`,
              badgeColor: '#38bdf8',
            };
          }
          if (claim?.hasJukebox && Math.hypot(px - (cx - 3.3), pz - 86.2) < 2.1) {
            return {
              id: `room_jukebox_${i}`,
              label: `Play Suite ${rNum} 3D Jukebox (E)`,
              badgeColor: '#e879f9',
            };
          }
          if (claim?.hasArcadeTv && Math.hypot(px - (cx + 3.3), pz - 86.2) < 2.1) {
            return {
              id: `room_arcade_${i}`,
              label: `Play Suite ${rNum} Arcade TV (Pizza Rush) (E)`,
              badgeColor: '#38bdf8',
            };
          }
          if (Math.hypot(px - cx, pz - 90.0) < 2.6) {
            return {
              id: `room_bed_${i}`,
              label: `Sleep in Room ${rNum} Bed (100% Energy) (E)`,
              badgeColor: '#38bdf8',
            };
          }
          if (Math.hypot(px - (cx - 2.9), pz - 92.2) < 2.2) {
            const looted = st.lootedSafes.includes(rNum);
            return {
              id: `room_safe_${i}`,
              label: looted ? `Room ${rNum} Safe (Opened)` : `Crack Open Room ${rNum} Mini-Safe (E)`,
              badgeColor: '#fbbf24',
            };
          }
          if (Math.hypot(px - (cx + 2.9), pz - 92.2) < 2.2) {
            return {
              id: `room_service_${i}`,
              label: `Room ${rNum} Mood Light & Pizza ${ownedHotel ? '(VIP Free)' : '($12)'} (E)`,
              badgeColor: '#fb923c',
            };
          }
        }
      }
    }

    return null;
  };

  const triggerAction: HotelWorld3DHandle['triggerAction'] = (actionId, deps) => {
    const st = loadHotelState();
    const { ownedHotel, onSleep, onRoomService, onAwardCash, onNotify } = deps;

    if (actionId === 'ctrl_role') {
      const next = st.role === 'mechanic' ? (ownedHotel ? 'owner' : 'guest') : 'mechanic';
      setHotelRole(next);
      playHotelTone(next === 'mechanic' ? 580 : 380, 0.14, 'triangle', 0.08);
      onNotify(next === 'mechanic' ? 'Mechanic Role ON! All breaker consoles unlocked.' : 'Switched off Mechanic Role.');
      return;
    }

    if (actionId === 'ctrl_freefall') {
      if (st.role !== 'mechanic') {
        onNotify('Equip the Mechanic Badge at the blue locker first!');
        return;
      }
      const dropStart = Math.max(8, st.currentFloor);
      cabY = (dropStart - 1) * HOTEL_FLOOR_HEIGHT;
      cabVel = 4;
      patchHotelState({
        currentFloor: dropStart,
        targetFloor: 1,
        elevatorStatus: 'freefall',
        doorsOpen: false,
        alarmOn: true,
        repairProgress: 0,
        lastEvent: `FREE FALL! Dropping from Floor ${dropStart} down to Floor 1!`,
      });
      playElevatorAlarm();
      onNotify(`FREE FALL triggered from Floor ${dropStart}! Watch the glass shaft!`);
      return;
    }

    if (actionId === 'ctrl_stuck') {
      if (st.role !== 'mechanic') {
        onNotify('Equip the Mechanic Badge at the blue locker first!');
        return;
      }
      patchHotelState({
        elevatorStatus: 'stuck',
        doorsOpen: false,
        alarmOn: true,
        repairProgress: 25,
        lastEvent: `MECHANIC: Elevator jammed STUCK at Floor ${st.currentFloor}!`,
      });
      playElevatorAlarm();
      onNotify(`Elevator forced STUCK on Floor ${st.currentFloor}!`);
      return;
    }

    if (actionId === 'ctrl_repair') {
      if (st.role !== 'mechanic') {
        onNotify('Equip the Mechanic Badge to repair the elevator!');
        return;
      }
      if (st.elevatorStatus === 'normal' || st.elevatorStatus === 'moving') {
        onNotify('Elevator is already running at 100%!');
        return;
      }
      const next = Math.min(100, st.repairProgress + 34);
      playHotelTone(420 + next * 3, 0.14, 'triangle', 0.08);
      if (next >= 100) {
        patchHotelState({
          elevatorStatus: 'normal',
          doorsOpen: true,
          alarmOn: false,
          repairProgress: 100,
          lastEvent: 'REPAIRED! 33-story elevator restored to service!',
        });
        playElevatorDing();
        onAwardCash(45, '3D Elevator Repair');
        onNotify('Elevator repaired! +$45 Mechanic Bonus!');
      } else {
        patchHotelState({
          repairProgress: next,
          lastEvent: `Repairing elevator cables... ${next}%`,
        });
        onNotify(`Repairing elevator... ${next}% (press E again)`);
      }
      return;
    }

    if (actionId === 'ctrl_lights') {
      const nextLights = !st.shaftLightsOn;
      patchHotelState({ shaftLightsOn: nextLights, alarmOn: !nextLights });
      playHotelTone(500, 0.1, 'sine', 0.06);
      onNotify(`Shaft lights ${nextLights ? 'ON' : 'OFF · Alarm ON'}`);
      return;
    }

    if (actionId === 'cab_up') {
      goToFloor(st.currentFloor + 1, onNotify);
      return;
    }
    if (actionId === 'cab_down') {
      goToFloor(st.currentFloor - 1, onNotify);
      return;
    }
    if (actionId === 'hall_call_elev') {
      goToFloor(activeFloor, onNotify);
      return;
    }
    if (actionId === 'lobby_call_elev') {
      goToFloor(1, onNotify);
      return;
    }

    if (actionId.startsWith('room_door_')) {
      const idx = Number(actionId.slice('room_door_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      if (onlineUid !== null) {
        const claim = onlineClaims.get(rNum);
        if (claim && !canEnterOnlineClaim(claim)) {
          playKnockSound();
          onNotify(`Private Room ${rNum} belongs to ${claim.ownerName} — ask them for a Guest Key!`);
          return;
        }
        if (!claim) {
          if (deps.onRentRoom) {
            const rentRes = deps.onRentRoom(rNum);
            Promise.resolve(rentRes).then((ok) => {
              if (ok) {
                openRoomDoors.add(idx);
                playHotelTone(480, 0.14, 'triangle', 0.08);
                refreshFloorWingTheme(activeFloor, true);
              }
            });
          } else {
            onNotify('Hotel rooms cost $1,500 to rent!');
          }
          return;
        }
      } else {
        const locked = st.lockedRooms.includes(rNum);
        if (locked && !ownedHotel && st.role !== 'mechanic') {
          playKnockSound();
          onNotify(`Knocked on Room ${rNum} (Locked)`);
          return;
        }
      }
      if (openRoomDoors.has(idx)) {
        openRoomDoors.delete(idx);
      } else {
        openRoomDoors.add(idx);
      }
      playHotelTone(openRoomDoors.has(idx) ? 420 : 280, 0.1, 'triangle', 0.06);
      refreshFloorWingTheme(activeFloor, true);
      return;
    }

    if (actionId.startsWith('room_manage_')) {
      const idx = Number(actionId.slice('room_manage_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      deps.onManageSuite?.(rNum);
      return;
    }

    if (actionId.startsWith('room_jukebox_')) {
      const idx = Number(actionId.slice('room_jukebox_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      deps.onPlayJukebox?.(rNum);
      return;
    }

    if (actionId.startsWith('room_arcade_')) {
      deps.onPlayArcade?.();
      return;
    }

    if (actionId.startsWith('room_bed_')) {
      const idx = Number(actionId.slice('room_bed_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      onSleep(`Suite ${rNum} (${activeFloor}F)`);
      return;
    }

    if (actionId.startsWith('room_safe_')) {
      const idx = Number(actionId.slice('room_safe_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      if (st.lootedSafes.includes(rNum)) {
        onNotify(`Room ${rNum} mini-safe is already empty.`);
        return;
      }
      markSafeLooted(rNum);
      const val = getRoomSafeReward(activeFloor, idx + 1);
      if (val > 0) {
        onAwardCash(val, `Room ${rNum} Safe`);
        playElevatorDing();
        onNotify(`Cracked Room ${rNum} mini-safe: +$${val}!`);
      } else {
        onNotify(`Room ${rNum} mini-safe had no cash inside — check other rooms!`);
      }
      return;
    }

    if (actionId.startsWith('room_service_')) {
      const idx = Number(actionId.slice('room_service_'.length));
      const rNum = getRoomNumber(activeFloor, idx + 1);
      const vibes = ['warm', 'neon', 'haunted', 'gold'] as const;
      const curVibe = st.roomVibes[String(rNum)] || getFloorTheme(activeFloor).defaultVibe;
      const nextVibe = vibes[(vibes.indexOf(curVibe) + 1) % vibes.length];
      setRoomVibe(rNum, nextVibe);
      const cost = ownedHotel ? 0 : 12;
      if (onRoomService(cost, `Room ${rNum} Pizza`)) {
        onNotify(`Room ${rNum} lighting -> ${nextVibe.toUpperCase()} + Hot Pizza!`);
      } else {
        onNotify(`Room ${rNum} lighting -> ${nextVibe.toUpperCase()}!`);
      }
    }
  };

  // Expose toggle helper cleanly for room claim/lock from HUD too
  void toggleClaimRoom;
  void toggleLockRoom;

  return {
    group,
    lobbyWallColliders,
    update,
    getSurfaceY,
    isUpperHotelZone,
    isInsideCab,
    resolveUpperCollisions,
    setOnlineRoomContext,
    enforceRoomBarrier,
    getNearAction,
    triggerAction,
    goToFloor,
    escapeHatch,
    getCabState: () => {
      const st = loadHotelState();
      return {
        currentFloor: st.currentFloor,
        targetFloor,
        status: st.elevatorStatus,
        cabY,
        role: st.role,
        doorsOpen: st.doorsOpen,
        alarmOn: st.alarmOn,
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
