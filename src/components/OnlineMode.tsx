import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowUp,
  BatteryCharging,
  BedDouble,
  Briefcase,
  Building2,
  Car,
  Flag,
  Flashlight,
  Home,
  LogOut,
  Pause,
  RotateCcw,
  Send,
  Shield,
  ShoppingBag,
  Skull,
  Swords,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import InventoryHotbar from './InventoryHotbar';
import MaskOverlay from './MaskOverlay';
import OnlineChat, { OnlineChatMessage } from './OnlineChat';
import { OnlineJoinConfig } from './OnlineBrowser';
import VirtualJoystick from './VirtualJoystick';
import WorldInteractModals, {
  ActiveBuildingModal,
  FoodCatalogItem,
  HOTEL_OWN_PRICE,
  HOTEL_ROOM_PRICE,
  HOUSE_PRICE,
} from './WorldInteractModals';
import WorldMapHud, { MapPlayerDot } from './WorldMapHud';
import { User } from '../firebase';
import { audioEngine } from '../game/audio';
import { buildHumanAvatarMesh, getAvatarSkin } from '../game/avatarSkins';
import { ChatPrefs, loadChatPrefs } from '../game/chatFilter';
import {
  CABIN_SLEEP_SPOT,
  CAR_SPAWN,
  EAT_SPOT,
  FREEDOM_SPAWN,
  HOTEL_SPOT,
  HOUSE_SPOT,
  MART_SPOT,
  SHOP_SPOT,
  SLEEP_SPOT,
  TRUCK_FOOD_SPOT,
  WORK_SPOT,
  buildCarMesh,
  buildFreedomWorld,
  resolveCircleCollisions,
} from '../game/freedom3D';
import { preloadSpriteFrames, requestKeyedSpriteCanvas } from '../game/freeRoam3D';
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
import {
  getEffectiveModerationState,
  submitPlayerReport,
  subscribeMyModeration,
} from '../game/moderationSync';
import {
  OnlinePlayerState,
  attackOnlinePlayer,
  joinOnlineRoom,
  leaveOnlineRoom,
  reportRpAnimatronicDeath,
  respawnAsRandomAnimatronic,
  respawnSameRoom,
  sendOnlineChatMessage,
  subscribeRoomMessages,
  subscribeRoomPlayers,
  updateMyPlayerTransform,
} from '../game/onlineSync';
import { toLandscapeDelta } from '../game/orientation';
import { createRpAnimatronicSystem, isInsidePizzeria } from '../game/rpAnimatronics';
import { ShopGearState, ShopItemId, purchaseShopItem } from '../game/shop';
import { ANIMATRONIC_NAMES, AnimatronicId, FreedomStats, getSpriteFrame } from '../game/types';

type RemotePlayerState = OnlinePlayerState;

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
  | 'shop';

interface RemotePlayerVisual {
  id: string;
  group: THREE.Group;
  guardMesh: THREE.Group;
  humanGeos: THREE.BufferGeometry[];
  humanMats: THREE.Material[];
  spriteMesh: THREE.Mesh;
  spriteMat: THREE.MeshBasicMaterial;
  carGroup: THREE.Group;
  labelSprite: THREE.Sprite;
  labelMat: THREE.SpriteMaterial;
  labelTex: THREE.CanvasTexture;
  bubbleSprite: THREE.Sprite;
  bubbleMat: THREE.SpriteMaterial;
  bubbleTex: THREE.CanvasTexture;
  lastLabelKey: string;
  lastBubbleText: string;
  appliedUrl: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  characterId: string;
  avatarSkin: string;
  workingRp: boolean;
  driving: boolean;
  alive: boolean;
  hp: number;
  name: string;
  chatBubble: string;
  bubbleUntil: number;
}

interface OnlineModeProps {
  user: User;
  joinConfig: OnlineJoinConfig;
  stats: FreedomStats;
  onUpdateStats: (next: FreedomStats) => void;
  shopGear: ShopGearState;
  onUpdateShopGear: (next: ShopGearState) => void;
  scanlines: boolean;
  lookSensitivity: number;
  lookClickButton?: 'left' | 'right';
  graphicsQuality?: GraphicsQuality;
  joystickStyle: 'original' | 'roblox';
  paused?: boolean;
  onPause?: () => void;
  onWorkSolo3D?: () => void;
  onExit: () => void;
}

const PLAYER_RADIUS = 0.44;
const CAR_RADIUS = 1.45;
const EYE_HEIGHT = 1.68;
const WALK_SPEED = 8.4;
const SPRINT_SPEED = 13.0;
const JUMP_VELOCITY = 9.6;
const GRAVITY = 23.5;

const _chaseGoal = new THREE.Vector3();
const _chaseLook = new THREE.Vector3();

function drawNameplateCanvas(
  name: string,
  charLabel: string,
  hp: number,
  isInfection: boolean,
  workingRp: boolean
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 72);
  ctx.fillStyle = 'rgba(6, 10, 16, 0.84)';
  ctx.fillRect(16, 6, 224, 58);
  ctx.strokeStyle = isInfection ? '#f87171' : workingRp ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 6, 224, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(name.slice(0, 16), 128, 29);
  ctx.fillStyle = workingRp ? '#fde68a' : '#cbd5e1';
  ctx.font = '14px sans-serif';
  ctx.fillText((workingRp ? `RP WORK · ${charLabel}` : charLabel).slice(0, 24), 128, 49);

  if (isInfection) {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(34, 54, 188, 6);
    ctx.fillStyle = hp > 45 ? '#22c55e' : '#ef4444';
    ctx.fillRect(34, 54, Math.max(0, (hp / 100) * 188), 6);
  }
  return c;
}

function drawBubbleCanvas(text: string): HTMLCanvasElement {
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

export default function OnlineMode({
  user,
  joinConfig,
  stats,
  onUpdateStats,
  shopGear,
  onUpdateShopGear,
  scanlines,
  lookSensitivity,
  lookClickButton = 'left',
  graphicsQuality = 'high',
  joystickStyle,
  paused = false,
  onPause,
  onWorkSolo3D,
  onExit,
}: OnlineModeProps) {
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

  const remoteMapRef = useRef<Map<string, RemotePlayerState>>(new Map());
  const selfIdRef = useRef<string>(user.uid);
  const joinedRoomRef = useRef<boolean>(false);
  const myCharRef = useRef<string>(joinConfig.characterId);
  const lastSelfStateRef = useRef<{ hp: number; alive: boolean; kills: number }>({
    hp: 100,
    alive: true,
    kills: 0,
  });
  const lastNetSentRef = useRef<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    driving: boolean;
    workingRp: boolean;
    avatarSkin: string;
    at: number;
  }>({
    x: FREEDOM_SPAWN.x,
    y: 0,
    z: FREEDOM_SPAWN.z,
    yaw: FREEDOM_SPAWN.yaw,
    driving: false,
    workingRp: false,
    avatarSkin: joinConfig.avatarSkin,
    at: 0,
  });
  const chatFocusedRef = useRef(false);

  const [roomInfo, setRoomInfo] = useState<{ id: string; name: string; mode: 'rp' | 'infection' }>({
    id: joinConfig.roomId,
    name: 'Connecting...',
    mode: 'rp',
  });
  const [messages, setMessages] = useState<OnlineChatMessage[]>([]);
  const [chatPrefs, setChatPrefs] = useState<ChatPrefs>(() => loadChatPrefs());
  const [running, setRunning] = useState(false);
  const [driving, setDriving] = useState(false);
  const [nearTarget, setNearTarget] = useState<NearTarget>('none');
  const [sleepingOverlay, setSleepingOverlay] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveBuildingModal>('none');
  const [venueLabel, setVenueLabel] = useState("Joe's 24/7 Diner");
  const [modalMsg, setModalMsg] = useState<string | null>(null);
  const [workingRp, setWorkingRp] = useState(false);
  const [maskOn, setMaskOn] = useState(false);
  const [insidePizzUi, setInsidePizzUi] = useState(false);
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [mphUi, setMphUi] = useState(0);
  const [playerCountUi, setPlayerCountUi] = useState(1);

  const [myHp, setMyHp] = useState(100);
  const [myAlive, setMyAlive] = useState(true);
  const [myKills, setMyKills] = useState(0);
  const [myChar, setMyChar] = useState(joinConfig.characterId);
  const [killedBy, setKilledBy] = useState<string>('');
  const [statusCallout, setStatusCallout] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportRoster, setReportRoster] = useState<{ uid: string; name: string }[]>([]);
  const [reportTargetUid, setReportTargetUid] = useState('');
  const [reportReason, setReportReason] = useState('Inappropriate Image / GIF');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [mapState, setMapState] = useState<{
    x: number;
    z: number;
    yaw: number;
    carX: number;
    carZ: number;
    dots: MapPlayerDot[];
  }>({
    x: FREEDOM_SPAWN.x,
    z: FREEDOM_SPAWN.z,
    yaw: FREEDOM_SPAWN.yaw,
    carX: CAR_SPAWN.x,
    carZ: CAR_SPAWN.z,
    dots: [],
  });

  const { maxSlots, slotLabels } = useInventorySlotLimit();
  const [inventory, setInventory] = useState<(InventoryItem | null)[]>(() => {
    const base: (InventoryItem | null)[] = [
      createItem('car_key', 1),
      createItem('stun_baton', 1),
      createItem('pizza_slice', 2),
      createItem('energy_soda', 2),
      createItem('megaphone', 1),
    ];
    if (maxSlots === 10) {
      base.push(createItem('flashlight', 1), createItem('walkie', 1));
    }
    return resizeSlotsForDevice(base, maxSlots);
  });
  const [selectedSlot, setSelectedSlot] = useState(0);
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;
  const speedBoostUntilRef = useRef(0);

  useEffect(() => {
    setInventory((prev) => resizeSlotsForDevice(prev, maxSlots));
    setSelectedSlot((idx) => Math.min(idx, maxSlots - 1));
  }, [maxSlots]);

  const calloutTimerRef = useRef<number | null>(null);
  const pushCallout = useCallback((msg: string, ms = 2200) => {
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
    alive: true,
    workingRp: false,
    maskOn: false,
    rpPayClock: 0,
    hotelPayClock: 0,
    hunger: stats.hunger,
    energy: stats.energy,
    cash: stats.cash,
    ownedHouse: Boolean(stats.ownedHouse),
    ownedHotel: Boolean(stats.ownedHotel),
    roomMode: 'rp' as 'rp' | 'infection',
    lastHudPush: 0,
    lastStatSave: 0,
    camX: FREEDOM_SPAWN.x,
    camY: EYE_HEIGHT,
    camZ: FREEDOM_SPAWN.z,
  });

  simRef.current.ownedHouse = Boolean(stats.ownedHouse);
  simRef.current.ownedHotel = Boolean(stats.ownedHotel);

  const modalOpen = activeModal !== 'none';

  const propsRef = useRef({
    avatarSkin: joinConfig.avatarSkin,
    onUpdateStats,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused: paused || modalOpen || reportOpen || sleepingOverlay,
    onPause,
    onWorkSolo3D,
    onExit,
    pushCallout,
  });
  propsRef.current = {
    avatarSkin: joinConfig.avatarSkin,
    onUpdateStats,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused: paused || modalOpen || reportOpen || sleepingOverlay,
    onPause,
    onWorkSolo3D,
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
    if (paused || modalOpen || reportOpen || sleepingOverlay || !myAlive) {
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
  }, [paused, modalOpen, reportOpen, sleepingOverlay, myAlive]);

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

  // Firestore Room Sync
  useEffect(() => {
    let closed = false;
    let unsubPlayers: (() => void) | null = null;
    let unsubMessages: (() => void) | null = null;
    selfIdRef.current = user.uid;
    joinedRoomRef.current = false;

    const init = async () => {
      try {
        const joined = await joinOnlineRoom(
          user,
          joinConfig.roomId,
          joinConfig.playerName,
          joinConfig.characterId,
          joinConfig.avatarSkin
        );
        if (closed) return;

        joinedRoomRef.current = true;
        simRef.current.roomMode = joined.room.mode;
        simRef.current.px = joined.spawn.x;
        simRef.current.pz = joined.spawn.z;
        simRef.current.py = 0;
        simRef.current.vy = 0;
        simRef.current.alive = true;
        simRef.current.workingRp = false;
        myCharRef.current = joined.spawn.characterId;
        lastSelfStateRef.current = { hp: 100, alive: true, kills: joined.spawn.kills };
        lastNetSentRef.current = {
          x: joined.spawn.x,
          y: 0,
          z: joined.spawn.z,
          yaw: simRef.current.yaw,
          driving: false,
          workingRp: false,
          avatarSkin: joined.spawn.avatarSkin,
          at: Date.now(),
        };

        setRoomInfo(joined.room);
        setMyHp(100);
        setMyAlive(true);
        setWorkingRp(false);
        setMaskOn(false);
        setMyKills(joined.spawn.kills);
        setMyChar(joined.spawn.characterId);

        let initialPlayersLoaded = false;
        const knownNames = new Map<string, string>();

        unsubPlayers = subscribeRoomPlayers(joinConfig.roomId, (players) => {
          if (closed) return;
          const nextRemote = new Map<string, RemotePlayerState>();

          for (const p of players) {
            if (p.id === user.uid) {
              const prevSelf = lastSelfStateRef.current;
              if (p.kills > prevSelf.kills) {
                setMyKills(p.kills);
              }
              if (p.alive && p.hp < prevSelf.hp) {
                setMyHp(p.hp);
                audioEngine.playClick(260, 0.08, 0.14);
                pushCallout(`Hit! ${p.hp} HP left`, 1200);
              } else if (p.hp !== prevSelf.hp) {
                setMyHp(p.hp);
              }
              if (!p.alive && prevSelf.alive) {
                simRef.current.alive = false;
                simRef.current.driving = false;
                simRef.current.workingRp = false;
                simRef.current.maskOn = false;
                setDriving(false);
                setWorkingRp(false);
                setMaskOn(false);
                setMyHp(0);
                setMyAlive(false);
                setKilledBy(p.lastHitByName || 'Another Player');
                audioEngine.playJumpscare();
              }
              lastSelfStateRef.current = { hp: p.hp, alive: p.alive, kills: p.kills };
            } else {
              nextRemote.set(p.id, p);
              if (initialPlayersLoaded && !knownNames.has(p.id)) {
                pushCallout(`${p.name} joined!`, 1600);
              }
              knownNames.set(p.id, p.name);
            }
          }

          remoteMapRef.current = nextRemote;
          setPlayerCountUi(nextRemote.size + 1);
          initialPlayersLoaded = true;
        });

        const visitKey = `dutn_chat_visit_v1:${user.uid}:${joinConfig.roomId}`;
        let savedVisit: { visited: boolean; recentIds: string[] } = { visited: false, recentIds: [] };
        try {
          const rawVisit = window.localStorage.getItem(visitKey);
          if (rawVisit) {
            const parsed = JSON.parse(rawVisit) as { visited?: boolean; recentIds?: unknown };
            if (parsed && parsed.visited) {
              const ids = Array.isArray(parsed.recentIds)
                ? parsed.recentIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
                : [];
              savedVisit = { visited: true, recentIds: ids.slice(-3) };
            }
          }
        } catch {
          savedVisit = { visited: false, recentIds: [] };
        }

        const returningKeepIds = new Set<string>(
          savedVisit.visited ? savedVisit.recentIds.slice(-3) : []
        );
        const hiddenPriorIds = new Set<string>();
        let initialMessagesFiltered = false;
        setMessages([]);

        unsubMessages = subscribeRoomMessages(joinConfig.roomId, (msgs) => {
          if (closed) return;
          if (!initialMessagesFiltered) {
            initialMessagesFiltered = true;
            for (const m of msgs) {
              if (!returningKeepIds.has(m.id)) {
                hiddenPriorIds.add(m.id);
              }
            }
          }
          const visible = msgs.filter((m) => !hiddenPriorIds.has(m.id));
          setMessages(visible);

          try {
            const nextRecentIds = visible
              .filter((m) => m.senderId !== 'system')
              .slice(-3)
              .map((m) => m.id);
            const persistedIds =
              nextRecentIds.length > 0 ? nextRecentIds : savedVisit.recentIds.slice(-3);
            window.localStorage.setItem(
              visitKey,
              JSON.stringify({ visited: true, recentIds: persistedIds })
            );
          } catch {
            // ignore storage quota errors
          }
        });
      } catch (err) {
        if (closed) return;
        const message = err instanceof Error ? err.message : 'Unable to join server.';
        pushCallout(message, 3200);
      }
    };

    void init();

    const handleBeforeUnload = () => {
      if (joinedRoomRef.current) {
        void leaveOnlineRoom(user.uid, joinConfig.roomId);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      closed = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (unsubPlayers) unsubPlayers();
      if (unsubMessages) unsubMessages();
      if (joinedRoomRef.current) {
        joinedRoomRef.current = false;
        void leaveOnlineRoom(user.uid, joinConfig.roomId);
      }
    };
  }, [joinConfig.avatarSkin, joinConfig.characterId, joinConfig.playerName, joinConfig.roomId, pushCallout, user]);

  // Real-time moderation watch: auto-remove player from room immediately if suspended or banned
  useEffect(() => {
    const unsub = subscribeMyModeration(user.uid, (record) => {
      const eff = getEffectiveModerationState(record);
      if (eff.blocked && !simRef.current.ended) {
        simRef.current.ended = true;
        if (joinedRoomRef.current) {
          joinedRoomRef.current = false;
          void leaveOnlineRoom(user.uid, joinConfig.roomId);
        }
        propsRef.current.onExit();
      }
    });
    return unsub;
  }, [joinConfig.roomId, user.uid]);

  const handleJump = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused || s.driving || !s.alive || s.sleeping) return;
    if (s.py <= 0.14) {
      s.vy = JUMP_VELOCITY;
      audioEngine.playJump();
    }
  }, []);

  const toggleDrive = useCallback(() => {
    const s = simRef.current;
    if (!s.alive || s.sleeping) return;
    if (s.driving) {
      s.px = s.carX - Math.cos(s.carYaw) * 2.3;
      s.pz = s.carZ + Math.sin(s.carYaw) * 2.3;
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
      return;
    }
    if (Math.hypot(s.px - s.carX, s.pz - s.carZ) < 4.5) {
      s.driving = true;
      s.running = false;
      s.camOrbitOffset = 0;
      s.pitch = -0.14;
      setRunning(false);
      setDriving(true);
      audioEngine.playVentDoor(true);
    }
  }, []);

  const handleSleep = useCallback(
    (sourceLabel = 'Bed') => {
      const s = simRef.current;
      if (s.driving || s.sleeping || !s.alive) return;
      s.sleeping = true;
      setActiveModal('none');
      setSleepingOverlay(true);
      audioEngine.playMaskToggle(true);
      window.setTimeout(() => {
        s.energy = 100;
        s.hunger = Math.max(10, s.hunger - 10);
        s.sleeping = false;
        setSleepingOverlay(false);
        commitStats();
        audioEngine.playClick(520, 0.1, 0.1);
        pushCallout(`Rested at ${sourceLabel}! Energy restored to 100%`, 2200);
      }, 1050);
    },
    [commitStats, pushCallout]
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
    if (propsRef.current.onWorkSolo3D) {
      propsRef.current.onWorkSolo3D();
    } else {
      pushCallout('Solo 3D Office unavailable.', 1800);
    }
  }, [commitStats, pushCallout]);

  const handleToggleWorkRp = useCallback(() => {
    const next = !workingRp;
    setWorkingRp(next);
    if (!next) setMaskOn(false);
    setModalMsg(
      next
        ? 'Clocked IN to Work RP! Enter/exit Pizzeria anytime — earn +$15 every 12s & watch out for animatronics!'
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
      } else if (target === 'shop') {
        setActiveModal('shop');
      } else if (target === 'sleep_apt') {
        handleSleep('Guard Apartment');
      } else if (target === 'sleep_cabin') {
        handleSleep('Whispering Lake Cabin');
      } else if (target === 'car') {
        toggleDrive();
      }
    },
    [handleSleep, toggleDrive]
  );

  const handlePrimaryInteract = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused || s.sleeping || !s.alive) return;
    if (s.driving) {
      toggleDrive();
      return;
    }
    if (nearTarget !== 'none') {
      openNearAction(nearTarget);
    }
  }, [nearTarget, openNearAction, toggleDrive]);

  const handleAttack = useCallback(() => {
    const s = simRef.current;
    if (s.roomMode !== 'infection' || !s.alive || s.driving || !joinedRoomRef.current) return;

    let nearest: RemotePlayerState | null = null;
    let bestD = 4.9;
    remoteMapRef.current.forEach((rp) => {
      if (!rp.alive) return;
      const d = Math.hypot(rp.x - s.px, rp.z - s.pz);
      if (d < bestD) {
        bestD = d;
        nearest = rp;
      }
    });
    audioEngine.playFlashStun();
    if (nearest) {
      const target = nearest as RemotePlayerState;
      void attackOnlinePlayer(
        user,
        joinConfig.playerName,
        myCharRef.current,
        joinConfig.roomId,
        target.id,
        target.hp,
        target.name
      ).then((res) => {
        if (res.eliminated) {
          const nextKills = lastSelfStateRef.current.kills + 1;
          lastSelfStateRef.current.kills = nextKills;
          setMyKills(nextKills);
          pushCallout(`Eliminated ${target.name}! (${nextKills} Kills)`, 2000);
        } else {
          pushCallout(`Hit ${target.name}!`, 1000);
        }
      });
    } else {
      pushCallout('Get closer to strike a player!', 1100);
    }
  }, [joinConfig.playerName, joinConfig.roomId, pushCallout, user]);

  const handleRetryInfection = useCallback(() => {
    if (!joinedRoomRef.current) return;
    void respawnAsRandomAnimatronic(user, joinConfig.roomId, joinConfig.playerName, propsRef.current.avatarSkin).then(
      (res) => {
        simRef.current.px = res.x;
        simRef.current.pz = res.z;
        simRef.current.py = 0;
        simRef.current.vy = 0;
        simRef.current.alive = true;
        myCharRef.current = res.characterId;
        lastSelfStateRef.current = {
          ...lastSelfStateRef.current,
          hp: 100,
          alive: true,
        };
        setMyHp(100);
        setMyAlive(true);
        setMyChar(res.characterId);
        setKilledBy('');
        pushCallout(`Rejoined ${roomInfo.name} as ${res.label}!`, 2600);
      }
    );
  }, [joinConfig.playerName, joinConfig.roomId, pushCallout, roomInfo.name, user]);

  const handleRetryRpSameServer = useCallback(() => {
    if (!joinedRoomRef.current) return;
    void respawnSameRoom(
      user,
      joinConfig.roomId,
      joinConfig.playerName,
      myCharRef.current,
      propsRef.current.avatarSkin
    ).then((res) => {
      simRef.current.px = res.x;
      simRef.current.pz = res.z;
      simRef.current.py = 0;
      simRef.current.vy = 0;
      simRef.current.alive = true;
      simRef.current.workingRp = false;
      simRef.current.maskOn = false;
      lastSelfStateRef.current = {
        ...lastSelfStateRef.current,
        hp: 100,
        alive: true,
      };
      setMyHp(100);
      setMyAlive(true);
      setWorkingRp(false);
      setMaskOn(false);
      setKilledBy('');
      pushCallout(`Respawned inside ${roomInfo.name}!`, 2200);
    });
  }, [joinConfig.playerName, joinConfig.roomId, pushCallout, roomInfo.name, user]);

  const handleUseSlot = useCallback(
    (slotIdx: number) => {
      const s = simRef.current;
      if (propsRef.current.paused || !s.alive || s.sleeping) return;
      const item = inventoryRef.current[slotIdx];
      if (!item) return;

      if (item.id === 'car_key') {
        if (s.driving || Math.hypot(s.px - s.carX, s.pz - s.carZ) < 4.5) {
          toggleDrive();
        } else {
          const d = Math.round(Math.hypot(s.px - s.carX, s.pz - s.carZ));
          pushCallout(`Car is ${d}m away — walk closer to use Key!`, 1500);
        }
        return;
      }

      if (item.id === 'stun_baton') {
        if (s.roomMode === 'infection') {
          handleAttack();
        } else {
          audioEngine.playFlashStun();
          pushCallout('Stun Baton crackles!', 1500);
        }
        return;
      }

      if (item.id === 'flashlight') {
        rpFlashTriggerRef.current?.();
        return;
      }

      if (item.id === 'pizza_slice' || item.id === 'donut') {
        const gain = item.id === 'pizza_slice' ? 35 : 22;
        s.hunger = Math.min(100, s.hunger + gain);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(660, 0.08, 0.12);
        pushCallout(`${item.name}: +${gain}% Hunger!`, 1500);
        return;
      }

      if (item.id === 'coffee_cup' || item.id === 'energy_soda') {
        const gain = item.id === 'coffee_cup' ? 40 : 35;
        s.energy = Math.min(100, s.energy + gain);
        speedBoostUntilRef.current = performance.now() + 4500;
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(740, 0.09, 0.13);
        pushCallout(`${item.name}: +${gain}% Energy & Speed!`, 1800);
        return;
      }

      if (item.id === 'first_aid') {
        s.hunger = Math.min(100, s.hunger + 45);
        s.energy = Math.min(100, s.energy + 30);
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
        commitStats();
        audioEngine.playClick(760, 0.1, 0.12);
        pushCallout('Deluxe Box: +45% Hunger & +30% Energy!', 1700);
        return;
      }

      if (item.id === 'megaphone') {
        audioEngine.playClick(880, 0.16, 0.18);
        pushCallout(`${joinConfig.playerName} honked Party Horn!`, 1600);
        return;
      }

      if (item.id === 'walkie') {
        const dCar = Math.round(Math.hypot(s.px - s.carX, s.pz - s.carZ));
        const dHotel = Math.round(Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z));
        audioEngine.playClick(520, 0.06, 0.09);
        pushCallout(`Car ${dCar}m · Hotel ${dHotel}m · Online: ${remoteMapRef.current.size + 1}`, 2100);
      }
    },
    [commitStats, handleAttack, joinConfig.playerName, pushCallout, toggleDrive]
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
      if (chatFocusedRef.current || reportOpen || isEditableTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
      }
      keysRef.current.add(k);
      if (k === 'p') {
        if (propsRef.current.onPause) propsRef.current.onPause();
        return;
      }
      if (k === 'escape' && activeModal !== 'none') {
        setActiveModal('none');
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
      if (k === 'm') {
        setMaskOn((v) => !v);
        return;
      }
      if (k === 'shift') setRunning(true);
      if (e.code === 'Space' || k === 'j') {
        e.preventDefault();
        handleJump();
      }
      if (k === 'e') {
        handlePrimaryInteract();
      }
      if (k === 'f') {
        if (simRef.current.roomMode === 'infection') handleAttack();
        else rpFlashTriggerRef.current?.();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === 'shift') setRunning(false);
    };
    const onWheel = (e: WheelEvent) => {
      if (chatFocusedRef.current || propsRef.current.paused) return;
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
  }, [activeModal, handleAttack, handleJump, handlePrimaryInteract, handleUseSlot, maxSlots, reportOpen, selectedSlot]);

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
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050812);
    scene.fog = new THREE.FogExp2(0x050812, 0.0068);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      75,
      (mount.clientWidth || window.innerWidth) / (mount.clientHeight || window.innerHeight),
      0.1,
      760
    );

    const world = buildFreedomWorld(maxAniso, isSoftwareGl);
    scene.add(world.group);

    // Pizzeria Animatronics (active in RP servers — can kill even in RP!)
    const rpAnimatronics = createRpAnimatronicSystem(scene, maxAniso);
    rpFlashTriggerRef.current = () => {
      const s = simRef.current;
      if (!s.alive || s.sleeping) return;
      audioEngine.playFlashStun();
      const stunned = rpAnimatronics.flashStun(s.px, s.pz, s.yaw);
      if (stunned) {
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
      baseFar: 340,
    });

    // Preload animatronic walk frames for online players
    const preloadUrls: string[] = [];
    (
      ['freddy', 'bonnie', 'chica', 'foxy', 'fredbear', 'springtrap', 'n_freddy', 'n_bonnie', 'w_golden_freddy'] as AnimatronicId[]
    ).forEach((id) => preloadUrls.push(getSpriteFrame(id, 'walk', 0)));
    preloadSpriteFrames(preloadUrls);

    const spriteTexMap = new Map<string, THREE.CanvasTexture>();
    const getFreshSpriteTex = (url: string): THREE.CanvasTexture | null => {
      const ex = spriteTexMap.get(url);
      if (ex) return ex;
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

    const sharedGeos: THREE.BufferGeometry[] = [];
    const sharedMats: THREE.Material[] = [];
    const planeGeo = new THREE.PlaneGeometry(1.75, 2.42);
    sharedGeos.push(planeGeo);

    const visuals = new Map<string, RemotePlayerVisual>();

    const createRemoteVisual = (rp: RemotePlayerState): RemotePlayerVisual => {
      const group = new THREE.Group();
      group.position.set(rp.x, rp.y, rp.z);

      const guardMesh = new THREE.Group();
      const builtSkin = buildHumanAvatarMesh(rp.avatarSkin, isSoftwareGl);
      guardMesh.add(builtSkin.group);
      group.add(guardMesh);

      const spriteMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        alphaTest: 0.06,
        side: THREE.DoubleSide,
        fog: false,
      });
      const spriteMesh = new THREE.Mesh(planeGeo, spriteMat);
      spriteMesh.position.y = 1.24;
      group.add(spriteMesh);

      const remoteCar = buildCarMesh(0x2563eb, isSoftwareGl, false);
      remoteCar.geos.forEach((g) => sharedGeos.push(g));
      remoteCar.mats.forEach((m) => sharedMats.push(m));
      group.add(remoteCar.group);

      const charLabel =
        rp.characterId === 'guard'
          ? getAvatarSkin(rp.avatarSkin).name
          : ANIMATRONIC_NAMES[rp.characterId as AnimatronicId] || rp.characterId;
      const labelCanvas = drawNameplateCanvas(
        rp.name,
        charLabel,
        rp.hp,
        simRef.current.roomMode === 'infection',
        rp.workingRp
      );
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 2.75, 0);
      labelSprite.scale.set(2.35, 0.66, 1);
      group.add(labelSprite);

      const bubbleCanvas = drawBubbleCanvas('');
      const bubbleTex = new THREE.CanvasTexture(bubbleCanvas);
      bubbleTex.colorSpace = THREE.SRGBColorSpace;
      const bubbleMat = new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false });
      const bubbleSprite = new THREE.Sprite(bubbleMat);
      bubbleSprite.position.set(0, 3.45, 0);
      bubbleSprite.scale.set(2.8, 0.72, 1);
      bubbleSprite.visible = false;
      group.add(bubbleSprite);

      scene.add(group);
      return {
        id: rp.id,
        group,
        guardMesh,
        humanGeos: builtSkin.geos,
        humanMats: builtSkin.mats,
        spriteMesh,
        spriteMat,
        carGroup: remoteCar.group,
        labelSprite,
        labelMat,
        labelTex,
        bubbleSprite,
        bubbleMat,
        bubbleTex,
        lastLabelKey: `${rp.name}|${rp.characterId}|${rp.avatarSkin}|${rp.hp}|${rp.workingRp ? 1 : 0}`,
        lastBubbleText: '',
        appliedUrl: '',
        targetX: rp.x,
        targetY: rp.y,
        targetZ: rp.z,
        targetYaw: rp.yaw,
        characterId: rp.characterId,
        avatarSkin: rp.avatarSkin,
        workingRp: rp.workingRp,
        driving: rp.driving,
        alive: rp.alive,
        hp: rp.hp,
        name: rp.name,
        chatBubble: rp.chatBubble || '',
        bubbleUntil: rp.chatBubble ? performance.now() + 4500 : 0,
      };
    };

    const removeRemoteVisual = (id: string) => {
      const v = visuals.get(id);
      if (!v) return;
      scene.remove(v.group);
      v.humanGeos.forEach((g) => g.dispose());
      v.humanMats.forEach((m) => m.dispose());
      v.spriteMat.dispose();
      v.labelMat.dispose();
      v.labelTex.dispose();
      v.bubbleMat.dispose();
      v.bubbleTex.dispose();
      visuals.delete(id);
    };

    if (!isSoftwareGl && appliedQuality !== 'low') renderer.compile(scene, camera);

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let spriteAnimClock = 0;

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
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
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
      spriteAnimClock += dt;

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
          baseFar: 340,
        });
      }

      // Sync remote player visuals (always visible to every player!)
      const remotes = remoteMapRef.current;
      visuals.forEach((_vis, vid) => {
        if (!remotes.has(vid)) removeRemoteVisual(vid);
      });

      remotes.forEach((rp) => {
        let vis = visuals.get(rp.id);
        if (!vis) {
          vis = createRemoteVisual(rp);
          visuals.set(rp.id, vis);
        }
        vis.targetX = rp.x;
        vis.targetY = rp.y;
        vis.targetZ = rp.z;
        vis.targetYaw = rp.yaw;
        vis.characterId = rp.characterId;
        vis.workingRp = rp.workingRp;
        vis.driving = rp.driving;
        vis.alive = rp.alive;
        vis.hp = rp.hp;

        // Live swap human skin mesh if player changed their character skin!
        if (rp.avatarSkin !== vis.avatarSkin) {
          vis.guardMesh.clear();
          vis.humanGeos.forEach((g) => g.dispose());
          vis.humanMats.forEach((m) => m.dispose());
          const rebuilt = buildHumanAvatarMesh(rp.avatarSkin, isSoftwareGl);
          vis.guardMesh.add(rebuilt.group);
          vis.humanGeos = rebuilt.geos;
          vis.humanMats = rebuilt.mats;
          vis.avatarSkin = rp.avatarSkin;
        }

        if (rp.chatBubble && rp.chatBubble !== vis.lastBubbleText) {
          vis.lastBubbleText = rp.chatBubble;
          vis.bubbleUntil = now + 4500;
          const newB = drawBubbleCanvas(rp.chatBubble);
          vis.bubbleTex.dispose();
          vis.bubbleTex = new THREE.CanvasTexture(newB);
          vis.bubbleTex.colorSpace = THREE.SRGBColorSpace;
          vis.bubbleMat.map = vis.bubbleTex;
          vis.bubbleMat.needsUpdate = true;
        }

        const labelKey = `${rp.name}|${rp.characterId}|${rp.avatarSkin}|${rp.hp}|${rp.workingRp ? 1 : 0}`;
        if (labelKey !== vis.lastLabelKey) {
          vis.lastLabelKey = labelKey;
          const charLabel =
            rp.characterId === 'guard'
              ? getAvatarSkin(rp.avatarSkin).name
              : ANIMATRONIC_NAMES[rp.characterId as AnimatronicId] || rp.characterId;
          const c = drawNameplateCanvas(
            rp.name,
            charLabel,
            rp.hp,
            s.roomMode === 'infection',
            rp.workingRp
          );
          vis.labelTex.dispose();
          vis.labelTex = new THREE.CanvasTexture(c);
          vis.labelTex.colorSpace = THREE.SRGBColorSpace;
          vis.labelMat.map = vis.labelTex;
          vis.labelMat.needsUpdate = true;
        }

        vis.group.visible = vis.alive;
        vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, vis.targetX, 12, dt);
        vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, vis.targetY, 12, dt);
        vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, vis.targetZ, 12, dt);

        vis.bubbleSprite.visible = vis.alive && now < vis.bubbleUntil;

        if (vis.driving) {
          vis.carGroup.visible = true;
          vis.carGroup.rotation.y = vis.targetYaw;
          vis.guardMesh.visible = false;
          vis.spriteMesh.visible = false;
        } else if (vis.characterId === 'guard') {
          vis.carGroup.visible = false;
          vis.guardMesh.visible = true;
          vis.guardMesh.rotation.y = vis.targetYaw;
          vis.spriteMesh.visible = false;
        } else {
          vis.carGroup.visible = false;
          vis.guardMesh.visible = false;
          vis.spriteMesh.visible = true;
          const url = getSpriteFrame(vis.characterId as AnimatronicId, 'walk', Math.floor(spriteAnimClock * 6));
          if (url !== vis.appliedUrl) {
            const tex = getFreshSpriteTex(url);
            if (tex) {
              vis.spriteMat.map = tex;
              vis.spriteMat.opacity = 1;
              vis.spriteMat.needsUpdate = true;
              vis.appliedUrl = url;
            }
          }
          vis.spriteMesh.lookAt(camera.position.x, vis.group.position.y + 1.24, camera.position.z);
        }
      });

      if (!p.paused && s.alive) {
        const keys = keysRef.current;
        let jx = joyVecRef.current.x;
        let jy = joyVecRef.current.y;
        if (!chatFocusedRef.current) {
          if (keys.has('w') || keys.has('arrowup')) jy -= 1;
          if (keys.has('s') || keys.has('arrowdown')) jy += 1;
          if (keys.has('a') || keys.has('arrowleft')) jx -= 1;
          if (keys.has('d') || keys.has('arrowright')) jx += 1;
          const sens = p.lookSensitivity || 1;
          if (keys.has('q')) {
            if (s.driving) s.camOrbitOffset += dt * 2.1 * sens;
            else s.yaw += dt * 2.4 * sens;
          }
          if (keys.has('r')) {
            if (s.driving) s.camOrbitOffset -= dt * 2.1 * sens;
            else s.yaw -= dt * 2.4 * sens;
          }
        }

        if (s.driving) {
          let throttle = -jy;
          if (s.gasHeld) throttle += 1;
          if (s.brakeHeld) throttle -= 1;
          throttle = Math.max(-1, Math.min(1, throttle));
          const steerInput = Math.max(-1, Math.min(1, jx));
          if (throttle > 0.05) s.carSpeed += throttle * 20.0 * dt;
          else if (throttle < -0.05) {
            s.carSpeed += throttle * (s.carSpeed > 0.6 ? 30.0 : 11.5) * dt;
          } else {
            s.carSpeed *= Math.max(0, 1 - dt * 2.6);
            if (Math.abs(s.carSpeed) < 0.06) s.carSpeed = 0;
          }
          s.carSpeed = Math.max(-10, Math.min(28, s.carSpeed));
          if (Math.abs(s.carSpeed) > 0.35) {
            const dirSign = s.carSpeed >= 0 ? 1 : -1;
            const turnRate = 2.05 * Math.min(1, Math.abs(s.carSpeed) / 6.5);
            s.carYaw -= steerInput * turnRate * dirSign * dt;
          }

          const stepX = -Math.sin(s.carYaw) * s.carSpeed * dt;
          const stepZ = -Math.cos(s.carYaw) * s.carSpeed * dt;
          const resolvedCar = resolveCircleCollisions(
            s.carX + stepX,
            s.carZ + stepZ,
            CAR_RADIUS,
            world.colliders
          );
          s.carX = resolvedCar.x;
          s.carZ = resolvedCar.z;
          s.px = s.carX;
          s.pz = s.carZ;

          world.carGroup.position.set(s.carX, 0, s.carZ);
          world.carGroup.rotation.y = s.carYaw;
          for (let w = 0; w < world.carWheels.length; w++) {
            world.carWheels[w].rotation.x -= (s.carSpeed * dt) / 0.39;
          }
          world.tailLightMat.color.setHex(s.brakeHeld || throttle < -0.05 ? 0xff2222 : 0x991b1b);

          const chaseYaw = s.carYaw + s.camOrbitOffset;
          _chaseGoal.set(
            s.carX + Math.sin(chaseYaw) * 6.8,
            Math.max(1.3, 3.05 - s.pitch * 2.2),
            s.carZ + Math.cos(chaseYaw) * 6.8
          );
          s.camX = THREE.MathUtils.damp(s.camX, _chaseGoal.x, 8.5, dt);
          s.camY = THREE.MathUtils.damp(s.camY, _chaseGoal.y, 8.5, dt);
          s.camZ = THREE.MathUtils.damp(s.camZ, _chaseGoal.z, 8.5, dt);
          camera.position.set(s.camX, s.camY, s.camZ);
          _chaseLook.set(s.carX - Math.sin(s.carYaw) * 3.5, 1.2, s.carZ - Math.cos(s.carYaw) * 3.5);
          camera.lookAt(_chaseLook);
          camera.fov = THREE.MathUtils.damp(camera.fov, 75 + Math.min(12, Math.abs(s.carSpeed) * 0.45), 6, dt);
          camera.updateProjectionMatrix();
        } else {
          const mLen = Math.hypot(jx, jy);
          if (mLen > 1) {
            jx /= mLen;
            jy /= mLen;
          }
          const boostMult = now < speedBoostUntilRef.current ? 1.35 : 1;
          const speed = (s.running ? SPRINT_SPEED : WALK_SPEED) * boostMult;
          const sinY = Math.sin(s.yaw);
          const cosY = Math.cos(s.yaw);
          const resolved = resolveCircleCollisions(
            s.px + (-sinY * -jy + cosY * jx) * speed * dt,
            s.pz + (-cosY * -jy - sinY * jx) * speed * dt,
            PLAYER_RADIUS,
            world.colliders
          );
          s.px = resolved.x;
          s.pz = resolved.z;

          if (s.py > 0 || s.vy > 0) {
            s.py += s.vy * dt;
            s.vy -= GRAVITY * dt;
            if (s.py <= 0) {
              s.py = 0;
              s.vy = 0;
            }
          }
          if (mLen > 0.12 && s.py <= 0.02) s.bobTime += dt * (s.running ? 15 : 11);
          const bobOffset = mLen > 0.12 && s.py <= 0.02 ? Math.sin(s.bobTime) * 0.055 : 0;
          const eyeY = EYE_HEIGHT + s.py + bobOffset;
          camera.position.set(s.px, eyeY, s.pz);
          camera.lookAt(
            s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 10,
            eyeY + Math.sin(s.pitch) * 10,
            s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 10
          );
          camera.fov = THREE.MathUtils.damp(camera.fov, s.running ? 84 : 75, 7, dt);
          camera.updateProjectionMatrix();
        }

        // RP Pizzeria Animatronics (active in RP mode — even while working RP or walking in!)
        const inPizz = isInsidePizzeria(s.px, s.pz);
        if (s.roomMode === 'rp') {
          const aiRes = rpAnimatronics.update(
            dt,
            s.px,
            s.pz,
            s.workingRp,
            s.maskOn,
            p.paused || s.sleeping,
            camera,
            spriteAnimClock,
            world.colliders
          );
          if (aiRes.killedBy) {
            s.alive = false;
            s.driving = false;
            s.workingRp = false;
            s.maskOn = false;
            setDriving(false);
            setWorkingRp(false);
            setMaskOn(false);
            setMyHp(0);
            setMyAlive(false);
            setKilledBy(aiRes.killedBy);
            audioEngine.playJumpscare();
            if (joinedRoomRef.current) {
              void reportRpAnimatronicDeath(user, joinConfig.roomId, aiRes.killedBy);
            }
          }
        } else {
          rpAnimatronics.entities.forEach((e) => {
            e.spriteMesh.visible = false;
          });
        }

        // Work RP paycheck ticks & Hotel Owner rent income
        if (s.workingRp && inPizz && s.roomMode === 'rp') {
          s.rpPayClock += dt;
          if (s.rpPayClock >= 12) {
            s.rpPayClock = 0;
            s.cash += 15;
            commitStats();
            p.pushCallout('Work RP Shift Pay: +$15!', 1600);
          }
        } else {
          s.rpPayClock = 0;
        }

        if (s.ownedHotel) {
          s.hotelPayClock += dt;
          if (s.hotelPayClock >= 25) {
            s.hotelPayClock = 0;
            s.cash += 25;
            commitStats();
            p.pushCallout('Fazbear Grand Hotel Rent: +$25!', 1700);
          }
        }

        if (now - s.lastStatSave > 2500) {
          s.lastStatSave = now;
          commitStats();
        }
      }

      // Throttled Firestore transform sync (~4 Hz when moved, 8s heartbeat when idle so everyone stays visible!)
      if (joinedRoomRef.current && s.alive) {
        const prev = lastNetSentRef.current;
        const curYaw = s.driving ? s.carYaw : s.yaw;
        const curSkin = p.avatarSkin;
        const moved =
          Math.hypot(s.px - prev.x, s.pz - prev.z) > 0.08 ||
          Math.abs(s.py - prev.y) > 0.05 ||
          Math.abs(curYaw - prev.yaw) > 0.04 ||
          s.driving !== prev.driving ||
          s.workingRp !== prev.workingRp ||
          curSkin !== prev.avatarSkin;
        const elapsedSince = now - prev.at;
        if ((moved && elapsedSince > 240) || elapsedSince > 8_000) {
          lastNetSentRef.current = {
            x: s.px,
            y: s.py,
            z: s.pz,
            yaw: curYaw,
            driving: s.driving,
            workingRp: s.workingRp,
            avatarSkin: curSkin,
            at: now,
          };
          void updateMyPlayerTransform(
            user.uid,
            joinConfig.roomId,
            joinConfig.playerName,
            s.px,
            s.py,
            s.pz,
            curYaw,
            s.driving,
            curSkin,
            s.workingRp
          );
        }
      }

      // Update React HUD / Minimap / Building proximity (~7 Hz)
      if (now - s.lastHudPush > 140) {
        s.lastHudPush = now;
        setMphUi(Math.round(Math.abs(s.carSpeed) * 2.4));
        setInsidePizzUi(isInsidePizzeria(s.px, s.pz));

        let nextNear: NearTarget = 'none';
        if (s.driving) {
          nextNear = 'car';
        } else if (Math.hypot(s.px - WORK_SPOT.x, s.pz - WORK_SPOT.z) < 4.3) {
          nextNear = 'work';
        } else if (Math.hypot(s.px - EAT_SPOT.x, s.pz - EAT_SPOT.z) < 4.0) {
          nextNear = 'food_diner';
        } else if (Math.hypot(s.px - MART_SPOT.x, s.pz - MART_SPOT.z) < 4.0) {
          nextNear = 'food_mart';
        } else if (Math.hypot(s.px - TRUCK_FOOD_SPOT.x, s.pz - TRUCK_FOOD_SPOT.z) < 4.2) {
          nextNear = 'food_truck';
        } else if (Math.hypot(s.px - SHOP_SPOT.x, s.pz - SHOP_SPOT.z) < 4.0) {
          nextNear = 'shop';
        } else if (Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z) < 4.3) {
          nextNear = 'hotel';
        } else if (Math.hypot(s.px - HOUSE_SPOT.x, s.pz - HOUSE_SPOT.z) < 4.2) {
          nextNear = 'house';
        } else if (Math.hypot(s.px - SLEEP_SPOT.x, s.pz - SLEEP_SPOT.z) < 4.0) {
          nextNear = 'sleep_apt';
        } else if (Math.hypot(s.px - CABIN_SLEEP_SPOT.x, s.pz - CABIN_SLEEP_SPOT.z) < 4.0) {
          nextNear = 'sleep_cabin';
        } else if (Math.hypot(s.px - s.carX, s.pz - s.carZ) < 4.5) {
          nextNear = 'car';
        }
        setNearTarget(nextNear);

        const dots: MapPlayerDot[] = [];
        remotes.forEach((rp) => {
          if (!rp.alive) return;
          dots.push({
            id: rp.id,
            label: rp.name,
            x: rp.x,
            z: rp.z,
            color: s.roomMode === 'infection' ? '#f87171' : '#38bdf8',
          });
        });
        setMapState({
          x: s.px,
          z: s.pz,
          yaw: s.driving ? s.carYaw : s.yaw,
          carX: s.carX,
          carZ: s.carZ,
          dots,
        });
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      rpAnimatronics.dispose();
      visuals.forEach((_, vid) => removeRemoteVisual(vid));
      spriteTexMap.forEach((t) => t.dispose());
      spriteTexMap.clear();
      sharedGeos.forEach((g) => g.dispose());
      sharedMats.forEach((m) => m.dispose());
      envTex.dispose();
      world.geometriesToDispose.forEach((g) => g.dispose());
      world.materialsToDispose.forEach((m) => m.dispose());
      world.texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [commitStats, joinConfig.playerName, joinConfig.roomId, user]);

  const isInf = roomInfo.mode === 'infection';
  const skinMeta = getAvatarSkin(joinConfig.avatarSkin);
  const formLabel =
    myChar === 'guard'
      ? skinMeta.name
      : ANIMATRONIC_NAMES[myChar as AnimatronicId] || myChar.toUpperCase();

  return (
    <div
      className="relative h-dvh w-dvw overflow-hidden bg-black touch-none"
      onContextMenu={(e) => {
        if ((propsRef.current.lookClickButton ?? 'left') === 'right') e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (paused || modalOpen || reportOpen || sleepingOverlay || !myAlive) return;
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
        const rawDx = e.clientX - lookDragRef.current.lastX;
        const rawDy = e.clientY - lookDragRef.current.lastY;
        lookDragRef.current.lastX = e.clientX;
        lookDragRef.current.lastY = e.clientY;
        const { dx, dy } = toLandscapeDelta(rawDx, rawDy);
        const sens = propsRef.current.lookSensitivity || 1;
        if (simRef.current.driving) {
          simRef.current.camOrbitOffset -= dx * 0.0045 * sens;
          simRef.current.pitch = Math.max(-0.45, Math.min(0.25, simRef.current.pitch - dy * 0.003 * sens));
        } else {
          simRef.current.yaw -= dx * 0.0055 * sens;
          simRef.current.pitch = Math.max(-0.55, Math.min(0.55, simRef.current.pitch - dy * 0.004 * sens));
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

      {maskOn && myAlive && <MaskOverlay active={maskOn} scanlines={scanlines} arMask={false} />}

      {scanlines && <div className="crt-scanlines pointer-events-none fixed inset-0 z-15 opacity-20" />}

      {/* Top HUD */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-35 flex items-start justify-between bg-gradient-to-b from-black/88 to-transparent px-3 py-2 text-xs sm:px-5"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base leading-none font-bold tracking-wider text-stone-100 uppercase sm:text-xl">
              {roomInfo.name}
            </span>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                isInf ? 'bg-red-500/25 text-red-200' : 'bg-sky-500/25 text-sky-200'
              }`}
            >
              {isInf ? 'Infection' : 'RP'}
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
          </div>
          <div className="mt-0.5 text-[10px] text-stone-300">
            Online: {playerCountUi} · Skin: {formLabel} · Cash ${Math.round(stats.cash)}
            {driving ? ` · ${mphUi} MPH` : ''}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
          {isInf && (
            <div className="text-right text-[10px] leading-tight tabular-nums sm:text-[11px]">
              <div className={myHp <= 35 ? 'font-bold text-red-400' : 'font-bold text-emerald-300'}>
                HP {myHp}%
              </div>
              <div className="text-amber-300">Kills {myKills}</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              const list = Array.from(remoteMapRef.current.values()).map((rp) => ({
                uid: rp.id,
                name: rp.name,
              }));
              setReportRoster(list);
              setReportTargetUid(list[0]?.uid || '');
              setReportDetails('');
              setReportError(null);
              setReportOpen(true);
            }}
            aria-label="Report Player to Owner"
            title="Report a player to the owner"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-red-400/75 bg-[#2a0709]/85 px-2.5 font-display text-xs font-bold tracking-wider text-red-100 uppercase transition-colors hover:border-red-300 hover:bg-red-950/90"
          >
            <Flag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Report</span>
          </button>
          <button
            type="button"
            onClick={() => {
              simRef.current.ended = true;
              onExit();
            }}
            aria-label="Leave Server"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-stone-500/80 bg-black/75 px-2.5 font-display text-xs font-bold tracking-wider text-stone-100 uppercase transition-colors hover:border-amber-300 hover:text-amber-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Leave</span>
          </button>
          {onPause && (
            <button
              type="button"
              onClick={onPause}
              title="Pause / Settings (P)"
              aria-label="Pause game"
              className="flex h-9 w-9 cursor-pointer touch-manipulation select-none items-center justify-center border border-stone-500/80 bg-black/75 text-stone-100 hover:border-amber-300 hover:text-amber-200"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Minimap & Expandable World Map */}
      <WorldMapHud
        playerX={mapState.x}
        playerZ={mapState.z}
        playerYaw={mapState.yaw}
        carX={mapState.carX}
        carZ={mapState.carZ}
        otherDots={mapState.dots}
      />

      {/* Shared Live Chat with 3-Lines Menu (Chat Filtering + OS GIF ON/OFF) */}
      <OnlineChat
        messages={messages}
        prefs={chatPrefs}
        onUpdatePrefs={setChatPrefs}
        onInputFocusChange={(focused) => {
          chatFocusedRef.current = focused;
        }}
        onSendMessage={(text, gifUrl, audioUrl) => {
          if (!joinedRoomRef.current) return;
          void sendOnlineChatMessage(
            user,
            joinConfig.roomId,
            joinConfig.playerName,
            text,
            gifUrl,
            false,
            audioUrl
          );
        }}
      />

      {statusCallout && (
        <div className="pointer-events-none fixed top-12 left-1/2 z-40 max-w-[85vw] -translate-x-1/2 border border-sky-400/70 bg-black/90 px-3 py-1 text-center text-[10px] font-bold tracking-wider text-sky-100 uppercase">
          {statusCallout}
        </div>
      )}

      {/* Contextual Interact Prompt lifted cleanly above Inventory Hotbar */}
      {myAlive && !sleepingOverlay && nearTarget !== 'none' && (
        <div
          className="fixed bottom-28 left-1/2 z-40 -translate-x-1/2 sm:bottom-30"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <button
            type="button"
            onClick={() => openNearAction(nearTarget)}
            className="flex min-h-[40px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-amber-300 bg-[#181207]/95 px-5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/90"
          >
            {nearTarget === 'work' && <Briefcase className="h-4 w-4 text-amber-300" />}
            {(nearTarget === 'food_diner' || nearTarget === 'food_mart' || nearTarget === 'food_truck') && (
              <Utensils className="h-4 w-4 text-sky-300" />
            )}
            {nearTarget === 'house' && <Home className="h-4 w-4 text-violet-300" />}
            {nearTarget === 'hotel' && <Building2 className="h-4 w-4 text-amber-300" />}
            {(nearTarget === 'sleep_apt' || nearTarget === 'sleep_cabin') && (
              <BedDouble className="h-4 w-4 text-emerald-300" />
            )}
            {nearTarget === 'shop' && <ShoppingBag className="h-4 w-4 text-emerald-300" />}
            {nearTarget === 'car' && (driving ? <LogOut className="h-4 w-4" /> : <Car className="h-4 w-4" />)}
            <span>
              {nearTarget === 'work'
                ? 'Work: Solo 3D or Work RP (E)'
                : nearTarget === 'food_diner'
                ? "Buy Food · Joe's Diner (E)"
                : nearTarget === 'food_mart'
                ? 'Buy Food · Midnight Mart (E)'
                : nearTarget === 'food_truck'
                ? 'Buy Food · Route 87 Cafe (E)'
                : nearTarget === 'house'
                ? stats.ownedHouse
                  ? 'Dream House Options (E)'
                  : `Buy House ($${HOUSE_PRICE}) (E)`
                : nearTarget === 'hotel'
                ? stats.ownedHotel
                  ? 'Grand Hotel Owner Suite (E)'
                  : 'Hotel Room / Buy Hotel (E)'
                : nearTarget === 'sleep_apt'
                ? 'Sleep · Guard Apartment (E)'
                : nearTarget === 'sleep_cabin'
                ? 'Rest · Lake Cabin (E)'
                : nearTarget === 'shop'
                ? 'Open Faz-Gear Shop (E)'
                : driving
                ? 'Exit Car (E)'
                : 'Drive Car (E)'}
            </span>
          </button>
        </div>
      )}

      {/* Changeable Joystick (Original vs Roblox) */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused || modalOpen || reportOpen || sleepingOverlay || !myAlive}
        accent="sky"
        vecRef={joyVecRef}
      />

      {/* Right Edge Controls */}
      {myAlive && !sleepingOverlay && (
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
                className={`flex min-h-[42px] min-w-[84px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border px-3 text-xs font-bold uppercase sm:min-h-[48px] sm:min-w-[100px] ${
                  brakeHeld
                    ? 'border-red-300 bg-red-700/85 text-white'
                    : 'border-red-400/80 bg-[#2a0709]/90 text-red-100'
                }`}
              >
                <span>Brake</span>
              </button>
            </>
          ) : (
            <>
              {isInf && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleAttack();
                  }}
                  className="flex min-h-[40px] min-w-[84px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-red-300 bg-red-900/85 px-3 text-xs font-bold text-red-100 uppercase hover:bg-red-800 active:scale-95 sm:min-h-[44px] sm:min-w-[100px]"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>Attack</span>
                </button>
              )}
              {!isInf && (workingRp || insidePizzUi) && (
                <>
                  <button
                    type="button"
                    onClick={() => rpFlashTriggerRef.current?.()}
                    className="flex min-h-[36px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-amber-300 bg-[#281805]/90 px-2.5 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-800/80 sm:min-h-[40px] sm:min-w-[96px] sm:text-xs"
                  >
                    <Flashlight className="h-3.5 w-3.5" />
                    <span>Flash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaskOn((v) => !v)}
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
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleJump();
                }}
                className="flex min-h-[38px] min-w-[80px] cursor-pointer touch-manipulation select-none items-center justify-center gap-1 border border-emerald-400/85 bg-[#072617]/88 px-2.5 text-[11px] font-bold text-emerald-100 uppercase hover:bg-emerald-800/80 active:scale-95 sm:min-h-[42px] sm:min-w-[96px] sm:text-xs"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span>Jump</span>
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
        </div>
      )}

      {/* Sleeping transition fade */}
      {sleepingOverlay && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 text-center text-emerald-200 transition-opacity">
          <BedDouble className="mb-3 h-10 w-10 text-emerald-300" />
          <div className="font-display text-2xl font-bold tracking-wider uppercase sm:text-3xl">
            Sleeping...
          </div>
          <p className="mt-1 text-xs text-stone-400">Restoring Energy to 100%</p>
        </div>
      )}

      {/* Infection OR RP Death Overlay -> Retry Returns Directly in the Exact Same Server! */}
      {!myAlive && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-65 flex flex-col items-center justify-center bg-black/88 px-6 text-center text-stone-100 backdrop-blur-sm"
        >
          <Skull className="mb-3 h-12 w-12 text-red-400" />
          <h2 className="font-display text-3xl font-bold tracking-wider text-red-200 uppercase sm:text-4xl">
            {isInf ? 'Eliminated!' : 'Caught in RP!'}
          </h2>
          <p className="mt-1.5 text-xs text-stone-300 sm:text-sm">
            {isInf ? (
              <>
                Taken down by <span className="font-bold text-amber-300">{killedBy || 'a rival'}</span>.
              </>
            ) : (
              <>
                Caught by <span className="font-bold text-amber-300">{killedBy || 'Freddy Fazbear'}</span> inside the Pizzeria!
              </>
            )}
          </p>
          <p className="mt-1 text-[11px] text-sky-300">
            {isInf
              ? `Press Retry to rejoin "${roomInfo.name}" as a random animatronic!`
              : `Press Retry to respawn right back inside "${roomInfo.name}"!`}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={isInf ? handleRetryInfection : handleRetryRpSameServer}
              className="flex min-h-[46px] cursor-pointer items-center gap-2 border border-red-300 bg-red-600/40 px-7 font-display text-lg font-bold tracking-wider text-red-100 uppercase hover:bg-red-500/55"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isInf ? 'Retry (Random Animatronic)' : 'Retry · Rejoin Same Server'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                simRef.current.ended = true;
                onExit();
              }}
              className="min-h-[46px] cursor-pointer border border-stone-600 bg-stone-900 px-5 font-display text-sm font-bold tracking-wider text-stone-200 uppercase hover:border-stone-300"
            >
              Leave
            </button>
          </div>
        </div>
      )}

      {/* Interactive Building Modals (Work Solo 3D / Work RP / Food / House / Hotel / Gear Shop) */}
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
      />

      {/* Report Player to Owner Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report Player"
          className="fixed inset-0 z-65 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (reportSending) return;
              const target = reportRoster.find((r) => r.uid === reportTargetUid);
              if (!target) {
                setReportError('Select a player in the room to report.');
                return;
              }
              setReportSending(true);
              setReportError(null);
              void submitPlayerReport(
                user,
                joinConfig.roomId,
                roomInfo.name,
                joinConfig.playerName,
                target.uid,
                target.name,
                reportReason,
                reportDetails
              )
                .then(() => {
                  setReportOpen(false);
                  pushCallout(`Reported ${target.name} to Owner.`, 2400);
                })
                .catch((err) => {
                  setReportError(err instanceof Error ? err.message : 'Unable to send report.');
                })
                .finally(() => setReportSending(false));
            }}
            className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-md overflow-y-auto border border-red-400/70 bg-[#0b0d13] p-5 text-stone-100 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-red-400" />
                <h2 className="font-display text-xl font-bold tracking-wider uppercase">
                  Report Player to Owner
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="cursor-pointer p-1 text-stone-400 hover:text-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reportRoster.length === 0 ? (
              <p className="py-4 text-xs text-stone-400">
                No other players are currently inside this server.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                    Player
                  </label>
                  <select
                    value={reportTargetUid}
                    onChange={(e) => setReportTargetUid(e.target.value)}
                    className="w-full border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-stone-100 focus:border-red-400 focus:outline-none"
                  >
                    {reportRoster.map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                    Reason
                  </label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-stone-100 focus:border-red-400 focus:outline-none"
                  >
                    <option value="Inappropriate Image / GIF">Inappropriate Image / GIF</option>
                    <option value="Inappropriate Sound Audio">Inappropriate Sound Audio</option>
                    <option value="Harassment / Slurs">Harassment / Slurs</option>
                    <option value="Exploiting / Cheating">Exploiting / Cheating</option>
                    <option value="Griefing / Trolling">Griefing / Trolling</option>
                    <option value="Other Rule Violation">Other Rule Violation</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                    Details (Optional)
                  </label>
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value.slice(0, 240))}
                    rows={3}
                    placeholder="What happened?"
                    className="w-full border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-stone-100 placeholder:text-stone-600 focus:border-red-400 focus:outline-none"
                  />
                </div>

                {reportError && <p className="text-[11px] text-red-400">{reportError}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="cursor-pointer border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-bold text-stone-300 uppercase hover:border-stone-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSending}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-red-400 bg-red-600/35 px-5 py-2 font-display text-sm font-bold tracking-wider text-red-100 uppercase hover:bg-red-600/55 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{reportSending ? 'Sending...' : 'Send Report'}</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Screen-Fitted Inventory Hotbar (5 slots on Phone, 10 slots 1..0 on PC) */}
      <InventoryHotbar
        slots={inventory}
        maxSlots={maxSlots}
        slotLabels={slotLabels}
        selectedIndex={selectedSlot}
        hidden={!myAlive || sleepingOverlay}
        accent="sky"
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onUseSelected={handleUseSlot}
        onDropSelected={handleDropSlot}
        walkingBob={running && !driving}
      />
    </div>
  );
}
