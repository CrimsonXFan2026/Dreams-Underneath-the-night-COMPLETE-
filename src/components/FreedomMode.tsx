import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  BedDouble,
  Bot,
  Briefcase,
  Building2,
  Car,
  Disc3,
  Flashlight,
  Gamepad2,
  Gift,
  Home,
  LogOut,
  Moon,
  Pause,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  Sliders,
  Sparkles,
  Utensils,
  Zap,
  Compass,
  Navigation,
  Package,
} from 'lucide-react';
import ArcadeCabinetModal from './ArcadeCabinetModal';
import CodesPanel from './CodesPanel';
import HudLayoutEditor from './HudLayoutEditor';
import InventoryHotbar from './InventoryHotbar';
import MaskOverlay from './MaskOverlay';
import SegaArcadeModal from './SegaArcadeModal';
import VirtualJoystick from './VirtualJoystick';
import WorldInteractModals, {
  ActiveBuildingModal,
  FOOD_CATALOG,
  FoodCatalogItem,
  HOTEL_OWN_PRICE,
  HOTEL_ROOM_PRICE,
  HOUSE_PRICE,
} from './WorldInteractModals';
import WorldExtrasBar from './WorldExtrasBar';
import WorldMapHud from './WorldMapHud';
import { audioEngine } from '../game/audio';
import {
  ControlsConfig,
  HudWidgetId,
  formatKeyLabel,
  loadControlsConfig,
  matchesKeyBinding,
  subscribeControlsConfig,
} from '../game/controlsConfig';
import {
  BedSeatSpot,
  PlayerBodyPose,
  SITTING_BOT_VARIANTS,
  SittingBedSystemHandle,
  SittingBotSpot,
  SittingBotVariant,
  createSittingBedSystem,
  getNearestBed,
} from '../game/sittingAnimatronics3D';
import {
  ARCADE_DINER_SPOT,
  ARCADE_SHOP_SPOT,
  CABIN_SLEEP_SPOT,
  CAR_SPAWN,
  EAT_SPOT,
  FREEDOM_BOUNDS,
  FREEDOM_SPAWN,
  HOUSE_SPOT,
  HOTEL_SPOT,
  MART_SPOT,
  SHOP_SPOT,
  SLEEP_SPOT,
  TRUCK_FOOD_SPOT,
  WORK_SPOT,
  buildFreedomWorld,
  resolveCircleCollisions,
} from '../game/freedom3D';
import { Hotel3DAction, HotelWorld3DHandle, createHotelWorld3D } from '../game/hotelWorld3D';
import ElevatorCabHud from './ElevatorCabHud';
import {
  SEGA_GAMES,
  SEGA_GAME_BY_ID,
  SegaGameDef,
  SegaGameId,
  SegaSaveState,
  ensureSegaPersistenceHooks,
  loadSegaSave,
  subscribeSegaSave,
} from '../game/codes';
import { GraphicsQuality, applyGraphicsQuality } from '../game/graphics';
import {
  InventoryItem,
  addItemToSlots,
  consumeItemAtSlot,
  createItem,
  keyEventToSlotIndex,
  resizeSlotsForDevice,
  useInventorySlotLimit,
} from '../game/inventory';
import { toLandscapeDelta } from '../game/orientation';
import {
  EmoteId,
  LORE_TAPES,
  ProgressionState,
  SECRET_BACKROOM_SPOT,
  claimSecretBackroomChest,
  collectLoreTape,
  isSecretBackroomOpen,
  loadProgression,
  subscribeProgression,
} from '../game/progression';
import { createRpAnimatronicSystem, isInsidePizzeria } from '../game/rpAnimatronics';
import {
  HidingLockerDef,
  StealthLockersSystem,
  createStealthLockers3D,
  getLockerExitPos,
  getLockerPeekPose,
} from '../game/stealthSystem3D';
import { LockerStealthHud } from './LockerStealthHud';
import { ShopGearState, ShopItemId, purchaseShopItem } from '../game/shop';
import { FreedomStats } from '../game/types';
import { createRealismEngine3D } from '../game/realismEngine3D';
import { createWorldEnhancements } from '../game/worldEnhancements';
import {
  MegaPackState,
  TOWN_EVENTS,
  TownEventId,
  getActiveCarDef,
  incrementDailyQuest,
  loadMegaPack,
  subscribeMegaPack,
} from '../game/megaPack';
import { createMegaWorldLayer } from '../game/megaWorld3D';
import { radioEngine } from '../game/radioEngine';
import {
  DELIVERY_SPOTS,
  RACE_CHECKPOINTS,
  TOWN_RINGS,
  UltimatePackState,
  applyBankInterest,
  collectTownRing,
  digTreasureChest,
  loadUltimatePack,
  recordDeliveryDone,
  recordRaceFinish,
  subscribeUltimatePack,
} from '../game/ultimatePack';
import { createUltimateWorldLayer } from '../game/ultimateWorld3D';
import {
  BREAKOUT_EXIT_POS,
  ROOFTOP_PORTAL_DOWN,
  ROOFTOP_PORTAL_UP,
  SuperWorldAction,
  SuperWorld3DHandle,
  createSuperWorld3D,
  playVentClankSound,
} from '../game/superWorld3D';
import {
  FurnitureKind,
  SuperWorld3DState,
  addPlacedFurniture,
  loadSuperWorld3DState,
  patchSuperWorld3DState,
  playBounceSound,
  playChestSplashSound,
  playParachuteOpenSound,
  subscribeSuperWorld3D,
} from '../game/superWorld3DState';
import {
  LAKE_BOUNDS,
  MegaSkyAction,
  MegaSkyExpansionHandle,
  createMegaSkyExpansion3D,
} from '../game/megaSkyExpansion3D';
import {
  MillenniumAction,
  MillenniumWorldHandle,
  createMillenniumWorld3D,
} from '../game/millenniumWorld3D';
import {
  MillenniumState,
  loadMillenniumState,
  markCrateOpened,
  markTokenCollected,
  recordMillenniumStat,
  subscribeMillenniumState,
} from '../game/millenniumCatalog';
import MillenniumCodexModal from './MillenniumCodexModal';
import SuperWorldDock from './SuperWorldDock';
import MiniGamesModal, { MiniGameTab } from './MiniGamesModal';
import PhoneHudModal from './PhoneHudModal';
import PhotoModeOverlay from './PhotoModeOverlay';

export type { FreedomStats };

interface FreedomModeProps {
  stats: FreedomStats;
  onUpdateStats: (next: FreedomStats) => void;
  shopGear: ShopGearState;
  onUpdateShopGear: (next: ShopGearState) => void;
  scanlines: boolean;
  lookSensitivity: number;
  joystickStyle?: 'original' | 'roblox';
  lookClickButton?: 'left' | 'right';
  graphicsQuality?: GraphicsQuality;
  paused?: boolean;
  onPause?: () => void;
  onGoWork: () => void;
  onExit: () => void;
}

type NearTarget =
  | 'none'
  | 'car'
  | 'work'
  | 'food_diner'
  | 'food_mart'
  | 'food_truck'
  | 'sleep_apt'
  | 'sleep_cabin'
  | 'house'
  | 'hotel'
  | 'hotel3d'
  | 'shop'
  | 'arcade_diner'
  | 'arcade_shop'
  | 'sega_sonic1'
  | 'sega_sonic2'
  | 'sega_sonic3'
  | 'sega_sonic_heroes'
  | 'secret_chest'
  | 'sit_bot'
  | 'super3d'
  | 'megaSky'
  | 'locker'
  | 'millennium_crate'
  | `tape_${string}`;

const PLAYER_RADIUS = 0.44;
const CAR_RADIUS = 1.45;
const EYE_HEIGHT = 1.68;
const WALK_SPEED = 8.4;
const SPRINT_SPEED = 13.0;
const JUMP_VELOCITY = 9.6;
const GRAVITY = 23.5;

const _chaseGoal = new THREE.Vector3();
const _chaseLook = new THREE.Vector3();

export default function FreedomMode({
  stats,
  onUpdateStats,
  shopGear,
  onUpdateShopGear,
  scanlines,
  lookSensitivity,
  joystickStyle = 'original',
  lookClickButton = 'left',
  graphicsQuality = 'high',
  paused = false,
  onPause,
  onGoWork,
  onExit,
}: FreedomModeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const lookDragRef = useRef<{ active: boolean; pointerId: number; lastX: number; lastY: number }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });
  const rpFlashTriggerRef = useRef<(() => void) | null>(null);

  const [running, setRunning] = useState(false);
  const [driving, setDriving] = useState(false);
  const [mphUi, setMphUi] = useState(0);
  const [nearTarget, setNearTarget] = useState<NearTarget>('none');
  const [sleepingOverlay, setSleepingOverlay] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveBuildingModal>('none');
  const [venueLabel, setVenueLabel] = useState("Joe's 24/7 Diner");
  const [segaSave, setSegaSave] = useState<SegaSaveState>(() => loadSegaSave());
  const [activeSegaGame, setActiveSegaGame] = useState<SegaGameDef | null>(null);
  const segaZoomRef = useRef<{ active: boolean; progress: number; game: SegaGameDef | null; opened: boolean }>({
    active: false,
    progress: 0,
    game: null,
    opened: false,
  });
  const segaOpenCbRef = useRef<(g: SegaGameDef) => void>(() => {});
  segaOpenCbRef.current = (g: SegaGameDef) => {
    setActiveSegaGame(g);
    setActiveModal('sega');
  };

  useEffect(() => {
    ensureSegaPersistenceHooks();
    setSegaSave(loadSegaSave());
    return subscribeSegaSave(setSegaSave);
  }, []);
  const progRef = useRef<ProgressionState>(loadProgression());
  const megaRef = useRef<MegaPackState>(loadMegaPack());
  const megaLayerRef = useRef<ReturnType<typeof createMegaWorldLayer> | null>(null);
  const ultimateRef = useRef<UltimatePackState>(loadUltimatePack());
  const [miniGame, setMiniGame] = useState<MiniGameTab>('none');
  const [photoMode, setPhotoMode] = useState(false);
  const hotel3dRef = useRef<HotelWorld3DHandle | null>(null);
  const hotel3dActionRef = useRef<Hotel3DAction | null>(null);
  const [hotel3dAction, setHotel3dAction] = useState<Hotel3DAction | null>(null);
  const [cabHud, setCabHud] = useState<{
    visible: boolean;
    currentFloor: number;
    status: 'normal' | 'moving' | 'stuck' | 'freefall' | 'broken';
  }>({ visible: false, currentFloor: 1, status: 'normal' });
  const [deliveryUi, setDeliveryUi] = useState<{ name: string; x: number; z: number; timeLeft: number } | null>(null);
  const deliveryRef = useRef<{ name: string; x: number; z: number; timeLeft: number } | null>(null);
  const [raceUi, setRaceUi] = useState<{ cpIdx: number; startedAt: number; elapsedSec: number } | null>(null);
  const raceRef = useRef<{ cpIdx: number; startedAt: number; elapsedSec: number } | null>(null);
  const beepClockRef = useRef(0);
  const bankInterestClockRef = useRef(0);
  const [activeEmote, setActiveEmote] = useState<EmoteId>('none');
  const [controlsCfg, setControlsCfg] = useState<ControlsConfig>(() => loadControlsConfig());
  const controlsCfgRef = useRef<ControlsConfig>(controlsCfg);
  controlsCfgRef.current = controlsCfg;
  const [remapOpen, setRemapOpen] = useState(false);
  useEffect(() => {
    setControlsCfg(loadControlsConfig());
    return subscribeControlsConfig((next) => {
      setControlsCfg(next);
    });
  }, []);

  const [bodyPoseUi, setBodyPoseUi] = useState<PlayerBodyPose>('none');
  const [poseBedLabel, setPoseBedLabel] = useState<string | null>(null);
  const [nearBedUi, setNearBedUi] = useState<BedSeatSpot | null>(null);
  const nearBedRef = useRef<BedSeatSpot | null>(null);
  const nearStaticBotRef = useRef<SittingBotSpot | null>(null);
  const [nearStaticBotName, setNearStaticBotName] = useState<string>('');
  const [sitBotEnabled, setSitBotEnabled] = useState(false);
  const [sitBotVariant, setSitBotVariant] = useState<SittingBotVariant>('gold');
  const sittingSysRef = useRef<SittingBedSystemHandle | null>(null);
  const super3dRef = useRef<SuperWorld3DHandle | null>(null);
  const super3dActionRef = useRef<SuperWorldAction | null>(null);
  const [super3dAction, setSuper3dAction] = useState<SuperWorldAction | null>(null);
  const super3dStateRef = useRef<SuperWorld3DState>(loadSuperWorld3DState());
  const [inHeliUi, setInHeliUi] = useState(false);
  const [inVentUi, setInVentUi] = useState(false);
  const [onFerrisUi, setOnFerrisUi] = useState(false);
  const [speedBoostSec, setSpeedBoostSec] = useState(0);
  const megaSkyRef = useRef<MegaSkyExpansionHandle | null>(null);
  const megaSkyActionRef = useRef<MegaSkyAction | null>(null);
  const [megaSkyAction, setMegaSkyAction] = useState<MegaSkyAction | null>(null);
  const [onZiplineUi, setOnZiplineUi] = useState(false);
  const [onCoasterUi, setOnCoasterUi] = useState(false);
  const [inBoatUi, setInBoatUi] = useState(false);
  const [parachuteUi, setParachuteUi] = useState(false);
  const [inAirHighUi, setInAirHighUi] = useState(false);
  const [skyHud, setSkyHud] = useState<{
    alt: number;
    showAlt: boolean;
    phase: string;
    gpsDist: number | null;
    gpsLabel: string | null;
    heistLabel: string | null;
  }>({
    alt: 0,
    showAlt: false,
    phase: 'Night',
    gpsDist: null,
    gpsLabel: null,
    heistLabel: null,
  });
  const stealthLockersRef = useRef<StealthLockersSystem | null>(null);
  const nearLockerRef = useRef<HidingLockerDef | null>(null);
  const [nearLockerLabel, setNearLockerLabel] = useState<string | null>(null);
  const hidingLockerRef = useRef<HidingLockerDef | null>(null);
  const [hidingLockerUi, setHidingLockerUi] = useState<HidingLockerDef | null>(null);
  const holdingBreathRef = useRef(false);
  const [holdingBreathUi, setHoldingBreathUi] = useState(false);
  const breathLevelRef = useRef(100);
  const [breathLevelUi, setBreathLevelUi] = useState(100);
  const rehideCooldownRef = useRef(0);
  const [rehideCooldownUi, setRehideCooldownUi] = useState(0);
  const justHidLockerRef = useRef<string | null>(null);
  const loudSlamRef = useRef(false);
  const gaspedRef = useRef(false);
  const heartbeatAccumRef = useRef(0);
  const bangSfxAccumRef = useRef(0);
  const alertTimerRef = useRef(0);
  const motionTimerRef = useRef(0);
  const [spottedAlertUi, setSpottedAlertUi] = useState<string | null>(null);
  const [bangingAlertUi, setBangingAlertUi] = useState<string | null>(null);
  const [motionAlertUi, setMotionAlertUi] = useState<string | null>(null);
  const [blackoutUi, setBlackoutUi] = useState(false);
  const millenniumWorldRef = useRef<MillenniumWorldHandle | null>(null);
  const millenniumStateRef = useRef<MillenniumState>(loadMillenniumState());
  const millenniumActionRef = useRef<MillenniumAction | null>(null);
  const [nearCrateLabel, setNearCrateLabel] = useState<string | null>(null);
  const [equippedTitleUi, setEquippedTitleUi] = useState<string | null>(
    () => loadMillenniumState().equippedTitle
  );
  const [equippedLensUi, setEquippedLensUi] = useState<string | null>(
    () => loadMillenniumState().equippedLensColor
  );
  const breathStatAccumRef = useRef(0);
  const stepDistAccumRef = useRef(0);
  useEffect(() => {
    const syncM = (st: MillenniumState) => {
      millenniumStateRef.current = st;
      setEquippedTitleUi(st.equippedTitle);
      setEquippedLensUi(st.equippedLensColor);
    };
    syncM(loadMillenniumState());
    return subscribeMillenniumState(syncM);
  }, []);
  useEffect(() => {
    super3dStateRef.current = loadSuperWorld3DState();
    setBlackoutUi(Boolean(super3dStateRef.current.powerOutage));
    return subscribeSuperWorld3D((st) => {
      super3dStateRef.current = st;
      setBlackoutUi(Boolean(st.powerOutage));
    });
  }, []);

  const [activeTownEvent, setActiveTownEvent] = useState<{ id: TownEventId; timeLeft: number } | null>(null);
  const townEventRef = useRef<{ id: TownEventId; timeLeft: number } | null>(null);
  const driveQuestDistRef = useRef(0);
  useEffect(() => {
    ultimateRef.current = loadUltimatePack();
    return subscribeUltimatePack((next) => {
      ultimateRef.current = next;
    });
  }, []);
  useEffect(() => {
    progRef.current = loadProgression();
    return subscribeProgression((next) => {
      progRef.current = next;
    });
  }, []);
  useEffect(() => {
    const initial = loadMegaPack();
    megaRef.current = initial;
    if (initial.radioStation !== 'off') {
      radioEngine.setStation(initial.radioStation, initial.radioVolume);
    }
    const unsub = subscribeMegaPack((next) => {
      megaRef.current = next;
    });
    return () => {
      unsub();
      radioEngine.stop();
    };
  }, []);
  const [modalMsg, setModalMsg] = useState<string | null>(null);
  const [workingRp, setWorkingRp] = useState(false);
  const [maskOn, setMaskOn] = useState(false);
  const [insidePizzUi, setInsidePizzUi] = useState(false);
  const [rpKilledBy, setRpKilledBy] = useState<string | null>(null);
  const [statusCallout, setStatusCallout] = useState<string | null>(null);
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [mapPos, setMapPos] = useState({
    x: FREEDOM_SPAWN.x,
    z: FREEDOM_SPAWN.z,
    yaw: FREEDOM_SPAWN.yaw,
    carX: CAR_SPAWN.x,
    carZ: CAR_SPAWN.z,
  });

  const { maxSlots, slotLabels } = useInventorySlotLimit();
  const [inventory, setInventory] = useState<(InventoryItem | null)[]>(() => {
    const base: (InventoryItem | null)[] = [
      createItem('car_key', 1),
      createItem('pizza_slice', 2),
      createItem('coffee_cup', 2),
      createItem('donut', 2),
      createItem('walkie', 1),
    ];
    if (maxSlots === 11) {
      base.push(createItem('energy_soda', 2), createItem('first_aid', 1));
    }
    return resizeSlotsForDevice(base, maxSlots);
  });
  const [selectedSlot, setSelectedSlot] = useState(0);
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;

  useEffect(() => {
    setInventory((prev) => resizeSlotsForDevice(prev, maxSlots));
    setSelectedSlot((idx) => Math.min(idx, maxSlots - 1));
  }, [maxSlots]);

  const calloutTimerRef = useRef<number | null>(null);
  const pushCallout = useCallback((msg: string, ms = 2100) => {
    setStatusCallout(msg);
    if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => setStatusCallout(null), ms);
  }, []);

  const simRef = useRef({
    px: FREEDOM_SPAWN.x,
    py: 0,
    vy: 0,
    pz: FREEDOM_SPAWN.z,
    yaw: FREEDOM_SPAWN.yaw,
    pitch: -0.02,
    bobTime: 0,
    running: false,
    driving: false,
    carX: CAR_SPAWN.x,
    carZ: CAR_SPAWN.z,
    carYaw: CAR_SPAWN.yaw,
    carSpeed: 0,
    camOrbitOffset: 0,
    gasHeld: false,
    brakeHeld: false,
    sleeping: false,
    ended: false,
    dead: false,
    workingRp: false,
    maskOn: false,
    rpPayClock: 0,
    hotelPayClock: 0,
    hunger: stats.hunger,
    energy: stats.energy,
    cash: stats.cash,
    ownedHouse: Boolean(stats.ownedHouse),
    ownedHotel: Boolean(stats.ownedHotel),
    lastHudPush: 0,
    lastSkyHudPush: 0,
    lastStatSave: 0,
    camX: FREEDOM_SPAWN.x,
    camY: EYE_HEIGHT,
    camZ: FREEDOM_SPAWN.z,
    bodyPose: 'none' as PlayerBodyPose,
    poseX: FREEDOM_SPAWN.x,
    poseY: 0,
    poseZ: FREEDOM_SPAWN.z,
    poseYaw: FREEDOM_SPAWN.yaw,
    poseIsBed: false,
    sitBotEnabled: false,
    sitBotVariant: 'gold' as SittingBotVariant,
    inHelicopter: false,
    inVent: false,
    onFerris: false,
    onZipline: false,
    onCoaster: false,
    inBoat: false,
    boatSpeed: 0,
    parachuteOpen: false,
    speedBoostLeft: 0,
    jumpHeld: false,
    fallPeakY: 0,
    pendingLandDrop: 0,
  });

  // Sync incoming house/hotel ownership from stats if updated
  simRef.current.ownedHouse = Boolean(stats.ownedHouse);
  simRef.current.ownedHotel = Boolean(stats.ownedHotel);
  simRef.current.sitBotEnabled = sitBotEnabled;
  simRef.current.sitBotVariant = sitBotVariant;

  const modalOpen = activeModal !== 'none' || remapOpen;

  const propsRef = useRef({
    stats,
    onUpdateStats,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused: paused || modalOpen || Boolean(rpKilledBy),
    onPause,
    onGoWork,
    onExit,
    pushCallout,
  });
  propsRef.current = {
    stats,
    onUpdateStats,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused: paused || modalOpen || Boolean(rpKilledBy),
    onPause,
    onGoWork,
    onExit,
    pushCallout,
  };

  const commitStats = useCallback(() => {
    const s = simRef.current;
    propsRef.current.onUpdateStats({
      hunger: Math.round(s.hunger),
      energy: Math.round(s.energy),
      cash: Math.round(s.cash),
      ownedHouse: s.ownedHouse,
      ownedHotel: s.ownedHotel,
    });
  }, []);

  useEffect(() => {
    if (paused || modalOpen || Boolean(rpKilledBy)) {
      keysRef.current.clear();
      joyVecRef.current = { x: 0, y: 0 };
      lookDragRef.current.active = false;
      lookDragRef.current.pointerId = -1;
      setRunning(false);
      setGasHeld(false);
      setBrakeHeld(false);
      simRef.current.gasHeld = false;
      simRef.current.brakeHeld = false;
    }
  }, [paused, modalOpen, rpKilledBy]);

  useEffect(() => {
    simRef.current.running = running;
  }, [running]);
  useEffect(() => {
    simRef.current.gasHeld = gasHeld;
  }, [gasHeld]);
  useEffect(() => {
    simRef.current.brakeHeld = brakeHeld;
  }, [brakeHeld]);
  useEffect(() => {
    simRef.current.workingRp = workingRp;
  }, [workingRp]);
  useEffect(() => {
    simRef.current.maskOn = maskOn;
  }, [maskOn]);

  const standUpFromPose = useCallback(() => {
    const s = simRef.current;
    if (s.bodyPose === 'none' && !s.sleeping) return;
    if (s.poseIsBed) {
      // Step just in front of the bed cleanly
      s.px = s.poseX;
      s.pz = s.poseZ - 1.55;
      s.py = Math.max(0, s.poseY - 0.72);
    }
    s.bodyPose = 'none';
    s.sleeping = false;
    s.poseIsBed = false;
    setBodyPoseUi('none');
    setPoseBedLabel(null);
    setSleepingOverlay(false);
  }, []);

  const startPose = useCallback(
    (mode: 'sit' | 'sleep', bedSpot?: BedSeatSpot | null) => {
      const s = simRef.current;
      if (s.driving || s.dead) return;
      setActiveModal('none');
      const targetBed = bedSpot ?? nearBedRef.current;
      if (mode === 'sit') {
        if (s.bodyPose === 'sit' || s.bodyPose === 'sit_bed') {
          standUpFromPose();
          return;
        }
        if (targetBed) {
          s.bodyPose = 'sit_bed';
          s.poseIsBed = true;
          s.poseX = targetBed.x;
          s.poseY = targetBed.seatY;
          s.poseZ = targetBed.z;
          s.poseYaw = targetBed.yaw;
          s.sleeping = false;
          setSleepingOverlay(false);
          setBodyPoseUi('sit_bed');
          setPoseBedLabel(targetBed.label);
          pushCallout(`Sitting on top of ${targetBed.label}! Drag to look around.`, 2400);
        } else {
          const floorY = hotel3dRef.current?.getSurfaceY(s.px, s.py, s.pz) ?? 0;
          s.bodyPose = 'sit';
          s.poseIsBed = false;
          s.poseX = s.px;
          s.poseY = floorY + 0.56;
          s.poseZ = s.pz;
          s.poseYaw = s.yaw;
          s.sleeping = false;
          setSleepingOverlay(false);
          setBodyPoseUi('sit');
          setPoseBedLabel(null);
          pushCallout('Sitting! Press Sit/Jump or move to stand up.', 1800);
        }
        audioEngine.playClick(540, 0.08, 0.1);
        return;
      }

      // Sleeping animation
      if (s.bodyPose === 'sleep') {
        standUpFromPose();
        return;
      }
      if (targetBed) {
        s.bodyPose = 'sleep';
        s.poseIsBed = true;
        s.poseX = targetBed.x;
        s.poseY = targetBed.seatY;
        s.poseZ = targetBed.z + targetBed.sleepHeadZOffset;
        s.poseYaw = targetBed.yaw;
        s.sleeping = true;
        setSleepingOverlay(true);
        setBodyPoseUi('sleep');
        setPoseBedLabel(targetBed.label);
        pushCallout(`Sleeping at ${targetBed.label}! Energy restoring...`, 2400);
      } else {
        const floorY = hotel3dRef.current?.getSurfaceY(s.px, s.py, s.pz) ?? 0;
        s.bodyPose = 'sleep';
        s.poseIsBed = false;
        s.poseX = s.px;
        s.poseY = floorY + 0.06;
        s.poseZ = s.pz;
        s.poseYaw = s.yaw;
        s.sleeping = true;
        setSleepingOverlay(true);
        setBodyPoseUi('sleep');
        setPoseBedLabel(null);
        pushCallout('3D Sleeping Animation! Tap Wake Up or move to get up.', 2200);
      }
      audioEngine.playMaskToggle(true);
    },
    [pushCallout, standUpFromPose]
  );

  const cycleSitCompanion = useCallback(() => {
    if (!sitBotEnabled) {
      setSitBotEnabled(true);
      setSitBotVariant('gold');
      pushCallout('Sitting Golden Fredbear joined beside you!', 2000);
      audioEngine.playClick(620, 0.08, 0.1);
    } else {
      const idx = SITTING_BOT_VARIANTS.findIndex((v) => v.id === sitBotVariant);
      if (idx >= SITTING_BOT_VARIANTS.length - 1) {
        setSitBotEnabled(false);
        pushCallout('Sitting Animatronic tucked away.', 1500);
      } else {
        const next = SITTING_BOT_VARIANTS[idx + 1];
        setSitBotVariant(next.id);
        pushCallout(`Sitting Animatronic: ${next.label}!`, 1800);
      }
      audioEngine.playClick(540, 0.08, 0.1);
    }
  }, [pushCallout, sitBotEnabled, sitBotVariant]);

  const handleJump = useCallback(() => {
    const s = simRef.current;
    if (s.inHelicopter || s.inVent) return;
    if (s.onZipline) {
      const drop = megaSkyRef.current?.cancelZipline();
      s.onZipline = false;
      setOnZiplineUi(false);
      if (drop) {
        s.px = drop.x;
        s.py = drop.y;
        s.pz = drop.z;
      }
      s.vy = -1.5;
      s.fallPeakY = s.py;
      s.pendingLandDrop = 0;
      if (s.py > 4) {
        s.parachuteOpen = true;
        setParachuteUi(true);
        playParachuteOpenSound();
        pushCallout('Dropped off Zipline with Parachute OPEN!', 2000);
      } else {
        pushCallout('Stepped off Zipline!', 1400);
      }
      return;
    }
    if (s.onCoaster) {
      s.onCoaster = false;
      setOnCoasterUi(false);
      s.px = 116;
      s.py = 0.6;
      s.pz = 122.0;
      s.fallPeakY = 0.6;
      s.pendingLandDrop = 0;
      pushCallout('Stepped off the 3D Roller Coaster!', 1600);
      return;
    }
    if (s.inBoat) {
      s.inBoat = false;
      s.boatSpeed = 0;
      setInBoatUi(false);
      s.px = -174;
      s.py = 0.25;
      s.pz = 152.5;
      s.vy = 0;
      s.fallPeakY = 0.25;
      s.pendingLandDrop = 0;
      megaSkyRef.current?.setBoatPose(-174, 158, 0, false);
      pushCallout('Stepped back onto the Lake Dock!', 1600);
      return;
    }
    if (s.onFerris) {
      s.onFerris = false;
      setOnFerrisUi(false);
      s.px = 112;
      s.py = 0.2;
      s.pz = 83.2;
      s.fallPeakY = 0.2;
      s.pendingLandDrop = 0;
      pushCallout('Stepped off the Ferris Wheel!', 1600);
      return;
    }
    if (s.bodyPose !== 'none' || s.sleeping) {
      standUpFromPose();
      return;
    }
    if (propsRef.current.paused || s.driving || s.dead) return;
    const hY = hotel3dRef.current?.getSurfaceY(s.px, s.py, s.pz) ?? 0;
    const supY = super3dRef.current?.getSurfaceY(s.px, s.py, s.pz, s.inVent) ?? 0;
    const floorY = Math.max(hY, supY);
    if (s.py <= floorY + 0.18) {
      s.vy = JUMP_VELOCITY;
      s.parachuteOpen = false;
      setParachuteUi(false);
      recordMillenniumStat('jumps', 1);
      audioEngine.playJump();
    } else if (s.py > floorY + 2.8) {
      s.parachuteOpen = !s.parachuteOpen;
      setParachuteUi(s.parachuteOpen);
      if (s.parachuteOpen) {
        s.fallPeakY = s.py;
        s.pendingLandDrop = 0;
        playParachuteOpenSound();
        pushCallout('Parachute OPEN! Glide safely down!', 1600);
      } else {
        pushCallout('Parachute closed (freefall!)', 1400);
      }
    }
  }, [pushCallout, standUpFromPose]);

  const toggleDrive = useCallback(() => {
    const s = simRef.current;
    if (s.sleeping || s.dead) return;
    if (s.bodyPose !== 'none') standUpFromPose();
    if (s.driving) {
      const exitX = s.carX - Math.cos(s.carYaw) * 2.2;
      const exitZ = s.carZ + Math.sin(s.carYaw) * 2.2;
      s.px = exitX;
      s.pz = exitZ;
      s.py = 0;
      s.vy = 0;
      s.yaw = s.carYaw;
      s.pitch = -0.02;
      s.carSpeed = 0;
      s.driving = false;
      s.gasHeld = false;
      s.brakeHeld = false;
      setDriving(false);
      setGasHeld(false);
      setBrakeHeld(false);
      setMphUi(0);
      audioEngine.playVentDoor(false);
      pushCallout('Exited vehicle', 1200);
      return;
    }
    const distCar = Math.hypot(s.px - s.carX, s.pz - s.carZ);
    if (distCar < 4.2) {
      s.driving = true;
      s.running = false;
      s.camOrbitOffset = 0;
      s.pitch = -0.14;
      setRunning(false);
      setDriving(true);
      audioEngine.playVentDoor(true);
      pushCallout('Driving! Steer with A/D or Joystick, W/S or Pedals', 2400);
    }
  }, [pushCallout, standUpFromPose]);

  const handleSleep = useCallback(
    (sourceLabel = 'Bed') => {
      const s = simRef.current;
      if (s.driving || s.dead) return;
      const curFloor = hotel3dRef.current?.getCabState().currentFloor ?? 1;
      const matched = getNearestBed(s.px, s.py, s.pz, curFloor);
      startPose('sleep', matched?.bed ?? nearBedRef.current);
      if (!matched && sourceLabel) {
        pushCallout(`Sleeping at ${sourceLabel}!`, 2000);
      }
    },
    [pushCallout, startPose]
  );

  const handleStartSoloWork = useCallback(() => {
    const s = simRef.current;
    if (s.energy < 15) {
      setModalMsg('Too exhausted for Nightshift! Rest in a Bed or Hotel first.');
      return;
    }
    setActiveModal('none');
    s.ended = true;
    commitStats();
    audioEngine.playClick(740, 0.12, 0.12);
    propsRef.current.onGoWork();
  }, [commitStats]);

  const handleToggleWorkRp = useCallback(() => {
    const next = !workingRp;
    setWorkingRp(next);
    if (!next) setMaskOn(false);
    setModalMsg(
      next
        ? 'Clocked IN to Work RP! Enter & exit Pizzeria anytime — earn +$15 every 12s inside, and beware roaming animatronics!'
        : 'Clocked OUT of Work RP.'
    );
    audioEngine.playClick(next ? 700 : 420, 0.09, 0.12);
  }, [workingRp]);

  const handleBuyFood = useCallback(
    (item: FoodCatalogItem, mode: 'eat' | 'bag') => {
      const s = simRef.current;
      if (s.cash < item.price) {
        setModalMsg(`Need $${item.price} to buy ${item.name}.`);
        return;
      }
      if (mode === 'bag') {
        const res = addItemToSlots(inventoryRef.current, maxSlots, item.id, 1);
        if (!res.added) {
          setModalMsg(res.reason || 'Inventory full!');
          return;
        }
        setInventory(res.nextSlots);
        s.cash -= item.price;
        commitStats();
        setModalMsg(`Added ${item.name} to your Inventory Bag!`);
        audioEngine.playClick(720, 0.08, 0.11);
        return;
      }
      s.cash -= item.price;
      s.hunger = Math.min(100, s.hunger + item.hungerGain);
      s.energy = Math.min(100, s.energy + item.energyGain);
      commitStats();
      setModalMsg(`Enjoyed ${item.name}! Hunger ${Math.round(s.hunger)}% · Energy ${Math.round(s.energy)}%`);
      audioEngine.playClick(680, 0.09, 0.12);
    },
    [commitStats, maxSlots]
  );

  const handleBuyHouse = useCallback(() => {
    const s = simRef.current;
    if (s.ownedHouse) return;
    if (s.cash < HOUSE_PRICE) {
      setModalMsg(`You need $${HOUSE_PRICE} to buy Dream House Estate.`);
      return;
    }
    s.cash -= HOUSE_PRICE;
    s.ownedHouse = true;
    commitStats();
    setModalMsg('Congratulations! You now own Dream House Estate!');
    audioEngine.playClick(820, 0.12, 0.14);
  }, [commitStats]);

  const handleGrabHomeSnack = useCallback(() => {
    const res = addItemToSlots(inventoryRef.current, maxSlots, 'pizza_slice', 1);
    if (res.added) {
      setInventory(res.nextSlots);
      setModalMsg('Grabbed a free Faz-Pizza slice from your kitchen fridge!');
      audioEngine.playClick(640, 0.08, 0.1);
    } else {
      simRef.current.hunger = Math.min(100, simRef.current.hunger + 30);
      commitStats();
      setModalMsg('Bag full — ate fresh fridge snack (+30% Hunger)!');
    }
  }, [commitStats, maxSlots]);

  const handleRentHotelRoom = useCallback(() => {
    const s = simRef.current;
    if (!s.ownedHotel && s.cash < HOTEL_ROOM_PRICE) {
      setModalMsg(`Room costs $${HOTEL_ROOM_PRICE}.`);
      return;
    }
    if (!s.ownedHotel) {
      s.cash -= HOTEL_ROOM_PRICE;
    }
    s.hunger = Math.min(100, s.hunger + 20);
    handleSleep('Fazbear Grand Hotel Suite');
  }, [handleSleep]);

  const handleBuyHotel = useCallback(() => {
    const s = simRef.current;
    if (s.ownedHotel) return;
    if (s.cash < HOTEL_OWN_PRICE) {
      setModalMsg(`You need $${HOTEL_OWN_PRICE} to buy Fazbear Grand Hotel.`);
      return;
    }
    s.cash -= HOTEL_OWN_PRICE;
    s.ownedHotel = true;
    commitStats();
    setModalMsg('You bought Fazbear Grand Hotel! VIP stays are free + earn +$25 rent income!');
    audioEngine.playClick(860, 0.14, 0.14);
  }, [commitStats]);

  const handleBuyGear = useCallback(
    (itemId: ShopItemId) => {
      const res = purchaseShopItem(shopGear, Math.round(simRef.current.cash), itemId);
      setModalMsg(res.message);
      if (res.ok) {
        simRef.current.cash = res.nextCash;
        onUpdateShopGear(res.nextGear);
        commitStats();
        audioEngine.playClick(760, 0.09, 0.12);
      } else {
        audioEngine.playClick(260, 0.08, 0.1);
      }
    },
    [commitStats, onUpdateShopGear, shopGear]
  );

  const handleGrabKnife = useCallback(() => {
    const alreadyHas = inventoryRef.current.some((it) => it?.id === 'knife');
    if (alreadyHas) {
      setModalMsg('You already have a Knife in your inventory!');
      return;
    }
    const res = addItemToSlots(inventoryRef.current, maxSlots, 'knife', 1);
    if (!res.added) {
      setModalMsg(res.reason || 'Inventory full — make room for the Knife!');
      audioEngine.playClick(260, 0.08, 0.1);
      return;
    }
    setInventory(res.nextSlots);
    setSelectedSlot(res.slotIndex);
    setModalMsg('Knife added to your inventory! Equip it to use.');
    audioEngine.playClick(640, 0.08, 0.11);
    pushCallout('Knife added — equip to use!', 1800);
  }, [maxSlots, pushCallout]);

  const openNearAction = useCallback(
    (target: NearTarget) => {
      setModalMsg(null);
      if (target === 'work') setActiveModal('work');
      else if (target === 'food_diner') {
        setVenueLabel("Joe's 24/7 Diner");
        setActiveModal('food');
      } else if (target === 'food_mart') {
        setVenueLabel('Midnight Mart');
        setActiveModal('food');
      } else if (target === 'food_truck') {
        setVenueLabel('Route 87 Cafe');
        setActiveModal('food');
      } else if (target === 'house') {
        setActiveModal('house');
      } else if (target === 'hotel') {
        setActiveModal('hotel');
      } else if (target === 'hotel3d') {
        const act = hotel3dActionRef.current;
        if (act && hotel3dRef.current) {
          hotel3dRef.current.triggerAction(act.id, {
            ownedHotel: simRef.current.ownedHotel,
            onSleep: handleSleep,
            onRoomService: (cost, label) => {
              if (cost > 0 && !handleSpendDecorCash(cost, label)) return false;
              simRef.current.hunger = Math.min(100, simRef.current.hunger + 35);
              simRef.current.energy = Math.min(100, simRef.current.energy + 15);
              commitStats();
              return true;
            },
            onAwardCash: handleAwardBonusCash,
            onPlayArcade: () => {
              setVenueLabel('Grand Hotel Arcade');
              setActiveModal('arcade');
            },
            onPlayJukebox: () => {
              audioEngine.playJukeboxChord();
              pushCallout('Grand Hotel Jukebox playing Fazbear synth track!', 2200);
            },
            onNotify: (msg) => pushCallout(msg, 2600),
          });
        }
      } else if (target === 'shop') {
        setActiveModal('shop');
      } else if (target === 'arcade_diner') {
        setVenueLabel("Joe's 24/7 Diner");
        setActiveModal('arcade');
      } else if (target === 'arcade_shop') {
        setVenueLabel('Faz-Gear Nightshift Shop');
        setActiveModal('arcade');
      } else if (target.startsWith('sega_')) {
        const gid = target.slice(5) as SegaGameId;
        const gdef = SEGA_GAME_BY_ID[gid];
        if (!gdef) return;
        const latest = loadSegaSave();
        if (!latest.unlockedGames.includes(gid)) {
          setActiveModal('codes');
        } else {
          segaZoomRef.current = { active: true, progress: 0, game: gdef, opened: false };
        }
      } else if (target === 'sleep_apt') {
        handleSleep('Guard Apartment');
      } else if (target === 'sleep_cabin') {
        handleSleep('Whispering Lake Cabin');
      } else if (target === 'sit_bot') {
        const bot = nearStaticBotRef.current;
        if (bot && sittingSysRef.current) {
          sittingSysRef.current.triggerBoop(bot.id);
          audioEngine.playClick(820, 0.09, 0.12);
          pushCallout(`${bot.name}: *nose honk!*`, 1700);
        }
      } else if (target === 'locker') {
        const s = simRef.current;
        const sys = stealthLockersRef.current;
        if (hidingLockerRef.current) {
          const cur = hidingLockerRef.current;
          const exitPos = getLockerExitPos(cur);
          hidingLockerRef.current = null;
          holdingBreathRef.current = false;
          setHoldingBreathUi(false);
          setHidingLockerUi(null);
          setSpottedAlertUi(null);
          setBangingAlertUi(null);
          s.px = exitPos.x;
          s.py = exitPos.y;
          s.pz = exitPos.z;
          rehideCooldownRef.current = 1.8;
          setRehideCooldownUi(1.8);
          sys?.setLockerDoorOpen(cur.id, true);
          audioEngine.playLocker();
          window.setTimeout(() => sys?.setLockerDoorOpen(cur.id, false), 650);
          return;
        }
        const lk = nearLockerRef.current;
        if (!lk || !sys) return;
        if (rehideCooldownRef.current > 0.05) {
          pushCallout(`Wait ${rehideCooldownRef.current.toFixed(1)}s before re-hiding!`, 1200);
          return;
        }
        const slamLoud = s.running || keysRef.current.has('shift');
        hidingLockerRef.current = lk;
        setHidingLockerUi(lk);
        justHidLockerRef.current = lk.id;
        loudSlamRef.current = slamLoud;
        recordMillenniumStat('lockersHidden', 1);
        breathLevelRef.current = 100;
        setBreathLevelUi(100);
        holdingBreathRef.current = false;
        setHoldingBreathUi(false);
        const peek = getLockerPeekPose(lk);
        s.px = peek.x;
        s.py = lk.y;
        s.pz = peek.z;
        s.yaw = peek.yaw;
        s.pitch = 0;
        s.running = false;
        setRunning(false);
        sys.setLockerDoorOpen(lk.id, false);
        if (slamLoud) {
          audioEngine.playLockerSlamLoud();
          sys.triggerLockerShake(lk.id, 0.9);
          pushCallout('LOUD SLAM! Nearby animatronics heard you hide!', 2200);
        } else {
          audioEngine.playLocker();
        }
      } else if (target === 'millennium_crate') {
        const act = millenniumActionRef.current;
        if (act && markCrateOpened(act.crate.id)) {
          const reward = act.crate.kind === 'terminal' ? 40 : act.crate.kind === 'radio' ? 30 : 25;
          simRef.current.cash = Math.round(simRef.current.cash) + reward;
          simRef.current.speedBoostLeft = Math.max(simRef.current.speedBoostLeft, 8);
          setSpeedBoostSec(Math.ceil(simRef.current.speedBoostLeft));
          commitStats();
          if (act.crate.kind === 'radio') audioEngine.playCameraMotionBeep();
          else playChestSplashSound();
          pushCallout(`${act.crate.label} Opened! +$${reward} Cash & 8s Speed Surge!`, 2400);
        }
      } else if (target === 'super3d') {
        const act = super3dActionRef.current;
        const sup = super3dRef.current;
        const s = simRef.current;
        if (!act || !sup) return;
        if (act.id === 'heli_board') {
          const hp = sup.getHeliPose();
          s.inHelicopter = true;
          s.driving = false;
          s.running = false;
          setRunning(false);
          s.px = hp.x;
          s.py = hp.y;
          s.pz = hp.z;
          s.vy = 0;
          s.fallPeakY = hp.y;
          s.pendingLandDrop = 0;
          s.yaw = hp.yaw;
          setInHeliUi(true);
          pushCallout('Flying Helicopter! W/S Move · Jump/Up Climb · Run/Down Descend · E Land', 3400);
        } else if (act.id === 'heli_exit') {
          s.inHelicopter = false;
          s.jumpHeld = false;
          s.running = false;
          setRunning(false);
          setInHeliUi(false);
          const groundY = Math.max(
            hotel3dRef.current?.getSurfaceY(s.px, s.py, s.pz) ?? 0,
            sup.getSurfaceY(s.px, s.py, s.pz, false)
          );
          s.py = groundY;
          s.vy = 0;
          s.fallPeakY = groundY;
          s.pendingLandDrop = 0;
          sup.setHeliPose(s.px, groundY, s.pz, s.yaw, false);
          s.px += 2.6;
          pushCallout('Landed & exited Helicopter!', 1800);
        } else if (act.id === 'roof_up') {
          s.px = ROOFTOP_PORTAL_DOWN.x;
          s.py = ROOFTOP_PORTAL_DOWN.y + 0.4;
          s.pz = ROOFTOP_PORTAL_DOWN.z + 3.2;
          s.vy = 0;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          pushCallout('Welcome to the Hotel Floor 33+ Rooftop Pool & Helipad!', 2600);
        } else if (act.id === 'roof_down') {
          s.px = ROOFTOP_PORTAL_UP.x;
          s.py = ROOFTOP_PORTAL_UP.y + 0.2;
          s.pz = ROOFTOP_PORTAL_UP.z + 2.5;
          s.vy = 0;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          pushCallout('Returned to Hotel Floor 33 hallway.', 1800);
        } else if (act.id === 'vent_enter') {
          const idx = sup.getNearestVentIndex(s.px, s.pz);
          const vents = sup.getVentTeleports();
          const v = vents[idx];
          s.inVent = true;
          s.px = v.x;
          s.py = 3.25;
          s.pz = v.z;
          s.vy = 0;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          setInVentUi(true);
          playVentClankSound();
          pushCallout(`Entered 3D Vent Duct (${v.label})! Crawl to any grate & press E!`, 2600);
        } else if (act.id === 'vent_exit') {
          const idx = sup.getNearestVentIndex(s.px, s.pz);
          const vents = sup.getVentTeleports();
          const v = vents[idx];
          s.inVent = false;
          s.px = v.x;
          s.py = 0;
          s.pz = v.z;
          s.vy = 0;
          s.fallPeakY = 0;
          s.pendingLandDrop = 0;
          setInVentUi(false);
          playVentClankSound();
          pushCallout(`Dropped out at ${v.label}!`, 1800);
        } else if (act.id === 'stage_show') {
          if (sup.startStageShow()) {
            patchSuperWorld3DState({ showsWatched: super3dStateRef.current.showsWatched + 1 });
            pushCallout("SHOWTIME! Freddy's 3D Band Concert started (+$20 after encore)!", 2800);
          } else {
            pushCallout('Band is already rocking the stage!', 1500);
          }
        } else if (act.id === 'ferris_board') {
          s.onFerris = true;
          setOnFerrisUi(true);
          pushCallout('Riding Whispering Lake Ferris Wheel! Press Jump or E to get off.', 2600);
        } else if (act.id === 'ferris_exit') {
          s.onFerris = false;
          setOnFerrisUi(false);
          s.px = 112;
          s.py = 0.2;
          s.pz = 83.2;
          pushCallout('Stepped off Ferris Wheel!', 1600);
        } else if (act.id === 'jail_breakout') {
          s.px = BREAKOUT_EXIT_POS.x;
          s.py = 0;
          s.pz = BREAKOUT_EXIT_POS.z;
          playVentClankSound();
          pushCallout('Escaped through the 3D Jail Breakout Vent!', 2200);
        } else if (act.id === 'arrest_rogue') {
          if (sup.arrestRogueBot(s.px, s.pz)) {
            s.cash = Math.round(s.cash) + 25;
            commitStats();
            patchSuperWorld3DState({ bounties: super3dStateRef.current.bounties + 1 });
            pushCallout('Cuffed Rogue Suspect! +$25 Bounty Bonus!', 2400);
          }
        } else if (act.id === 'firework_pad') {
          sup.launchFirework();
          pushCallout('3D Firework launched into the night sky!', 1800);
        } else if (act.id === 'food_truck_taco') {
          if (s.cash < 10) {
            pushCallout('Need $10 for a Super Taco!', 1800);
          } else {
            s.cash -= 10;
            s.hunger = Math.min(100, s.hunger + 35);
            s.speedBoostLeft = 18;
            setSpeedBoostSec(18);
            commitStats();
            audioEngine.playClick(760, 0.1, 0.12);
            pushCallout('Ate Super Taco! +35 Hunger & 18s Speed Boost!', 2200);
          }
        }
      } else if (target === 'megaSky') {
        const act = megaSkyActionRef.current;
        const msky = megaSkyRef.current;
        const s = simRef.current;
        if (!act || !msky) return;
        if (act.id === 'zip_down' || act.id === 'zip_up') {
          if (msky.startZipline(act.id === 'zip_down')) {
            s.onZipline = true;
            s.parachuteOpen = false;
            setOnZiplineUi(true);
            setParachuteUi(false);
            s.fallPeakY = s.py;
            s.pendingLandDrop = 0;
            pushCallout(
              act.id === 'zip_down'
                ? 'Riding Sky Zipline down to Central Plaza!'
                : 'Riding Sky Zipline up to the Hotel Roof!',
              2400
            );
          }
        } else if (act.id === 'zip_exit') {
          const drop = msky.cancelZipline();
          s.onZipline = false;
          setOnZiplineUi(false);
          s.px = drop.x;
          s.py = drop.y;
          s.pz = drop.z;
          s.vy = -1;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          if (s.py > 4) {
            s.parachuteOpen = true;
            setParachuteUi(true);
            playParachuteOpenSound();
            pushCallout('Parachute deployed off Zipline!', 1800);
          }
        } else if (act.id === 'coaster_board') {
          s.onCoaster = true;
          s.parachuteOpen = false;
          setOnCoasterUi(true);
          setParachuteUi(false);
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          pushCallout('Riding the 3D Roller Coaster! Press Jump or E to exit.', 2600);
        } else if (act.id === 'coaster_exit') {
          s.onCoaster = false;
          setOnCoasterUi(false);
          s.px = 116;
          s.py = 0.6;
          s.pz = 122.0;
          s.fallPeakY = 0.6;
          s.pendingLandDrop = 0;
          pushCallout('Stepped off the 3D Roller Coaster!', 1600);
        } else if (act.id === 'boat_board') {
          const bp = msky.getBoatPose();
          s.inBoat = true;
          s.boatSpeed = 0;
          s.driving = false;
          s.running = false;
          s.parachuteOpen = false;
          setRunning(false);
          setDriving(false);
          setParachuteUi(false);
          setInBoatUi(true);
          s.px = bp.x;
          s.py = bp.y;
          s.pz = bp.z;
          s.yaw = bp.yaw;
          s.vy = 0;
          s.fallPeakY = bp.y;
          s.pendingLandDrop = 0;
          pushCallout('Driving Lake Jet Boat! Grab glowing chests for +$45 each!', 2800);
        } else if (act.id === 'boat_exit') {
          s.inBoat = false;
          s.boatSpeed = 0;
          setInBoatUi(false);
          s.px = -174;
          s.py = 0.25;
          s.pz = 152.5;
          s.vy = 0;
          s.fallPeakY = 0.25;
          s.pendingLandDrop = 0;
          msky.setBoatPose(-174, 158, 0, false);
          pushCallout('Docked Jet Boat at Whispering Lake!', 1600);
        } else if (act.id === 'bank_drill') {
          pushCallout(msky.startBankDrill(), 2600);
        } else if (act.id === 'bank_loot') {
          pushCallout(msky.grabBankLoot(), 3000);
        }
      } else if (target === 'car') {
        toggleDrive();
      } else if (target.startsWith('tape_')) {
        const tid = target.slice(5);
        const tape = LORE_TAPES.find((t) => t.id === tid);
        if (tape) {
          const res = collectLoreTape(tid);
          if (res.isNew) {
            simRef.current.cash = Math.round(simRef.current.cash) + 25;
            commitStats();
            audioEngine.playClick(920, 0.14, 0.14);
            pushCallout(
              res.allCollected
                ? `Found "${tape.title}"! ALL 6 TAPES! Secret Backroom UNLOCKED! (+$25)`
                : `Tape Found: ${tape.title} (+$25)`,
              3800
            );
          }
        }
      } else if (target === 'secret_chest') {
        if (!isSecretBackroomOpen(progRef.current)) {
          pushCallout('Secret Backroom locked! Collect all 6 tapes or enter code 4040.', 2800);
          setActiveModal('codes');
        } else if (claimSecretBackroomChest()) {
          simRef.current.cash = Math.round(simRef.current.cash) + 250;
          commitStats();
          audioEngine.playClick(1040, 0.2, 0.16);
          pushCallout('Secret Backroom Prize Claimed! +$250 Cash & Trophy Badge!', 3600);
        }
      }
    },
    [commitStats, handleSleep, pushCallout, toggleDrive]
  );

  const handleAwardBonusCash = useCallback(
    (amount: number, reason: string) => {
      if (amount <= 0) return;
      simRef.current.cash = Math.round(simRef.current.cash) + amount;
      commitStats();
      pushCallout(`${reason}: +$${amount} Cash!`, 2600);
    },
    [commitStats, pushCallout]
  );

  const handleSpendDecorCash = useCallback(
    (amount: number, label: string): boolean => {
      if (Math.round(simRef.current.cash) < amount) {
        pushCallout(`Need $${amount} for ${label}.`, 2000);
        return false;
      }
      simRef.current.cash = Math.round(simRef.current.cash) - amount;
      commitStats();
      audioEngine.playClick(780, 0.1, 0.12);
      return true;
    },
    [commitStats, pushCallout]
  );

  const handleCloseModal = useCallback(() => setActiveModal('none'), []);
  const handleCloseSega = useCallback(() => {
    segaZoomRef.current = { active: false, progress: 0, game: null, opened: false };
    setActiveSegaGame(null);
    setActiveModal('none');
  }, []);

  const handleArcadeCash = useCallback(
    (amount: number, score: number) => {
      incrementDailyQuest('play_arcade', 1);
      if (amount <= 0) return;
      const mult = townEventRef.current?.id === 'double_pay' ? 2 : 1;
      const total = amount * mult;
      simRef.current.cash = Math.round(simRef.current.cash) + total;
      commitStats();
      pushCallout(
        mult > 1
          ? `2x EVENT! Pizza Rush (${score} pts): +$${total} Cash!`
          : `Pizza Rush (${score} pts): +$${total} Cash!`,
        2400
      );
    },
    [commitStats, pushCallout]
  );

  const handleTriggerTownEvent = useCallback(
    (eventId: TownEventId) => {
      const def = TOWN_EVENTS.find((e) => e.id === eventId);
      if (!def) return;
      const next = { id: eventId, timeLeft: def.durationSec };
      townEventRef.current = next;
      setActiveTownEvent(next);
      incrementDailyQuest('grab_event', 1);
      if (eventId === 'meteor_drop') {
        megaLayerRef.current?.spawnMeteorOrbs();
      } else {
        megaLayerRef.current?.clearMeteorOrbs();
      }
      audioEngine.playClick(880, 0.16, 0.14);
      pushCallout(`LIVE EVENT: ${def.name}! ${def.desc}`, 4200);
    },
    [pushCallout]
  );

  const handleFastTravel = useCallback(
    (x: number, z: number, yaw: number, label: string) => {
      const s = simRef.current;
      s.px = x;
      s.pz = z;
      s.py = 0;
      s.vy = 0;
      s.yaw = yaw;
      if (s.driving) {
        s.carX = x;
        s.carZ = z;
        s.carYaw = yaw;
        s.carSpeed = 0;
      }
      audioEngine.playClick(740, 0.1, 0.12);
      pushCallout(`Fast-traveled to ${label}!`, 1800);
    },
    [pushCallout]
  );

  const handleStartDelivery = useCallback(() => {
    const sp = DELIVERY_SPOTS[Math.floor(Math.random() * DELIVERY_SPOTS.length)];
    const next = { name: sp.name, x: sp.x, z: sp.z, timeLeft: 55 };
    deliveryRef.current = next;
    setDeliveryUi(next);
    audioEngine.playClick(660, 0.12, 0.12);
    pushCallout(`Hot Pizza Delivery to ${sp.name}! Follow the orange beam!`, 3600);
  }, [pushCallout]);

  const handleStartRace = useCallback(() => {
    const next = { cpIdx: 0, startedAt: Date.now(), elapsedSec: 0 };
    raceRef.current = next;
    setRaceUi(next);
    audioEngine.playClick(880, 0.14, 0.14);
    pushCallout('Street Race Time Trial STARTED! Hit all 8 glowing cyan rings!', 3400);
  }, [pushCallout]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const del = deliveryRef.current;
      if (del) {
        const left = del.timeLeft - 1;
        if (left <= 0) {
          deliveryRef.current = null;
          setDeliveryUi(null);
          pushCallout('Pizza Delivery expired! Try again from Phone.', 2200);
        } else {
          const next = { ...del, timeLeft: left };
          deliveryRef.current = next;
          setDeliveryUi(next);
        }
      }
      const rc = raceRef.current;
      if (rc) {
        const next = { ...rc, elapsedSec: Math.round((Date.now() - rc.startedAt) / 100) / 10 };
        raceRef.current = next;
        setRaceUi(next);
      }
      bankInterestClockRef.current += 1;
      if (bankInterestClockRef.current >= 30) {
        bankInterestClockRef.current = 0;
        const interest = applyBankInterest();
        if (interest > 0) {
          pushCallout(`Midnight ATM Interest Earned: +$${interest}!`, 2400);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pushCallout]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const cur = townEventRef.current;
      if (!cur) return;
      const left = cur.timeLeft - 1;
      if (left <= 0) {
        if (cur.id === 'golden_boss') {
          simRef.current.cash = Math.round(simRef.current.cash) + 75;
          commitStats();
          pushCallout('Survived Golden Freddy Boss! +$75 Bonus Cash!', 3200);
        } else {
          pushCallout('Live Town Event ended.', 1800);
        }
        megaLayerRef.current?.clearMeteorOrbs();
        townEventRef.current = null;
        setActiveTownEvent(null);
      } else {
        const next = { id: cur.id, timeLeft: left };
        townEventRef.current = next;
        setActiveTownEvent(next);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [commitStats, pushCallout]);

  useEffect(() => {
    const onHorn = (e: KeyboardEvent) => {
      if (matchesKeyBinding(e, controlsCfgRef.current.keys.horn) && simRef.current.driving && !e.repeat) {
        radioEngine.playCarHorn(getActiveCarDef(megaRef.current).horn);
      }
    };
    window.addEventListener('keydown', onHorn);
    return () => window.removeEventListener('keydown', onHorn);
  }, []);

  const handlePrimaryInteract = useCallback(() => {
    const s = simRef.current;
    if (s.sleeping) {
      standUpFromPose();
      return;
    }
    if (propsRef.current.paused || s.dead) return;
    if (hidingLockerRef.current) {
      openNearAction('locker');
      return;
    }
    if (s.driving) {
      toggleDrive();
      return;
    }
    if (nearTarget !== 'none') {
      openNearAction(nearTarget);
    }
  }, [nearTarget, openNearAction, standUpFromPose, toggleDrive]);

  const handleRetryRpDeath = useCallback(() => {
    const s = simRef.current;
    s.px = FREEDOM_SPAWN.x;
    s.pz = FREEDOM_SPAWN.z;
    s.py = 0;
    s.vy = 0;
    s.fallPeakY = 0;
    s.pendingLandDrop = 0;
    s.inHelicopter = false;
    s.inVent = false;
    s.onFerris = false;
    s.onZipline = false;
    s.onCoaster = false;
    s.inBoat = false;
    s.boatSpeed = 0;
    s.parachuteOpen = false;
    s.jumpHeld = false;
    s.yaw = FREEDOM_SPAWN.yaw;
    s.dead = false;
    s.maskOn = false;
    setInHeliUi(false);
    setInVentUi(false);
    setOnFerrisUi(false);
    setOnZiplineUi(false);
    setOnCoasterUi(false);
    setInBoatUi(false);
    setParachuteUi(false);
    setInAirHighUi(false);
    setMaskOn(false);
    hidingLockerRef.current = null;
    setHidingLockerUi(null);
    holdingBreathRef.current = false;
    setHoldingBreathUi(false);
    setSpottedAlertUi(null);
    setBangingAlertUi(null);
    setRpKilledBy(null);
    pushCallout('Respawned safely in town!', 2000);
  }, [pushCallout]);

  const handleUseSlot = useCallback(
    (slotIdx: number) => {
      const s = simRef.current;
      if (propsRef.current.paused || s.sleeping || s.dead) return;
      const item = inventoryRef.current[slotIdx];
      if (!item) return;

      if (item.id === 'car_key') {
        if (s.driving || Math.hypot(s.px - s.carX, s.pz - s.carZ) < 4.2) {
          toggleDrive();
        } else {
          const dist = Math.round(Math.hypot(s.px - s.carX, s.pz - s.carZ));
          pushCallout(`Car is ${dist}m away — walk closer to use Key!`, 1600);
        }
        return;
      }

      if (item.id === 'walkie') {
        const dCar = Math.round(Math.hypot(s.px - s.carX, s.pz - s.carZ));
        const dHotel = Math.round(Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z));
        const dHouse = Math.round(Math.hypot(s.px - HOUSE_SPOT.x, s.pz - HOUSE_SPOT.z));
        audioEngine.playClick(540, 0.06, 0.09);
        pushCallout(`Car ${dCar}m · Hotel ${dHotel}m · House ${dHouse}m`, 2200);
        return;
      }

      if (item.id === 'pizza_slice' || item.id === 'donut') {
        const gain = item.id === 'pizza_slice' ? 35 : 22;
        s.hunger = Math.min(100, s.hunger + gain);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(660, 0.08, 0.12);
        pushCallout(`${item.name}: +${gain}% Hunger!`, 1600);
        return;
      }

      if (item.id === 'coffee_cup' || item.id === 'energy_soda') {
        const gain = item.id === 'coffee_cup' ? 40 : 35;
        s.energy = Math.min(100, s.energy + gain);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(700, 0.08, 0.12);
        pushCallout(`${item.name}: +${gain}% Energy!`, 1600);
        return;
      }

      if (item.id === 'first_aid') {
        s.hunger = Math.min(100, s.hunger + 35);
        s.energy = Math.min(100, s.energy + 30);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(760, 0.1, 0.12);
        pushCallout('Food Box: +35% Hunger & +30% Energy!', 1700);
        return;
      }

      if (item.id === 'knife') {
        audioEngine.playClick(420, 0.06, 0.09);
        pushCallout('Knife equipped — required for animatronic kills.', 1800);
      }
    },
    [commitStats, pushCallout, toggleDrive]
  );

  const handleDropSlot = useCallback(
    (slotIdx: number) => {
      const item = inventoryRef.current[slotIdx];
      if (!item || !item.consumable) return;
      setInventory((prev) => prev.map((it, i) => (i === slotIdx ? null : it)));
      pushCallout(`Dropped ${item.name}`, 1200);
    },
    [pushCallout]
  );

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
    };
    const clearKeys = () => {
      keysRef.current.clear();
      simRef.current.jumpHeld = false;
      setRunning(false);
    };
    const down = (e: KeyboardEvent) => {
      if (remapOpen || isEditableTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (activeModal === 'arcade' || activeModal === 'codes' || activeModal === 'sega') {
        if (k === 'escape' && activeModal !== 'sega') setActiveModal('none');
        return;
      }
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
      }
      keysRef.current.add(k);
      if (k === 'p') {
        if (propsRef.current.onPause) propsRef.current.onPause();
        return;
      }
      if (propsRef.current.paused) return;
      const slotHit = keyEventToSlotIndex(e, maxSlots);
      if (slotHit !== null) {
        setSelectedSlot(slotHit);
        return;
      }
      const cfgKeys = controlsCfgRef.current.keys;
      if (k === 'g') {
        handleUseSlot(selectedSlot);
        return;
      }
      if (matchesKeyBinding(e, cfgKeys.action)) {
        rpFlashTriggerRef.current?.();
        return;
      }
      if (matchesKeyBinding(e, cfgKeys.mask)) {
        setMaskOn((v) => !v);
        return;
      }
      if (matchesKeyBinding(e, cfgKeys.sit) && !e.repeat) {
        startPose('sit');
        return;
      }
      if (matchesKeyBinding(e, cfgKeys.sleep) && !e.repeat) {
        startPose('sleep');
        return;
      }
      if ((k === 'b' || k === 'shift') && hidingLockerRef.current) {
        holdingBreathRef.current = true;
        setHoldingBreathUi(true);
        return;
      }
      if (matchesKeyBinding(e, cfgKeys.sprint)) setRunning(true);
      if (matchesKeyBinding(e, cfgKeys.jump) || k === 'j') {
        e.preventDefault();
        simRef.current.jumpHeld = true;
        handleJump();
      }
      if (matchesKeyBinding(e, cfgKeys.interact)) {
        handlePrimaryInteract();
      }
      if (k === 'escape') {
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (simRef.current.bodyPose !== 'none') {
          standUpFromPose();
        } else if (simRef.current.driving) {
          toggleDrive();
        } else {
          simRef.current.ended = true;
          propsRef.current.onExit();
        }
        return;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === 'b' || k === 'shift') {
        holdingBreathRef.current = false;
        setHoldingBreathUi(false);
      }
      if (matchesKeyBinding(e, controlsCfgRef.current.keys.sprint)) setRunning(false);
      if (matchesKeyBinding(e, controlsCfgRef.current.keys.jump) || k === 'j') {
        simRef.current.jumpHeld = false;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.paused || remapOpen) return;
      if (Math.abs(e.deltaY) < 4) return;
      setSelectedSlot((cur) => (e.deltaY > 0 ? (cur + 1) % maxSlots : (cur - 1 + maxSlots) % maxSlots));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      window.removeEventListener('wheel', onWheel);
    };
  }, [activeModal, handleJump, handlePrimaryInteract, handleUseSlot, maxSlots, remapOpen, selectedSlot, standUpFromPose, startPose, toggleDrive]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060914);
    scene.fog = new THREE.FogExp2(0x060914, 0.0036);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      75,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.1,
      1400
    );

    const world = buildFreedomWorld(maxAniso, isSoftwareGl);
    scene.add(world.group);

    const enhancements = createWorldEnhancements(scene);
    const realismEngine = createRealismEngine3D(scene, {
      outdoor: true,
      isSoftwareGl,
      maxAniso,
    });
    const megaLayer = createMegaWorldLayer(scene, world.carGroup);
    megaLayerRef.current = megaLayer;
    const ultimateLayer = createUltimateWorldLayer(scene);
    const hotel3d = createHotelWorld3D(scene);
    hotel3dRef.current = hotel3d;
    const super3d = createSuperWorld3D(scene);
    super3dRef.current = super3d;
    const megaSky = createMegaSkyExpansion3D(scene, world.group, maxAniso);
    megaSkyRef.current = megaSky;
    const sittingBedSys = createSittingBedSystem(scene, isSoftwareGl, 'nightguard');
    sittingSysRef.current = sittingBedSys;

    const stealthLockers = createStealthLockers3D(scene, maxAniso);
    stealthLockersRef.current = stealthLockers;

    const millenniumWorld = createMillenniumWorld3D(scene, maxAniso);
    millenniumWorldRef.current = millenniumWorld;

    const headlampConeGeo = new THREE.ConeGeometry(1.7, 9.2, 18, 1, true);
    headlampConeGeo.translate(0, -4.6, 0);
    headlampConeGeo.rotateX(Math.PI / 2);
    const headlampConeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.042,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const headlampConeMesh = new THREE.Mesh(headlampConeGeo, headlampConeMat);
    headlampConeMesh.frustumCulled = false;
    headlampConeMesh.visible = false;
    scene.add(headlampConeMesh);

    const rpAnimatronics = createRpAnimatronicSystem(scene, maxAniso);
    rpFlashTriggerRef.current = () => {
      const s = simRef.current;
      if (s.dead || s.sleeping) return;
      audioEngine.playFlashStun();
      const stunned = rpAnimatronics.flashStun(s.px, s.pz, s.yaw);
      if (stunned) {
        recordMillenniumStat('botsFlashed', 1);
        propsRef.current.pushCallout(`Stunned ${stunned} for 5s!`, 1600);
      } else {
        propsRef.current.pushCallout('Flashlight flashed!', 1000);
      }
    };

    let appliedQuality: GraphicsQuality = propsRef.current.graphicsQuality;
    applyGraphicsQuality({
      renderer,
      scene,
      camera,
      mount,
      quality: appliedQuality,
      isSoftwareGl,
      envTex,
      baseFar: 860,
    });

    if (!isSoftwareGl && appliedQuality !== 'low') {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let spriteClock = 0;
    let walkStepCd = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.055, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      spriteClock += dt;

      const s = simRef.current;
      const p = propsRef.current;
      if (s.ended) return;

      if (p.graphicsQuality !== appliedQuality) {
        appliedQuality = p.graphicsQuality;
        applyGraphicsQuality({
          renderer,
          scene,
          camera,
          mount,
          quality: appliedQuality,
          isSoftwareGl,
          envTex,
          baseFar: 860,
        });
      }

      if (p.paused || s.dead) {
        rpAnimatronics.update(dt, s.px, s.pz, s.workingRp, s.maskOn, true, camera, spriteClock, world.colliders);
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = window.requestAnimationFrame(tick);
        return;
      }

      const keys = keysRef.current;
      const keyMap = controlsCfgRef.current.keys;
      const hasBound = (bound: string) => {
        const b = bound.toLowerCase();
        if (b === ' ' && keys.has(' ')) return true;
        return keys.has(b);
      };
      let jx = joyVecRef.current.x;
      let jy = joyVecRef.current.y;
      if (hasBound(keyMap.forward) || keys.has('arrowup')) jy -= 1;
      if (hasBound(keyMap.backward) || keys.has('arrowdown')) jy += 1;
      if (hasBound(keyMap.left) || keys.has('arrowleft')) jx -= 1;
      if (hasBound(keyMap.right) || keys.has('arrowright')) jx += 1;
      const sens = p.lookSensitivity || 1;
      if (keys.has('q')) {
        if (s.driving || s.bodyPose !== 'none') s.camOrbitOffset += dt * 2.1 * sens;
        else s.yaw += dt * 2.4 * sens;
      }
      if (keys.has('r')) {
        if (s.driving || s.bodyPose !== 'none') s.camOrbitOffset -= dt * 2.1 * sens;
        else s.yaw -= dt * 2.4 * sens;
      }

      // If sleeping, regenerate energy smoothly! Moving slightly when seated stands up naturally.
      if (s.bodyPose === 'sleep' || s.sleeping) {
        s.energy = Math.min(100, s.energy + dt * 18);
      } else if ((s.bodyPose === 'sit' || s.bodyPose === 'sit_bed') && Math.hypot(jx, jy) > 0.42) {
        s.bodyPose = 'none';
        if (s.poseIsBed) {
          s.px = s.poseX;
          s.pz = s.poseZ - 1.55;
          s.py = Math.max(0, s.poseY - 0.72);
          s.poseIsBed = false;
        }
        setBodyPoseUi('none');
        setPoseBedLabel(null);
      }

      s.hunger = Math.max(0, s.hunger - dt * 0.22);
      s.energy = Math.max(0, s.energy - dt * (s.running ? 0.45 : s.driving ? 0.08 : 0.14));

      // Passive Hotel Owner rent payout & Work RP shift paycheck
      if (s.ownedHotel) {
        s.hotelPayClock += dt;
        if (s.hotelPayClock >= 25) {
          s.hotelPayClock = 0;
          s.cash += 25;
          p.pushCallout('Grand Hotel Rent Collected: +$25!', 1800);
        }
      }
      if (s.workingRp && isInsidePizzeria(s.px, s.pz)) {
        s.rpPayClock += dt;
        if (s.rpPayClock >= 12) {
          s.rpPayClock = 0;
          const mult = townEventRef.current?.id === 'double_pay' ? 2 : 1;
          const pay = 15 * mult;
          s.cash += pay;
          audioEngine.playClick(760, 0.06, 0.1);
          p.pushCallout(mult > 1 ? `2x EVENT! RP Paycheck: +$${pay}!` : `RP Security Paycheck: +$${pay}!`, 1600);
        }
      }

      if (s.speedBoostLeft > 0) {
        s.speedBoostLeft = Math.max(0, s.speedBoostLeft - dt);
      }

      if (s.inHelicopter) {
        const climb =
          (s.jumpHeld || hasBound(keyMap.jump) || keys.has('j') ? 1 : 0) -
          (s.running || hasBound(keyMap.sprint) ? 1 : 0);
        const hSpeed = 28;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        s.px = Math.max(
          FREEDOM_BOUNDS.minX + 6,
          Math.min(FREEDOM_BOUNDS.maxX - 6, s.px + (-sinY * -jy + cosY * jx) * hSpeed * dt)
        );
        s.pz = Math.max(
          FREEDOM_BOUNDS.minZ + 6,
          Math.min(FREEDOM_BOUNDS.maxZ - 6, s.pz + (-cosY * -jy - sinY * jx) * hSpeed * dt)
        );
        const groundH = super3d.getSurfaceY(s.px, s.py, s.pz, false);
        s.py = Math.min(260, Math.max(groundH, s.py + climb * 18 * dt));
        s.vy = 0;
        s.fallPeakY = s.py;
        s.pendingLandDrop = 0;
        super3d.setHeliPose(s.px, s.py, s.pz, s.yaw, true);
        const orbitYaw = s.yaw + s.camOrbitOffset;
        const pitchCam = Math.max(-1.1, Math.min(0.85, s.pitch));
        const distH = 9.5;
        _chaseGoal.set(
          s.px + Math.sin(orbitYaw) * Math.cos(pitchCam * 0.45) * distH,
          Math.max(groundH + 1.2, s.py + 3.4 - Math.sin(pitchCam) * 6.5),
          s.pz + Math.cos(orbitYaw) * Math.cos(pitchCam * 0.45) * distH
        );
        s.camX = THREE.MathUtils.damp(s.camX, _chaseGoal.x, 8, dt);
        s.camY = THREE.MathUtils.damp(s.camY, _chaseGoal.y, 8, dt);
        s.camZ = THREE.MathUtils.damp(s.camZ, _chaseGoal.z, 8, dt);
        camera.position.set(s.camX, s.camY, s.camZ);
        _chaseLook.set(
          s.px - Math.sin(s.yaw) * 4,
          s.py + 1.0 + Math.sin(pitchCam) * 6.5,
          s.pz - Math.cos(s.yaw) * 4
        );
        camera.lookAt(_chaseLook);
        camera.fov = THREE.MathUtils.damp(camera.fov, 82, 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.onZipline) {
        const zEyeY = s.py + 0.2;
        camera.position.set(s.px, zEyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 14,
          zEyeY + Math.sin(s.pitch) * 14,
          s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 14
        );
        camera.fov = THREE.MathUtils.damp(camera.fov, 88, 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.onCoaster) {
        const cEyeY = s.py + 0.9;
        camera.position.set(s.px, cEyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 16,
          cEyeY + Math.sin(s.pitch) * 16,
          s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 16
        );
        camera.fov = THREE.MathUtils.damp(camera.fov, 88, 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.inBoat) {
        const throttleB = Math.max(-1, Math.min(1, -jy));
        const steerB = Math.max(-1, Math.min(1, jx));
        if (throttleB > 0.05) {
          s.boatSpeed += throttleB * 18.0 * dt;
        } else if (throttleB < -0.05) {
          s.boatSpeed += throttleB * 11.0 * dt;
        } else {
          s.boatSpeed *= Math.max(0, 1 - dt * 2.2);
          if (Math.abs(s.boatSpeed) < 0.06) s.boatSpeed = 0;
        }
        s.boatSpeed = Math.max(-8, Math.min(20, s.boatSpeed));
        if (Math.abs(s.boatSpeed) > 0.25) {
          const turnDir = s.boatSpeed >= 0 ? 1 : -1;
          s.yaw -= steerB * turnDir * 1.9 * dt;
        }
        s.px = Math.max(
          LAKE_BOUNDS.minX + 1.5,
          Math.min(LAKE_BOUNDS.maxX - 1.5, s.px - Math.sin(s.yaw) * s.boatSpeed * dt)
        );
        s.pz = Math.max(
          LAKE_BOUNDS.minZ + 1.5,
          Math.min(LAKE_BOUNDS.maxZ - 1.5, s.pz - Math.cos(s.yaw) * s.boatSpeed * dt)
        );
        s.py = 0.28 + Math.sin(spriteClock * 2.8) * 0.08;
        s.vy = 0;
        s.fallPeakY = s.py;
        s.pendingLandDrop = 0;
        megaSky.setBoatPose(s.px, s.pz, s.yaw, true);
        const orbitYaw = s.yaw + s.camOrbitOffset;
        const pitchCam = Math.max(-0.85, Math.min(0.65, s.pitch));
        const distB = 7.4;
        _chaseGoal.set(
          s.px + Math.sin(orbitYaw) * Math.cos(pitchCam * 0.4) * distB,
          Math.max(1.4, s.py + 2.8 - Math.sin(pitchCam) * 4.5),
          s.pz + Math.cos(orbitYaw) * Math.cos(pitchCam * 0.4) * distB
        );
        s.camX = THREE.MathUtils.damp(s.camX, _chaseGoal.x, 8, dt);
        s.camY = THREE.MathUtils.damp(s.camY, _chaseGoal.y, 8, dt);
        s.camZ = THREE.MathUtils.damp(s.camZ, _chaseGoal.z, 8, dt);
        camera.position.set(s.camX, s.camY, s.camZ);
        _chaseLook.set(
          s.px - Math.sin(s.yaw) * 4,
          s.py + 0.8 + Math.sin(pitchCam) * 4.5,
          s.pz - Math.cos(s.yaw) * 4
        );
        camera.lookAt(_chaseLook);
        camera.fov = THREE.MathUtils.damp(camera.fov, 76 + Math.abs(s.boatSpeed) * 0.45, 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.onFerris) {
        const fEyeY = s.py + 1.2;
        camera.position.set(s.px, fEyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 12,
          fEyeY + Math.sin(s.pitch) * 12,
          s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 12
        );
        camera.fov = THREE.MathUtils.damp(camera.fov, 80, 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.driving) {
        const carDef = getActiveCarDef(megaRef.current);
        let throttle = -jy;
        if (s.gasHeld) throttle += 1;
        if (s.brakeHeld) throttle -= 1;
        throttle = Math.max(-1, Math.min(1, throttle));

        const steerInput = Math.max(-1, Math.min(1, jx));
        if (throttle > 0.05) {
          s.carSpeed += throttle * 20.0 * carDef.speedMult * dt;
        } else if (throttle < -0.05) {
          s.carSpeed += throttle * (s.carSpeed > 0.6 ? 30.0 : 11.5) * dt;
        } else {
          s.carSpeed *= Math.max(0, 1 - dt * 2.6);
          if (Math.abs(s.carSpeed) < 0.06) s.carSpeed = 0;
        }
        s.carSpeed = Math.max(-11, Math.min(26 * carDef.speedMult, s.carSpeed));

        if (Math.abs(s.carSpeed) > 0.35) {
          const dirSign = s.carSpeed >= 0 ? 1 : -1;
          const turnRate = 2.05 * Math.min(1, Math.abs(s.carSpeed) / 6.5);
          s.carYaw -= steerInput * turnRate * dirSign * dt;
          driveQuestDistRef.current += Math.abs(s.carSpeed) * dt;
          if (driveQuestDistRef.current >= 20) {
            incrementDailyQuest('drive_250', Math.round(driveQuestDistRef.current));
            driveQuestDistRef.current = 0;
          }
        }

        const stepX = -Math.sin(s.carYaw) * s.carSpeed * dt;
        const stepZ = -Math.cos(s.carYaw) * s.carSpeed * dt;
        const resolvedCar = resolveCircleCollisions(s.carX + stepX, s.carZ + stepZ, CAR_RADIUS, world.colliders);
        if (
          Math.abs(resolvedCar.x - (s.carX + stepX)) > 0.03 ||
          Math.abs(resolvedCar.z - (s.carZ + stepZ)) > 0.03
        ) {
          s.carSpeed *= 0.45;
        }
        s.carX = resolvedCar.x;
        s.carZ = resolvedCar.z;
        s.px = s.carX;
        s.pz = s.carZ;

        const braking = s.brakeHeld || throttle < -0.05;
        const accelPitch = THREE.MathUtils.clamp((throttle - (braking ? 0.5 : 0)) * 0.028, -0.035, 0.035);
        const bodyRoll = THREE.MathUtils.clamp(steerInput * (s.carSpeed / 18) * 0.05, -0.06, 0.06);
        world.carGroup.position.set(
          s.carX,
          Math.min(0.03, Math.abs(s.carSpeed) * 0.0012) * Math.sin(spriteClock * 26),
          s.carZ
        );
        world.carGroup.rotation.y = s.carYaw;
        world.carGroup.rotation.x = THREE.MathUtils.damp(world.carGroup.rotation.x, accelPitch, 10, dt);
        world.carGroup.rotation.z = THREE.MathUtils.damp(world.carGroup.rotation.z, bodyRoll, 10, dt);
        for (let w = 0; w < world.carWheels.length; w++) {
          world.carWheels[w].rotation.x -= (s.carSpeed * dt) / 0.38;
        }
        world.tailLightMat.color.setHex(braking ? 0xff2222 : 0x991b1b);
        world.headlightLeft.intensity = 56;
        world.headlightRight.intensity = 56;

        const chaseYaw = s.carYaw + s.camOrbitOffset;
        _chaseGoal.set(
          s.carX + Math.sin(chaseYaw) * 6.6,
          Math.max(1.3, 2.95 - s.pitch * 2.2),
          s.carZ + Math.cos(chaseYaw) * 6.6
        );
        s.camX = THREE.MathUtils.damp(s.camX, _chaseGoal.x, 8.5, dt);
        s.camY = THREE.MathUtils.damp(s.camY, _chaseGoal.y, 8.5, dt);
        s.camZ = THREE.MathUtils.damp(s.camZ, _chaseGoal.z, 8.5, dt);
        camera.position.set(s.camX, s.camY, s.camZ);

        _chaseLook.set(s.carX - Math.sin(s.carYaw) * 3.5, 1.2, s.carZ - Math.cos(s.carYaw) * 3.5);
        camera.lookAt(_chaseLook);
        camera.fov = THREE.MathUtils.damp(camera.fov, 75 + Math.min(12, Math.abs(s.carSpeed) * 0.45), 6, dt);
        camera.updateProjectionMatrix();
      } else if (s.bodyPose !== 'none') {
        // 3rd-person camera framing the player sitting on the bed / floor or sleeping with 3D Zzz sprites
        s.px = s.poseX;
        s.pz = s.poseZ;
        s.py = Math.max(0, s.poseY - 0.7);
        const orbitYaw = s.poseYaw + s.camOrbitOffset + Math.PI * 0.22;
        const distCam = s.bodyPose === 'sleep' ? 3.25 : 2.95;
        _chaseGoal.set(
          s.poseX + Math.sin(orbitYaw) * distCam,
          s.poseY + 1.15 - s.pitch * 1.4,
          s.poseZ + Math.cos(orbitYaw) * distCam
        );
        s.camX = THREE.MathUtils.damp(s.camX, _chaseGoal.x, 8.5, dt);
        s.camY = THREE.MathUtils.damp(s.camY, _chaseGoal.y, 8.5, dt);
        s.camZ = THREE.MathUtils.damp(s.camZ, _chaseGoal.z, 8.5, dt);
        camera.position.set(s.camX, s.camY, s.camZ);
        _chaseLook.set(s.poseX + (s.sitBotEnabled ? 0.26 : 0), s.poseY + 0.35, s.poseZ - 0.2);
        camera.lookAt(_chaseLook);
        camera.fov = THREE.MathUtils.damp(camera.fov, 72, 6, dt);
        camera.updateProjectionMatrix();
        world.headlightLeft.intensity = 14;
        world.headlightRight.intensity = 14;
      } else {
        const mLen = Math.hypot(jx, jy);
        if (mLen > 1) {
          jx /= mLen;
          jy /= mLen;
        }

        const canSprint = s.running && s.energy > 3 && mLen > 0.1;
        const boardBoost = ultimateRef.current.hoverboardOn ? 1.48 : 1;
        const tacoBoost = s.speedBoostLeft > 0 ? 1.38 : 1;
        const glideBoost = s.parachuteOpen ? 1.55 : 1;
        const perkSpeedBoost =
          millenniumStateRef.current.activeSpeedPerkUntil > Date.now() ? 1.22 : 1;
        const speed = s.inVent
          ? 6.8
          : (canSprint ? SPRINT_SPEED : WALK_SPEED) *
            boardBoost *
            tacoBoost *
            glideBoost *
            perkSpeedBoost;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        const moveX = (-sinY * -jy + cosY * jx) * speed * dt;
        const moveZ = (-cosY * -jy - sinY * jx) * speed * dt;
        if (mLen > 0.15) {
          stepDistAccumRef.current += Math.hypot(moveX, moveZ);
          if (stepDistAccumRef.current >= 2.2) {
            recordMillenniumStat('steps', Math.floor(stepDistAccumRef.current / 2.2));
            stepDistAccumRef.current %= 2.2;
          }
        }

        const isUpperHotel = hotel3d.isUpperHotelZone(s.px, s.py, s.pz);
        const onRoofTerrace =
          s.py >= 145.7 &&
          s.px >= 130.0 &&
          s.px <= 195.0 &&
          s.pz >= 31.5 &&
          s.pz <= 116.5;
        if (s.inVent) {
          s.px = Math.max(-75.2, Math.min(-42.0, s.px + moveX));
          s.pz = Math.max(-77.4, Math.min(-57.2, s.pz + moveZ));
        } else if (isUpperHotel) {
          const upperRes = hotel3d.resolveUpperCollisions(
            s.px + moveX,
            s.py,
            s.pz + moveZ,
            PLAYER_RADIUS
          );
          s.px = upperRes.x;
          s.pz = upperRes.z;
        } else if (onRoofTerrace && s.py < 148.4) {
          s.px = Math.max(131.1, Math.min(193.9, s.px + moveX));
          s.pz = Math.max(32.6, Math.min(115.4, s.pz + moveZ));
        } else if (s.py >= 145.7) {
          s.px = Math.max(FREEDOM_BOUNDS.minX + PLAYER_RADIUS, Math.min(FREEDOM_BOUNDS.maxX - PLAYER_RADIUS, s.px + moveX));
          s.pz = Math.max(FREEDOM_BOUNDS.minZ + PLAYER_RADIUS, Math.min(FREEDOM_BOUNDS.maxZ - PLAYER_RADIUS, s.pz + moveZ));
        } else {
          const allColliders = [
            ...world.colliders,
            ...hotel3d.lobbyWallColliders,
            {
              minX: s.carX - 1.15,
              maxX: s.carX + 1.15,
              minZ: s.carZ - 1.15,
              maxZ: s.carZ + 1.15,
            },
          ];
          const resolved = resolveCircleCollisions(
            s.px + moveX,
            s.pz + moveZ,
            PLAYER_RADIUS,
            allColliders
          );
          if (resolved.x >= 158.0 && resolved.x <= 166.0 && resolved.z >= 70.6 && resolved.z <= 77.2) {
            const shaftRes = hotel3d.resolveUpperCollisions(
              resolved.x,
              s.py,
              resolved.z,
              PLAYER_RADIUS
            );
            s.px = shaftRes.x;
            s.pz = shaftRes.z;
          } else {
            s.px = resolved.x;
            s.pz = resolved.z;
          }
        }

        const floorY = Math.max(
          hotel3d.getSurfaceY(s.px, s.py, s.pz),
          super3d.getSurfaceY(s.px, s.py, s.pz, s.inVent)
        );
        const insideActiveCab =
          hotel3d.isInsideCab(s.px, s.py, s.pz) &&
          s.vy <= 0 &&
          Math.abs(s.py - floorY) < 2.6;
        if (insideActiveCab) {
          s.py = floorY;
          s.vy = 0;
          s.fallPeakY = floorY;
          if (s.parachuteOpen) {
            s.parachuteOpen = false;
            setParachuteUi(false);
          }
        } else if (s.py > floorY + 0.05 || s.vy > 0) {
          s.fallPeakY = Math.max(s.fallPeakY, s.py);
          s.py += s.vy * dt;
          s.vy -= GRAVITY * dt;
          if (s.parachuteOpen) {
            if (s.vy < -4.2) s.vy = -4.2;
            s.fallPeakY = s.py;
            s.pendingLandDrop = 0;
          }
          if (s.py <= floorY) {
            const dropDist = s.parachuteOpen ? 0 : s.fallPeakY - floorY;
            s.py = floorY;
            s.vy = 0;
            s.fallPeakY = floorY;
            if (s.parachuteOpen) {
              s.parachuteOpen = false;
              setParachuteUi(false);
            }
            if (dropDist >= 13.5) {
              s.pendingLandDrop = dropDist;
            } else if (dropDist >= 5.0) {
              recordMillenniumStat('fallsSurvived', 1);
            }
          }
        } else {
          s.py = floorY;
          s.vy = 0;
          s.fallPeakY = floorY;
          if (s.parachuteOpen) {
            s.parachuteOpen = false;
            setParachuteUi(false);
          }
        }
        const airNow = s.py > floorY + 0.05 || s.vy > 0;
        if (mLen > 0.12 && !airNow) {
          s.bobTime += dt * (canSprint ? 15 : 11);
          walkStepCd -= dt * (canSprint ? 1.45 : 1.0);
          if (walkStepCd <= 0 && !s.inHelicopter && !s.onZipline && !s.onCoaster && !s.inBoat) {
            walkStepCd = 0.42;
            const onRoad = Math.abs(s.px) < 9 || Math.abs(s.pz) < 9;
            const surf = s.py > 1.8 ? 'wood' : onRoad ? 'asphalt' : isInsidePizzeria(s.px, s.pz) ? 'tile' : 'grass';
            audioEngine.playPlayerStep(surf);
          }
        }

        const cabNow = hotel3d.getCabState();
        const freefallShake =
          cabNow.status === 'freefall' && hotel3d.isInsideCab(s.px, s.py, s.pz)
            ? (Math.random() - 0.5) * 0.16
            : 0;
        const bobOffset =
          mLen > 0.12 && !airNow ? Math.sin(s.bobTime) * 0.052 : 0;
        const idleBreath = !airNow && !hidingLockerRef.current ? Math.sin(spriteClock * 1.65) * 0.014 : 0;
        const baseEye = s.inVent ? 0.62 : EYE_HEIGHT;
        const eyeY = baseEye + s.py + bobOffset + idleBreath + freefallShake;
        s.camX = s.px;
        s.camY = eyeY;
        s.camZ = s.pz;
        camera.position.set(s.px + freefallShake * 0.5, eyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 10,
          eyeY + Math.sin(s.pitch) * 10,
          s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 10
        );

        camera.fov = THREE.MathUtils.damp(
          camera.fov,
          canSprint ? 84 : s.py > floorY + 0.1 ? 78 : 75,
          7,
          dt
        );
        camera.updateProjectionMatrix();

        const lensHex = millenniumStateRef.current.equippedLensColor;
        if (lensHex) {
          world.headlightLeft.color.set(lensHex);
          world.headlightRight.color.set(lensHex);
          headlampConeMat.color.set(lensHex);
        } else {
          world.headlightLeft.color.setHex(0xffffff);
          world.headlightRight.color.setHex(0xffffff);
          headlampConeMat.color.setHex(0xfff4d6);
        }
        world.headlightLeft.intensity = 14;
        world.headlightRight.intensity = 14;

        const showBeam =
          !s.driving &&
          !s.inHelicopter &&
          !hidingLockerRef.current &&
          (super3dStateRef.current.dayTimeMode === 'night' ||
            s.inVent ||
            Boolean(super3dStateRef.current.powerOutage) ||
            Boolean(lensHex));
        headlampConeMesh.visible = showBeam;
        if (showBeam) {
          headlampConeMesh.position.set(s.px, eyeY - 0.14, s.pz);
          headlampConeMesh.lookAt(
            s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 10,
            eyeY - 0.14 + Math.sin(s.pitch) * 10,
            s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 10
          );
          headlampConeMat.opacity = super3dStateRef.current.powerOutage ? 0.068 : 0.04;
        }
      }

      // Stealth locker cooldown, hold-breath gauge, & outward peek camera
      if (rehideCooldownRef.current > 0) {
        rehideCooldownRef.current = Math.max(0, rehideCooldownRef.current - dt);
        setRehideCooldownUi(rehideCooldownRef.current);
      }
      if (alertTimerRef.current > 0) {
        alertTimerRef.current = Math.max(0, alertTimerRef.current - dt);
        if (alertTimerRef.current === 0) setSpottedAlertUi(null);
      }
      if (motionTimerRef.current > 0) {
        motionTimerRef.current = Math.max(0, motionTimerRef.current - dt);
        if (motionTimerRef.current === 0) setMotionAlertUi(null);
      }

      const activeLocker = hidingLockerRef.current;
      if (s.driving || s.inHelicopter || s.sleeping || activeLocker) {
        headlampConeMesh.visible = false;
      }
      if (activeLocker) {
        const peek = getLockerPeekPose(activeLocker);
        s.px = peek.x;
        s.py = activeLocker.y;
        s.pz = peek.z;
        // Clamp gentle horizontal peek angle inside locker slats
        let yawDiff = s.yaw - peek.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        yawDiff = Math.max(-0.42, Math.min(0.42, yawDiff));
        s.yaw = peek.yaw + yawDiff;
        s.pitch = Math.max(-0.18, Math.min(0.18, s.pitch));
        camera.position.set(peek.x, peek.y, peek.z);
        camera.lookAt(
          peek.x - Math.sin(s.yaw) * Math.cos(s.pitch) * 10,
          peek.y + Math.sin(s.pitch) * 10,
          peek.z - Math.cos(s.yaw) * Math.cos(s.pitch) * 10
        );

        if (holdingBreathRef.current) {
          const stealthMult =
            millenniumStateRef.current.activeStealthPerkUntil > Date.now() ? 0.55 : 1;
          breathLevelRef.current = Math.max(0, breathLevelRef.current - dt * 19 * stealthMult);
          setBreathLevelUi(breathLevelRef.current);
          breathStatAccumRef.current += dt;
          if (breathStatAccumRef.current >= 1) {
            const whole = Math.floor(breathStatAccumRef.current);
            breathStatAccumRef.current -= whole;
            recordMillenniumStat('breathSeconds', whole);
          }
          if (breathLevelRef.current <= 0.5) {
            holdingBreathRef.current = false;
            setHoldingBreathUi(false);
            gaspedRef.current = true;
            audioEngine.playBreathGasp();
            setSpottedAlertUi('YOU GASPED LOUDLY! Nearby animatronics heard you!');
            alertTimerRef.current = 3.2;
          }
        } else if (breathLevelRef.current < 100) {
          breathLevelRef.current = Math.min(100, breathLevelRef.current + dt * 26);
          setBreathLevelUi(breathLevelRef.current);
        }
      }

      stealthLockers.update(dt, spriteClock);

      const mState = millenniumStateRef.current;
      const millRes = millenniumWorld.update({
        dt,
        time: spriteClock,
        px: s.px,
        py: s.py,
        pz: s.pz,
        collectedTokenIds: mState.collectedTokenIds,
        openedCrateIds: mState.openedCrateIds,
      });
      if (millRes.newlyCollectedToken && markTokenCollected(millRes.newlyCollectedToken.id)) {
        const tk = millRes.newlyCollectedToken;
        s.cash = Math.round(s.cash) + tk.rewardCash;
        commitStats();
        audioEngine.playClick(980, 0.12, 0.14);
        p.pushCallout(`${tk.label} Collected! +$${tk.rewardCash} Cash!`, 2000);
      }
      if (millRes.bounceBoostY > 0 && !s.inHelicopter && !s.driving && s.vy <= 2) {
        s.vy = millRes.bounceBoostY;
        s.py += 0.25;
        s.fallPeakY = s.py;
        s.pendingLandDrop = 0;
        playBounceSound();
        p.pushCallout('Launch Pad Boost!', 1200);
      }
      millenniumActionRef.current = millRes.nearestAction;

      const blackoutNow = Boolean(super3dStateRef.current.powerOutage);
      // Roaming Pizzeria animatronics with Foxy line-of-sight locker catch!
      const aiRes = rpAnimatronics.update(
        dt,
        s.px,
        s.pz,
        s.workingRp,
        s.maskOn,
        false,
        camera,
        spriteClock,
        world.colliders,
        {
          isHiding: Boolean(activeLocker),
          hidingLockerId: activeLocker?.id ?? null,
          hidingLockerPos: activeLocker ? { x: activeLocker.x, z: activeLocker.z } : null,
          holdingBreath: holdingBreathRef.current,
          justHidLockerId: justHidLockerRef.current,
          loudSlam: loudSlamRef.current,
          gaspedThisFrame: gaspedRef.current,
          blackoutActive: blackoutNow,
        }
      );
      justHidLockerRef.current = null;
      loudSlamRef.current = false;
      gaspedRef.current = false;

      // Dynamic character-tuned footsteps
      for (const se of aiRes.stepEvents) {
        audioEngine.playCharacterFootstep(se.id, se.dist);
      }

      // Camera motion alert beep
      if (aiRes.motionAlertLabel) {
        setMotionAlertUi(aiRes.motionAlertLabel);
        motionTimerRef.current = 4.2;
        audioEngine.playCameraMotionBeep();
      }

      // Foxy / animatronic saw you climb in!
      if (aiRes.sawHideBy) {
        setSpottedAlertUi(`${aiRes.sawHideBy} SAW YOU HIDE — Coming for your locker!`);
        alertTimerRef.current = 4.5;
        if (activeLocker) stealthLockers.setLockerStatus(activeLocker.id, 'danger');
      }

      // Door banging feedback + shake
      if (aiRes.bangingLockerId) {
        stealthLockers.setLockerStatus(aiRes.bangingLockerId, 'danger');
        setBangingAlertUi(`${aiRes.bangingByName || 'ANIMATRONIC'} IS BANGING ON THE LOCKER!`);
        bangSfxAccumRef.current += dt;
        if (bangSfxAccumRef.current >= 0.48) {
          bangSfxAccumRef.current = 0;
          audioEngine.playLockerBang();
          stealthLockers.triggerLockerShake(aiRes.bangingLockerId, 1.0);
        }
      } else {
        setBangingAlertUi(null);
        bangSfxAccumRef.current = 0.48;
      }

      // Heartbeat audio rises as animatronics pass close while hiding or during blackout
      if ((activeLocker && aiRes.nearestDist < 12) || (blackoutNow && aiRes.nearestDist < 15)) {
        const intensity = Math.max(0.15, Math.min(1, 1 - aiRes.nearestDist / 14));
        heartbeatAccumRef.current += dt;
        const interval = 1.1 - intensity * 0.58;
        if (heartbeatAccumRef.current >= interval) {
          heartbeatAccumRef.current = 0;
          audioEngine.playHeartbeat(intensity);
        }
      }

      // Yanked straight out of locker -> jumpscare!
      if (aiRes.yankedFromLockerBy) {
        if (activeLocker) {
          stealthLockers.setLockerDoorOpen(activeLocker.id, true);
          stealthLockers.triggerLockerShake(activeLocker.id, 1.2);
          hidingLockerRef.current = null;
          setHidingLockerUi(null);
        }
        holdingBreathRef.current = false;
        setHoldingBreathUi(false);
        setBangingAlertUi(null);
        setSpottedAlertUi(null);
        s.dead = true;
        s.workingRp = false;
        s.maskOn = false;
        setWorkingRp(false);
        setMaskOn(false);
        audioEngine.playLockerBang();
        audioEngine.playJumpscare();
        setRpKilledBy(aiRes.yankedFromLockerBy);
      } else if (aiRes.killedBy && !s.driving && !activeLocker && s.py < 2.2) {
        s.dead = true;
        s.workingRp = false;
        s.maskOn = false;
        setWorkingRp(false);
        setMaskOn(false);
        audioEngine.playJumpscare();
        setRpKilledBy(aiRes.killedBy);
      }

      if (now - s.lastHudPush > 140) {
        s.lastHudPush = now;
        setMphUi(Math.round(Math.abs(s.carSpeed) * 2.4));
        setInsidePizzUi(isInsidePizzeria(s.px, s.pz));
        setMapPos({
          x: s.px,
          z: s.pz,
          yaw: s.driving ? s.carYaw : s.yaw,
          carX: s.carX,
          carZ: s.carZ,
        });
        if (s.driving) {
          setNearTarget('car');
        } else {
          const dWork = Math.hypot(s.px - WORK_SPOT.x, s.pz - WORK_SPOT.z);
          const dEat = Math.hypot(s.px - EAT_SPOT.x, s.pz - EAT_SPOT.z);
          const dMart = Math.hypot(s.px - MART_SPOT.x, s.pz - MART_SPOT.z);
          const dTruck = Math.hypot(s.px - TRUCK_FOOD_SPOT.x, s.pz - TRUCK_FOOD_SPOT.z);
          const dSleep = Math.hypot(s.px - SLEEP_SPOT.x, s.pz - SLEEP_SPOT.z);
          const dCabin = Math.hypot(s.px - CABIN_SLEEP_SPOT.x, s.pz - CABIN_SLEEP_SPOT.z);
          const dHouse = Math.hypot(s.px - HOUSE_SPOT.x, s.pz - HOUSE_SPOT.z);
          const dHotel = s.py < 2.2 ? Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z) : 999;
          const dShop = Math.hypot(s.px - SHOP_SPOT.x, s.pz - SHOP_SPOT.z);
          const dArcadeDiner = Math.hypot(s.px - ARCADE_DINER_SPOT.x, s.pz - ARCADE_DINER_SPOT.z);
          const dArcadeShop = Math.hypot(s.px - ARCADE_SHOP_SPOT.x, s.pz - ARCADE_SHOP_SPOT.z);
          const dCar = s.py < 2.5 ? Math.hypot(s.px - s.carX, s.pz - s.carZ) : 999;
          const nearSega = SEGA_GAMES.find(
            (sg) => Math.hypot(s.px - sg.cabinetX, s.pz - sg.ringZ) < 2.2
          );
          const pr = progRef.current;
          const nearTape = LORE_TAPES.find(
            (t) =>
              !pr.collectedTapes.includes(t.id) &&
              Math.hypot(s.px - t.x, s.pz - t.z) < 2.6
          );
          const nearChest =
            isSecretBackroomOpen(pr) &&
            !pr.secretChestClaimed &&
            Math.hypot(s.px - SECRET_BACKROOM_SPOT.x, s.pz - (SECRET_BACKROOM_SPOT.z + 1.1)) < 3.2;
          const act3d = hotel3d.getNearAction(s.px, s.py, s.pz, s.ownedHotel);
          hotel3dActionRef.current = act3d;
          setHotel3dAction((prev) =>
            prev?.id === act3d?.id && prev?.label === act3d?.label ? prev : act3d
          );
          const cabFloor = hotel3d.getCabState().currentFloor;
          const nb = getNearestBed(s.px, s.py, s.pz, cabFloor);
          nearBedRef.current = nb?.bed ?? null;
          setNearBedUi((prev) => (prev?.id === nb?.bed.id ? prev : nb?.bed ?? null));
          const nBot = sittingBedSys.getNearStaticBot(s.px, s.py, s.pz);
          nearStaticBotRef.current = nBot;
          setNearStaticBotName(nBot?.name ?? '');

          const supAct = super3d.getNearAction({
            px: s.px,
            py: s.py,
            pz: s.pz,
            inHelicopter: s.inHelicopter,
            inVent: s.inVent,
            onFerris: s.onFerris,
            guardDuty: super3dStateRef.current.guardDuty,
          });
          super3dActionRef.current = supAct;
          setSuper3dAction((prev) =>
            prev?.id === supAct?.id && prev?.label === supAct?.label ? prev : supAct
          );
          const mskyAct = megaSky.getNearAction({
            px: s.px,
            py: s.py,
            pz: s.pz,
            onZipline: s.onZipline,
            onCoaster: s.onCoaster,
            inBoat: s.inBoat,
          });
          megaSkyActionRef.current = mskyAct;
          setMegaSkyAction((prev) =>
            prev?.id === mskyAct?.id && prev?.label === mskyAct?.label ? prev : mskyAct
          );
          const curFloorCheck = Math.max(
            hotel3d.getSurfaceY(s.px, s.py, s.pz),
            super3d.getSurfaceY(s.px, s.py, s.pz, s.inVent)
          );
          setInAirHighUi(
            !s.inHelicopter &&
              !s.onZipline &&
              !s.onCoaster &&
              !s.inBoat &&
              !s.driving &&
              !s.inVent &&
              s.py > curFloorCheck + 2.8
          );
          setSpeedBoostSec(Math.ceil(s.speedBoostLeft));

          const nearLk = stealthLockers.getNearestLocker(s.px, s.py, s.pz, 2.9);
          nearLockerRef.current = nearLk;
          setNearLockerLabel(nearLk ? nearLk.label : null);

          const nearMill = millenniumActionRef.current;
          setNearCrateLabel((prev) =>
            prev === (nearMill?.label ?? null) ? prev : nearMill?.label ?? null
          );

          if (hidingLockerRef.current) setNearTarget('locker');
          else if (mskyAct) setNearTarget('megaSky');
          else if (supAct) setNearTarget('super3d');
          else if (act3d) setNearTarget('hotel3d');
          else if (nearLk) setNearTarget('locker');
          else if (nearMill) setNearTarget('millennium_crate');
          else if (dWork < 4.2) setNearTarget('work');
          else if (nBot) setNearTarget('sit_bot');
          else if (nearTape) setNearTarget(`tape_${nearTape.id}`);
          else if (nearChest) setNearTarget('secret_chest');
          else if (nearSega) setNearTarget(`sega_${nearSega.id}` as NearTarget);
          else if (dArcadeDiner < 3.4) setNearTarget('arcade_diner');
          else if (dEat < 4.2) setNearTarget('food_diner');
          else if (dMart < 4.2) setNearTarget('food_mart');
          else if (dTruck < 4.2) setNearTarget('food_truck');
          else if (dHouse < 4.4) setNearTarget('house');
          else if (dHotel < 4.6) setNearTarget('hotel');
          else if (dSleep < 4.2) setNearTarget('sleep_apt');
          else if (dCabin < 4.2) setNearTarget('sleep_cabin');
          else if (dArcadeShop < 3.4) setNearTarget('arcade_shop');
          else if (dShop < 4.4) setNearTarget('shop');
          else if (dCar < 4.2) setNearTarget('car');
          else setNearTarget('none');

          const cabSt = hotel3d.getCabState();
          const inCab = hotel3d.isInsideCab(s.px, s.py, s.pz);
          setCabHud((prev) =>
            prev.visible === inCab &&
            prev.currentFloor === cabSt.currentFloor &&
            prev.status === cabSt.status
              ? prev
              : { visible: inCab, currentFloor: cabSt.currentFloor, status: cabSt.status }
          );
        }
      }

      if (now - s.lastStatSave > 1500) {
        s.lastStatSave = now;
        commitStats();
      }

      const sz = segaZoomRef.current;
      if (sz.active && sz.game) {
        sz.progress = Math.min(1, sz.progress + dt * 1.45);
        const ease = 1 - Math.pow(1 - sz.progress, 3);
        const gx = sz.game.cabinetX;
        const gy = 1.44;
        const gz = sz.game.cabinetZ + 1.3;
        camera.position.set(
          THREE.MathUtils.lerp(s.camX, gx, ease),
          THREE.MathUtils.lerp(s.camY, gy, ease),
          THREE.MathUtils.lerp(s.camZ, gz, ease)
        );
        camera.lookAt(
          THREE.MathUtils.lerp(s.px - Math.sin(s.yaw) * 6, gx, ease),
          THREE.MathUtils.lerp(s.camY + Math.sin(s.pitch) * 6, 1.42, ease),
          THREE.MathUtils.lerp(s.pz - Math.cos(s.yaw) * 6, sz.game.cabinetZ + 0.48, ease)
        );
        camera.fov = THREE.MathUtils.lerp(75, 46, ease);
        camera.updateProjectionMatrix();
        if (sz.progress >= 1 && !sz.opened) {
          sz.opened = true;
          segaOpenCbRef.current(sz.game);
        }
      } else if (camera.fov !== 75 && !s.driving) {
        camera.fov = THREE.MathUtils.damp(camera.fov, 75, 8, dt);
        camera.updateProjectionMatrix();
      }

      {
        const pr = progRef.current;
        const mg = megaRef.current;
        const s3dState = super3dStateRef.current;
        const mappedWeather =
          s3dState.powerOutage || s3dState.weather === 'fog'
            ? 'outage'
            : s3dState.weather === 'snow'
            ? 'clear'
            : s3dState.weather !== 'clear'
            ? s3dState.weather
            : pr.weatherMode;
        const realismTimeMode =
          s3dState.dayTimeMode === 'night'
            ? 'midnight'
            : s3dState.dayTimeMode === 'day' || s3dState.dayTimeMode === 'sunset'
            ? s3dState.dayTimeMode
            : 'auto';
        realismEngine.update({
          dt,
          time: spriteClock,
          playerX: s.px,
          playerY: s.py,
          playerZ: s.pz,
          weather: mappedWeather === 'rain' || mappedWeather === 'storm' || mappedWeather === 'outage' ? mappedWeather : 'clear',
          timeMode: realismTimeMode,
        });
        enhancements.update({
          dt,
          time: spriteClock,
          playerX: s.px,
          playerZ: s.pz,
          collectedTapes: pr.collectedTapes,
          ownedDecor: pr.ownedDecor,
          secretOpen: isSecretBackroomOpen(pr),
          chestClaimed: pr.secretChestClaimed,
          weatherMode: mappedWeather,
          timeMode: pr.timeMode,
          scene,
        });
        const megaRes = megaLayer.update({
          dt,
          time: spriteClock,
          playerX: s.px,
          playerY: s.py,
          playerZ: s.pz,
          playerYaw: s.driving ? s.carYaw : s.yaw,
          driving: s.driving,
          carId: mg.activeCar,
          carPaint: mg.carPaint,
          underglowOn: mg.underglowOn,
          underglowColor: mg.underglowColor,
          buddyId: mg.activeBuddy,
          trailId: mg.activeTrail,
          activeEvent: townEventRef.current?.id ?? null,
        });
        if (megaRes.collectedMeteor) {
          s.cash = Math.round(s.cash) + 25;
          commitStats();
          audioEngine.playClick(980, 0.14, 0.14);
          p.pushCallout('Collected Meteor Cash Orb! +$25!', 1800);
        }
        if (megaRes.bossHit) {
          audioEngine.playClick(220, 0.2, 0.16);
          p.pushCallout('Golden Freddy startled you! Keep dodging!', 1800);
        }
        const ul = ultimateRef.current;
        const del = deliveryRef.current;
        const rc = raceRef.current;
        const ulRes = ultimateLayer.update({
          dt,
          time: spriteClock,
          playerX: s.px,
          playerY: s.py,
          playerZ: s.pz,
          playerYaw: s.driving ? s.carYaw : s.yaw,
          driving: s.driving,
          collectedRings: ul.collectedRings,
          dugTreasures: ul.dugTreasures,
          detectorOn: ul.detectorOn,
          hoverboardOn: ul.hoverboardOn,
          partyModeOn: ul.partyModeOn,
          deliveryTarget: del ? { x: del.x, z: del.z } : null,
          raceCheckpointIdx: rc ? rc.cpIdx : null,
        });
        hotel3d.update(dt, s.px, s.py, s.pz);
        const supRes = super3d.update({
          dt,
          time: spriteClock,
          px: s.px,
          py: s.py,
          pz: s.pz,
          yaw: s.yaw,
          vy: s.vy,
          hoverboardOn: ul.hoverboardOn,
          driving: s.driving,
          inHelicopter: s.inHelicopter,
          inVent: s.inVent,
          onFerris: s.onFerris,
          bodyPose: s.bodyPose === 'sleep' ? 'sleep' : s.bodyPose === 'sit' || s.bodyPose === 'sit_bed' ? 'sit' : 'none',
          petId: s3dState.petId,
          petHat: s3dState.petHat,
          weather: s3dState.weather,
          placedFurniture: s3dState.placedFurniture,
        });
        if (supRes.bounceVy !== null) {
          s.vy = supRes.bounceVy;
          s.py += 0.25;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
        } else if (supRes.inRooftopPool) {
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
        } else if (s.pendingLandDrop >= 13.5 && !s.dead) {
          s.pendingLandDrop = 0;
          s.dead = true;
          s.workingRp = false;
          s.maskOn = false;
          s.inVent = false;
          s.onFerris = false;
          s.inHelicopter = false;
          setWorkingRp(false);
          setMaskOn(false);
          setInVentUi(false);
          setOnFerrisUi(false);
          setInHeliUi(false);
          audioEngine.playJumpscare();
          setRpKilledBy('High Fall');
        }
        if (supRes.trickAward) {
          s.cash = Math.round(s.cash) + supRes.trickAward.cash;
          commitStats();
          patchSuperWorld3DState({ trickScore: s3dState.trickScore + supRes.trickAward.cash });
          p.pushCallout(`${supRes.trickAward.label} +$${supRes.trickAward.cash}!`, 2000);
        }
        if (supRes.ferrisSeatPos && s.onFerris) {
          s.px = supRes.ferrisSeatPos.x;
          s.py = supRes.ferrisSeatPos.y;
          s.pz = supRes.ferrisSeatPos.z;
        }
        if (supRes.showtimeReward) {
          s.cash = Math.round(s.cash) + 20;
          commitStats();
          p.pushCallout('Stage Show Encore Complete! +$20 Show Tip!', 2400);
        }
        if (supRes.lightningFlash > 0.15) {
          world.headlightLeft.intensity = 14 + supRes.lightningFlash * 95;
        }
        const mskyRes = megaSky.update({
          dt,
          time: spriteClock,
          px: s.px,
          py: s.py,
          pz: s.pz,
          onZipline: s.onZipline,
          onCoaster: s.onCoaster,
          inBoat: s.inBoat,
          dayTimeMode: s3dState.dayTimeMode,
          weather: s3dState.weather,
          gpsWaypoint: s3dState.gpsWaypoint,
        });
        megaSky.setParachuteState(s.parachuteOpen, s.px, s.py, s.pz, s.yaw, jx);
        if (mskyRes.ziplinePos && s.onZipline) {
          s.px = mskyRes.ziplinePos.x;
          s.py = mskyRes.ziplinePos.y;
          s.pz = mskyRes.ziplinePos.z;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
        }
        if (mskyRes.ziplineFinished && s.onZipline) {
          s.onZipline = false;
          setOnZiplineUi(false);
          s.vy = 0;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
          p.pushCallout('Zipline ride complete!', 1800);
        }
        if (mskyRes.coasterPos && s.onCoaster) {
          s.px = mskyRes.coasterPos.x;
          s.py = mskyRes.coasterPos.y;
          s.pz = mskyRes.coasterPos.z;
          s.fallPeakY = s.py;
          s.pendingLandDrop = 0;
        }
        if (mskyRes.boatChestAward > 0) {
          s.cash = Math.round(s.cash) + mskyRes.boatChestAward;
          commitStats();
          patchSuperWorld3DState({ lakeChests: s3dState.lakeChests + 1 });
          p.pushCallout(`Sunken Lake Treasure Found! +$${mskyRes.boatChestAward}!`, 2400);
        }
        if (mskyRes.heistPayout > 0) {
          s.cash = Math.round(s.cash) + mskyRes.heistPayout;
          commitStats();
          patchSuperWorld3DState({ heistsCompleted: s3dState.heistsCompleted + 1 });
          p.pushCallout(`BANK HEIST ESCAPED! +$${mskyRes.heistPayout} Gold Loot!`, 3400);
        }
        if (now - s.lastSkyHudPush > 140) {
          s.lastSkyHudPush = now;
          const wp = s3dState.gpsWaypoint;
          setSkyHud({
            alt: Math.max(0, Math.round(s.py)),
            showAlt: s.py >= 6 || s.inHelicopter || s.onZipline || s.onCoaster || s.parachuteOpen,
            phase: mskyRes.dayPhaseLabel,
            gpsDist: wp ? Math.round(Math.hypot(s.px - wp.x, s.pz - wp.z)) : null,
            gpsLabel: wp ? wp.label : null,
            heistLabel: mskyRes.heistLabel,
          });
        }
        sittingBedSys.update({
          dt,
          time: spriteClock,
          pose: s.bodyPose,
          anchorX: s.bodyPose !== 'none' ? s.poseX : s.px,
          anchorY: s.bodyPose !== 'none' ? s.poseY : s.py + 0.56,
          anchorZ: s.bodyPose !== 'none' ? s.poseZ : s.pz,
          anchorYaw: s.bodyPose !== 'none' ? s.poseYaw : s.yaw,
          sitBotEnabled: s.sitBotEnabled && !s.driving && !s.inHelicopter,
          sitBotVariant: s.sitBotVariant,
          avatarSkin: 'nightguard',
        });
        if (ulRes.ringCollectedId !== null) {
          const rStat = collectTownRing(ulRes.ringCollectedId);
          if (rStat.isNew) {
            const gain = rStat.allDone ? 305 : 5;
            s.cash = Math.round(s.cash) + gain;
            commitStats();
            audioEngine.playClick(1040, 0.1, 0.14);
            p.pushCallout(
              rStat.allDone
                ? `ALL ${TOWN_RINGS.length} RINGS FOUND! +$300 MEGA BONUS!`
                : `Ring Collected (${rStat.count}/${TOWN_RINGS.length}) · +$5!`,
              rStat.allDone ? 4200 : 1200
            );
          }
        }
        if (ulRes.treasureFound && digTreasureChest(ulRes.treasureFound.id)) {
          s.cash = Math.round(s.cash) + ulRes.treasureFound.reward;
          commitStats();
          audioEngine.playClick(960, 0.18, 0.15);
          p.pushCallout(`Buried Treasure Dug Up: ${ulRes.treasureFound.name}! +$${ulRes.treasureFound.reward}!`, 3200);
        }
        if (ul.detectorOn && ulRes.nearestTreasureDist !== null && ulRes.nearestTreasureDist < 32) {
          beepClockRef.current += dt;
          const interval = Math.max(0.16, ulRes.nearestTreasureDist / 26);
          if (beepClockRef.current >= interval) {
            beepClockRef.current = 0;
            audioEngine.playClick(1120, 0.04, 0.06);
          }
        }
        if (ulRes.deliveryReached && del) {
          const tip = Math.round(del.timeLeft * 0.9);
          const total = 40 + tip;
          s.cash = Math.round(s.cash) + total;
          commitStats();
          recordDeliveryDone();
          deliveryRef.current = null;
          setDeliveryUi(null);
          audioEngine.playClick(900, 0.16, 0.15);
          p.pushCallout(`Delivered to ${del.name}! +$${total} (includes $${tip} speed tip)!`, 3200);
        }
        if (ulRes.raceGateHit && rc) {
          const nextIdx = rc.cpIdx + 1;
          audioEngine.playClick(820, 0.08, 0.14);
          if (nextIdx >= RACE_CHECKPOINTS.length) {
            const elapsedMs = Date.now() - rc.startedAt;
            const sec = (elapsedMs / 1000).toFixed(1);
            const medal = elapsedMs < 26_000 ? 'GOLD' : elapsedMs < 40_000 ? 'SILVER' : 'BRONZE';
            const prize = medal === 'GOLD' ? 120 : medal === 'SILVER' ? 70 : 35;
            s.cash = Math.round(s.cash) + prize;
            commitStats();
            const isBest = recordRaceFinish(elapsedMs);
            raceRef.current = null;
            setRaceUi(null);
            p.pushCallout(
              `${medal} MEDAL! Finished in ${sec}s (+$${prize})${isBest ? ' · NEW BEST!' : ''}`,
              3800
            );
          } else {
            const updated = { ...rc, cpIdx: nextIdx };
            raceRef.current = updated;
            setRaceUi(updated);
          }
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      rpFlashTriggerRef.current = null;
      megaLayerRef.current = null;
      hotel3dRef.current = null;
      sittingSysRef.current = null;
      megaSkyRef.current = null;
      millenniumWorldRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      millenniumWorld.dispose();
      sittingBedSys.dispose();
      stealthLockers.dispose();
      megaSky.dispose();
      super3d.dispose();
      hotel3d.dispose();
      ultimateLayer.dispose();
      megaLayer.dispose();
      realismEngine.dispose();
      enhancements.dispose();
      rpAnimatronics.dispose();
      headlampConeGeo.dispose();
      headlampConeMat.dispose();
      envTex.dispose();
      world.geometriesToDispose.forEach((g) => g.dispose());
      world.materialsToDispose.forEach((m) => m.dispose());
      world.texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [commitStats]);

  return (
    <div
      className="relative h-dvh w-dvw overflow-hidden bg-black touch-none"
      onContextMenu={(e) => {
        if ((propsRef.current.lookClickButton ?? 'left') === 'right') e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (paused || sleepingOverlay || rpKilledBy) return;
        if ((e.target as HTMLElement).closest('button, [data-joy], [data-hotbar], [role="dialog"]')) return;
        if (e.pointerType === 'mouse') {
          const wantBtn = (propsRef.current.lookClickButton ?? 'left') === 'right' ? 2 : 0;
          if (e.button !== wantBtn) return;
        }
        lookDragRef.current = {
          active: true,
          pointerId: e.pointerId,
          lastX: e.clientX,
          lastY: e.clientY,
        };
      }}
      onPointerMove={(e) => {
        if (!lookDragRef.current.active || e.pointerId !== lookDragRef.current.pointerId) return;
        const delta = toLandscapeDelta(
          e.clientX - lookDragRef.current.lastX,
          e.clientY - lookDragRef.current.lastY
        );
        lookDragRef.current.lastX = e.clientX;
        lookDragRef.current.lastY = e.clientY;
        const sens = propsRef.current.lookSensitivity || 1;
        if (simRef.current.driving || simRef.current.bodyPose !== 'none') {
          simRef.current.camOrbitOffset -= delta.dx * 0.0045 * sens;
          simRef.current.pitch = Math.max(-1.15, Math.min(0.65, simRef.current.pitch - delta.dy * 0.0035 * sens));
        } else {
          simRef.current.yaw -= delta.dx * 0.0055 * sens;
          simRef.current.pitch = Math.max(-1.45, Math.min(1.35, simRef.current.pitch - delta.dy * 0.0045 * sens));
        }
      }}
      onPointerUp={(e) => {
        if (e.pointerId === lookDragRef.current.pointerId) {
          lookDragRef.current.active = false;
          lookDragRef.current.pointerId = -1;
        }
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === lookDragRef.current.pointerId) {
          lookDragRef.current.active = false;
          lookDragRef.current.pointerId = -1;
        }
      }}
    >
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      <MaskOverlay active={maskOn} scanlines={scanlines} />

      {scanlines && <div className="crt-scanlines pointer-events-none fixed inset-0 z-15 opacity-20" />}

      {/* Top HUD */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-35 flex items-start justify-between bg-gradient-to-b from-black/85 to-transparent px-3 py-2 text-xs sm:px-5 sm:py-2.5"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div
          style={
            controlsCfg.layout.topbar.scale !== 1
              ? {
                  transform: `scale(${controlsCfg.layout.topbar.scale})`,
                  transformOrigin: 'top left',
                }
              : undefined
          }
        >
          <div className="flex items-center gap-2">
            <span className="font-display text-lg leading-none font-bold tracking-wider text-sky-200 uppercase sm:text-2xl">
              Freedom Mode
            </span>
            {workingRp && (
              <span className="border border-red-400/75 bg-red-600/35 px-1.5 py-0.5 text-[10px] font-bold text-red-100 uppercase">
                RP Work On
              </span>
            )}
            {stats.ownedHotel && (
              <span className="border border-amber-400/70 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                Hotel Owner
              </span>
            )}
            {stats.ownedHouse && (
              <span className="border border-violet-400/70 bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold text-violet-200 uppercase">
                House Owner
              </span>
            )}
            {equippedTitleUi && (
              <span className="border border-amber-300/70 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 uppercase">
                {equippedTitleUi}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[10px] text-stone-300 sm:text-[11px]">
            Enter Buildings · Buy House/Hotel/Food · Work Solo 3D or Work RP
          </div>
        </div>

        <div
          className="pointer-events-auto flex items-center gap-2 sm:gap-3"
          style={
            controlsCfg.layout.topbar.scale !== 1
              ? {
                  transform: `scale(${controlsCfg.layout.topbar.scale})`,
                  transformOrigin: 'top right',
                }
              : undefined
          }
        >
          <div className="text-right text-[10px] leading-tight tabular-nums sm:text-[11px]">
            <div className="font-bold text-emerald-300">Cash ${Math.round(stats.cash)}</div>
            <div className="flex items-center justify-end gap-2">
              <span className={stats.hunger < 25 ? 'font-bold text-red-400' : 'text-amber-300'}>
                Hunger {Math.round(stats.hunger)}%
              </span>
              <span className={stats.energy < 25 ? 'font-bold text-red-400' : 'text-sky-300'}>
                Energy {Math.round(stats.energy)}%
              </span>
              {driving && <span className="font-bold text-white">{mphUi} MPH</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRemapOpen(true)}
            title="Move & Resize All 3D HUD Controls / Remap Keys"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-sky-400/75 bg-black/75 px-2.5 font-display text-xs font-bold tracking-wider text-sky-100 uppercase transition-colors hover:border-sky-300"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Resize</span>
          </button>
          <button
            type="button"
            onClick={cycleSitCompanion}
            title="Toggle / Cycle Sitting Animatronic Companion"
            className={`flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border px-2.5 font-display text-xs font-bold tracking-wider uppercase transition-colors ${
              sitBotEnabled
                ? 'border-amber-300 bg-amber-600/35 text-amber-100'
                : 'border-stone-500/80 bg-black/75 text-stone-200 hover:border-amber-300'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {sitBotEnabled
                ? SITTING_BOT_VARIANTS.find((v) => v.id === sitBotVariant)?.label.split(' ')[0] || 'Bot'
                : 'Sit Bot'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              simRef.current.ended = true;
              onExit();
            }}
            aria-label="Exit"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-stone-500/80 bg-black/75 px-2.5 font-display text-xs font-bold tracking-wider text-stone-100 uppercase transition-colors hover:border-amber-300 hover:text-amber-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Exit</span>
          </button>
          {onPause && (
            <button
              type="button"
              onClick={onPause}
              title="Pause (P)"
              aria-label="Pause game"
              className="flex h-9 w-9 cursor-pointer touch-manipulation select-none items-center justify-center border border-stone-500/80 bg-black/75 text-stone-100 hover:border-amber-300 hover:text-amber-200"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {statusCallout && (
        <div className="pointer-events-none fixed top-12 left-1/2 z-40 max-w-[88vw] -translate-x-1/2 border border-sky-400/70 bg-black/90 px-3 py-1 text-center text-[10px] font-bold tracking-wider text-sky-100 uppercase sm:top-14 sm:text-[11px]">
          {statusCallout}
        </div>
      )}

      {/* Contextual Interact Prompt + Sit on Top of Bed button */}
      {!sleepingOverlay && !rpKilledBy && (nearTarget !== 'none' || nearBedUi) && (() => {
        const lay = controlsCfg.layout.interact;
        const posStyle = lay.customized
          ? { left: `${lay.xPct}%`, top: `${lay.yPct}%`, transform: `translate(-50%, -50%) scale(${lay.scale})` }
          : {
              marginBottom: 'env(safe-area-inset-bottom)',
              ...(lay.scale !== 1
                ? {
                    transform: `translateX(-50%) scale(${lay.scale})`,
                    transformOrigin: 'bottom center',
                  }
                : {}),
            };
        return (
          <div
            className={
              lay.customized
                ? 'fixed z-40 flex flex-wrap items-center justify-center gap-2'
                : 'fixed bottom-28 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 sm:bottom-30'
            }
            style={posStyle}
          >
            {nearTarget !== 'none' && (
              <button
                type="button"
                onClick={() => openNearAction(nearTarget)}
                className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-amber-300 bg-[#181207]/95 px-5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/90"
              >
                {nearTarget === 'work' && <Briefcase className="h-4 w-4 text-amber-300" />}
                {(nearTarget === 'food_diner' || nearTarget === 'food_mart' || nearTarget === 'food_truck') && (
                  <Utensils className="h-4 w-4 text-sky-300" />
                )}
                {nearTarget === 'house' && <Home className="h-4 w-4 text-violet-300" />}
                {(nearTarget === 'hotel' || nearTarget === 'hotel3d') && (
                  <Building2 className="h-4 w-4 text-amber-300" />
                )}
                {(nearTarget === 'sleep_apt' || nearTarget === 'sleep_cabin') && (
                  <BedDouble className="h-4 w-4 text-emerald-300" />
                )}
                {nearTarget === 'sit_bot' && <Sparkles className="h-4 w-4 text-amber-300" />}
                {nearTarget === 'shop' && <ShoppingBag className="h-4 w-4 text-emerald-300" />}
                {(nearTarget === 'arcade_diner' ||
                  nearTarget === 'arcade_shop' ||
                  nearTarget.startsWith('sega_')) && <Gamepad2 className="h-4 w-4 text-sky-300" />}
                {nearTarget.startsWith('tape_') && <Disc3 className="h-4 w-4 text-amber-300" />}
                {nearTarget === 'secret_chest' && <Gift className="h-4 w-4 text-amber-300" />}
                {nearTarget === 'car' && (driving ? <LogOut className="h-4 w-4" /> : <Car className="h-4 w-4" />)}
                {nearTarget === 'megaSky' && <Compass className="h-4 w-4 text-cyan-300" />}
                {nearTarget === 'millennium_crate' && <Package className="h-4 w-4 text-amber-300" />}
                <span>
                  {nearTarget === 'locker'
                    ? hidingLockerUi
                      ? `Exit Locker (${formatKeyLabel(controlsCfg.keys.interact)})`
                      : `Hide in ${nearLockerLabel || 'Locker'} (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'millennium_crate'
                    ? `${nearCrateLabel || 'Open Supply Crate'} (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'megaSky' && megaSkyAction
                    ? megaSkyAction.label
                    : nearTarget === 'super3d' && super3dAction
                    ? super3dAction.label
                    : nearTarget === 'hotel3d' && hotel3dAction
                    ? hotel3dAction.label
                    : nearTarget === 'sit_bot'
                    ? `Boop Sitting ${nearStaticBotName || 'Animatronic'} (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'work'
                    ? `Choose Work (Solo 3D or Work RP) (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget.startsWith('tape_')
                    ? (() => {
                        const t = LORE_TAPES.find((x) => x.id === nearTarget.slice(5));
                        return t ? `Collect Tape: ${t.title}` : 'Collect Lore Tape';
                      })()
                    : nearTarget === 'secret_chest'
                    ? 'Claim Secret Backroom Prize (+$250)'
                    : nearTarget === 'food_diner'
                    ? "Buy Food · Joe's Diner"
                    : nearTarget === 'food_mart'
                    ? 'Buy Food · Midnight Mart'
                    : nearTarget === 'food_truck'
                    ? 'Buy Food · Route 87 Cafe'
                    : nearTarget === 'house'
                    ? stats.ownedHouse
                      ? 'Dream House Options'
                      : `Buy House ($${HOUSE_PRICE})`
                    : nearTarget === 'hotel'
                    ? stats.ownedHotel
                      ? 'Grand Hotel Owner Suite'
                      : 'Hotel Room / Buy Hotel'
                    : nearTarget === 'sleep_apt'
                    ? `Sleep · Guard Apartment (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'sleep_cabin'
                    ? `Rest · Lake Cabin (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'shop'
                    ? 'Open Faz-Gear Shop'
                    : nearTarget === 'arcade_diner' || nearTarget === 'arcade_shop'
                    ? 'Play Pizza Rush Arcade'
                    : nearTarget.startsWith('sega_')
                    ? (() => {
                        const gid = nearTarget.slice(5) as SegaGameId;
                        const gdef = SEGA_GAME_BY_ID[gid];
                        if (!gdef) return 'SEGA Arcade';
                        return segaSave.unlockedGames.includes(gid)
                          ? `Play ${gdef.shortTitle}`
                          : `Locked · Code for ${gdef.shortTitle}`;
                      })()
                    : driving
                    ? `Exit Car (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : `Drive Car (${formatKeyLabel(controlsCfg.keys.interact)})`}
                </span>
              </button>
            )}
            {nearBedUi && (
              <button
                type="button"
                onClick={() => startPose('sit', nearBedUi)}
                className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-1.5 border border-sky-300 bg-[#081627]/95 px-4 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-900/90"
              >
                <BedDouble className="h-4 w-4 text-sky-300" />
                <span>
                  {bodyPoseUi === 'sit_bed'
                    ? 'Stand Up'
                    : `Sit on Bed (${formatKeyLabel(controlsCfg.keys.sit)})`}
                </span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Live City Minimap & Expandable World Map */}
      <WorldMapHud
        playerX={mapPos.x}
        playerZ={mapPos.z}
        playerYaw={mapPos.yaw}
        carX={mapPos.carX}
        carZ={mapPos.carZ}
        customLayout={controlsCfg.layout.minimap}
      />

      {/* Left Virtual Joystick */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused || modalOpen || Boolean(rpKilledBy)}
        accent="sky"
        customLayout={controlsCfg.layout.joystick}
        vecRef={joyVecRef}
      />

      {/* Right Edge & Custom Remappable Touch/Click Controls */}
      {!rpKilledBy && (() => {
        const layMap = controlsCfg.layout;
        const customBtnStyle = (id: HudWidgetId): React.CSSProperties | undefined => {
          const l = layMap[id];
          if (!l) return undefined;
          if (!l.customized) {
            return l.scale !== 1
              ? { transform: `scale(${l.scale})`, transformOrigin: 'right center' }
              : undefined;
          }
          return {
            position: 'fixed',
            left: `${l.xPct}%`,
            top: `${l.yPct}%`,
            transform: `translate(-50%, -50%) scale(${l.scale})`,
            zIndex: 45,
          };
        };

        return (
          <div
            className="fixed z-40 flex flex-col items-end gap-1.5"
            style={{
              bottom: 'max(2.6rem, calc(env(safe-area-inset-bottom) + 2rem))',
              right: 'max(0.75rem, env(safe-area-inset-right))',
            }}
          >
            {driving ? (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setGasHeld(true);
                  }}
                  onPointerUp={() => setGasHeld(false)}
                  onPointerCancel={() => setGasHeld(false)}
                  onPointerLeave={() => setGasHeld(false)}
                  style={customBtnStyle('gas')}
                  className={`flex min-h-[42px] min-w-[84px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-3 text-xs font-bold uppercase sm:min-h-[48px] sm:min-w-[100px] ${
                    gasHeld
                      ? 'border-emerald-300 bg-emerald-600/85 text-white'
                      : 'border-emerald-400/80 bg-[#062415]/90 text-emerald-100'
                  }`}
                >
                  <BatteryCharging className="h-3.5 w-3.5" />
                  <span>Gas</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setBrakeHeld(true);
                  }}
                  onPointerUp={() => setBrakeHeld(false)}
                  onPointerCancel={() => setBrakeHeld(false)}
                  onPointerLeave={() => setBrakeHeld(false)}
                  style={customBtnStyle('brake')}
                  className={`flex min-h-[42px] min-w-[84px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-3 text-xs font-bold uppercase sm:min-h-[48px] sm:min-w-[100px] ${
                    brakeHeld
                      ? 'border-red-300 bg-red-700/85 text-white'
                      : 'border-red-400/80 bg-[#2a0709]/90 text-red-100'
                  }`}
                >
                  <span>Brake</span>
                </button>
                <button
                  type="button"
                  onClick={() => radioEngine.playCarHorn(getActiveCarDef(megaRef.current).horn)}
                  style={customBtnStyle('horn')}
                  className="flex min-h-[36px] min-w-[84px] cursor-pointer touch-manipulation select-none items-center justify-center border border-amber-300/80 bg-[#2b1f06]/90 px-3 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-800/80 sm:min-w-[100px]"
                >
                  Horn ({formatKeyLabel(controlsCfg.keys.horn)})
                </button>
              </>
            ) : (
              <>
                {(workingRp || insidePizzUi) && (
                  <>
                    <button
                      type="button"
                      onClick={() => rpFlashTriggerRef.current?.()}
                      style={customBtnStyle('flash')}
                      className="flex min-h-[36px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-amber-300 bg-[#281805]/90 px-2.5 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-800/80 sm:min-h-[40px] sm:min-w-[96px] sm:text-xs"
                    >
                      <Flashlight className="h-3.5 w-3.5" />
                      <span>Flash</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMaskOn((v) => !v)}
                      style={customBtnStyle('mask')}
                      className={`flex min-h-[36px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase sm:min-h-[40px] sm:min-w-[96px] sm:text-xs ${
                        maskOn
                          ? 'border-emerald-300 bg-emerald-600/80 text-white'
                          : 'border-emerald-400/75 bg-[#062417]/88 text-emerald-100'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>{maskOn ? 'Mask Off' : 'Mask'}</span>
                    </button>
                  </>
                )}
                {inHeliUi ? (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        simRef.current.jumpHeld = true;
                      }}
                      onPointerUp={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      onPointerCancel={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      onPointerLeave={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      style={customBtnStyle('jump')}
                      className="flex min-h-[42px] min-w-[92px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-emerald-400/85 bg-[#072617]/90 px-3 text-xs font-bold text-emerald-100 uppercase hover:bg-emerald-800/85 active:scale-95"
                    >
                      <ArrowUp className="h-4 w-4" />
                      <span>Climb</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setRunning(true);
                      }}
                      onPointerUp={() => setRunning(false)}
                      onPointerCancel={() => setRunning(false)}
                      onPointerLeave={() => setRunning(false)}
                      style={customBtnStyle('run')}
                      className={`flex min-h-[42px] min-w-[92px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-3 text-xs font-bold uppercase ${
                        running
                          ? 'border-amber-300 bg-amber-600/85 text-white'
                          : 'border-sky-400/80 bg-[#081b2e]/90 text-sky-100'
                      }`}
                    >
                      <ArrowDown className="h-4 w-4" />
                      <span>Descend</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openNearAction('super3d')}
                      className="flex min-h-[38px] min-w-[92px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-red-400/85 bg-red-950/90 px-3 text-[11px] font-bold text-red-100 uppercase hover:bg-red-800/80"
                    >
                      <span>Land Heli</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startPose('sit')}
                      style={customBtnStyle('sit')}
                      className={`flex min-h-[36px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase sm:min-h-[40px] sm:min-w-[96px] sm:text-xs ${
                        bodyPoseUi === 'sit' || bodyPoseUi === 'sit_bed'
                          ? 'border-sky-300 bg-sky-600/80 text-white'
                          : 'border-sky-400/75 bg-[#07162a]/88 text-sky-100'
                      }`}
                    >
                      <BedDouble className="h-3.5 w-3.5" />
                      <span>{bodyPoseUi === 'sit' || bodyPoseUi === 'sit_bed' ? 'Stand' : 'Sit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startPose('sleep')}
                      style={customBtnStyle('sleep')}
                      className={`flex min-h-[36px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase sm:min-h-[40px] sm:min-w-[96px] sm:text-xs ${
                        bodyPoseUi === 'sleep'
                          ? 'border-indigo-300 bg-indigo-600/85 text-white'
                          : 'border-indigo-400/75 bg-[#0f102b]/88 text-indigo-100'
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" />
                      <span>{bodyPoseUi === 'sleep' ? 'Wake' : 'Sleep Zzz'}</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        simRef.current.jumpHeld = true;
                        handleJump();
                      }}
                      onPointerUp={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      onPointerCancel={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      onPointerLeave={() => {
                        simRef.current.jumpHeld = false;
                      }}
                      style={customBtnStyle('jump')}
                      className={`flex min-h-[38px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase active:scale-95 sm:min-h-[42px] sm:min-w-[96px] sm:text-xs ${
                        parachuteUi
                          ? 'border-cyan-300 bg-cyan-700/90 text-white'
                          : inAirHighUi
                          ? 'border-amber-300 bg-amber-700/90 text-white'
                          : 'border-emerald-400/85 bg-[#072617]/88 text-emerald-100 hover:bg-emerald-800/80'
                      }`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                      <span>
                        {onZiplineUi || onCoasterUi || inBoatUi
                          ? 'Exit Ride'
                          : parachuteUi
                          ? 'Cut Chute'
                          : inAirHighUi
                          ? 'Open Chute'
                          : bodyPoseUi !== 'none'
                          ? 'Stand Up'
                          : 'Jump'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setRunning(true);
                      }}
                      onPointerUp={() => setRunning(false)}
                      onPointerCancel={() => setRunning(false)}
                      onPointerLeave={() => setRunning(false)}
                      style={customBtnStyle('run')}
                      className={`flex min-h-[38px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase sm:min-h-[42px] sm:min-w-[96px] sm:text-xs ${
                        running
                          ? 'border-amber-300 bg-amber-600/80 text-white'
                          : 'border-stone-500 bg-black/78 text-stone-100'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>Run</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* 3D Pose / Sleeping Status Pill (lets player orbit camera & watch 3D sleeping/sitting!) */}
      {(bodyPoseUi !== 'none' || sleepingOverlay) && (
        <div
          className="fixed bottom-28 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 border border-indigo-400/80 bg-black/88 px-4 py-2 text-xs text-stone-100 shadow-xl"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <Moon className="h-4 w-4 text-indigo-300" />
          <span className="font-bold tracking-wider uppercase text-indigo-100">
            {bodyPoseUi === 'sleep'
              ? poseBedLabel
                ? `Sleeping on ${poseBedLabel}`
                : '3D Sleeping Animation'
              : poseBedLabel
              ? `Sitting on Top of ${poseBedLabel}`
              : 'Sitting'}
          </span>
          <span className="text-[10px] text-sky-300 tabular-nums">
            Energy {Math.round(stats.energy)}%
          </span>
          {poseBedLabel && (
            <button
              type="button"
              onClick={() => startPose(bodyPoseUi === 'sleep' ? 'sit' : 'sleep', nearBedUi)}
              className="cursor-pointer border border-sky-400/75 bg-sky-900/50 px-2.5 py-1 text-[10px] font-bold text-sky-100 uppercase hover:bg-sky-800/70"
            >
              {bodyPoseUi === 'sleep' ? 'Sit on Bed' : 'Sleep Zzz'}
            </button>
          )}
          <button
            type="button"
            onClick={standUpFromPose}
            className="cursor-pointer border border-emerald-400/80 bg-emerald-700/45 px-2.5 py-1 text-[10px] font-bold text-emerald-100 uppercase hover:bg-emerald-600/60"
          >
            Stand / Wake
          </button>
        </div>
      )}

      {/* RP Jumpscare Death Overlay with Retry */}
      {rpKilledBy && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-70 flex flex-col items-center justify-center bg-black/90 px-6 text-center text-stone-100 backdrop-blur-sm"
        >
          <Skull className="mb-3 h-12 w-12 text-red-400" />
          <h2 className="font-display text-3xl font-bold tracking-wider text-red-200 uppercase sm:text-5xl">
            {rpKilledBy === 'High Fall' ? 'Fell From a High Place!' : 'Killed in Pizzeria RP!'}
          </h2>
          <p className="mt-2 text-xs text-stone-300 sm:text-sm">
            {rpKilledBy === 'High Fall' ? (
              'You fell from too high up — press Respawn to recover back in town.'
            ) : (
              <>
                Caught by <span className="font-bold text-amber-300">{rpKilledBy}</span> inside Freddy&apos;s Pizzeria.
              </>
            )}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={handleRetryRpDeath}
              className="flex min-h-[46px] cursor-pointer items-center gap-2 border border-red-300 bg-red-600/40 px-7 font-display text-lg font-bold tracking-wider text-red-100 uppercase hover:bg-red-500/55"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => {
                simRef.current.ended = true;
                onExit();
              }}
              className="min-h-[46px] cursor-pointer border border-stone-600 bg-stone-900 px-5 font-display text-sm font-bold tracking-wider text-stone-200 uppercase hover:border-stone-300"
            >
              Exit
            </button>
          </div>
        </div>
      )}

      {/* Interactive Building Modals */}
      <WorldInteractModals
        modal={activeModal}
        venueLabel={venueLabel}
        cash={stats.cash}
        ownedHouse={Boolean(stats.ownedHouse)}
        ownedHotel={Boolean(stats.ownedHotel)}
        workingRp={workingRp}
        shopGear={shopGear}
        feedbackMsg={modalMsg}
        onClose={() => setActiveModal('none')}
        onWorkSolo3D={handleStartSoloWork}
        onToggleWorkRp={handleToggleWorkRp}
        onBuyFood={handleBuyFood}
        onBuyHouse={handleBuyHouse}
        onSleepFree={handleSleep}
        onGrabHomeSnack={handleGrabHomeSnack}
        onRentHotelRoom={handleRentHotelRoom}
        onBuyHotel={handleBuyHotel}
        onBuyGear={handleBuyGear}
        onGrabKnife={handleGrabKnife}
        onOpenHotelElevator={(v) => {
          setActiveModal('none');
          const s = simRef.current;
          s.py = 0;
          s.vy = 0;
          if (v === 'elevator') {
            s.px = 162.0;
            s.pz = 69.2;
            s.yaw = Math.PI;
            pushCallout('Walk straight ahead into the 3D Brass Elevator!', 2800);
          } else {
            s.px = 168.0;
            s.pz = 56.5;
            s.yaw = -Math.PI / 2;
            pushCallout('Walk inside the 3D Mechanic Control Room on your right!', 2800);
          }
        }}
      />

      {!sleepingOverlay && !rpKilledBy && !photoMode && (
        <ElevatorCabHud
          visible={cabHud.visible}
          currentFloor={cabHud.currentFloor}
          status={cabHud.status}
          customLayout={controlsCfg.layout.elevator}
          onGoFloor={(f) => hotel3dRef.current?.goToFloor(f, (msg) => pushCallout(msg, 2400))}
          onExitHatch={() => {
            if (!hotel3dRef.current) return;
            const out = hotel3dRef.current.escapeHatch((msg) => pushCallout(msg, 2600));
            simRef.current.px = out.x;
            simRef.current.py = out.y;
            simRef.current.pz = out.z;
            simRef.current.vy = 0;
            simRef.current.fallPeakY = out.y;
            simRef.current.pendingLandDrop = 0;
          }}
        />
      )}

      {/* Playable Retro Arcade Cabinet Mini-Game */}
      <ArcadeCabinetModal
        open={activeModal === 'arcade'}
        locationLabel={venueLabel}
        cash={stats.cash}
        onClose={handleCloseModal}
        onAwardCash={handleArcadeCash}
      />

      {/* Numeric Codes Modal (forces numeric keyboard on mobile/tablet) */}
      {activeModal === 'codes' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Codes"
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.9)] w-full max-w-md flex-col border border-sky-500/60 bg-[#0b0e14] p-4 shadow-2xl">
            <CodesPanel variant="dark" onAwardCash={handleAwardBonusCash} />
            <button
              type="button"
              onClick={handleCloseModal}
              className="mt-3 min-h-[40px] w-full cursor-pointer border border-stone-700 bg-stone-900 font-display text-xs font-bold tracking-wider text-stone-200 uppercase hover:border-stone-400"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Live Town Event Top Banner */}
      {activeTownEvent && (
        <div
          className="pointer-events-none fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border border-amber-400/80 bg-black/90 px-3 py-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase"
          style={{ top: 'max(2.9rem, calc(env(safe-area-inset-top) + 2.5rem))' }}
        >
          <span>
            {TOWN_EVENTS.find((e) => e.id === activeTownEvent.id)?.name || 'Town Event'}
          </span>
          <span className="border border-amber-500/50 bg-amber-950/60 px-1.5 font-mono text-white tabular-nums">
            {activeTownEvent.timeLeft}s
          </span>
        </div>
      )}

      {/* Super 3D World Studio Dock: Rooftop Pool, Vents, Stage, Furniture, Pets, Weather, Ferris, Skatepark */}
      {!sleepingOverlay && !rpKilledBy && !photoMode && (
        <SuperWorldDock
          cash={stats.cash}
          inHelicopter={inHeliUi}
          customLayout={controlsCfg.layout.studio}
          onPlaceFurniture={(kind: FurnitureKind, cost: number, label: string) => {
            const s = simRef.current;
            if (!handleSpendDecorCash(cost, label)) return;
            const fx = s.px - Math.sin(s.yaw) * 2.4;
            const fz = s.pz - Math.cos(s.yaw) * 2.4;
            const fy = Math.max(
              hotel3dRef.current?.getSurfaceY(fx, s.py, fz) ?? 0,
              super3dRef.current?.getSurfaceY(fx, s.py, fz, false) ?? 0
            );
            addPlacedFurniture(kind, fx, fy, fz, s.yaw);
            pushCallout(`Placed 3D ${label} right in front of you!`, 2000);
          }}
          onCallHelicopter={() => {
            const s = simRef.current;
            const sup = super3dRef.current;
            if (!sup) return;
            if (s.inHelicopter) {
              openNearAction('super3d');
            } else {
              const hx = s.px + 3.2;
              const hz = s.pz + 2.0;
              const hy = Math.max(
                hotel3dRef.current?.getSurfaceY(hx, s.py, hz) ?? 0,
                sup.getSurfaceY(hx, s.py, hz, false)
              );
              sup.setHeliPose(hx, hy, hz, s.yaw, false);
              pushCallout('3D Helicopter delivered right beside you! Press E to fly!', 2600);
            }
          }}
          onLaunchFirework={() => {
            const s = simRef.current;
            super3dRef.current?.launchFirework(s.px - Math.sin(s.yaw) * 8, s.pz - Math.cos(s.yaw) * 8);
          }}
          onTeleportSpot={(x, y, z, label) => {
            const s = simRef.current;
            if (s.bodyPose !== 'none') standUpFromPose();
            s.driving = false;
            s.inHelicopter = false;
            s.inVent = false;
            s.onFerris = false;
            s.onZipline = false;
            s.onCoaster = false;
            s.inBoat = false;
            s.boatSpeed = 0;
            s.parachuteOpen = false;
            setDriving(false);
            setInHeliUi(false);
            setInVentUi(false);
            setOnFerrisUi(false);
            setOnZiplineUi(false);
            setOnCoasterUi(false);
            setInBoatUi(false);
            setParachuteUi(false);
            setInAirHighUi(false);
            s.px = x;
            s.py = y;
            s.pz = z;
            s.vy = 0;
            s.fallPeakY = y;
            s.pendingLandDrop = 0;
            pushCallout(`Arrived at ${label}!`, 2200);
          }}
          onNotify={(msg) => pushCallout(msg, 2200)}
        />
      )}

      {/* Compact Sky / GPS / Bank Heist / Time HUD */}
      {!sleepingOverlay && !rpKilledBy && !photoMode && (
        <div className="fixed top-14 left-1/2 z-35 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold uppercase sm:top-16">
          <span className="pointer-events-none border border-stone-600/80 bg-black/85 px-2 py-0.5 text-stone-200">
            {skyHud.phase}
          </span>
          {skyHud.showAlt && (
            <span className="pointer-events-none border border-sky-400/80 bg-black/90 px-2 py-0.5 text-sky-200 tabular-nums">
              ALT {skyHud.alt}m
            </span>
          )}
          {skyHud.gpsLabel && skyHud.gpsDist !== null && (
            <button
              type="button"
              onClick={() => patchSuperWorld3DState({ gpsWaypoint: null })}
              title="Click to clear GPS sky beam"
              className="flex cursor-pointer items-center gap-1 border border-cyan-400 bg-cyan-950/90 px-2 py-0.5 text-cyan-100 tabular-nums hover:bg-cyan-900"
            >
              <Navigation className="h-3 w-3 text-cyan-300" />
              <span>
                {skyHud.gpsLabel} {skyHud.gpsDist}m ×
              </span>
            </button>
          )}
          {skyHud.heistLabel && (
            <span className="pointer-events-none border border-red-400 bg-red-950/92 px-2.5 py-0.5 text-amber-200">
              {skyHud.heistLabel}
            </span>
          )}
        </div>
      )}

      {/* Active Mode Labels for Vehicles / Rides / Parachute / Taco Speed */}
      {(inHeliUi ||
        inVentUi ||
        onFerrisUi ||
        onZiplineUi ||
        onCoasterUi ||
        inBoatUi ||
        parachuteUi ||
        speedBoostSec > 0) &&
        !photoMode && (
          <div className="pointer-events-none fixed bottom-36 left-3 z-40 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase">
            {inHeliUi && (
              <span className="border border-red-400 bg-black/90 px-2.5 py-1 text-red-200">
                Helicopter · Jump=Up · Run=Down · E=Land
              </span>
            )}
            {parachuteUi && (
              <span className="border border-cyan-300 bg-black/90 px-2.5 py-1 text-cyan-200">
                Parachute Gliding · Safe Landing
              </span>
            )}
            {onZiplineUi && (
              <span className="border border-amber-300 bg-black/90 px-2.5 py-1 text-amber-200">
                Sky Zipline · Jump to Drop w/ Chute
              </span>
            )}
            {onCoasterUi && (
              <span className="border border-pink-400 bg-black/90 px-2.5 py-1 text-pink-200">
                3D Roller Coaster · Jump/E to Exit
              </span>
            )}
            {inBoatUi && (
              <span className="border border-sky-400 bg-black/90 px-2.5 py-1 text-sky-200">
                Lake Jet Boat · Jump/E to Dock
              </span>
            )}
            {inVentUi && (
              <span className="border border-amber-400 bg-black/90 px-2.5 py-1 text-amber-200">
                3D Air Vent Duct · Crawl to Grate &amp; Press E
              </span>
            )}
            {onFerrisUi && (
              <span className="border border-pink-400 bg-black/90 px-2.5 py-1 text-pink-200">
                Ferris Wheel Gondola · Jump/E to Exit
              </span>
            )}
            {speedBoostSec > 0 && (
              <span className="border border-orange-400 bg-black/90 px-2.5 py-1 text-orange-200 tabular-nums">
                Taco Boost {speedBoostSec}s
              </span>
            )}
          </div>
        )}

      {/* Extras Drawer: Cars, Buddies, Wardrobe, Quests, Radio, Emotes, Weather, Lore, Decor */}
      {!sleepingOverlay && !rpKilledBy && (
        <WorldExtrasBar
          cash={stats.cash}
          ownedHouse={Boolean(stats.ownedHouse)}
          ownedHotel={Boolean(stats.ownedHotel)}
          activeEmote={activeEmote}
          activeEvent={activeTownEvent?.id ?? null}
          onSelectEmote={(em) => {
            setActiveEmote(em);
            if (em === 'sit') startPose('sit');
            else if (em === 'sleep') startPose('sleep');
            else if (em === 'none' && simRef.current.bodyPose !== 'none') standUpFromPose();
            pushCallout(em === 'none' ? 'Emote stopped.' : `Emote: ${em.toUpperCase()}!`, 1500);
          }}
          onSpendCash={handleSpendDecorCash}
          onAwardCash={handleAwardBonusCash}
          onTriggerEvent={handleTriggerTownEvent}
          onNotify={(msg) => pushCallout(msg, 2400)}
          customLayout={controlsCfg.layout.extras}
        />
      )}

      {/* Delivery & Street Race Active Counters */}
      {(deliveryUi || raceUi) && !photoMode && (
        <div
          className="pointer-events-none fixed left-3 z-40 flex flex-col gap-1 text-[10px] font-bold uppercase"
          style={{ top: 'max(4.4rem, calc(env(safe-area-inset-top) + 3.9rem))' }}
        >
          {deliveryUi && (
            <div className="border border-orange-400/80 bg-black/90 px-2.5 py-1 text-orange-200 tabular-nums">
              Pizza → {deliveryUi.name} · {deliveryUi.timeLeft}s
            </div>
          )}
          {raceUi && (
            <div className="border border-cyan-400/80 bg-black/90 px-2.5 py-1 text-cyan-200 tabular-nums">
              Race Gate {raceUi.cpIdx + 1}/{RACE_CHECKPOINTS.length} · {raceUi.elapsedSec.toFixed(1)}s
            </div>
          )}
        </div>
      )}

      {/* Quick-Travel Phone, Bank ATM, Security Cams & Mini-Game Apps */}
      {!sleepingOverlay && !rpKilledBy && !photoMode && (
        <PhoneHudModal
          cash={stats.cash}
          deliveryActive={Boolean(deliveryUi)}
          raceActive={Boolean(raceUi)}
          onFastTravel={handleFastTravel}
          onStartDelivery={handleStartDelivery}
          onStartRace={handleStartRace}
          onOpenMiniGame={setMiniGame}
          onOpenPhotoMode={() => setPhotoMode(true)}
          onSpendCash={handleSpendDecorCash}
          onAwardCash={handleAwardBonusCash}
          onNotify={(msg) => pushCallout(msg, 2400)}
          customLayout={controlsCfg.layout.phone}
        />
      )}

      {/* Playable Fishing, Claw Machine, Neon Bowling & Trophy Gallery */}
      <MiniGamesModal
        active={miniGame}
        cash={stats.cash}
        onClose={() => setMiniGame('none')}
        onAwardCash={handleAwardBonusCash}
        onSpendCash={handleSpendDecorCash}
      />

      {/* Photo Mode & VHS / Night Vision Filters */}
      <PhotoModeOverlay
        open={photoMode}
        onClose={() => setPhotoMode(false)}
        onNotify={(msg) => pushCallout(msg, 2000)}
      />

      {/* Fullscreen SEGA Arcades Game Modal */}
      <SegaArcadeModal
        game={activeModal === 'sega' ? activeSegaGame : null}
        onClose={handleCloseSega}
      />

      {/* In-Game Button Remapping & Screen Layout Editor */}
      <HudLayoutEditor open={remapOpen} onClose={() => setRemapOpen(false)} />

      {/* Screen-Fitted Inventory Hotbar */}
      <InventoryHotbar
        slots={inventory}
        maxSlots={maxSlots}
        slotLabels={slotLabels}
        selectedIndex={selectedSlot}
        hidden={sleepingOverlay || modalOpen || Boolean(rpKilledBy) || Boolean(hidingLockerUi)}
        accent="sky"
        customLayout={controlsCfg.layout.hotbar}
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onUseSelected={handleUseSlot}
        onDropSelected={handleDropSlot}
        walkingBob={running && !driving}
      />

      {/* Stealth Locker Peek Slats, Hold-Breath, Motion Alerts & Power Outage HUD */}
      <LockerStealthHud
        isHiding={Boolean(hidingLockerUi)}
        lockerLabel={hidingLockerUi?.zone}
        holdingBreath={holdingBreathUi}
        breathLevel={breathLevelUi}
        rehideCooldown={rehideCooldownUi}
        spottedAlert={spottedAlertUi}
        bangingAlert={bangingAlertUi}
        motionAlert={motionAlertUi}
        blackoutActive={blackoutUi}
        onHoldBreathStart={() => {
          holdingBreathRef.current = true;
          setHoldingBreathUi(true);
        }}
        onHoldBreathEnd={() => {
          holdingBreathRef.current = false;
          setHoldingBreathUi(false);
        }}
        onExitLocker={() => openNearAction('locker')}
      />

      {/* Equipped Visor / Lens Tint Overlay */}
      {equippedLensUi && (
        <div
          className="pointer-events-none fixed inset-0 z-10 opacity-15"
          style={{ backgroundColor: equippedLensUi }}
        />
      )}

      {/* Millennium 1,000+ Codex, Perks, Titles, Lore, Trivia & 3D Spawner */}
      {!sleepingOverlay && !rpKilledBy && (
        <MillenniumCodexModal
          cash={stats.cash}
          onSpendCash={handleSpendDecorCash}
          onAwardCash={handleAwardBonusCash}
          onNotify={(m) => pushCallout(m, 2200)}
          onPlayEmoteQuip={(q) => pushCallout(q, 2000)}
          onSpawnDecor={(kind) => {
            const s = simRef.current;
            addPlacedFurniture(kind, s.px, s.py, s.pz, s.yaw);
          }}
          customLayout={controlsCfg.layout.codex}
        />
      )}
    </div>
  );
}
