import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowUp, BatteryCharging, Camera, DoorClosed, DoorOpen, EyeOff, Fan, Flashlight, LogOut, Pause, Sparkles, Wrench, Zap } from 'lucide-react';
import CameraMonitor from './CameraMonitor';
import InventoryHotbar from './InventoryHotbar';
import PowerMonitor from './PowerMonitor';
import VentMonitor from './VentMonitor';
import VirtualJoystick from './VirtualJoystick';
import { audioEngine } from '../game/audio';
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
  ASSETS,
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

interface FreeRoamModeProps {
  animatronics: AnimatronicState[];
  night: number;
  fasterNights: boolean;
  infinitePower: boolean;
  scanlines: boolean;
  freezeAi: boolean;
  shopGear?: ShopGearState;
  onConsumeGear?: (kind: 'battery_pack' | 'spare_fuse' | 'fizzy_pack') => void;
  lookSensitivity?: number;
  lookClickButton?: 'left' | 'right';
  graphicsQuality?: GraphicsQuality;
  joystickStyle?: 'original' | 'roblox';
  paused?: boolean;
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

export default function FreeRoamMode({
  animatronics,
  night,
  fasterNights,
  infinitePower,
  scanlines,
  freezeAi,
  shopGear,
  onConsumeGear,
  lookSensitivity = 1.0,
  lookClickButton = 'left',
  graphicsQuality = 'high',
  joystickStyle = 'original',
  paused = false,
  onPause,
  onJumpscare,
  onSurvive,
  onExit,
}: FreeRoamModeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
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
    if (maxSlots === 10) {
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
    liveSpeed: 0,
  });

  const propsRef = useRef({
    animatronics,
    fasterNights,
    infinitePower,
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
      setHiding(false);
      return;
    }
    if (locker) {
      audioEngine.playLocker();
      s.savedPos = { x: locker.frontX, z: locker.frontZ, yaw: -locker.facingY };
      s.activeLockerId = locker.id;
      s.activeLockerLabel = locker.label;
      s.hiding = true;
      s.running = false;
      s.py = 0;
      s.vy = 0;
      setRunning(false);
      setHiding(true);
    }
  }, []);

  const toggleOfficeDoor = useCallback((id: OfficeDoorId) => {
    const s = simRef.current;
    if (s.powerOutPhase !== 'none') {
      pushCallout('Power is out! Reset breaker behind Show Stage!', 1800);
      return;
    }
    const next = !s.doorClosed[id];
    s.doorClosed[id] = next;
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
    if (s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen) {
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
    if (interact.kind === 'reset_power') {
      s.pendingPowerReset = true;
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
      if (isEditableTarget(e.target)) return;
      const k = e.key.toLowerCase();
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
      if (k === 'g') {
        handleUseSlot(selectedSlot);
        return;
      }
      if (k === 'shift') setRunning(true);
      if (e.code === 'Space' || k === 'j') {
        e.preventDefault();
        handleJump();
      }
      if (k === 'f') {
        e.preventDefault();
        handleFlashBurst();
      }
      if (k === 'e' || k === 'h') {
        handlePrimaryInteract();
      }
      if (k === 'escape') {
        handleBottomExit();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === 'shift') setRunning(false);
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

    const world = buildFreeRoamWorld(maxAniso, isSoftwareGl);
    scene.add(world.group);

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
      };
    });

    if (!isSoftwareGl) {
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

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let totalTime = 0;
    let spriteAnimClock = 0;
    let prevExitUnlocked = false;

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

      // Clock progression toward 8:00 AM
      const ratio = Math.min(1, s.elapsed / NIGHT_DURATION_SECONDS);
      const clockMult = p.fasterNights ? 1 + ratio * 1.4 : 1;
      s.elapsed = Math.min(NIGHT_DURATION_SECONDS, s.elapsed + dt * clockMult);
      if (s.elapsed >= NIGHT_DURATION_SECONDS && !s.eightAm) {
        s.eightAm = true;
        setEightAmReached(true);
        p.pushCallout('8:00 AM! Head to the SOUTH EXIT DOORS!', 3400);
      }

      if (s.eightAm && !prevExitUnlocked) {
        prevExitUnlocked = true;
        world.exitSignMat.map = world.exitSignOpenTex;
        world.exitSignMat.needsUpdate = true;
        world.exitLight.color.setHex(0x4ade80);
        world.exitLight.intensity = 34;
      }

      world.ceilingFan.rotation.y += dt * (s.powerOutPhase === 'none' ? 4.8 : 0.4);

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
        for (let i = 0; i < world.flickerLights.length; i++) {
          const fl = world.flickerLights[i];
          const wave = Math.sin(totalTime * fl.speed + fl.phase) * Math.sin(totalTime * 11.3 + fl.phase);
          fl.light.intensity = fl.base * (wave > 0.82 ? 0.58 : 1.0);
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

      // Player Movement (FAST walk & sprint!) + Jump Gravity + Solid Wall Collision
      if (!s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen) {
        let jx = joyVecRef.current.x;
        let jy = joyVecRef.current.y;
        const keys = keysRef.current;
        if (keys.has('w') || keys.has('arrowup')) jy -= 1;
        if (keys.has('s') || keys.has('arrowdown')) jy += 1;
        if (keys.has('a') || keys.has('arrowleft')) jx -= 1;
        if (keys.has('d') || keys.has('arrowright')) jx += 1;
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

        const moveSpeed = canSprint ? SPRINT_SPEED : WALK_SPEED;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        const moveX = (-sinY * -jy + cosY * jx) * moveSpeed * dt;
        const moveZ = (-cosY * -jy - sinY * jx) * moveSpeed * dt;

        const resolved = resolveCircleCollisions(s.px + moveX, s.pz + moveZ, PLAYER_RADIUS, activeColliders);
        s.liveSpeed = Math.hypot(resolved.x - s.px, resolved.z - s.pz) / dt;
        s.px = resolved.x;
        s.pz = resolved.z;

        // Vertical jump physics
        if (s.py > 0 || s.vy > 0) {
          s.py += s.vy * dt;
          s.vy -= GRAVITY * dt;
          if (s.py <= 0) {
            s.py = 0;
            s.vy = 0;
          }
        }

        if (mLen > 0.12 && s.py <= 0.02) {
          s.bobTime += dt * (canSprint ? 16.5 : 12.5);
        }

        const targetFov = canSprint ? 85 : s.py > 0.1 ? 79 : 75;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      } else {
        s.stamina = Math.min(100, s.stamina + dt * 20);
        s.liveSpeed = 0;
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
        const totalDrain = 0.22 + flashDrain + tabletDrain + doorDrain;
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

      // Position First-Person Camera (includes Jump height s.py!)
      const bobY = !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen && s.py <= 0.02 ? Math.sin(s.bobTime) * 0.06 : 0;
      camera.position.set(s.px, EYE_HEIGHT + s.py + bobY, s.pz);
      _forward.set(
        -Math.sin(s.yaw) * Math.cos(s.pitch),
        Math.sin(s.pitch),
        -Math.cos(s.yaw) * Math.cos(s.pitch)
      );
      _lookTarget.copy(camera.position).add(_forward);
      camera.lookAt(_lookTarget);

      flashlight.position.copy(camera.position);
      const canEmitFlash = s.flashlightOn && !s.lightFailed && !s.hiding && !s.camerasOpen && !s.ventsOpen && !s.powerOpen;
      const baseFlash = canEmitFlash ? (s.powerOutPhase === 'pitch_dark' ? 88 : 66) : 0;
      flashlight.intensity = s.flashBurstTimer > 0 ? 165 : baseFlash;
      flashTarget.position.copy(camera.position).addScaledVector(_forward, 7);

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

      // Update Animatronics: Outage Gathering, Door Wait (10s), Solid Wall Collisions, Ankle Break, Contact Jumpscare
      let killerId: AnimatronicId | null = null;
      const frameIdx = Math.floor(spriteAnimClock * 6.5);

      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        if (b.ankleCooldown > 0) b.ankleCooldown = Math.max(0, b.ankleCooldown - dt);

        if (!p.freezeAi) {
          if (outageGathering || pitchDarkFreeze) {
            b.stunTimer = 0;
            b.ankleBrokenTimer = 0;
            b.lockerSweeping = false;
            b.doorWaitId = null;
            b.doorWaitTimer = 0;
            b.doorWaitStarted = false;

            if (outageGathering && freddyBot) {
              if (b === freddyBot) {
                // Freddy moves toward outside Left Door (near the office) or faces player at ~4.5m range
                const spot = OFFICE_DOOR_WAIT_SPOTS.left;
                const dToSpot = Math.hypot(spot.x - b.x, spot.z - b.z);
                if (dToSpot > 1.2) {
                  const spd = b.speed * 1.15;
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
                // All other animatronics gather in a tight semicircle next to Freddy!
                const ringCount = Math.max(1, bots.length - 1);
                const slot = i < bots.indexOf(freddyBot) ? i : i - 1;
                const angle = -Math.PI * 0.65 + (slot / ringCount) * Math.PI * 1.65;
                const radius = 1.65 + (slot % 2) * 0.65;
                const gx = freddyBot.x + Math.cos(angle) * radius;
                const gz = freddyBot.z + Math.sin(angle) * radius;
                const dg = Math.hypot(gx - b.x, gz - b.z);
                if (dg > 0.35) {
                  const spd = b.speed * 1.45;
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

            // Foxy checks EVERY OTHER locker across the pizzeria before finding yours!
            if (isFoxyBot && s.hiding && s.activeLockerId) {
              if (!b.lockerSweeping) {
                const playerIdx = LOCKERS.findIndex((lk) => lk.id === s.activeLockerId);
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
                b.bobPhase += dt * 14;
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
                  audioEngine.playLocker();
                  if (isPlayerLocker) {
                    b.lockerFoundTimer = 0.65;
                    p.pushCallout(`${ANIMATRONIC_NAMES[b.id]} found your locker!`, 1800);
                  } else {
                    b.lockerPauseTimer = 0.95;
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
                  const spd = b.speed * 1.68;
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
                        b.doorBangTimer = 2.6;
                        audioEngine.playLocker();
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
                b.lockerQueue = [];
                b.lockerPauseTimer = 0;
                b.lockerTravelTimer = 0;
                b.lockerFoundTimer = 0;
              }

              const distPlayer = Math.hypot(s.px - b.x, s.pz - b.z);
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
              const spd = chasing ? b.speed * 1.48 : b.speed * 0.85;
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

      if (killerId) {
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
      world.geometriesToDispose.forEach((g) => g.dispose());
      world.materialsToDispose.forEach((m) => m.dispose());
      world.texturesToDispose.forEach((t) => t.dispose());
      botGeos.forEach((g) => g.dispose());
      botMats.forEach((m) => m.dispose());
      spriteTexMap.forEach((t) => t.dispose());
      spriteTexMap.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [findClosestInteractable]);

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

      {hiding && (
        <div className="pointer-events-none fixed inset-0 z-25 bg-black/55">
          <img
            src={ASSETS.hidingGrate}
            alt="Inside big steel locker"
            referrerPolicy="no-referrer"
            className="h-full w-full animate-breath object-cover opacity-95"
          />
          <div className="fixed top-14 left-1/2 -translate-x-1/2 bg-black/80 px-3 py-1 text-[10px] font-bold tracking-widest text-sky-200 uppercase">
            Hidden in {simRef.current.activeLockerLabel}
          </div>
        </div>
      )}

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
        <div>
          <div className="font-display text-xl leading-none font-bold text-stone-100 tabular-nums sm:text-2xl">
            {formatHourHeader(elapsedUi)}
          </div>
          <div className="text-[10px] text-stone-300 sm:text-[11px]">
            Night {night} · 3D · {formatNightTime(elapsedUi)}
            {closedDoorsCount > 0 ? ` · ${closedDoorsCount}/3 Doors` : ''}
            {eightAmReached ? ' · GO TO EXIT!' : ''}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
          <div className="text-right text-[10px] leading-tight tabular-nums sm:text-[11px]">
            <div className={powerOutPhaseUi !== 'none' ? 'animate-pulse font-bold text-red-400' : batteryUi <= 20 && !infinitePower ? 'font-bold text-red-400' : 'text-stone-200'}>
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
            onClick={handleBottomExit}
            aria-label="Exit"
            className={`flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border px-2.5 font-display text-xs font-bold tracking-wider uppercase transition-colors ${
              eightAmReached && !hiding && !camerasOpen && !ventsOpen && !powerOpen && nearInteract.kind === 'exit'
                ? 'border-emerald-300 bg-emerald-700/90 text-white hover:bg-emerald-600'
                : 'border-stone-500/80 bg-black/75 text-stone-100 hover:border-amber-300 hover:text-amber-200'
            }`}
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

      {/* Contextual Interact Prompt lifted cleanly above the Inventory Hotbar */}
      {!hiding && !camerasOpen && !ventsOpen && !powerOpen && nearInteract.kind !== 'none' && (
        <div
          className="fixed bottom-28 left-1/2 z-40 -translate-x-1/2 sm:bottom-30"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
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
          {nearInteract.kind === 'reset_power' && (
            <button
              type="button"
              onClick={handlePrimaryInteract}
              className="flex min-h-[44px] animate-pulse cursor-pointer touch-manipulation select-none items-center gap-2 border-2 border-red-200 bg-red-800/95 px-5 font-display text-sm font-bold tracking-wider text-white uppercase hover:bg-red-700"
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
      )}

      {/* Left Virtual Joystick (Original or Roblox style from Settings) */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused}
        hidden={hiding || camerasOpen || ventsOpen || powerOpen}
        accent="amber"
        vecRef={joyVecRef}
      />

      {/* Right Edge Controls: Jump, Run, Flash (lifted above bottom screen blind spot!) */}
      {!hiding && !camerasOpen && !ventsOpen && !powerOpen && (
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
            className="flex min-h-[34px] min-w-[78px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-amber-400/85 bg-[#291d07]/88 px-2.5 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-900/85 active:scale-95 sm:min-h-[40px] sm:min-w-[96px] sm:px-3 sm:text-xs"
          >
            <Flashlight className="h-3.5 w-3.5" />
            <span>Flash</span>
          </button>
        </div>
      )}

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
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onUseSelected={handleUseSlot}
        onDropSelected={handleDropSlot}
        walkingBob={running}
      />

      <span className="sr-only">
        Active threats: {baseRoster.map((a) => ANIMATRONIC_NAMES[a.id]).join(', ')}
      </span>
    </div>
  );
}
