import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowUp, BatteryCharging, Camera, DoorClosed, DoorOpen, EyeOff, Fan, Flashlight, Heart, LogOut, Pause, Sliders, Sparkles, Wrench, Zap } from 'lucide-react';
import CameraMonitor from './CameraMonitor';
import HudLayoutEditor from './HudLayoutEditor';
import InventoryHotbar from './InventoryHotbar';
import { LockerStealthHud } from './LockerStealthHud';
import OnlineChat, { OnlineChatMessage } from './OnlineChat';
import PowerMonitor from './PowerMonitor';
import VentMonitor from './VentMonitor';
import VirtualJoystick from './VirtualJoystick';
import { User } from '../firebase';
import { audioEngine } from '../game/audio';
import { buildHumanAvatarMesh, getAvatarSkin } from '../game/avatarSkins';
import { ChatPrefs, loadChatPrefs } from '../game/chatFilter';
import { ControlsConfig, HudWidgetId, loadControlsConfig, matchesKeyBinding, subscribeControlsConfig } from '../game/controlsConfig';
import { GraphicsQuality, applyGraphicsQuality } from '../game/graphics';
import {
  CoopBotSync,
  CoopNightshiftPayload,
  LiveStateDoc,
  OnlinePlayerState,
  reportNightshiftDowned,
  reviveNightshiftTeammate,
  safeParseJson,
  subscribeLiveRoomState,
  updateMyPlayerTransform,
  upsertLiveRoomState,
} from '../game/onlineSync';
import { buildHeldItemMesh, createRealismEngine3D } from '../game/realismEngine3D';
import {
  InventoryItem,
  addItemToSlots,
  consumeItemAtSlot,
  createItem,
  keyEventToSlotIndex,
  resizeSlotsForDevice,
  useInventorySlotLimit,
} from '../game/inventory';
import {
  MillenniumState,
  loadMillenniumState,
  recordMillenniumStat,
  subscribeMillenniumState,
} from '../game/millenniumCatalog';
import { toLandscapeDelta } from '../game/orientation';
import { ShopGearState } from '../game/shop';
import {
  CAMERA_DESK_INTERACT,
  EXIT_DOOR_POS,
  FREE_ROAM_SPAWN_SPOTS,
  LOCKERS,
  OFFICE_DOOR_SPOTS,
  OFFICE_DOOR_WAIT_SPOTS,
  OFFICE_SPAWN_POS,
  OfficeDoorId,
  PATROL_WAYPOINTS,
  PIZZERIA_TASKS,
  POWER_PANEL_INTERACT,
  SHOWSTAGE_POWER_RESET_POS,
  TaskKind,
  VENT_PANEL_INTERACT,
  WallBox,
  buildFreeRoamWorld,
  hasLineOfSight,
  isInsideOffice,
  preloadSpriteFrames,
  requestKeyedSpriteCanvas,
  resolveCircleCollisions,
  worldPosToCamId,
} from '../game/freeRoam3D';
import {
  ANIMATRONIC_NAMES,
  AnimatronicId,
  AnimatronicState,
  CameraDef,
  NIGHT_DURATION_SECONDS,
  SPRITE_COUNTS,
  VentDoorId,
  VentId,
  createInitialAnimatronics,
  formatHourHeader,
  formatNightTime,
  getSpriteFrame,
} from '../game/types';

export interface OnlineNightshiftCoop {
  user: User;
  roomId: string;
  roomName: string;
  maxPlayers: number;
  playerName: string;
  avatarSkin: string;
  myPlayerState?: OnlinePlayerState | null;
  remotePlayers: OnlinePlayerState[];
  messages: OnlineChatMessage[];
  onSendChat: (text: string, gifUrl?: string, audioUrl?: string) => void;
}

interface FreeRoamModeProps {
  animatronics: AnimatronicState[];
  night: number;
  fasterNights: boolean;
  infinitePower: boolean;
  aggressiveFoxy?: boolean;
  blackoutShift?: boolean;
  overclockedAi?: boolean;
  scanlines: boolean;
  freezeAi: boolean;
  shopGear?: ShopGearState;
  onConsumeGear?: (kind: 'battery_pack' | 'spare_fuse' | 'fizzy_pack') => void;
  lookSensitivity?: number;
  lookClickButton?: 'left' | 'right';
  graphicsQuality?: GraphicsQuality;
  joystickStyle?: 'original' | 'roblox';
  paused?: boolean;
  onlineCoop?: OnlineNightshiftCoop;
  onPause?: () => void;
  onJumpscare: (attackerId: AnimatronicId) => void;
  onSurvive: () => void;
  onExit: () => void;
}

interface BotActor {
  id: AnimatronicId;
  x: number;
  z: number;
  speed: number;
  stunTimer: number;
  ankleBrokenTimer: number;
  ankleCooldown: number;
  fallDir: number;
  fallTilt: number;
  prevAngleToPlayer: number | null;
  dodgeSwing: number;
  stuckTimer: number;
  waypointIdx: number;
  group: THREE.Group;
  spriteMesh: THREE.Mesh;
  planeMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  bobPhase: number;
  appliedFrameUrl: string;
  lockerSweeping: boolean;
  lockerQueue: number[];
  lockerPauseTimer: number;
  lockerTravelTimer: number;
  lockerFoundTimer: number;
  lockerCheckCount: number;
  doorBangTimer: number;
  doorWaitId: OfficeDoorId | null;
  doorWaitTimer: number;
  doorWaitStarted: boolean;
  doorWaitCooldown: number;
  doorWaitEntered: boolean;
  stepTimer: number;
  directRushLocker: boolean;
}

type NearInteract =
  | { kind: 'none' }
  | { kind: 'locker'; id: string; label: string }
  | { kind: 'door'; id: OfficeDoorId; label: string; closed: boolean }
  | { kind: 'task'; id: string; label: string; taskKind: TaskKind; progress: number }
  | { kind: 'cameras' }
  | { kind: 'vents' }
  | { kind: 'power' }
  | { kind: 'reset_power' }
  | { kind: 'revive'; uid: string; name: string }
  | { kind: 'exit'; unlocked: boolean };

type PowerOutPhase = 'none' | 'powerdown' | 'music' | 'pitch_dark';

const _forward = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

const PLAYER_RADIUS = 0.44;
const BOT_RADIUS = 0.52;
const EYE_HEIGHT = 1.68;
const WALK_SPEED = 8.4;
const SPRINT_SPEED = 13.0;
const JUMP_VELOCITY = 9.8;
const GRAVITY = 23.5;
const ANKLE_BREAK_STUN_SECONDS = 4.0;

interface CoopRemoteVisual {
  id: string;
  group: THREE.Group;
  avatarMesh: THREE.Group;
  humanGeos: THREE.BufferGeometry[];
  humanMats: THREE.Material[];
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  heldItemId: string;
  heldFlashOn: boolean;
  heldVisual: ReturnType<typeof buildHeldItemMesh> | null;
  bodyPose: string;
  labelSprite: THREE.Sprite;
  labelMat: THREE.SpriteMaterial;
  labelTex: THREE.CanvasTexture;
  bubbleSprite: THREE.Sprite;
  bubbleMat: THREE.SpriteMaterial;
  bubbleTex: THREE.CanvasTexture;
  lastLabelKey: string;
  lastBubbleText: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  currentYaw: number;
  moveSpeed: number;
  walkPhase: number;
  movingUntil: number;
  avatarSkin: string;
  bubbleUntil: number;
}

function drawCoopNameplate(name: string, skinLabel: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(6, 10, 16, 0.84)';
  ctx.fillRect(16, 6, 224, 52);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 6, 224, 52);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(name.slice(0, 16), 128, 29);
  ctx.fillStyle = '#fde68a';
  ctx.font = '14px sans-serif';
  ctx.fillText(skinLabel.slice(0, 24), 128, 49);
  return c;
}

function drawCoopBubble(text: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 80;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 80);
  if (!text) return c;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fillRect(10, 10, 300, 54);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 300, 54);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(text.slice(0, 26), 160, 44);
  return c;
}

export default function FreeRoamMode({
  animatronics,
  night,
  fasterNights,
  infinitePower,
  aggressiveFoxy = false,
  blackoutShift = false,
  overclockedAi = false,
  scanlines,
  freezeAi,
  shopGear,
  onConsumeGear,
  lookSensitivity = 1.0,
  lookClickButton = 'left',
  graphicsQuality = 'high',
  joystickStyle = 'original',
  paused = false,
  onlineCoop,
  onPause,
  onJumpscare,
  onSurvive,
  onExit,
}: FreeRoamModeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const chatFocusedRef = useRef(false);
  const [chatPrefs, setChatPrefs] = useState<ChatPrefs>(() => loadChatPrefs());
  const onlineCoopRef = useRef(onlineCoop);
  onlineCoopRef.current = onlineCoop;
  const lastNetSentRef = useRef({
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    skin: '',
    name: '',
    held: '',
    flash: true,
    pose: 'stand',
    at: 0,
  });
  const coopLiveDocRef = useRef<LiveStateDoc | null>(null);
  const coopSyncMetaRef = useRef({
    seq: 0,
    lastAppliedSeq: 0,
    lastWriteAt: 0,
    dirty: false,
    startedAtMs: Date.now(),
  });
  const [downedUi, setDownedUi] = useState<{ active: boolean; leftSec: number; attackerName: string }>({
    active: false,
    leftSec: 0,
    attackerName: '',
  });
  const lookDragRef = useRef<{ active: boolean; pointerId: number; lastX: number; lastY: number }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });

  const [elapsedUi, setElapsedUi] = useState(0);
  const [staminaUi, setStaminaUi] = useState(100);
  const [batteryUi, setBatteryUi] = useState(100);
  const [running, setRunning] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [camerasOpen, setCamerasOpen] = useState(false);
  const [ventsOpen, setVentsOpen] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);
  const [powerPage, setPowerPage] = useState<'power' | 'reboot'>('power');
  const [generatingPower, setGeneratingPower] = useState(false);
  const [lightFailed, setLightFailed] = useState(false);
  const [rebootingLight, setRebootingLight] = useState(false);
  const [rebootProgress, setRebootProgress] = useState(0);
  const [powerOutPhaseUi, setPowerOutPhaseUi] = useState<PowerOutPhase>('none');
  const [activeCam, setActiveCam] = useState<CameraDef['id']>('CAM_1A');
  const [activeVent, setActiveVent] = useState<VentId>('VENT_CENTER');
  const [camFlashActive, setCamFlashActive] = useState(false);
  const [zapActive, setZapActive] = useState(false);
  const [ventDoorsClosed, setVentDoorsClosed] = useState<Record<VentDoorId, boolean>>({
    west: false,
    east: false,
  });
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [eightAmReached, setEightAmReached] = useState(false);
  const [nearInteract, setNearInteract] = useState<NearInteract>({ kind: 'none' });
  const [flashPulseTrigger, setFlashPulseTrigger] = useState(0);
  const [closedDoorsCount, setClosedDoorsCount] = useState(0);
  const [tasksDoneCountUi, setTasksDoneCountUi] = useState(0);
  const [statusCallout, setStatusCallout] = useState<string | null>(null);
  const [liveCamLocations, setLiveCamLocations] = useState<Partial<Record<AnimatronicId, CameraDef['id']>>>({});

  // Stealth Locker HUD & Controls Config & Millennium Codex state
  const [holdingBreathUi, setHoldingBreathUi] = useState(false);
  const [breathLevelUi, setBreathLevelUi] = useState(100);
  const [rehideCooldownUi, setRehideCooldownUi] = useState(0);
  const [spottedAlertUi, setSpottedAlertUi] = useState<string | null>(null);
  const [bangingAlertUi, setBangingAlertUi] = useState<string | null>(null);
  const [motionAlertUi, setMotionAlertUi] = useState<string | null>(null);
  const holdingBreathRef = useRef(false);
  const breathLevelRef = useRef(100);
  const rehideCooldownRef = useRef(0);
  const alertTimerRef = useRef(0);
  const motionTimerRef = useRef(0);
  const motionCooldownRef = useRef(5.5);
  const justHidLockerRef = useRef<string | null>(null);
  const loudSlamRef = useRef(false);
  const gaspedRef = useRef(false);
  const bangSfxAccumRef = useRef(0);
  const bangingActiveRef = useRef(false);
  const heartbeatAccumRef = useRef(0);
  const breathStatAccumRef = useRef(0);
  const stepDistAccumRef = useRef(0);
  const [controlsCfg, setControlsCfg] = useState<ControlsConfig>(() => loadControlsConfig());
  const controlsCfgRef = useRef<ControlsConfig>(controlsCfg);
  controlsCfgRef.current = controlsCfg;
  const [remapOpen, setRemapOpen] = useState(false);
  const millenniumStateRef = useRef<MillenniumState>(loadMillenniumState());
  const [equippedTitleUi, setEquippedTitleUi] = useState<string | null>(() => loadMillenniumState().equippedTitle);

  useEffect(() => {
    const unsubCtrl = subscribeControlsConfig((cfg) => {
      controlsCfgRef.current = cfg;
      setControlsCfg(cfg);
    });
    const unsubMill = subscribeMillenniumState((st) => {
      millenniumStateRef.current = st;
      setEquippedTitleUi(st.equippedTitle);
    });
    return () => {
      unsubCtrl();
      unsubMill();
    };
  }, []);

  useEffect(() => {
    if (!onlineCoop?.roomId) return;
    coopLiveDocRef.current = null;
    coopSyncMetaRef.current.lastAppliedSeq = 0;
    return subscribeLiveRoomState(onlineCoop.roomId, 'nightshift', (docData) => {
      coopLiveDocRef.current = docData;
    });
  }, [onlineCoop?.roomId]);

  const { maxSlots, slotLabels } = useInventorySlotLimit();
  const bonusGearRef = useRef({
    battery_pack: shopGear?.batteryPacks ?? 0,
    spare_fuse: shopGear?.spareFuses ?? 0,
    fizzy_pack: shopGear?.fizzyPacks ?? 0,
  });
  const [bonusFusesUi, setBonusFusesUi] = useState(() => shopGear?.spareFuses ?? 0);

  const [inventory, setInventory] = useState<(InventoryItem | null)[]>(() => {
    let slots: (InventoryItem | null)[] = [
      createItem('flashlight', 1),
      createItem('cam_tablet', 1),
      createItem('battery_cell', 2),
      createItem('energy_soda', 2),
      createItem('wrench', 1),
    ];
    if (maxSlots === 11) {
      slots.push(createItem('vent_remote', 1), createItem('spare_fuse', 1));
    }
    slots = resizeSlotsForDevice(slots, maxSlots);

    const extraBatt = shopGear?.batteryPacks ?? 0;
    for (let i = 0; i < extraBatt; i++) {
      slots = addItemToSlots(slots, maxSlots, 'battery_cell', 1).nextSlots;
    }
    const extraSoda = shopGear?.fizzyPacks ?? 0;
    for (let i = 0; i < extraSoda; i++) {
      slots = addItemToSlots(slots, maxSlots, 'energy_soda', 1).nextSlots;
    }
    const extraFuse = shopGear?.spareFuses ?? 0;
    for (let i = 0; i < extraFuse; i++) {
      slots = addItemToSlots(slots, maxSlots, 'spare_fuse', 1).nextSlots;
    }
    return slots;
  });
  const [selectedSlot, setSelectedSlot] = useState(0);
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;
  const heldItemIdRef = useRef<string | null>(null);
  heldItemIdRef.current = inventory[selectedSlot]?.id ?? null;

  useEffect(() => {
    setInventory((prev) => resizeSlotsForDevice(prev, maxSlots));
    setSelectedSlot((idx) => Math.min(idx, maxSlots - 1));
  }, [maxSlots]);

  const tasksDoneRef = useRef<Record<string, boolean>>({});
  const taskProgressRef = useRef<Record<string, number>>({});
  const holdingTaskRef = useRef<boolean>(false);

  const calloutTimerRef = useRef<number | null>(null);
  const pushCallout = useCallback((msg: string, ms = 1900) => {
    setStatusCallout(msg);
    if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => setStatusCallout(null), ms);
  }, []);

  const simRef = useRef({
    px: OFFICE_SPAWN_POS.x,
    py: 0, // vertical height above floor (jump!)
    vy: 0, // vertical velocity
    pz: OFFICE_SPAWN_POS.z, // Always spawns inside the Security Office facing the desk
    yaw: OFFICE_SPAWN_POS.yaw,
    pitch: -0.02,
    bobTime: 0,
    elapsed: 0,
    stamina: 100,
    battery: 100,
    running: false,
    hiding: false,
    camerasOpen: false,
    ventsOpen: false,
    powerOpen: false,
    powerPage: 'power' as 'power' | 'reboot',
    generatingPower: false,
    lightFailed: false,
    lightUseCount: 0,
    rebootingLight: false,
    rebootProgress: 0,
    powerOutPhase: 'none' as PowerOutPhase,
    musicCutoffTimer: 0,
    pitchDarkHuntTimer: 0,
    pendingPowerReset: false,
    flashlightOn: true,
    flashBurstTimer: 0,
    eightAm: false,
    ended: false,
    lastHudPush: 0,
    pendingFlashBurst: false,
    pendingCamFlash: null as CameraDef['id'] | null,
    pendingJump: false,
    activeLockerId: '',
    activeLockerLabel: 'Locker',
    savedPos: { x: OFFICE_SPAWN_POS.x, z: OFFICE_SPAWN_POS.z, yaw: OFFICE_SPAWN_POS.yaw },
    doorClosed: { left: false, right: false, back: false } as Record<OfficeDoorId, boolean>,
    ventClosed: { west: false, east: false } as Record<VentDoorId, boolean>,
    downed: false,
    downedTimer: 0,
    downedBy: null as AnimatronicId | null,
    liveSpeed: 0,
  });

  const propsRef = useRef({
    animatronics,
    fasterNights,
    infinitePower,
    aggressiveFoxy,
    blackoutShift,
    overclockedAi,
    freezeAi,
    shopGear,
    onConsumeGear,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused,
    onPause,
    onJumpscare,
    onSurvive,
    onExit,
    pushCallout,
  });
  propsRef.current = {
    animatronics,
    fasterNights,
    infinitePower,
    aggressiveFoxy,
    blackoutShift,
    overclockedAi,
    freezeAi,
    shopGear,
    onConsumeGear,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused,
    onPause,
    onJumpscare,
    onSurvive,
    onExit,
    pushCallout,
  };

  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      joyVecRef.current = { x: 0, y: 0 };
      lookDragRef.current.active = false;
      lookDragRef.current.pointerId = -1;
      setRunning(false);
    }
  }, [paused]);

  useEffect(() => {
    simRef.current.running = running;
  }, [running]);
  useEffect(() => {
    simRef.current.hiding = hiding;
  }, [hiding]);
  useEffect(() => {
    simRef.current.camerasOpen = camerasOpen;
  }, [camerasOpen]);
  useEffect(() => {
    simRef.current.ventsOpen = ventsOpen;
  }, [ventsOpen]);
  useEffect(() => {
    simRef.current.powerOpen = powerOpen;
  }, [powerOpen]);
  useEffect(() => {
    simRef.current.powerPage = powerPage;
  }, [powerPage]);
  useEffect(() => {
    simRef.current.generatingPower = generatingPower;
  }, [generatingPower]);
  useEffect(() => {
    simRef.current.rebootingLight = rebootingLight;
  }, [rebootingLight]);
  useEffect(() => {
    simRef.current.flashlightOn = flashlightOn;
  }, [flashlightOn]);

  const toggleLocker = useCallback((locker?: { id: string; frontX: number; frontZ: number; facingY: number; label: string }) => {
    const s = simRef.current;
    if (s.camerasOpen || s.ventsOpen || s.powerOpen) return;
    if (s.hiding) {
      audioEngine.playLocker();
      s.px = s.savedPos.x;
      s.pz = s.savedPos.z;
      s.yaw = s.savedPos.yaw;
      s.py = 0;
      s.vy = 0;
      s.hiding = false;
      s.activeLockerId = '';
      holdingBreathRef.current = false;
      setHoldingBreathUi(false);
      rehideCooldownRef.current = 2.0;
      setRehideCooldownUi(2.0);
      setBangingAlertUi(null);
      setHiding(false);
      return;
    }
    if (locker) {
      if (rehideCooldownRef.current > 0.05) {
        pushCallout(`Locker latch cooling (${rehideCooldownRef.current.toFixed(1)}s)`, 1200);
        return;
      }
      const wasSprinting = s.running || s.liveSpeed > WALK_SPEED + 0.8;
      if (wasSprinting) {
        loudSlamRef.current = true;
        audioEngine.playLockerSlamLoud();
      } else {
        audioEngine.playLocker();
      }
      justHidLockerRef.current = locker.id;
      recordMillenniumStat('lockersHidden', 1);
      s.savedPos = { x: locker.frontX, z: locker.frontZ, yaw: -locker.facingY };
      s.px = locker.frontX;
      s.pz = locker.frontZ;
      s.yaw = -locker.facingY;
      s.pitch = -0.02;
      s.activeLockerId = locker.id;
      s.activeLockerLabel = locker.label;
      s.hiding = true;
      s.running = false;
      s.py = 0;
      s.vy = 0;
      setRunning(false);
      setHiding(true);
    }
  }, [pushCallout]);

  const toggleOfficeDoor = useCallback((id: OfficeDoorId) => {
    const s = simRef.current;
    if (s.downed) return;
    if (s.powerOutPhase !== 'none') {
      pushCallout('Power is out! Reset breaker behind Show Stage!', 1800);
      return;
    }
    const next = !s.doorClosed[id];
    s.doorClosed[id] = next;
    coopSyncMetaRef.current.dirty = true;
    audioEngine.playVentDoor(next);
    const count =
      (s.doorClosed.left ? 1 : 0) + (s.doorClosed.right ? 1 : 0) + (s.doorClosed.back ? 1 : 0);
    setClosedDoorsCount(count);
    const meta = OFFICE_DOOR_SPOTS.find((d) => d.id === id);
    if (meta) {
      setNearInteract({ kind: 'door', id: meta.id, label: meta.label, closed: next });
      pushCallout(`${meta.label} ${next ? 'Closed' : 'Opened'}`, 1200);
    }
  }, [pushCallout]);

  const closePowerModal = useCallback(() => {
    const s = simRef.current;
    s.powerOpen = false;
    s.generatingPower = false;
    s.rebootingLight = false;
    setPowerOpen(false);
    setGeneratingPower(false);
    setRebootingLight(false);
    audioEngine.stopWindUpLoop();
    audioEngine.playCameraStatic();
  }, []);

  const handleJump = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused || s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen) return;
    if (s.py <= 0.14) {
      s.vy = JUMP_VELOCITY;
      s.pendingJump = true;
      audioEngine.playJump();
    }
  }, []);

  const findClosestInteractable = useCallback((): { interact: NearInteract; taskDef: (typeof PIZZERIA_TASKS)[number] | null } => {
    const s = simRef.current;
    if (s.downed || s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen) {
      return { interact: { kind: 'none' }, taskDef: null };
    }

    let bestScore = Infinity;
    let bestInteract: NearInteract = { kind: 'none' };
    let bestTaskDef: (typeof PIZZERIA_TASKS)[number] | null = null;

    const consider = (dist: number, limit: number, candidate: NearInteract, taskDef: (typeof PIZZERIA_TASKS)[number] | null = null) => {
      if (dist < limit && dist < bestScore) {
        bestScore = dist;
        bestInteract = candidate;
        bestTaskDef = taskDef;
      }
    };

    // Revive Downed Co-op Teammate!
    const coop = onlineCoopRef.current;
    if (coop) {
      for (const rp of coop.remotePlayers) {
        if (!rp.alive && rp.bodyPose === 'downed') {
          const d = Math.hypot(s.px - rp.x, s.pz - rp.z);
          consider(d, 2.75, { kind: 'revive', uid: rp.id, name: rp.name });
        }
      }
    }

    // Main Power Reset Breaker behind Show Stage (when power is out!)
    if (s.powerOutPhase !== 'none') {
      const distReset = Math.hypot(s.px - SHOWSTAGE_POWER_RESET_POS.x, s.pz - SHOWSTAGE_POWER_RESET_POS.z);
      consider(distReset, 3.6, { kind: 'reset_power' });
    }

    // South Exit Double Doors
    const distExit = Math.hypot(s.px - EXIT_DOOR_POS.x, s.pz - EXIT_DOOR_POS.z);
    consider(distExit, 3.6, { kind: 'exit', unlocked: s.eightAm });

    // Camera Desk, Vent Cams, and Power Terminal (power tablet works while power is not out)
    if (s.powerOutPhase === 'none') {
      consider(Math.hypot(s.px - CAMERA_DESK_INTERACT.x, s.pz - CAMERA_DESK_INTERACT.z), 2.55, { kind: 'cameras' });
      consider(Math.hypot(s.px - VENT_PANEL_INTERACT.x, s.pz - VENT_PANEL_INTERACT.z), 2.1, { kind: 'vents' });
      consider(Math.hypot(s.px - POWER_PANEL_INTERACT.x, s.pz - POWER_PANEL_INTERACT.z), 2.1, { kind: 'power' });
    }

    // 12 Big Steel Lockers (exact closest match wins over nearby walls/doors!)
    for (const lk of LOCKERS) {
      const distFront = Math.hypot(s.px - lk.frontX, s.pz - lk.frontZ);
      const distCenter = Math.hypot(s.px - lk.x, s.pz - lk.z);
      const d = Math.min(distFront, distCenter);
      consider(d, 2.55, { kind: 'locker', id: lk.id, label: lk.label });
    }

    // 3 Office Doors (inside or outside button & doorway threshold)
    for (const d of OFFICE_DOOR_SPOTS) {
      const dist = Math.min(
        Math.hypot(s.px - d.x, s.pz - d.z),
        Math.hypot(s.px - d.btnInX, s.pz - d.btnInZ),
        Math.hypot(s.px - d.btnOutX, s.pz - d.btnOutZ)
      );
      consider(dist, 2.95, { kind: 'door', id: d.id, label: d.label, closed: s.doorClosed[d.id] });
    }

    // 6 Clean / Fix / Repair Tasks
    for (const td of PIZZERIA_TASKS) {
      if (tasksDoneRef.current[td.id]) continue;
      const d = Math.hypot(s.px - td.x, s.pz - td.z);
      consider(
        d,
        3.1,
        {
          kind: 'task',
          id: td.id,
          label: td.label,
          taskKind: td.kind,
          progress: Math.round(taskProgressRef.current[td.id] ?? 0),
        },
        td
      );
    }

    return { interact: bestInteract, taskDef: bestTaskDef };
  }, []);

  const handlePrimaryInteract = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused) return;
    if (s.hiding) {
      toggleLocker();
      return;
    }
    if (s.camerasOpen) {
      audioEngine.playCameraStatic();
      s.camerasOpen = false;
      setCamerasOpen(false);
      return;
    }
    if (s.ventsOpen) {
      audioEngine.playCameraStatic();
      s.ventsOpen = false;
      setVentsOpen(false);
      return;
    }
    if (s.powerOpen) {
      closePowerModal();
      return;
    }

    const { interact } = findClosestInteractable();
    if (interact.kind === 'revive') {
      const coop = onlineCoopRef.current;
      if (coop) {
        void reviveNightshiftTeammate(coop.roomId, interact.uid).then((ok) => {
          if (ok) {
            audioEngine.playClick(920, 0.14, 0.15);
            pushCallout(`Revived ${interact.name}!`, 2200);
          }
        });
      }
      return;
    }
    if (interact.kind === 'reset_power') {
      s.pendingPowerReset = true;
      coopSyncMetaRef.current.dirty = true;
      return;
    }
    if (interact.kind === 'cameras') {
      audioEngine.playCameraStatic();
      s.camerasOpen = true;
      setCamerasOpen(true);
      return;
    }
    if (interact.kind === 'vents') {
      audioEngine.playCameraStatic();
      s.ventsOpen = true;
      setVentsOpen(true);
      return;
    }
    if (interact.kind === 'power') {
      audioEngine.playCameraStatic();
      const defaultPage = propsRef.current.infinitePower ? 'reboot' : 'power';
      s.powerPage = defaultPage;
      s.powerOpen = true;
      setPowerPage(defaultPage);
      setPowerOpen(true);
      return;
    }
    if (interact.kind === 'door') {
      toggleOfficeDoor(interact.id);
      return;
    }
    if (interact.kind === 'locker') {
      const lk = LOCKERS.find((l) => l.id === interact.id);
      if (lk) toggleLocker(lk);
      return;
    }
    if (interact.kind === 'exit' && interact.unlocked) {
      audioEngine.stopPowerOutageAudio();
      audioEngine.stopWindUpLoop();
      s.ended = true;
      propsRef.current.onSurvive();
    }
  }, [closePowerModal, findClosestInteractable, toggleLocker, toggleOfficeDoor]);

  const handleBottomExit = useCallback(() => {
    const s = simRef.current;
    if (s.hiding) {
      toggleLocker();
      return;
    }
    if (s.camerasOpen) {
      audioEngine.playCameraStatic();
      s.camerasOpen = false;
      setCamerasOpen(false);
      return;
    }
    if (s.ventsOpen) {
      audioEngine.playCameraStatic();
      s.ventsOpen = false;
      setVentsOpen(false);
      return;
    }
    if (s.powerOpen) {
      closePowerModal();
      return;
    }
    if (s.eightAm && Math.hypot(s.px - EXIT_DOOR_POS.x, s.pz - EXIT_DOOR_POS.z) < 3.8) {
      audioEngine.stopPowerOutageAudio();
      audioEngine.stopWindUpLoop();
      s.ended = true;
      propsRef.current.onSurvive();
      return;
    }
    audioEngine.stopPowerOutageAudio();
    audioEngine.stopWindUpLoop();
    s.ended = true;
    propsRef.current.onExit();
  }, [closePowerModal, toggleLocker]);

  const handleFlashBurst = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused || s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen) return;
    if (s.lightFailed) {
      pushCallout('Flashlight failed! Use Power Panel to reboot!', 1500);
      return;
    }
    // Flashlight STILL works even during power outage so you can navigate pitch dark behind Show Stage!
    audioEngine.playFlashStun();
    s.flashlightOn = true;
    s.flashBurstTimer = 0.28;
    setFlashlightOn(true);
    s.pendingFlashBurst = true;
    if (!propsRef.current.infinitePower && s.powerOutPhase === 'none') {
      const burstCost = propsRef.current.shopGear?.flashlightCapacitor ? 1.32 : 2.2;
      s.battery = Math.max(0, s.battery - burstCost);
      setBatteryUi(s.battery);
    }
    setFlashPulseTrigger((n) => n + 1);
  }, [pushCallout]);

  const handleUseSlot = useCallback(
    (slotIdx: number) => {
      const s = simRef.current;
      if (propsRef.current.paused || s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen) return;
      const item = inventoryRef.current[slotIdx];
      if (!item) return;

      if (item.id === 'flashlight') {
        handleFlashBurst();
        return;
      }
      if (item.id === 'cam_tablet') {
        if (s.powerOutPhase !== 'none') {
          pushCallout('Power is out! Cameras offline!', 1600);
          return;
        }
        audioEngine.playCameraStatic();
        s.camerasOpen = true;
        setCamerasOpen(true);
        return;
      }
      if (item.id === 'vent_remote') {
        if (s.powerOutPhase !== 'none') {
          pushCallout('Power is out! Vents offline!', 1600);
          return;
        }
        audioEngine.playCameraStatic();
        s.ventsOpen = true;
        setVentsOpen(true);
        return;
      }
      if (item.id === 'battery_cell' || item.id === 'spare_fuse') {
        if (s.powerOutPhase !== 'none') {
          pushCallout('Breaker tripped! Reset main power backstage!', 1800);
          return;
        }
        const gain = item.id === 'battery_cell' ? 25 : 15;
        s.battery = Math.min(100, s.battery + gain);
        setBatteryUi(s.battery);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        if (item.id === 'battery_cell' && bonusGearRef.current.battery_pack > 0) {
          bonusGearRef.current.battery_pack -= 1;
          propsRef.current.onConsumeGear?.('battery_pack');
        } else if (item.id === 'spare_fuse' && bonusGearRef.current.spare_fuse > 0) {
          bonusGearRef.current.spare_fuse -= 1;
          setBonusFusesUi(bonusGearRef.current.spare_fuse);
          propsRef.current.onConsumeGear?.('spare_fuse');
        }
        audioEngine.playClick(720, 0.1, 0.13);
        pushCallout(`${item.name}: +${gain}% Power!`, 1600);
        return;
      }
      if (item.id === 'energy_soda') {
        s.stamina = Math.min(100, s.stamina + 45);
        setStaminaUi(s.stamina);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        if (bonusGearRef.current.fizzy_pack > 0) {
          bonusGearRef.current.fizzy_pack -= 1;
          propsRef.current.onConsumeGear?.('fizzy_pack');
        }
        audioEngine.playClick(640, 0.08, 0.12);
        pushCallout('Fizzy Faz: +45% Stamina!', 1500);
        return;
      }
      if (item.id === 'wrench') {
        audioEngine.playClick(440, 0.06, 0.1);
        pushCallout(
          propsRef.current.shopGear?.goldenWrench
            ? 'Golden Faz-Wrench active: +85% faster task speed!'
            : 'Wrench equipped: +60% faster repair tasks!',
          1600
        );
      }
    },
    [handleFlashBurst, pushCallout]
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
      setRunning(false);
    };
    const down = (e: KeyboardEvent) => {
      if (chatFocusedRef.current || isEditableTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
      }
      keysRef.current.add(k);
      const km = controlsCfgRef.current.keys;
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
      if (k === 'g') {
        handleUseSlot(selectedSlot);
        return;
      }
      if (simRef.current.hiding && (k === 'b' || matchesKeyBinding(e, km.sprint))) {
        if (breathLevelRef.current > 2) {
          holdingBreathRef.current = true;
          setHoldingBreathUi(true);
        }
        return;
      }
      if (matchesKeyBinding(e, km.sprint)) setRunning(true);
      if (matchesKeyBinding(e, km.jump) || e.code === 'Space' || k === 'j') {
        e.preventDefault();
        handleJump();
      }
      if (matchesKeyBinding(e, km.action) || k === 'f') {
        e.preventDefault();
        handleFlashBurst();
      }
      if (matchesKeyBinding(e, km.interact) || k === 'h') {
        handlePrimaryInteract();
      }
      if (k === 'escape') {
        handleBottomExit();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      const km = controlsCfgRef.current.keys;
      if (matchesKeyBinding(e, km.sprint)) setRunning(false);
      if (k === 'b' || matchesKeyBinding(e, km.sprint)) {
        holdingBreathRef.current = false;
        setHoldingBreathUi(false);
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.paused) return;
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
  }, [handleBottomExit, handleFlashBurst, handleJump, handlePrimaryInteract, handleUseSlot, maxSlots, selectedSlot]);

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
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);
    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030306);
    scene.fog = new THREE.FogExp2(0x030306, 0.036);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const defaultEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.025).texture;
    scene.environment = defaultEnvTex;
    pmrem.dispose();

    const normalBgColor = new THREE.Color(0x030306);
    const darkBgColor = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(
      75,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.1,
      125
    );
    camera.position.set(simRef.current.px, EYE_HEIGHT, simRef.current.pz);

    // Bright, punchy First-Person Flashlight cutting through the darker pizzeria
    const flashlight = new THREE.SpotLight(0xfff4d6, 62, 34, Math.PI / 4.2, 0.52, 1.25);
    flashlight.position.set(0, EYE_HEIGHT, 0);
    const flashTarget = new THREE.Object3D();
    scene.add(flashTarget);
    flashlight.target = flashTarget;
    if (!isSoftwareGl) {
      flashlight.castShadow = true;
      flashlight.shadow.mapSize.set(1024, 1024);
      flashlight.shadow.bias = -0.0005;
    }
    scene.add(flashlight);

    // Subtle 3D volumetric flashlight cone halo cutting through fog
    const beamConeGeo = new THREE.ConeGeometry(2.05, 10.5, 20, 1, true);
    beamConeGeo.translate(0, -5.25, 0);
    beamConeGeo.rotateX(Math.PI / 2);
    const beamConeMat = new THREE.MeshBasicMaterial({
      color: 0xfff4d6,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamConeMesh = new THREE.Mesh(beamConeGeo, beamConeMat);
    beamConeMesh.frustumCulled = false;
    scene.add(beamConeMesh);

    const world = buildFreeRoamWorld(maxAniso, isSoftwareGl);
    scene.add(world.group);

    const realism = createRealismEngine3D(scene, {
      outdoor: false,
      isSoftwareGl,
      maxAniso,
    });

    let appliedQuality: GraphicsQuality = propsRef.current.graphicsQuality;
    applyGraphicsQuality({
      renderer,
      scene,
      camera,
      mount,
      quality: appliedQuality,
      isSoftwareGl,
      envTex: defaultEnvTex,
      baseFar: 125,
      darkOut: simRef.current.powerOutPhase === 'pitch_dark',
    });

    let stopPowerdownAudio: (() => void) | null = null;
    const baseHemiIntensity = world.hemiLight.intensity;
    const baseMoonIntensity = world.moonLight.intensity;

    // Keep base solid wall colliders separately for LoS ray checks
    const baseWalls = world.colliders;

    // Build 3D Animatronic Actors (fresh per-mount GPU textures from keyed sprite canvases)
    const botGeos: THREE.BufferGeometry[] = [];
    const botMats: THREE.Material[] = [];
    const spriteTexMap = new Map<string, THREE.CanvasTexture>();
    const planeGeo = new THREE.PlaneGeometry(1.75, 2.42);
    const shadowGeo = new THREE.CircleGeometry(0.75, 20);
    botGeos.push(planeGeo, shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    botMats.push(shadowMat);

    const getFreshSpriteTex = (url: string): THREE.CanvasTexture | null => {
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

    const rawRoster =
      propsRef.current.animatronics.length > 0
        ? propsRef.current.animatronics
        : createInitialAnimatronics(1, 'normal');
    const activeRoster = rawRoster.slice(0, 14);

    const urlsToPreload: string[] = [];
    activeRoster.forEach((a) => {
      const counts = SPRITE_COUNTS[a.id];
      for (let f = 0; f < (counts?.walk ?? 1); f++) urlsToPreload.push(getSpriteFrame(a.id, 'walk', f));
      for (let f = 0; f < (counts?.flash ?? 1); f++) urlsToPreload.push(getSpriteFrame(a.id, 'flash', f));
    });
    preloadSpriteFrames(urlsToPreload);

    const bots: BotActor[] = activeRoster.map((a, idx) => {
      const sp = FREE_ROAM_SPAWN_SPOTS[idx % FREE_ROAM_SPAWN_SPOTS.length];
      const safeSpawn = resolveCircleCollisions(sp.x, sp.z, BOT_RADIUS, baseWalls);
      const grp = new THREE.Group();
      grp.position.set(safeSpawn.x, 0, safeSpawn.z);
      grp.visible = true;

      const startUrl = getSpriteFrame(a.id, 'walk', 0);
      const startTex = getFreshSpriteTex(startUrl);
      const planeMat = new THREE.MeshBasicMaterial({
        map: startTex ?? undefined,
        color: 0xffffff,
        transparent: true,
        opacity: startTex ? 1 : 0,
        alphaTest: 0.06,
        side: THREE.DoubleSide,
        fog: false,
      });
      botMats.push(planeMat);

      const spriteMesh = new THREE.Mesh(planeGeo, planeMat);
      spriteMesh.position.y = 1.24;
      spriteMesh.frustumCulled = false;
      grp.add(spriteMesh);

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.025;
      grp.add(shadowMesh);

      scene.add(grp);
      return {
        id: a.id,
        x: safeSpawn.x,
        z: safeSpawn.z,
        speed: 3.1 + Math.min(20, a.aiLevel) * 0.14,
        stunTimer: 0,
        ankleBrokenTimer: 0,
        ankleCooldown: 0,
        fallDir: idx % 2 === 0 ? 1 : -1,
        fallTilt: 0,
        prevAngleToPlayer: null,
        dodgeSwing: 0,
        stuckTimer: 0,
        waypointIdx: sp.nextWp % PATROL_WAYPOINTS.length,
        group: grp,
        spriteMesh,
        planeMat,
        shadowMesh,
        bobPhase: idx * 1.3,
        appliedFrameUrl: startTex ? startUrl : '',
        lockerSweeping: false,
        lockerQueue: [],
        lockerPauseTimer: 0,
        lockerTravelTimer: 0,
        lockerFoundTimer: 0,
        lockerCheckCount: 0,
        doorBangTimer: 0,
        doorWaitId: null,
        doorWaitTimer: 0,
        doorWaitStarted: false,
        doorWaitCooldown: 0,
        doorWaitEntered: false,
        stepTimer: 0.2 + idx * 0.14,
        directRushLocker: false,
      };
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const coopVisuals = new Map<string, CoopRemoteVisual>();
    const createCoopVisual = (rp: OnlinePlayerState): CoopRemoteVisual => {
      const group = new THREE.Group();
      group.position.set(rp.x, rp.y, rp.z);
      const builtSkin = buildHumanAvatarMesh(rp.avatarSkin, isSoftwareGl);
      group.add(builtSkin.group);

      const skinLabel = getAvatarSkin(rp.avatarSkin).name;
      const labelCanvas = drawCoopNameplate(rp.name, skinLabel);
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 2.7, 0);
      labelSprite.scale.set(2.35, 0.62, 1);
      group.add(labelSprite);

      const bubbleCanvas = drawCoopBubble('');
      const bubbleTex = new THREE.CanvasTexture(bubbleCanvas);
      bubbleTex.colorSpace = THREE.SRGBColorSpace;
      const bubbleMat = new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false });
      const bubbleSprite = new THREE.Sprite(bubbleMat);
      bubbleSprite.position.set(0, 3.38, 0);
      bubbleSprite.scale.set(2.8, 0.72, 1);
      bubbleSprite.visible = false;
      group.add(bubbleSprite);

      scene.add(group);
      const vis: CoopRemoteVisual = {
        id: rp.id,
        group,
        avatarMesh: builtSkin.group,
        humanGeos: builtSkin.geos,
        humanMats: builtSkin.mats,
        leftLegPivot: builtSkin.leftLegPivot,
        rightLegPivot: builtSkin.rightLegPivot,
        leftArmPivot: builtSkin.leftArmPivot,
        rightArmPivot: builtSkin.rightArmPivot,
        heldItemId: '',
        heldFlashOn: false,
        heldVisual: null,
        bodyPose: rp.bodyPose || 'stand',
        labelSprite,
        labelMat,
        labelTex,
        bubbleSprite,
        bubbleMat,
        bubbleTex,
        lastLabelKey: `${rp.name}|${rp.avatarSkin}|${rp.bodyPose}`,
        lastBubbleText: '',
        targetX: rp.x,
        targetY: rp.y,
        targetZ: rp.z,
        targetYaw: rp.yaw,
        currentYaw: rp.yaw,
        moveSpeed: 0,
        walkPhase: 0,
        movingUntil: 0,
        avatarSkin: rp.avatarSkin,
        bubbleUntil: rp.chatBubble ? performance.now() + 4500 : 0,
      };
      if (rp.heldItem) {
        const hv = buildHeldItemMesh(rp.heldItem, rp.heldItem === 'flashlight' && rp.flashlightOn && !isSoftwareGl);
        if (rp.heldItem === 'mask') {
          hv.group.position.set(0, 1.54, 0);
          vis.avatarMesh.add(hv.group);
        } else {
          hv.group.position.set(0, -0.58, -0.14);
          vis.rightArmPivot.add(hv.group);
        }
        if (hv.beamMesh) hv.beamMesh.visible = rp.flashlightOn;
        if (hv.spotLight) hv.spotLight.intensity = rp.flashlightOn ? 38 : 0;
        vis.heldItemId = rp.heldItem;
        vis.heldFlashOn = rp.flashlightOn;
        vis.heldVisual = hv;
      }
      return vis;
    };

    const removeCoopVisual = (id: string) => {
      const v = coopVisuals.get(id);
      if (!v) return;
      if (v.heldVisual) {
        v.heldVisual.group.parent?.remove(v.heldVisual.group);
        v.heldVisual.dispose();
      }
      scene.remove(v.group);
      v.humanGeos.forEach((g) => g.dispose());
      v.humanMats.forEach((m) => m.dispose());
      v.labelMat.dispose();
      v.labelTex.dispose();
      v.bubbleMat.dispose();
      v.bubbleTex.dispose();
      coopVisuals.delete(id);
    };

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let totalTime = 0;
    let spriteAnimClock = 0;
    let prevExitUnlocked = false;
    let wasAirborne = false;
    let landDip = 0;
    let playerStepCd = 0;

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
          envTex: defaultEnvTex,
          baseFar: 125,
          darkOut: s.powerOutPhase === 'pitch_dark',
        });
      }

      if (p.paused) {
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = window.requestAnimationFrame(tick);
        return;
      }

      totalTime += dt;
      spriteAnimClock += dt;

      const coopTick = onlineCoopRef.current;
      const coopHostUid = coopTick
        ? [coopTick.user.uid, ...coopTick.remotePlayers.map((rp) => rp.id)].sort()[0]
        : '';
      const isCoopHost = !coopTick || coopHostUid === coopTick.user.uid;

      // Clock progression toward 8:00 AM (Host-authoritative in co-op)
      if (isCoopHost) {
        const ratio = Math.min(1, s.elapsed / NIGHT_DURATION_SECONDS);
        const clockMult = p.fasterNights ? 1 + ratio * 1.4 : 1;
        s.elapsed = Math.min(NIGHT_DURATION_SECONDS, s.elapsed + dt * clockMult);
        if (s.elapsed >= NIGHT_DURATION_SECONDS && !s.eightAm) {
          s.eightAm = true;
          setEightAmReached(true);
          p.pushCallout('8:00 AM! Head to the SOUTH EXIT DOORS!', 3400);
          coopSyncMetaRef.current.dirty = true;
        }
      }

      if (s.eightAm && !prevExitUnlocked) {
        prevExitUnlocked = true;
        world.exitSignMat.map = world.exitSignOpenTex;
        world.exitSignMat.needsUpdate = true;
        world.exitLight.color.setHex(0x4ade80);
        world.exitLight.intensity = 34;
      }

      world.ceilingFan.rotation.y += dt * (s.powerOutPhase === 'none' ? 4.8 : 0.4);
      realism.update({
        dt,
        time: totalTime,
        playerX: s.px,
        playerY: EYE_HEIGHT + s.py,
        playerZ: s.pz,
        weather: s.powerOutPhase !== 'none' ? 'outage' : 'clear',
        timeMode: 'midnight',
      });

      // Lighting & Pitch-Dark Outage Visuals
      if (s.pendingPowerReset) {
        s.pendingPowerReset = false;
        s.powerOutPhase = 'none';
        s.battery = 100;
        s.musicCutoffTimer = 0;
        s.pitchDarkHuntTimer = 0;
        if (stopPowerdownAudio) {
          stopPowerdownAudio();
          stopPowerdownAudio = null;
        }
        audioEngine.stopPowerOutageAudio();
        audioEngine.playVentDoor(false);
        audioEngine.playClick(760, 0.14, 0.16);
        setPowerOutPhaseUi('none');
        setBatteryUi(100);
        world.powerResetMat.color.setHex(0x22c55e);
        world.powerResetLight.color.setHex(0x22c55e);
        world.powerResetLight.intensity = 3.5;
        p.pushCallout('MAIN POWER RESTORED! (100%)', 2600);
      }

      const outPhase = s.powerOutPhase;
      if (outPhase === 'pitch_dark') {
        scene.background = darkBgColor;
        (scene.fog as THREE.FogExp2).color.copy(darkBgColor);
        (scene.fog as THREE.FogExp2).density = 0.068;
        scene.environment = null;
        world.hemiLight.intensity = 0;
        world.moonLight.intensity = 0;
        world.exitLight.intensity = 0;
        world.powerResetMat.color.setHex(0xef4444);
        world.powerResetLight.color.setHex(0xef4444);
        world.powerResetLight.intensity = 3.8;
        for (let i = 0; i < world.flickerLights.length; i++) {
          world.flickerLights[i].light.intensity = 0;
        }
      } else if (outPhase === 'powerdown' || outPhase === 'music') {
        scene.background = darkBgColor;
        (scene.fog as THREE.FogExp2).color.copy(darkBgColor);
        (scene.fog as THREE.FogExp2).density = 0.048;
        scene.environment = appliedQuality === 'low' ? null : defaultEnvTex;
        world.hemiLight.intensity = baseHemiIntensity * 0.25;
        world.moonLight.intensity = baseMoonIntensity * 0.25;
        world.exitLight.intensity = s.eightAm ? 10 : 6;
        world.powerResetMat.color.setHex(0xef4444);
        world.powerResetLight.color.setHex(0xef4444);
        world.powerResetLight.intensity = 5.0;
        for (let i = 0; i < world.flickerLights.length; i++) {
          world.flickerLights[i].light.intensity = world.flickerLights[i].base * 0.14;
        }
      } else {
        scene.background = normalBgColor;
        (scene.fog as THREE.FogExp2).color.copy(normalBgColor);
        (scene.fog as THREE.FogExp2).density = 0.036;
        scene.environment = appliedQuality === 'low' ? null : defaultEnvTex;
        world.hemiLight.intensity = baseHemiIntensity;
        world.moonLight.intensity = baseMoonIntensity;
        world.exitLight.intensity = s.eightAm ? 34 : 22;
        world.powerResetMat.color.setHex(0x22c55e);
        world.powerResetLight.color.setHex(0x22c55e);
        world.powerResetLight.intensity = 3.5;
        const lowPowerFlicker = !p.infinitePower && s.battery <= 20 ? 0.72 + 0.28 * Math.sin(totalTime * 19) : 1.0;
        for (let i = 0; i < world.flickerLights.length; i++) {
          const fl = world.flickerLights[i];
          const wave = Math.sin(totalTime * fl.speed + fl.phase) * Math.sin(totalTime * 11.3 + fl.phase);
          fl.light.intensity = fl.base * (wave > 0.82 ? 0.58 : 1.0) * lowPowerFlicker;
        }
      }

      // Animate all 3 hazard-striped office doors & build unified activeColliders
      const activeColliders: WallBox[] = baseWalls.slice();
      for (let i = 0; i < world.officeDoors.length; i++) {
        const door = world.officeDoors[i];
        const isClosed = s.powerOutPhase === 'none' && s.doorClosed[door.id];
        const targetY = isClosed ? door.closedY : door.openY;
        door.mesh.position.y = THREE.MathUtils.damp(door.mesh.position.y, targetY, 11, dt);
        door.statusMat.color.setHex(s.powerOutPhase !== 'none' ? 0x52525b : isClosed ? 0xef4444 : 0x22c55e);
        if (isClosed) {
          activeColliders.push(door.collider);
        }
      }

      // Player Movement (custom keybindings + FAST walk & sprint + speed perk) + Jump Gravity
      const stealthPerkActive = millenniumStateRef.current.activeStealthPerkUntil > Date.now();
      const speedPerkMult = millenniumStateRef.current.activeSpeedPerkUntil > Date.now() ? 1.18 : 1.0;

      if (!s.downed && !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen) {
        let jx = joyVecRef.current.x;
        let jy = joyVecRef.current.y;
        const keys = keysRef.current;
        const keyMap = controlsCfgRef.current.keys;
        const hasBound = (bound: string) => {
          const b = bound.toLowerCase();
          if (b === ' ' && keys.has(' ')) return true;
          return keys.has(b);
        };
        if (hasBound(keyMap.forward) || keys.has('arrowup')) jy -= 1;
        if (hasBound(keyMap.backward) || keys.has('arrowdown')) jy += 1;
        if (hasBound(keyMap.left) || keys.has('arrowleft')) jx -= 1;
        if (hasBound(keyMap.right) || keys.has('arrowright')) jx += 1;
        if (keys.has('q')) s.yaw += dt * 2.4 * (p.lookSensitivity || 1);
        if (keys.has('r')) s.yaw -= dt * 2.4 * (p.lookSensitivity || 1);

        const mLen = Math.hypot(jx, jy);
        if (mLen > 1) {
          jx /= mLen;
          jy /= mLen;
        }

        const canSprint = s.running && s.stamina > 1 && mLen > 0.1;
        if (canSprint) s.stamina = Math.max(0, s.stamina - dt * 16);
        else s.stamina = Math.min(100, s.stamina + dt * 20);

        const moveSpeed = (canSprint ? SPRINT_SPEED : WALK_SPEED) * speedPerkMult;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        const moveX = (-sinY * -jy + cosY * jx) * moveSpeed * dt;
        const moveZ = (-cosY * -jy - sinY * jx) * moveSpeed * dt;

        const resolved = resolveCircleCollisions(s.px + moveX, s.pz + moveZ, PLAYER_RADIUS, activeColliders);
        const stepDist = Math.hypot(resolved.x - s.px, resolved.z - s.pz);
        s.liveSpeed = stepDist / dt;
        s.px = resolved.x;
        s.pz = resolved.z;

        if (mLen > 0.15 && s.py <= 0.05) {
          stepDistAccumRef.current += stepDist;
          if (stepDistAccumRef.current >= 2.2) {
            recordMillenniumStat('steps', Math.floor(stepDistAccumRef.current / 2.2));
            stepDistAccumRef.current %= 2.2;
          }
        }

        // Vertical jump physics + landing recoil dip
        if (s.py > 0 || s.vy > 0) {
          wasAirborne = true;
          s.py += s.vy * dt;
          s.vy -= GRAVITY * dt;
          if (s.py <= 0) {
            s.py = 0;
            s.vy = 0;
            if (wasAirborne) {
              landDip = -0.11;
              audioEngine.playPlayerStep('tile');
            }
            wasAirborne = false;
          }
        } else {
          wasAirborne = false;
        }
        landDip = THREE.MathUtils.damp(landDip, 0, 12, dt);

        if (mLen > 0.12 && s.py <= 0.02) {
          s.bobTime += dt * (canSprint ? 16.5 : 12.5);
          playerStepCd -= dt * (canSprint ? 1.45 : 1.0);
          if (playerStepCd <= 0) {
            playerStepCd = 0.42;
            audioEngine.playPlayerStep('tile');
          }
        }

        const targetFov = canSprint ? 85 : s.py > 0.1 ? 79 : 75;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      } else {
        s.stamina = Math.min(100, s.stamina + dt * 20);
        s.liveSpeed = 0;
      }

      // Stealth Locker cooldown, breath-hold gauge, & alert timers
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
      if (s.hiding) {
        if (holdingBreathRef.current) {
          const drainRate = stealthPerkActive ? 11.5 : 19.5;
          breathLevelRef.current = Math.max(0, breathLevelRef.current - dt * drainRate);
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
      } else if (breathLevelRef.current < 100) {
        breathLevelRef.current = Math.min(100, breathLevelRef.current + dt * 32);
        setBreathLevelUi(breathLevelRef.current);
      }

      // Power Monitor Recharge & Flashlight Reboot (2D-faithful!)
      if (!p.infinitePower && s.powerOutPhase === 'none' && s.generatingPower && s.powerOpen && s.powerPage === 'power') {
        s.battery = Math.min(100, s.battery + dt * 11.0);
        if (s.battery >= 100) {
          s.generatingPower = false;
          setGeneratingPower(false);
          audioEngine.stopWindUpLoop();
          p.pushCallout('Power fully charged (100%)', 1600);
        }
      }

      if (s.rebootingLight && s.powerOpen) {
        s.rebootProgress = Math.min(100, s.rebootProgress + dt * 28);
        setRebootProgress(s.rebootProgress);
        if (s.rebootProgress >= 100) {
          s.rebootingLight = false;
          s.lightFailed = false;
          s.lightUseCount = 0;
          s.rebootProgress = 0;
          setRebootingLight(false);
          setLightFailed(false);
          setRebootProgress(0);
          audioEngine.stopWindUpLoop();
          p.pushCallout('Flashlight rebooted!', 1800);
        }
      }

      const blackoutShiftMult = p.blackoutShift ? 1.45 : 1.0;

      // Battery Drain -> Triggers Power Outage when battery reaches 0!
      if (!p.infinitePower && s.powerOutPhase === 'none' && !s.generatingPower) {
        const doorsClosedNow =
          (s.doorClosed.left ? 1 : 0) + (s.doorClosed.right ? 1 : 0) + (s.doorClosed.back ? 1 : 0);
        const flashMult = p.shopGear?.flashlightCapacitor ? 0.6 : 1.0;
        const cryoMult = p.shopGear?.ventCooler ? 0.65 : 1.0;
        const flashDrain =
          s.flashlightOn && !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen ? 0.55 * flashMult : 0;
        const tabletDrain = (s.camerasOpen || s.ventsOpen ? 0.55 : 0) * cryoMult;
        const doorDrain = doorsClosedNow * 0.65 * cryoMult;
        const totalDrain = (0.22 + flashDrain + tabletDrain + doorDrain) * blackoutShiftMult;
        s.battery = Math.max(0, s.battery - dt * totalDrain);

        if (s.battery <= 0.05) {
          s.battery = 0;
          setBatteryUi(0);
          s.doorClosed = { left: false, right: false, back: false };
          setClosedDoorsCount(0);
          s.camerasOpen = false;
          s.ventsOpen = false;
          s.powerOpen = false;
          s.generatingPower = false;
          s.rebootingLight = false;
          setCamerasOpen(false);
          setVentsOpen(false);
          setPowerOpen(false);
          setGeneratingPower(false);
          setRebootingLight(false);
          audioEngine.stopWindUpLoop();

          // Phase 1: Powerdown audio! Keep flashlight usable!
          s.powerOutPhase = 'powerdown';
          s.flashlightOn = true;
          setFlashlightOn(true);
          setPowerOutPhaseUi('powerdown');
          p.pushCallout('POWER OUT! Audio cutoff incoming — reset breaker behind Show Stage!', 3500);

          if (stopPowerdownAudio) stopPowerdownAudio();
          stopPowerdownAudio = audioEngine.playPowerdown(() => {
            if (disposed || simRef.current.ended || simRef.current.powerOutPhase !== 'powerdown') return;
            simRef.current.powerOutPhase = 'music';
            simRef.current.musicCutoffTimer = 6.5 + Math.random() * 11.5; // random long cutoff!
            setPowerOutPhaseUi('music');
            audioEngine.startFreddyMusicBox();
            propsRef.current.pushCallout("Freddy's Music Box... all animatronics are gathering!", 3000);
          });
        }
      }

      // Advance Power Outage music cutoff -> PITCH DARK
      if (s.powerOutPhase === 'music') {
        s.musicCutoffTimer -= dt;
        if (s.musicCutoffTimer <= 0) {
          s.powerOutPhase = 'pitch_dark';
          s.pitchDarkHuntTimer = 1.4;
          setPowerOutPhaseUi('pitch_dark');
          audioEngine.stopFreddyMusicBox();
          audioEngine.playClick(85, 0.09, 0.14);
          p.pushCallout('PITCH DARK! Run behind the Show Stage to reset power!', 3400);
        }
      } else if (s.powerOutPhase === 'pitch_dark' && s.pitchDarkHuntTimer > 0) {
        s.pitchDarkHuntTimer = Math.max(0, s.pitchDarkHuntTimer - dt);
      }

      if (s.flashBurstTimer > 0) {
        s.flashBurstTimer = Math.max(0, s.flashBurstTimer - dt);
      }

      // Position First-Person Camera (or outward peek inside locker slats, or low downed eye height!)
      const activeLkObj = s.hiding ? LOCKERS.find((l) => l.id === s.activeLockerId) : null;
      if (s.hiding && activeLkObj) {
        const outYaw = -activeLkObj.facingY;
        let yawDiff = s.yaw - outYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        yawDiff = Math.max(-0.42, Math.min(0.42, yawDiff));
        s.yaw = outYaw + yawDiff;
        s.pitch = Math.max(-0.18, Math.min(0.18, s.pitch));
        camera.position.set(activeLkObj.frontX, EYE_HEIGHT - 0.1, activeLkObj.frontZ);
      } else if (s.downed) {
        camera.position.set(s.px, 0.62, s.pz);
      } else {
        const moveBob = !s.camerasOpen && !s.ventsOpen && !s.powerOpen && s.py <= 0.02 ? Math.sin(s.bobTime) * 0.055 : 0;
        const idleBreath = Math.sin(totalTime * 1.7) * 0.015;
        camera.position.set(s.px, EYE_HEIGHT + s.py + moveBob + idleBreath + landDip, s.pz);
      }
      _forward.set(
        -Math.sin(s.yaw) * Math.cos(s.pitch),
        Math.sin(s.pitch),
        -Math.cos(s.yaw) * Math.cos(s.pitch)
      );
      _lookTarget.copy(camera.position).add(_forward);
      camera.lookAt(_lookTarget);

      const lensHex = millenniumStateRef.current.equippedLensColor;
      if (lensHex) {
        flashlight.color.set(lensHex);
        beamConeMat.color.set(lensHex);
      } else {
        flashlight.color.setHex(0xfff4d6);
        beamConeMat.color.setHex(0xfff4d6);
      }

      flashlight.position.copy(camera.position);
      const canEmitFlash = s.flashlightOn && !s.lightFailed && !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen;
      const lowBatSag =
        !p.infinitePower && s.battery <= 20 && s.powerOutPhase === 'none'
          ? Math.sin(totalTime * 23) * Math.sin(totalTime * 7.1) > 0.72
            ? 0.45
            : 1.0
          : 1.0;
      const baseFlash = canEmitFlash ? (s.powerOutPhase === 'pitch_dark' ? 88 : 66) * lowBatSag : 0;
      flashlight.intensity = s.flashBurstTimer > 0 ? 165 : baseFlash;
      flashTarget.position.copy(camera.position).addScaledVector(_forward, 7);

      beamConeMesh.visible = canEmitFlash && flashlight.intensity > 1;
      if (beamConeMesh.visible) {
        beamConeMesh.position.copy(camera.position);
        beamConeMesh.position.y -= 0.12;
        beamConeMesh.lookAt(flashTarget.position);
        beamConeMat.opacity =
          s.flashBurstTimer > 0 ? 0.14 : (s.powerOutPhase === 'pitch_dark' ? 0.08 : 0.052) * lowBatSag;
      }

      // Handle Flashlight Stun Burst (wall-aware LoS so you flash cleanly down halls & doorways!)
      if (s.pendingFlashBurst) {
        s.pendingFlashBurst = false;
        let hitCount = 0;
        let lastHitName = '';
        for (let i = 0; i < bots.length; i++) {
          const b = bots[i];
          const dx = b.x - s.px;
          const dz = b.z - s.pz;
          const d = Math.hypot(dx, dz);
          if (d < 15.5) {
            const dot = (dx * _forward.x + dz * _forward.z) / Math.max(0.001, d);
            if (dot > 0.42 && hasLineOfSight(s.px, s.pz, b.x, b.z, activeColliders)) {
              b.stunTimer = Math.max(b.stunTimer, 9.5);
              hitCount++;
              lastHitName = ANIMATRONIC_NAMES[b.id];
            }
          }
        }
        if (hitCount > 0) {
          recordMillenniumStat('botsFlashed', hitCount);
          p.pushCallout(
            hitCount === 1 ? `Flashed ${lastHitName}! (9.5s stun)` : `Flashed ${hitCount} animatronics!`,
            1800
          );
        }
      }

      // Handle Camera Tablet Flash inside Free Roam (really stuns bots in that camera room!)
      if (s.pendingCamFlash) {
        const camRoom = s.pendingCamFlash;
        s.pendingCamFlash = null;
        let hitCount = 0;
        for (let i = 0; i < bots.length; i++) {
          if (worldPosToCamId(bots[i].x, bots[i].z) === camRoom) {
            bots[i].stunTimer = Math.max(bots[i].stunTimer, 9.0);
            hitCount++;
          }
        }
        p.pushCallout(
          hitCount > 0 ? `Camera Flash stunned ${hitCount} in ${camRoom.replace('CAM_', 'CAM ')}!` : 'Camera Flash fired — room clear',
          1700
        );
      }

      const playerJustJumped = s.pendingJump;
      s.pendingJump = false;

      // Locate Freddy (or lead bot) so all animatronics gather next to Freddy during power outage!
      const freddyBot = bots.find((bt) => bt.id === 'freddy') ?? bots[0];
      const outageGathering = s.powerOutPhase === 'powerdown' || s.powerOutPhase === 'music';
      const pitchDarkFreeze = s.powerOutPhase === 'pitch_dark' && s.pitchDarkHuntTimer > 0;

      // Capture one-frame stealth signals & consume after scanning bots
      const justHidId = justHidLockerRef.current;
      const slamNow = loudSlamRef.current;
      const gaspedNow = gaspedRef.current;
      justHidLockerRef.current = null;
      loudSlamRef.current = false;
      gaspedRef.current = false;

      if (motionCooldownRef.current > 0) motionCooldownRef.current = Math.max(0, motionCooldownRef.current - dt);
      let anyBangingThisFrame = false;
      let bangingNameThisFrame = '';
      let nearestBotDist = Infinity;

      const aiSpeedGlobalMult = p.overclockedAi ? 1.24 : 1.0;

      // Update Animatronics: Outage Gathering, Door Wait (10s), Seen-Hiding Locker Rush, Solid Wall Collisions, Ankle Break, Contact Jumpscare
      let killerId: AnimatronicId | null = null;
      const frameIdx = Math.floor(spriteAnimClock * 6.5);

      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        if (b.ankleCooldown > 0) b.ankleCooldown = Math.max(0, b.ankleCooldown - dt);
        const distToPlayerRaw = Math.hypot(s.px - b.x, s.pz - b.z);
        if (distToPlayerRaw < nearestBotDist) nearestBotDist = distToPlayerRaw;

        if (!p.freezeAi) {
          // Periodic security camera motion alert when a bot stalks close to a hall or doorway
          if (motionCooldownRef.current <= 0 && distToPlayerRaw < 15.5 && b.stunTimer <= 0 && b.ankleBrokenTimer <= 0) {
            const camZone = worldPosToCamId(b.x, b.z).replace('CAM_', 'CAM ');
            setMotionAlertUi(`CAM MOTION: ${ANIMATRONIC_NAMES[b.id]} near ${camZone}`);
            motionTimerRef.current = 3.8;
            motionCooldownRef.current = 7.5;
            audioEngine.playCameraMotionBeep();
          }

          if (outageGathering || pitchDarkFreeze) {
            b.stunTimer = 0;
            b.ankleBrokenTimer = 0;
            b.lockerSweeping = false;
            b.directRushLocker = false;
            b.doorWaitId = null;
            b.doorWaitTimer = 0;
            b.doorWaitStarted = false;

            if (outageGathering && freddyBot) {
              if (b === freddyBot) {
                const spot = OFFICE_DOOR_WAIT_SPOTS.left;
                const dToSpot = Math.hypot(spot.x - b.x, spot.z - b.z);
                if (dToSpot > 1.2) {
                  const spd = b.speed * 1.15 * aiSpeedGlobalMult;
                  const nextPos = resolveCircleCollisions(
                    b.x + ((spot.x - b.x) / dToSpot) * spd * dt,
                    b.z + ((spot.z - b.z) / dToSpot) * spd * dt,
                    BOT_RADIUS,
                    activeColliders
                  );
                  b.x = nextPos.x;
                  b.z = nextPos.z;
                  b.bobPhase += dt * 7;
                } else {
                  b.bobPhase += dt * 3.4;
                }
              } else {
                const ringCount = Math.max(1, bots.length - 1);
                const slot = i < bots.indexOf(freddyBot) ? i : i - 1;
                const angle = -Math.PI * 0.65 + (slot / ringCount) * Math.PI * 1.65;
                const radius = 1.65 + (slot % 2) * 0.65;
                const gx = freddyBot.x + Math.cos(angle) * radius;
                const gz = freddyBot.z + Math.sin(angle) * radius;
                const dg = Math.hypot(gx - b.x, gz - b.z);
                if (dg > 0.35) {
                  const spd = b.speed * 1.45 * aiSpeedGlobalMult;
                  const step = Math.min(dg, spd * dt);
                  const moved = resolveCircleCollisions(
                    b.x + ((gx - b.x) / dg) * step,
                    b.z + ((gz - b.z) / dg) * step,
                    BOT_RADIUS,
                    activeColliders
                  );
                  b.x = moved.x;
                  b.z = moved.z;
                  b.bobPhase += dt * 8.5;
                } else {
                  b.bobPhase += dt * 3.2;
                }
              }
            }
          } else if (b.ankleBrokenTimer > 0) {
            b.ankleBrokenTimer = Math.max(0, b.ankleBrokenTimer - dt);
            if (b.ankleBrokenTimer === 0) {
              b.ankleCooldown = 6.5;
              b.prevAngleToPlayer = null;
              b.dodgeSwing = 0;
            }
          } else if (b.stunTimer > 0) {
            b.stunTimer = Math.max(0, b.stunTimer - dt);
            b.prevAngleToPlayer = null;
            b.dodgeSwing = 0;
          } else {
            const isFoxyBot = b.id === 'foxy' || b.id === 'w_foxy_alt';
            const activeLk = s.hiding && s.activeLockerId ? LOCKERS.find((l) => l.id === s.activeLockerId) : null;
            const playerIdx = activeLk ? LOCKERS.findIndex((l) => l.id === activeLk.id) : -1;

            // Detect if bot SAW player enter locker (or heard loud sprint slam / breath gasp)
            if (activeLk && !b.directRushLocker) {
              const distToLk = Math.hypot(activeLk.frontX - b.x, activeLk.frontZ - b.z);
              const sawEnter =
                justHidId === activeLk.id &&
                distToLk < 21 &&
                hasLineOfSight(b.x, b.z, activeLk.frontX, activeLk.frontZ, activeColliders);
              const heardSlam = justHidId === activeLk.id && slamNow && distToLk < 13.5;
              const heardGasp = gaspedNow && distToLk < 17.5;
              const heardBreathingNear = !holdingBreathRef.current && distToLk < 3.4;

              if (sawEnter || heardSlam || heardGasp || heardBreathingNear) {
                b.directRushLocker = true;
                b.lockerSweeping = true;
                b.lockerQueue = playerIdx >= 0 ? [playerIdx] : [];
                b.lockerPauseTimer = 0;
                b.lockerTravelTimer = 0;
                b.lockerFoundTimer = 0;
                b.doorBangTimer = 0;
                const reason = sawEnter
                  ? `${ANIMATRONIC_NAMES[b.id]} SAW YOU HIDE — Coming for your locker!`
                  : heardSlam
                  ? `${ANIMATRONIC_NAMES[b.id]} HEARD THE LOCKER SLAM!`
                  : heardGasp
                  ? `${ANIMATRONIC_NAMES[b.id]} HEARD YOU GASP!`
                  : `${ANIMATRONIC_NAMES[b.id]} HEARD YOU BREATHING!`;
                setSpottedAlertUi(reason);
                alertTimerRef.current = 4.2;
              }
            }

            // Foxy sweeps lockers OR any bot rushing a spotted locker goes straight there!
            if (s.hiding && s.activeLockerId && (isFoxyBot || b.directRushLocker)) {
              if (!b.lockerSweeping) {
                const queue: number[] = [];
                for (let li = 0; li < LOCKERS.length; li++) {
                  if (li !== playerIdx) queue.push(li);
                }
                for (let k = queue.length - 1; k > 0; k--) {
                  const j = Math.floor(Math.random() * (k + 1));
                  const tmp = queue[k];
                  queue[k] = queue[j];
                  queue[j] = tmp;
                }
                if (playerIdx >= 0) queue.push(playerIdx);
                b.lockerSweeping = true;
                b.lockerQueue = queue;
                b.lockerPauseTimer = 0;
                b.lockerTravelTimer = 0;
                b.lockerFoundTimer = 0;
                b.lockerCheckCount = 0;
                b.doorBangTimer = 0;
                b.prevAngleToPlayer = null;
                b.dodgeSwing = 0;
                p.pushCallout(`${ANIMATRONIC_NAMES[b.id]} is checking every locker...`, 2400);
              }

              if (b.lockerFoundTimer > 0) {
                b.lockerFoundTimer = Math.max(0, b.lockerFoundTimer - dt);
                b.bobPhase += dt * 15;
                anyBangingThisFrame = true;
                bangingNameThisFrame = ANIMATRONIC_NAMES[b.id];
                if (b.lockerFoundTimer === 0) {
                  killerId = b.id;
                }
              } else if (b.lockerPauseTimer > 0) {
                b.lockerPauseTimer = Math.max(0, b.lockerPauseTimer - dt);
                b.bobPhase += dt * 8;
                if (b.lockerPauseTimer === 0 && b.lockerQueue.length > 0) {
                  b.lockerQueue.shift();
                  b.lockerTravelTimer = 0;
                  b.stuckTimer = 0;
                }
              } else if (b.lockerQueue.length > 0) {
                const targetIdx = b.lockerQueue[0];
                const lk = LOCKERS[targetIdx];
                const isPlayerLocker = lk.id === s.activeLockerId;
                const distLk = Math.hypot(lk.frontX - b.x, lk.frontZ - b.z);

                if (distLk < 1.75 && hasLineOfSight(b.x, b.z, lk.frontX, lk.frontZ, activeColliders)) {
                  b.lockerTravelTimer = 0;
                  b.stuckTimer = 0;
                  b.lockerCheckCount += 1;
                  audioEngine.playLockerBang();
                  if (isPlayerLocker) {
                    b.lockerFoundTimer = b.directRushLocker ? 1.85 : 0.75;
                    anyBangingThisFrame = true;
                    bangingNameThisFrame = ANIMATRONIC_NAMES[b.id];
                    p.pushCallout(`${ANIMATRONIC_NAMES[b.id]} IS BANGING ON YOUR LOCKER!`, 1900);
                  } else {
                    b.lockerPauseTimer = p.aggressiveFoxy && isFoxyBot ? 0.55 : 0.95;
                    p.pushCallout(
                      `${ANIMATRONIC_NAMES[b.id]} checked ${lk.label} (${b.lockerCheckCount}/${LOCKERS.length})`,
                      1500
                    );
                  }
                } else {
                  b.lockerTravelTimer += dt;
                  const dx = lk.frontX - b.x;
                  const dz = lk.frontZ - b.z;
                  const len = Math.hypot(dx, dz) || 1;
                  const foxyMult = isFoxyBot && p.aggressiveFoxy ? 1.25 : 1.0;
                  const spd = b.speed * (b.directRushLocker ? 1.85 : 1.68) * foxyMult * aiSpeedGlobalMult;
                  const stepX = (dx / len) * spd * dt;
                  const stepZ = (dz / len) * spd * dt;

                  const moved = resolveCircleCollisions(b.x + stepX, b.z + stepZ, BOT_RADIUS, activeColliders);
                  const movedDist = Math.hypot(moved.x - b.x, moved.z - b.z);
                  b.x = moved.x;
                  b.z = moved.z;

                  if (moved.hit && movedDist < spd * dt * 0.35) {
                    b.stuckTimer += dt;
                    const altX = -stepZ * 1.2;
                    const altZ = stepX * 1.2;
                    const slide = resolveCircleCollisions(b.x + altX, b.z + altZ, BOT_RADIUS, activeColliders);
                    b.x = slide.x;
                    b.z = slide.z;

                    if (isPlayerLocker && b.stuckTimer > 2.2) {
                      b.doorBangTimer -= dt;
                      if (b.doorBangTimer <= 0) {
                        b.doorBangTimer = 2.4;
                        audioEngine.playLockerBang();
                        p.pushCallout(`${ANIMATRONIC_NAMES[b.id]} is banging on the closed door!`, 1600);
                      }
                    } else if (!isPlayerLocker && b.stuckTimer > 2.4) {
                      b.stuckTimer = 0;
                      b.lockerTravelTimer = 0;
                      b.lockerCheckCount += 1;
                      b.lockerQueue.shift();
                    }
                  } else {
                    b.stuckTimer = Math.max(0, b.stuckTimer - dt);
                  }

                  if (!isPlayerLocker && b.lockerTravelTimer > 8.5) {
                    b.stuckTimer = 0;
                    b.lockerTravelTimer = 0;
                    b.lockerCheckCount += 1;
                    b.lockerQueue.shift();
                  }
                  b.bobPhase += dt * 11;
                }
              }
            } else {
              if (b.lockerSweeping) {
                b.lockerSweeping = false;
                b.directRushLocker = false;
                b.lockerQueue = [];
                b.lockerPauseTimer = 0;
                b.lockerTravelTimer = 0;
                b.lockerFoundTimer = 0;
              }

              const distPlayer = distToPlayerRaw;
              const playerInOffice = isInsideOffice(s.px, s.pz);
              const botInOffice = isInsideOffice(b.x, b.z);
              const canSee = !s.hiding && distPlayer < 14.5 && hasLineOfSight(b.x, b.z, s.px, s.pz, activeColliders);
              const chasing = canSee || (!s.hiding && distPlayer < 7.5);

              if (b.doorWaitCooldown > 0) b.doorWaitCooldown = Math.max(0, b.doorWaitCooldown - dt);

              // Cancel door-wait cleanly whenever the player leaves the office
              if (!playerInOffice) {
                b.doorWaitId = null;
                b.doorWaitTimer = 0;
                b.doorWaitStarted = false;
                b.doorWaitEntered = false;
              }

              // ONLY when the player is INSIDE the office: animatronics stand at the office door & wait 10s before walking in!
              if (playerInOffice && !s.hiding && !botInOffice && !b.doorWaitEntered && (chasing || b.doorWaitId !== null)) {
                if (!b.doorWaitId && b.doorWaitCooldown <= 0) {
                  let bestId: OfficeDoorId = 'left';
                  let bestD = Infinity;
                  for (const id of ['left', 'right', 'back'] as OfficeDoorId[]) {
                    const ws = OFFICE_DOOR_WAIT_SPOTS[id];
                    const d = Math.hypot(ws.x - b.x, ws.z - b.z);
                    if (d < bestD) {
                      bestD = d;
                      bestId = id;
                    }
                  }
                  b.doorWaitId = bestId;
                  b.doorWaitStarted = false;
                  b.doorWaitTimer = 10.0;
                }

                if (b.doorWaitId) {
                  const waitSpot = OFFICE_DOOR_WAIT_SPOTS[b.doorWaitId];
                  if (s.doorClosed[b.doorWaitId]) {
                    // Closed door blocks and repels the waiting animatronic!
                    audioEngine.playVentDoor(true);
                    p.pushCallout(`${waitSpot.label} blocked ${ANIMATRONIC_NAMES[b.id]}!`, 1800);
                    b.doorWaitId = null;
                    b.doorWaitStarted = false;
                    b.doorWaitTimer = 0;
                    b.doorWaitCooldown = 7.5;
                    b.waypointIdx = (b.waypointIdx + 2) % PATROL_WAYPOINTS.length;
                    continue;
                  }

                  const distWait = Math.hypot(waitSpot.x - b.x, waitSpot.z - b.z);
                  if (distWait <= 1.35) {
                    if (!b.doorWaitStarted) {
                      b.doorWaitStarted = true;
                      b.doorWaitTimer = 10.0;
                      audioEngine.playFootstep();
                      p.pushCallout(
                        `${ANIMATRONIC_NAMES[b.id]} is waiting at the ${waitSpot.label}! (10s)`,
                        2600
                      );
                    }
                    b.doorWaitTimer = Math.max(0, b.doorWaitTimer - dt);
                    b.bobPhase += dt * 3.8;
                    if (b.doorWaitTimer <= 0) {
                      b.doorWaitEntered = true;
                      b.doorWaitId = null;
                      b.doorWaitStarted = false;
                      p.pushCallout(`${ANIMATRONIC_NAMES[b.id]} entered the office!`, 2000);
                    }
                    continue;
                  } else {
                    const dx = waitSpot.x - b.x;
                    const dz = waitSpot.z - b.z;
                    const len = Math.hypot(dx, dz) || 1;
                    const spd = b.speed * 1.42;
                    const stepX = (dx / len) * spd * dt;
                    const stepZ = (dz / len) * spd * dt;
                    const nextPos = resolveCircleCollisions(b.x + stepX, b.z + stepZ, BOT_RADIUS, activeColliders);
                    if (!isInsideOffice(nextPos.x, nextPos.z)) {
                      b.x = nextPos.x;
                      b.z = nextPos.z;
                    }
                    b.bobPhase += dt * 8.5;
                    continue;
                  }
                }
              }

              // ANKLE BREAK CHECK! Requires a deliberate close-range sprint cross-up OR moving jump dodge in LoS.
              b.dodgeSwing *= Math.pow(0.18, dt);
              if (chasing && distPlayer < 2.85 && b.ankleCooldown <= 0 && hasLineOfSight(s.px, s.pz, b.x, b.z, activeColliders)) {
                const curAngle = Math.atan2(s.pz - b.z, s.px - b.x);
                if (b.prevAngleToPlayer !== null) {
                  let angleStep = curAngle - b.prevAngleToPlayer;
                  while (angleStep > Math.PI) angleStep -= Math.PI * 2;
                  while (angleStep < -Math.PI) angleStep += Math.PI * 2;
                  b.dodgeSwing += angleStep;
                }
                b.prevAngleToPlayer = curAngle;

                const jumpedDodge =
                  (playerJustJumped || s.py > 0.72) && s.liveSpeed > 6.5 && distPlayer < 2.25;
                const sharpStrafeDodge =
                  Math.abs(b.dodgeSwing) > 0.92 && s.liveSpeed > 8.6 && distPlayer < 2.6;

                if (jumpedDodge || sharpStrafeDodge) {
                  b.ankleBrokenTimer = ANKLE_BREAK_STUN_SECONDS;
                  b.fallDir = b.dodgeSwing >= 0 ? 1 : -1;
                  b.prevAngleToPlayer = null;
                  b.dodgeSwing = 0;
                  audioEngine.playAnkleBreak();
                  p.pushCallout(`ANKLE BROKEN! ${ANIMATRONIC_NAMES[b.id]} fell (4s stun)`, 2200);
                  continue;
                }
              } else {
                b.prevAngleToPlayer = null;
                b.dodgeSwing = 0;
              }

              let tx = PATROL_WAYPOINTS[b.waypointIdx].x;
              let tz = PATROL_WAYPOINTS[b.waypointIdx].z;

              if (chasing) {
                tx = s.px;
                tz = s.pz;
              } else if (Math.hypot(tx - b.x, tz - b.z) < 1.2) {
                b.waypointIdx = (b.waypointIdx + 1) % PATROL_WAYPOINTS.length;
              }

              const dx = tx - b.x;
              const dz = tz - b.z;
              const len = Math.hypot(dx, dz) || 1;
              const isFoxyChase = b.id === 'foxy' || b.id === 'w_foxy_alt';
              const spd =
                (chasing ? b.speed * 1.48 : b.speed * 0.85) *
                (isFoxyChase && p.aggressiveFoxy ? 1.24 : 1.0) *
                aiSpeedGlobalMult;
              const stepX = (dx / len) * spd * dt;
              const stepZ = (dz / len) * spd * dt;

              // Solid wall + closed-door collision for EVERY animatronic!
              const moved = resolveCircleCollisions(b.x + stepX, b.z + stepZ, BOT_RADIUS, activeColliders);
              const movedDist = Math.hypot(moved.x - b.x, moved.z - b.z);
              if (playerInOffice && !b.doorWaitEntered && !botInOffice && isInsideOffice(moved.x, moved.z)) {
                // Hold outside threshold until 10s door-wait completes
                b.stuckTimer = 0;
              } else {
                b.x = moved.x;
                b.z = moved.z;
              }

              // Smart slide / waypoint switch if blocked by a wall or closed door
              if (moved.hit && movedDist < spd * dt * 0.35) {
                b.stuckTimer += dt;
                const altX = -stepZ * 1.1;
                const altZ = stepX * 1.1;
                const slide = resolveCircleCollisions(b.x + altX, b.z + altZ, BOT_RADIUS, activeColliders);
                if (!(playerInOffice && !b.doorWaitEntered && !botInOffice && isInsideOffice(slide.x, slide.z))) {
                  b.x = slide.x;
                  b.z = slide.z;
                }
                if (b.stuckTimer > 0.7) {
                  b.stuckTimer = 0;
                  b.waypointIdx = (b.waypointIdx + 1 + (i % 3)) % PATROL_WAYPOINTS.length;
                }
              } else {
                b.stuckTimer = Math.max(0, b.stuckTimer - dt);
              }

              b.bobPhase += dt * (chasing ? 10 : 6);

              // Contact jumpscare check (safe if hiding, ankle-broken, stunned, or jumping cleanly high over!)
              if (
                !s.hiding &&
                s.py < 1.05 &&
                Math.hypot(s.px - b.x, s.pz - b.z) < 1.18 &&
                hasLineOfSight(s.px, s.pz, b.x, b.z, activeColliders)
              ) {
                killerId = b.id;
              }
            }
          }

          // Distance-attenuated 3D character footstep thud when moving nearby
          if (b.stunTimer <= 0 && b.ankleBrokenTimer <= 0 && b.lockerFoundTimer <= 0) {
            b.stepTimer -= dt;
            if (b.stepTimer <= 0) {
              b.stepTimer = 0.42 + (i % 3) * 0.05;
              if (distToPlayerRaw < 18.5) {
                audioEngine.playCharacterFootstep(b.id, distToPlayerRaw);
              }
            }
          }
        }

        const isFallen = b.ankleBrokenTimer > 0;
        const isStun = b.stunTimer > 0 || isFallen;
        const url = getSpriteFrame(b.id, isStun ? 'flash' : 'walk', frameIdx + i);
        if (url !== b.appliedFrameUrl) {
          const readyTex = getFreshSpriteTex(url);
          if (readyTex) {
            b.appliedFrameUrl = url;
            b.planeMat.map = readyTex;
            b.planeMat.opacity = 1;
            b.planeMat.needsUpdate = true;
            const img = readyTex.image as HTMLCanvasElement;
            if (img && img.width > 0 && img.height > 0) {
              const aspect = Math.max(0.55, Math.min(1.45, img.width / img.height));
              b.spriteMesh.scale.set((2.42 * aspect) / 1.75, 1, 1);
            }
          }
        }

        // Smooth dramatic fall animation when ankle-broken!
        const targetTilt = isFallen ? b.fallDir * 1.46 : 0;
        b.fallTilt = THREE.MathUtils.damp(b.fallTilt, targetTilt, 10, dt);
        b.spriteMesh.rotation.z = b.fallTilt;
        b.spriteMesh.position.y = THREE.MathUtils.damp(b.spriteMesh.position.y, isFallen ? 0.52 : 1.24, 10, dt);

        const jitterX = isStun && !isFallen ? Math.sin(totalTime * 55) * 0.08 : 0;
        const bounceY = isFallen ? 0 : Math.abs(Math.sin(b.bobPhase)) * 0.08;
        b.group.position.set(b.x + jitterX, bounceY, b.z);
        b.group.lookAt(camera.position.x, b.group.position.y, camera.position.z);
      }

      if (anyBangingThisFrame) {
        if (!bangingActiveRef.current) {
          bangingActiveRef.current = true;
          setBangingAlertUi(`${bangingNameThisFrame} IS BANGING ON THE LOCKER!`);
        }
        bangSfxAccumRef.current += dt;
        if (bangSfxAccumRef.current >= 0.45) {
          bangSfxAccumRef.current = 0;
          audioEngine.playLockerBang();
        }
      } else if (bangingActiveRef.current) {
        bangingActiveRef.current = false;
        setBangingAlertUi(null);
      }

      // Proximity Heartbeat while hiding when any animatronic prowls close
      if (s.hiding && nearestBotDist < 8.5) {
        heartbeatAccumRef.current -= dt;
        if (heartbeatAccumRef.current <= 0) {
          const proximity = Math.max(0.25, Math.min(1, 1 - nearestBotDist / 8.5));
          heartbeatAccumRef.current = 0.85 - proximity * 0.45;
          audioEngine.playHeartbeat(proximity);
        }
      }

      // Apply synced animatronics & shared co-op state when non-host
      const incomingDoc = coopLiveDocRef.current;
      if (coopTick && incomingDoc && incomingDoc.status !== 'idle') {
        const meta = coopSyncMetaRef.current;
        if (incomingDoc.seq > meta.lastAppliedSeq) {
          meta.lastAppliedSeq = incomingDoc.seq;
          meta.seq = Math.max(meta.seq, incomingDoc.seq);
          const payload = safeParseJson<CoopNightshiftPayload | null>(incomingDoc.stateJson, null);
          if (payload) {
            // Merge tasks union
            let tasksAdded = false;
            for (const tid of payload.doneTaskIds ?? []) {
              if (!tasksDoneRef.current[tid]) {
                tasksDoneRef.current[tid] = true;
                tasksAdded = true;
              }
            }
            if (tasksAdded) {
              setTasksDoneCountUi(Object.values(tasksDoneRef.current).filter(Boolean).length);
            }

            // Apply remote door/vent changes even if host
            if (incomingDoc.updatedByUid !== coopTick.user.uid) {
              if (
                s.doorClosed.left !== payload.leftDoor ||
                s.doorClosed.right !== payload.rightDoor ||
                s.doorClosed.back !== payload.backDoor
              ) {
                s.doorClosed.left = Boolean(payload.leftDoor);
                s.doorClosed.right = Boolean(payload.rightDoor);
                s.doorClosed.back = Boolean(payload.backDoor);
                setClosedDoorsCount(
                  (s.doorClosed.left ? 1 : 0) + (s.doorClosed.right ? 1 : 0) + (s.doorClosed.back ? 1 : 0)
                );
              }
              if (s.ventClosed.west !== payload.ventWest || s.ventClosed.east !== payload.ventEast) {
                s.ventClosed.west = Boolean(payload.ventWest);
                s.ventClosed.east = Boolean(payload.ventEast);
                setVentDoorsClosed({ west: s.ventClosed.west, east: s.ventClosed.east });
              }
            }

            if (!isCoopHost) {
              if (Math.abs(payload.clockSec - s.elapsed) > 1.5) s.elapsed = payload.clockSec;
              else s.elapsed = THREE.MathUtils.lerp(s.elapsed, payload.clockSec, 0.25);
              if (s.elapsed >= NIGHT_DURATION_SECONDS && !s.eightAm) {
                s.eightAm = true;
                setEightAmReached(true);
                p.pushCallout('8:00 AM! Head to the SOUTH EXIT DOORS!', 3400);
              }
              if (!s.generatingPower) {
                s.battery = THREE.MathUtils.lerp(s.battery, payload.power, 0.3);
              }
              if (incomingDoc.status === 'powerout' && s.powerOutPhase === 'none') {
                s.powerOutPhase = 'pitch_dark';
                setPowerOutPhaseUi('pitch_dark');
              } else if (incomingDoc.status === 'active' && s.powerOutPhase !== 'none') {
                s.pendingPowerReset = true;
              }
            }
          }
        }
        if (!isCoopHost && incomingDoc.stateJson) {
          const payload = safeParseJson<CoopNightshiftPayload | null>(incomingDoc.stateJson, null);
          if (payload?.bots) {
            for (let i = 0; i < bots.length; i++) {
              const b = bots[i];
              const sb = payload.bots[b.id];
              if (sb) {
                b.x = THREE.MathUtils.damp(b.x, sb.x, 9, dt);
                b.z = THREE.MathUtils.damp(b.z, sb.z, 9, dt);
                b.stunTimer = Math.max(0, sb.stun);
              }
            }
          }
        }
      }

      // If downed in co-op: count down bleedout OR recover immediately when teammate revives us!
      if (s.downed && coopTick) {
        if (coopTick.myPlayerState?.alive && coopTick.myPlayerState.bodyPose !== 'downed') {
          s.downed = false;
          s.downedTimer = 0;
          s.downedBy = null;
          setDownedUi({ active: false, leftSec: 0, attackerName: '' });
          audioEngine.playClick(880, 0.14, 0.15);
          p.pushCallout('REVIVED BY TEAMMATE! Keep moving!', 2400);
        } else {
          s.downedTimer = Math.max(0, s.downedTimer - dt);
          if (Math.ceil(s.downedTimer) !== downedUi.leftSec) {
            setDownedUi((prev) => (prev.active ? { ...prev, leftSec: Math.ceil(s.downedTimer) } : prev));
          }
          const anyAliveMate = coopTick.remotePlayers.some((rp) => rp.alive && rp.bodyPose !== 'downed');
          if (s.downedTimer <= 0 || !anyAliveMate) {
            if (stopPowerdownAudio) {
              stopPowerdownAudio();
              stopPowerdownAudio = null;
            }
            audioEngine.stopPowerOutageAudio();
            audioEngine.stopWindUpLoop();
            s.ended = true;
            p.onJumpscare(s.downedBy ?? 'freddy');
            return;
          }
        }
      }

      if (killerId && !s.downed) {
        const aliveTeammates = coopTick
          ? coopTick.remotePlayers.filter((rp) => rp.alive && rp.bodyPose !== 'downed')
          : [];
        if (coopTick && aliveTeammates.length > 0) {
          s.downed = true;
          s.downedTimer = 18.0;
          s.downedBy = killerId;
          s.running = false;
          setRunning(false);
          const killerName = ANIMATRONIC_NAMES[killerId] || killerId;
          setDownedUi({ active: true, leftSec: 18, attackerName: killerName });
          audioEngine.playJumpscare();
          void reportNightshiftDowned(coopTick.user, coopTick.roomId, killerName);
          p.pushCallout(`DOWNED by ${killerName}! Teammates have 18s to [E] Revive you!`, 3400);
        } else {
          if (stopPowerdownAudio) {
            stopPowerdownAudio();
            stopPowerdownAudio = null;
          }
          audioEngine.stopPowerOutageAudio();
          audioEngine.stopWindUpLoop();
          s.ended = true;
          p.onJumpscare(killerId);
          return;
        }
      }

      // Animate 3D Task Station beacons & handle Clean / Fix / Repair progress
      const workingTask = !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen && (holdingTaskRef.current || keysRef.current.has('e'));
      let nearTaskDef: (typeof PIZZERIA_TASKS)[number] | null = null;
      let nearTaskDist = 3.1;
      for (let ti = 0; ti < PIZZERIA_TASKS.length; ti++) {
        const td = PIZZERIA_TASKS[ti];
        const done = Boolean(tasksDoneRef.current[td.id]);
        const tobj = world.taskObjects[ti];
        if (tobj) {
          if (s.powerOutPhase === 'pitch_dark') {
            tobj.light.intensity = 0;
          } else if (done) {
            tobj.beaconMat.color.setHex(0x22c55e);
            tobj.light.color.setHex(0x22c55e);
            tobj.light.intensity = s.powerOutPhase === 'none' ? 4.2 : 1.0;
          } else {
            const pulse = 0.65 + 0.35 * Math.sin(totalTime * 4.5 + ti * 1.4);
            tobj.light.intensity = (s.powerOutPhase === 'none' ? 6.5 : 1.8) * pulse;
          }
        }
        if (!done) {
          const d = Math.hypot(s.px - td.x, s.pz - td.z);
          if (d < nearTaskDist) {
            nearTaskDist = d;
            nearTaskDef = td;
          }
        }
      }

      if (nearTaskDef && workingTask) {
        const prevProg = taskProgressRef.current[nearTaskDef.id] ?? 0;
        const baseSpeed = heldItemIdRef.current === 'wrench' ? 74 : 46;
        const wrenchBonus = p.shopGear?.goldenWrench ? baseSpeed * 1.85 : baseSpeed;
        const nextProg = Math.min(100, prevProg + dt * wrenchBonus);
        taskProgressRef.current[nearTaskDef.id] = nextProg;
        if (nextProg >= 100 && !tasksDoneRef.current[nearTaskDef.id]) {
          tasksDoneRef.current[nearTaskDef.id] = true;
          coopSyncMetaRef.current.dirty = true;
          holdingTaskRef.current = false;
          const totalDone = Object.values(tasksDoneRef.current).filter(Boolean).length;
          setTasksDoneCountUi(totalDone);
          audioEngine.playClick(640, 0.12, 0.12);
          if (!p.infinitePower && s.powerOutPhase === 'none') {
            s.battery = Math.min(100, s.battery + 8);
          }
          const rewardPool = ['battery_cell', 'energy_soda', 'spare_fuse'] as const;
          const rewardId = rewardPool[totalDone % rewardPool.length];
          setInventory((prev) => addItemToSlots(prev, maxSlots, rewardId, 1).nextSlots);
          p.pushCallout(
            totalDone >= PIZZERIA_TASKS.length
              ? `All ${PIZZERIA_TASKS.length} Tasks Complete! Survive to 8 AM!`
              : s.powerOutPhase === 'none'
              ? `${nearTaskDef.label} Done! (${totalDone}/${PIZZERIA_TASKS.length}) +8% Power`
              : `${nearTaskDef.label} Done! (${totalDone}/${PIZZERIA_TASKS.length})`,
            2400
          );
        }
      }

      // Online Co-op Remote Players & Transform Sync
      const coop = onlineCoopRef.current;
      if (coop) {
        const remoteIds = new Set(coop.remotePlayers.map((rp) => rp.id));
        coopVisuals.forEach((_vis, vid) => {
          if (!remoteIds.has(vid)) removeCoopVisual(vid);
        });
        coop.remotePlayers.forEach((rp) => {
          let vis = coopVisuals.get(rp.id);
          if (!vis) {
            vis = createCoopVisual(rp);
            coopVisuals.set(rp.id, vis);
          }
          if (Math.hypot(rp.x - vis.targetX, rp.z - vis.targetZ) > 0.04) {
            vis.movingUntil = now + 380;
          }
          vis.targetX = rp.x;
          vis.targetY = rp.y;
          vis.targetZ = rp.z;
          vis.targetYaw = rp.yaw;

          if (rp.avatarSkin !== vis.avatarSkin) {
            vis.group.remove(vis.avatarMesh);
            vis.humanGeos.forEach((g) => g.dispose());
            vis.humanMats.forEach((m) => m.dispose());
            const rebuilt = buildHumanAvatarMesh(rp.avatarSkin, isSoftwareGl);
            vis.avatarMesh = rebuilt.group;
            vis.humanGeos = rebuilt.geos;
            vis.humanMats = rebuilt.mats;
            vis.leftLegPivot = rebuilt.leftLegPivot;
            vis.rightLegPivot = rebuilt.rightLegPivot;
            vis.leftArmPivot = rebuilt.leftArmPivot;
            vis.rightArmPivot = rebuilt.rightArmPivot;
            vis.group.add(rebuilt.group);
            vis.avatarSkin = rp.avatarSkin;
          }

          if (rp.chatBubble && rp.chatBubble !== vis.lastBubbleText) {
            vis.lastBubbleText = rp.chatBubble;
            vis.bubbleUntil = now + 4500;
            const nextB = drawCoopBubble(rp.chatBubble);
            vis.bubbleTex.dispose();
            vis.bubbleTex = new THREE.CanvasTexture(nextB);
            vis.bubbleTex.colorSpace = THREE.SRGBColorSpace;
            vis.bubbleMat.map = vis.bubbleTex;
            vis.bubbleMat.needsUpdate = true;
          }

          const isDownedRemote = !rp.alive && rp.bodyPose === 'downed';
          const nextLabelKey = `${rp.name}|${rp.avatarSkin}|${isDownedRemote ? 'downed' : 'ok'}`;
          if (nextLabelKey !== vis.lastLabelKey) {
            vis.lastLabelKey = nextLabelKey;
            const nextC = drawCoopNameplate(
              rp.name,
              isDownedRemote ? 'DOWNED · [E] REVIVE' : getAvatarSkin(rp.avatarSkin).name
            );
            vis.labelTex.dispose();
            vis.labelTex = new THREE.CanvasTexture(nextC);
            vis.labelTex.colorSpace = THREE.SRGBColorSpace;
            vis.labelMat.map = vis.labelTex;
            vis.labelMat.needsUpdate = true;
          }

          if (rp.heldItem !== vis.heldItemId || rp.flashlightOn !== vis.heldFlashOn) {
            if (vis.heldVisual) {
              vis.heldVisual.group.parent?.remove(vis.heldVisual.group);
              vis.heldVisual.dispose();
              vis.heldVisual = null;
            }
            vis.heldItemId = rp.heldItem;
            vis.heldFlashOn = rp.flashlightOn;
            if (rp.heldItem) {
              const hv = buildHeldItemMesh(
                rp.heldItem,
                rp.heldItem === 'flashlight' && rp.flashlightOn && !isSoftwareGl
              );
              if (rp.heldItem === 'mask') {
                hv.group.position.set(0, 1.54, 0);
                vis.avatarMesh.add(hv.group);
              } else {
                hv.group.position.set(0, -0.58, -0.14);
                vis.rightArmPivot.add(hv.group);
              }
              if (hv.beamMesh) hv.beamMesh.visible = rp.flashlightOn;
              if (hv.spotLight) hv.spotLight.intensity = rp.flashlightOn ? 38 : 0;
              vis.heldVisual = hv;
            }
          }

          const oldX = vis.group.position.x;
          const oldZ = vis.group.position.z;
          vis.group.visible = rp.alive || isDownedRemote;
          vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, vis.targetX, 11, dt);
          vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, vis.targetY, 12, dt);
          vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, vis.targetZ, 11, dt);

          const yawDiff = Math.atan2(
            Math.sin(vis.targetYaw - vis.currentYaw),
            Math.cos(vis.targetYaw - vis.currentYaw)
          );
          vis.currentYaw += yawDiff * Math.min(1, dt * 12);
          vis.avatarMesh.rotation.y = vis.currentYaw;
          vis.avatarMesh.rotation.x = THREE.MathUtils.damp(
            vis.avatarMesh.rotation.x,
            isDownedRemote ? -Math.PI * 0.48 : 0,
            10,
            dt
          );

          const instSpd = Math.hypot(vis.group.position.x - oldX, vis.group.position.z - oldZ) / Math.max(dt, 0.001);
          const remDist = Math.hypot(vis.targetX - vis.group.position.x, vis.targetZ - vis.group.position.z);
          const tgtSpd = !isDownedRemote && (remDist > 0.04 || now < vis.movingUntil) ? Math.max(instSpd, 2.2) : 0;
          vis.moveSpeed = THREE.MathUtils.damp(vis.moveSpeed, tgtSpd, 10, dt);
          const isMoving = vis.moveSpeed > 0.35;
          if (isMoving) {
            vis.walkPhase += dt * Math.min(14, Math.max(6, vis.moveSpeed * 1.4));
          }
          const swingAmp = isMoving ? Math.min(0.68, 0.25 + vis.moveSpeed * 0.045) : 0;
          const swing = Math.sin(vis.walkPhase) * swingAmp;
          vis.leftLegPivot.rotation.x = swing;
          vis.rightLegPivot.rotation.x = -swing;
          vis.leftArmPivot.rotation.x = -swing * 0.85;
          vis.rightArmPivot.rotation.x = vis.heldItemId ? -0.55 : swing * 0.85;
          vis.avatarMesh.position.y = isDownedRemote
            ? 0.28
            : isMoving
            ? Math.abs(Math.sin(vis.walkPhase)) * 0.065
            : 0;
          vis.bubbleSprite.visible = (rp.alive || isDownedRemote) && now < vis.bubbleUntil;
        });

        // Push host world state (or any dirty door/vent/task interaction!) to liveState/nightshift
        const meta = coopSyncMetaRef.current;
        if ((isCoopHost && now - meta.lastWriteAt > 360) || meta.dirty) {
          meta.dirty = false;
          meta.lastWriteAt = now;
          meta.seq += 1;
          const botMap: Record<string, CoopBotSync> = {};
          for (let i = 0; i < bots.length; i++) {
            const b = bots[i];
            botMap[b.id] = {
              x: Number(b.x.toFixed(2)),
              z: Number(b.z.toFixed(2)),
              stun: Number(b.stunTimer.toFixed(1)),
              inLocker: b.lockerSweeping,
            };
          }
          const doneIds = Object.keys(tasksDoneRef.current).filter((k) => tasksDoneRef.current[k]);
          const payload: CoopNightshiftPayload = {
            night,
            clockSec: Number(s.elapsed.toFixed(1)),
            power: Math.round(s.battery),
            leftDoor: s.doorClosed.left,
            rightDoor: s.doorClosed.right,
            backDoor: s.doorClosed.back,
            ventWest: s.ventClosed.west,
            ventEast: s.ventClosed.east,
            doneTaskIds: doneIds,
            bots: botMap,
          };
          void upsertLiveRoomState(coop.user, coop.roomId, 'nightshift', {
            status: s.eightAm ? 'win' : s.powerOutPhase !== 'none' ? 'powerout' : 'active',
            leaderUid: coopHostUid,
            leaderName: coop.playerName,
            startedAtMs: meta.startedAtMs,
            endsAtMs: meta.startedAtMs + NIGHT_DURATION_SECONDS * 1000,
            seq: meta.seq,
            payload,
          });
        }

        const myHeld = heldItemIdRef.current ?? '';
        const myPose = s.downed ? 'downed' : 'stand';
        const prevNet = lastNetSentRef.current;
        const moved =
          Math.hypot(s.px - prevNet.x, s.pz - prevNet.z) > 0.05 ||
          Math.abs(s.py - prevNet.y) > 0.04 ||
          Math.abs(s.yaw - prevNet.yaw) > 0.035 ||
          coop.avatarSkin !== prevNet.skin ||
          coop.playerName !== prevNet.name ||
          myHeld !== prevNet.held ||
          s.flashlightOn !== prevNet.flash ||
          myPose !== prevNet.pose;
        if ((moved && now - prevNet.at > 180) || now - prevNet.at > 8_000) {
          lastNetSentRef.current = {
            x: s.px,
            y: s.py,
            z: s.pz,
            yaw: s.yaw,
            skin: coop.avatarSkin,
            name: coop.playerName,
            held: myHeld,
            flash: s.flashlightOn,
            pose: myPose,
            at: now,
          };
          void updateMyPlayerTransform(
            coop.user.uid,
            coop.roomId,
            coop.playerName,
            s.px,
            s.py,
            s.pz,
            s.yaw,
            false,
            coop.avatarSkin,
            true,
            { heldItem: myHeld, flashlightOn: s.flashlightOn, bodyPose: myPose }
          );
        }
      }

      // Sync HUD & closest contextual prompt (~6 Hz)
      if (now - s.lastHudPush > 150) {
        s.lastHudPush = now;
        setElapsedUi(s.elapsed);
        setStaminaUi(s.stamina);
        setBatteryUi(s.battery);

        if (s.camerasOpen) {
          const map: Partial<Record<AnimatronicId, CameraDef['id']>> = {};
          for (let i = 0; i < bots.length; i++) {
            map[bots[i].id] = worldPosToCamId(bots[i].x, bots[i].z);
          }
          setLiveCamLocations(map);
        }

        const { interact } = findClosestInteractable();
        setNearInteract(interact);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (stopPowerdownAudio) stopPowerdownAudio();
      audioEngine.stopPowerOutageAudio();
      audioEngine.stopWindUpLoop();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      Array.from(coopVisuals.keys()).forEach((id) => removeCoopVisual(id));
      realism.dispose();
      world.geometriesToDispose.forEach((g) => g.dispose());
      world.materialsToDispose.forEach((m) => m.dispose());
      world.texturesToDispose.forEach((t) => t.dispose());
      botGeos.forEach((g) => g.dispose());
      botMats.forEach((m) => m.dispose());
      beamConeGeo.dispose();
      beamConeMat.dispose();
      spriteTexMap.forEach((t) => t.dispose());
      spriteTexMap.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [findClosestInteractable, night]);

  const baseRoster =
    animatronics.length > 0 ? animatronics : createInitialAnimatronics(1, 'normal');

  const camBots: AnimatronicState[] = baseRoster.map((a) => ({
    ...a,
    location: liveCamLocations[a.id] ?? 'CAM_1B',
  }));

  return (
    <div
      className="relative h-dvh w-dvw overflow-hidden bg-black touch-none"
      onContextMenu={(e) => {
        if ((propsRef.current.lookClickButton ?? 'left') === 'right') e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (paused) return;
        if ((e.target as HTMLElement).closest('button, [data-joy], [data-hotbar], [data-chat-box], [role="dialog"]')) return;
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
        simRef.current.yaw -= delta.dx * 0.0055 * sens;
        simRef.current.pitch = Math.max(-0.55, Math.min(0.55, simRef.current.pitch - delta.dy * 0.004 * sens));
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

      {flashPulseTrigger > 0 && (
        <div
          key={flashPulseTrigger}
          className="pointer-events-none absolute inset-0 bg-amber-100/24 opacity-0 transition-opacity duration-300"
        />
      )}

      <LockerStealthHud
        isHiding={hiding}
        lockerLabel={simRef.current.activeLockerLabel}
        holdingBreath={holdingBreathUi}
        breathLevel={breathLevelUi}
        rehideCooldown={rehideCooldownUi}
        spottedAlert={spottedAlertUi}
        bangingAlert={bangingAlertUi}
        motionAlert={motionAlertUi}
        blackoutActive={powerOutPhaseUi !== 'none'}
        onHoldBreathStart={() => {
          if (breathLevelRef.current > 2) {
            holdingBreathRef.current = true;
            setHoldingBreathUi(true);
          }
        }}
        onHoldBreathEnd={() => {
          holdingBreathRef.current = false;
          setHoldingBreathUi(false);
        }}
        onExitLocker={() => toggleLocker()}
      />

      <CameraMonitor
        open={camerasOpen}
        activeCam={activeCam}
        onSelectCam={(c) => {
          audioEngine.playCameraStatic();
          setActiveCam(c);
        }}
        onClose={handleBottomExit}
        onFlashCam={() => {
          audioEngine.playFlashStun();
          setCamFlashActive(true);
          simRef.current.pendingCamFlash = activeCam;
          if (!infinitePower) {
            simRef.current.battery = Math.max(0, simRef.current.battery - 2);
            setBatteryUi(simRef.current.battery);
          }
          window.setTimeout(() => setCamFlashActive(false), 450);
        }}
        camFlashActive={camFlashActive}
        animatronics={camBots}
        timeLabel={formatNightTime(elapsedUi)}
        night={night}
        scanlines={scanlines}
        battery={batteryUi}
        infinitePower={infinitePower}
      />

      <VentMonitor
        open={ventsOpen}
        activeVent={activeVent}
        onSelectVent={(v) => {
          audioEngine.playCameraStatic();
          setActiveVent(v);
        }}
        onClose={handleBottomExit}
        onZapVent={() => {
          audioEngine.playVentZap();
          setZapActive(true);
          pushCallout('Vent duct zapped!', 1300);
          window.setTimeout(() => setZapActive(false), 320);
        }}
        zapActive={zapActive}
        ventDoorsClosed={ventDoorsClosed}
        ventDoorClosedTime={{ west: 0, east: 0 }}
        onToggleVentDoor={(door) => {
          setVentDoorsClosed((prev) => {
            const next = !prev[door];
            simRef.current.ventClosed[door] = next;
            coopSyncMetaRef.current.dirty = true;
            audioEngine.playVentDoor(next);
            return { ...prev, [door]: next };
          });
        }}
        animatronics={baseRoster}
        timeLabel={formatNightTime(elapsedUi)}
        night={night}
        scanlines={scanlines}
        battery={batteryUi}
        infinitePower={infinitePower}
      />

      <PowerMonitor
        open={powerOpen}
        page={powerPage}
        onChangePage={(pg) => {
          audioEngine.playClick(540);
          setGeneratingPower(false);
          setRebootingLight(false);
          audioEngine.stopWindUpLoop();
          setPowerPage(pg);
        }}
        onClose={closePowerModal}
        battery={batteryUi}
        generatingPower={generatingPower}
        onToggleGeneratePower={() => {
          setGeneratingPower((prev) => {
            const next = !prev;
            if (next) {
              setRebootingLight(false);
              audioEngine.startWindUpLoop();
            } else {
              audioEngine.stopWindUpLoop();
            }
            return next;
          });
        }}
        lightFailed={lightFailed}
        rebootingLight={rebootingLight}
        rebootProgress={rebootProgress}
        onStartRebootLight={() => {
          if (simRef.current.rebootingLight) return;
          setGeneratingPower(false);
          setRebootProgress(0);
          setRebootingLight(true);
          audioEngine.startWindUpLoop();
        }}
        scanlines={scanlines}
        infinitePower={infinitePower}
      />

      {powerOutPhaseUi === 'pitch_dark' && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0.96) 100%)',
          }}
        />
      )}

      {scanlines && !camerasOpen && !ventsOpen && !powerOpen && (
        <div className="crt-scanlines pointer-events-none fixed inset-0 z-15 opacity-20" />
      )}

      {/* Compact Top HUD (Phone / Tablet / PC safe-area friendly) */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-35 flex items-start justify-between bg-gradient-to-b from-black/88 to-transparent px-3 py-2 text-xs sm:px-5 sm:py-2.5"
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
          <div className="font-display text-xl leading-none font-bold text-stone-100 tabular-nums sm:text-2xl">
            {formatHourHeader(elapsedUi)}
          </div>
          <div className="text-[10px] text-stone-300 sm:text-[11px]">
            {onlineCoop
              ? `${onlineCoop.roomName} · ${onlineCoop.remotePlayers.length + 1}/${onlineCoop.maxPlayers} Players`
              : `Night ${night} · 3D`}{' '}
            · {formatNightTime(elapsedUi)}
            {closedDoorsCount > 0 ? ` · ${closedDoorsCount}/3 Doors` : ''}
            {equippedTitleUi ? ` · ${equippedTitleUi}` : ''}
            {eightAmReached ? ' · GO TO EXIT!' : ''}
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
            <div className={powerOutPhaseUi !== 'none' ? 'font-bold text-red-400' : batteryUi <= 20 && !infinitePower ? 'font-bold text-red-400' : 'text-stone-200'}>
              {powerOutPhaseUi !== 'none'
                ? 'POWER OUT · RESET BACKSTAGE'
                : `Power ${infinitePower ? '∞' : `${Math.round(batteryUi)}%`}`}
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="text-sky-300">Stamina {Math.round(staminaUi)}%</span>
              <span className={tasksDoneCountUi >= PIZZERIA_TASKS.length ? 'font-bold text-emerald-300' : 'text-amber-300'}>
                Tasks {tasksDoneCountUi}/{PIZZERIA_TASKS.length}
              </span>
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
            onClick={handleBottomExit}
            aria-label={onlineCoop ? 'Leave Server' : 'Exit'}
            className={`flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border px-2.5 font-display text-xs font-bold tracking-wider uppercase transition-colors ${
              eightAmReached && !hiding && !camerasOpen && !ventsOpen && !powerOpen && nearInteract.kind === 'exit'
                ? 'border-emerald-300 bg-emerald-700/90 text-white hover:bg-emerald-600'
                : 'border-stone-500/80 bg-black/75 text-stone-100 hover:border-amber-300 hover:text-amber-200'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{onlineCoop ? 'Leave' : 'Exit'}</span>
          </button>
          {onPause && (
            <button
              type="button"
              onClick={onPause}
              title="Pause (P)"
              aria-label="Pause game"
              className="flex h-9 w-9 cursor-pointer touch-manipulation select-none items-center justify-center border border-stone-500/80 bg-black/75 text-stone-100 hover:border-amber-300 hover:text-amber-200 sm:h-9 sm:w-9"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Crisp Action Callout (Door Wait, Task Complete, Ankle Break, Flash Hit, Power Out) */}
      {statusCallout && (
        <div className="pointer-events-none fixed top-11 left-1/2 z-40 max-w-[88vw] -translate-x-1/2 border border-amber-400/70 bg-black/90 px-3 py-1 text-center text-[10px] font-bold tracking-wider text-amber-200 uppercase sm:top-13 sm:text-[11px]">
          {statusCallout}
        </div>
      )}

      {downedUi.active && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-45 mx-auto flex w-fit flex-col items-center gap-1 border-2 border-red-400 bg-[#220608]/95 px-5 py-2.5 text-center shadow-2xl">
          <div className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-red-200 uppercase">
            <Heart className="h-4 w-4 text-red-400" />
            <span>DOWNED BY {downedUi.attackerName} · {downedUi.leftSec}s</span>
          </div>
          <div className="text-[11px] text-stone-200">
            Hold on — a teammate nearby can press <span className="font-bold text-emerald-300">[E]</span> to revive you!
          </div>
        </div>
      )}

      {/* Contextual Interact Prompt lifted cleanly above the Inventory Hotbar */}
      {!hiding && !camerasOpen && !ventsOpen && !powerOpen && nearInteract.kind !== 'none' && (() => {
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
              ? 'fixed z-40'
              : 'fixed bottom-28 left-1/2 z-40 -translate-x-1/2 sm:bottom-30'
          }
          style={posStyle}
        >
          {nearInteract.kind === 'task' && (
            <button
              type="button"
              onPointerDown={() => { holdingTaskRef.current = true; }}
              onPointerUp={() => { holdingTaskRef.current = false; }}
              onPointerCancel={() => { holdingTaskRef.current = false; }}
              onPointerLeave={() => { holdingTaskRef.current = false; }}
              title="Hold to complete task (or hold E)"
              className="relative flex min-h-[42px] min-w-[196px] cursor-pointer touch-manipulation select-none flex-col items-center justify-center overflow-hidden border border-amber-300 bg-[#1a1406]/95 px-5 py-1 font-display text-xs font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/70 sm:text-sm"
            >
              <div
                className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-500/35 transition-[width] duration-100"
                style={{ width: `${nearInteract.progress}%` }}
              />
              <span className="relative z-10 flex items-center gap-1.5">
                {nearInteract.taskKind === 'clean' ? <Sparkles className="h-3.5 w-3.5 text-sky-300" /> : <Wrench className="h-3.5 w-3.5 text-amber-300" />}
                <span>Hold: {nearInteract.label}</span>
              </span>
              <span className="relative z-10 text-[9px] font-normal text-stone-300 tabular-nums">
                {nearInteract.progress}% · +8% Power
              </span>
            </button>
          )}
          {nearInteract.kind === 'door' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className={`flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border px-5 font-display text-sm font-bold tracking-wider uppercase ${
                nearInteract.closed
                  ? 'border-red-300 bg-[#2b0709]/92 text-red-100 hover:bg-red-900/90'
                  : 'border-emerald-300 bg-[#052614]/92 text-emerald-100 hover:bg-emerald-900/90'
              }`}
            >
              {nearInteract.closed ? <DoorClosed className="h-4 w-4" /> : <DoorOpen className="h-4 w-4" />}
              <span>{nearInteract.closed ? `Open ${nearInteract.label}` : `Close ${nearInteract.label}`}</span>
            </button>
          )}
          {nearInteract.kind === 'locker' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-sky-300 bg-[#061826]/92 px-6 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-900/90"
            >
              <EyeOff className="h-4 w-4" />
              <span>Hide</span>
            </button>
          )}
          {nearInteract.kind === 'cameras' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-amber-300 bg-[#1f1606]/92 px-5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/90"
            >
              <Camera className="h-4 w-4" />
              <span>Open Office Cameras</span>
            </button>
          )}
          {nearInteract.kind === 'vents' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-sky-300 bg-[#051a36]/92 px-5 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-900/90"
            >
              <Fan className="h-4 w-4" />
              <span>Open Vent Cameras</span>
            </button>
          )}
          {nearInteract.kind === 'power' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-red-300 bg-[#2b0608]/95 px-5 font-display text-sm font-bold tracking-wider text-red-100 uppercase hover:bg-red-900/90"
            >
              <BatteryCharging className="h-4 w-4" />
              <span>Open Power Panel</span>
            </button>
          )}
          {nearInteract.kind === 'revive' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[44px] cursor-pointer touch-manipulation select-none items-center gap-2 border-2 border-emerald-300 bg-[#052915]/95 px-5 font-display text-sm font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-800/90"
            >
              <Heart className="h-4 w-4 text-rose-400" />
              <span>Revive {nearInteract.name} [E]</span>
            </button>
          )}
          {nearInteract.kind === 'reset_power' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[44px] cursor-pointer touch-manipulation select-none items-center gap-2 border-2 border-red-200 bg-red-800/95 px-5 font-display text-sm font-bold tracking-wider text-white uppercase hover:bg-red-700"
            >
              <BatteryCharging className="h-4 w-4" />
              <span>Reset Main Power</span>
            </button>
          )}
          {nearInteract.kind === 'exit' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              disabled={!nearInteract.unlocked}
              className={`flex min-h-[42px] cursor-pointer touch-manipulation select-none items-center gap-2 border px-5 font-display text-sm font-bold tracking-wider uppercase ${
                nearInteract.unlocked
                  ? 'border-emerald-300 bg-[#052915]/95 text-emerald-100 hover:bg-emerald-800/90'
                  : 'cursor-not-allowed border-red-500/70 bg-[#260707]/92 text-red-200'
              }`}
            >
              <DoorOpen className="h-4 w-4" />
              <span>{nearInteract.unlocked ? 'Leave Restaurant (8:00 AM)' : 'Exit Locked Until 8:00 AM'}</span>
            </button>
          )}
        </div>
        );
      })()}

      {/* Left Virtual Joystick (Original or Roblox style from Settings) */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused}
        hidden={hiding || camerasOpen || ventsOpen || powerOpen}
        accent="amber"
        customLayout={controlsCfg.layout.joystick}
        vecRef={joyVecRef}
      />

      {/* Right Edge Controls: Jump, Run, Flash (lifted above bottom screen blind spot!) */}
      {!hiding && !camerasOpen && !ventsOpen && !powerOpen && (() => {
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
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleJump();
            }}
            title="Jump (Space / J)"
            style={customBtnStyle('jump')}
            className="flex min-h-[34px] min-w-[78px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-emerald-400/85 bg-[#072617]/88 px-2.5 text-[11px] font-bold text-emerald-100 uppercase hover:bg-emerald-800/80 active:scale-95 sm:min-h-[40px] sm:min-w-[96px] sm:px-3 sm:text-xs"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>Jump</span>
          </button>

          <button
            type="button"
            title="Run (Shift)"
            onPointerDown={(e) => {
              e.stopPropagation();
              setRunning(true);
            }}
            onPointerUp={() => setRunning(false)}
            onPointerCancel={() => setRunning(false)}
            onPointerLeave={() => setRunning(false)}
            style={customBtnStyle('run')}
            className={`flex min-h-[34px] min-w-[78px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-2.5 text-[11px] font-bold uppercase sm:min-h-[40px] sm:min-w-[96px] sm:px-3 sm:text-xs ${
              running
                ? 'border-amber-300 bg-amber-600/80 text-white'
                : 'border-stone-500 bg-black/78 text-stone-100'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleFlashBurst();
            }}
            title="Flashlight Stun (F)"
            style={customBtnStyle('flash')}
            className="flex min-h-[34px] min-w-[78px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-amber-400/85 bg-[#291d07]/88 px-2.5 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-900/85 active:scale-95 sm:min-h-[40px] sm:min-w-[96px] sm:px-3 sm:text-xs"
          >
            <Flashlight className="h-3.5 w-3.5" />
            <span>Flash</span>
          </button>
        </div>
        );
      })()}

      {/* Extra Spare Fuse quick-use when Phone 5-slot hotbar is full */}
      {!hiding &&
        !camerasOpen &&
        !ventsOpen &&
        !powerOpen &&
        bonusFusesUi > 0 &&
        !inventory.some((it) => it?.id === 'spare_fuse') && (
          <button
            type="button"
            onClick={() => {
              const s = simRef.current;
              if (s.powerOutPhase !== 'none') {
                pushCallout('Breaker tripped! Reset main power backstage!', 1800);
                return;
              }
              if (bonusGearRef.current.spare_fuse <= 0) return;
              bonusGearRef.current.spare_fuse -= 1;
              setBonusFusesUi(bonusGearRef.current.spare_fuse);
              propsRef.current.onConsumeGear?.('spare_fuse');
              s.battery = Math.min(100, s.battery + 15);
              setBatteryUi(s.battery);
              audioEngine.playClick(720, 0.1, 0.13);
              pushCallout('Spare Fuse: +15% Power!', 1500);
            }}
            className="fixed bottom-16 left-1/2 z-40 -translate-x-1/2 cursor-pointer border border-red-400/80 bg-[#2a0709]/92 px-3 py-1 text-[10px] font-bold tracking-wider text-red-100 uppercase hover:bg-red-900/85"
          >
            Spare Fuse ({bonusFusesUi}) +15%
          </button>
        )}

      {/* Screen-Fitted Inventory Hotbar (5 slots on Phone, 10 slots 1..0 on PC) */}
      <InventoryHotbar
        slots={inventory}
        maxSlots={maxSlots}
        slotLabels={slotLabels}
        selectedIndex={selectedSlot}
        hidden={hiding || camerasOpen || ventsOpen || powerOpen}
        accent="amber"
        customLayout={controlsCfg.layout.hotbar}
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onUseSelected={handleUseSlot}
        onDropSelected={handleDropSlot}
        walkingBob={running}
      />

      {onlineCoop && !camerasOpen && !ventsOpen && !powerOpen && !hiding && (
        <OnlineChat
          messages={onlineCoop.messages}
          prefs={chatPrefs}
          onUpdatePrefs={setChatPrefs}
          onSendMessage={onlineCoop.onSendChat}
          customLayout={controlsCfg.layout.chat}
          onInputFocusChange={(focused) => {
            chatFocusedRef.current = focused;
          }}
        />
      )}

      {/* In-Game 3D HUD Layout, Move & Resize Editor */}
      <HudLayoutEditor open={remapOpen} onClose={() => setRemapOpen(false)} />

      <span className="sr-only">
        Active threats: {baseRoster.map((a) => ANIMATRONIC_NAMES[a.id]).join(', ')}
      </span>
    </div>
  );
}
