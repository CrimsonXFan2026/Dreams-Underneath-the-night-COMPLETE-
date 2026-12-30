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
  Flag,
  Flashlight,
  Gamepad2,
  Gift,
  Home,
  LogOut,
  Moon,
  Pause,
  RotateCcw,
  Send,
  Shield,
  ShoppingBag,
  Skull,
  Sliders,
  Sparkles,
  Swords,
  Utensils,
  X,
  Zap,
  Compass,
  Navigation,
  Package,
  Radio,
  ArrowRightLeft,
} from 'lucide-react';
import ArcadeCabinetModal from './ArcadeCabinetModal';
import CodesPanel from './CodesPanel';
import { HotelSuiteModal } from './HotelSuiteModal';
import HudLayoutEditor from './HudLayoutEditor';
import InventoryHotbar from './InventoryHotbar';
import MaskOverlay from './MaskOverlay';
import FreeRoamMode from './FreeRoamMode';
import OnlineChat, { OnlineChatMessage } from './OnlineChat';
import { OnlineJoinConfig } from './OnlineBrowser';
import { PlayerTradeModal, TradableInventoryItem } from './PlayerTradeModal';
import { RadioWheel, RadioCallout } from './RadioWheel';
import SegaArcadeModal from './SegaArcadeModal';
import VirtualJoystick from './VirtualJoystick';
import WorldInteractModals, {
  ActiveBuildingModal,
  FoodCatalogItem,
  HOTEL_OWN_PRICE,
  HOTEL_ROOM_PRICE,
  HOUSE_PRICE,
} from './WorldInteractModals';
import OnlineRoundHud, { ActiveHeistBanner, ActiveRoundState, RoundWinnerSummary } from './OnlineRoundHud';
import WorldExtrasBar from './WorldExtrasBar';
import WorldMapHud, { MapPlayerDot } from './WorldMapHud';
import { User } from '../firebase';
import { audioEngine } from '../game/audio';
import { buildHumanAvatarMesh, getAvatarSkin } from '../game/avatarSkins';
import { ChatPrefs, loadChatPrefs } from '../game/chatFilter';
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
import {
  HOTEL_MAX_FLOOR,
  HOTEL_ROOMS_PER_FLOOR,
  getRoomNumber,
} from '../game/hotelSystem';
import {
  Hotel3DAction,
  HotelWorld3DHandle,
  createHotelWorld3D,
} from '../game/hotelWorld3D';
import ElevatorCabHud from './ElevatorCabHud';
import { preloadSpriteFrames, requestKeyedSpriteCanvas } from '../game/freeRoam3D';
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
  ITEM_CATALOG,
  InventoryItem,
  InventoryItemId,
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
  LiveStateDoc,
  OnlineHotelRoomClaim,
  OnlinePlayerState,
  OnlinePlayerTransfer,
  OnlineServerMode,
  SuiteNeonTheme,
  SyncedHeistPayload,
  SyncedRoundPayload,
  attackOnlinePlayer,
  claimOnlineHotelRoom,
  joinOnlineRoom,
  leaveOnlineRoom,
  reportRpAnimatronicDeath,
  respawnAsRandomAnimatronic,
  respawnSameRoom,
  respondPlayerTransfer,
  ripOpenLockerPlayer,
  safeParseJson,
  sendOnlineChatMessage,
  sendPlayerTransfer,
  subscribeAmIKicked,
  subscribeHotelRoomClaims,
  subscribeLiveRoomState,
  subscribeOnlineRoom,
  subscribeRoomMessages,
  subscribeRoomPlayers,
  subscribeRoomTransfers,
  syncPlayerNameInRoom,
  updateMyPlayerTransform,
  updateOnlineHotelSuite,
  upsertLiveRoomState,
} from '../game/onlineSync';
import {
  COOP_HEIST_VAULTS,
  HEIST_EXTRACTION_SPOT,
  buildHeldItemMesh,
  createRealismEngine3D,
} from '../game/realismEngine3D';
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
import {
  ANIMATRONIC_NAMES,
  AnimatronicId,
  FreedomStats,
  createInitialAnimatronics,
  getSpriteFrame,
} from '../game/types';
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
  | 'rip_locker'
  | 'millennium_crate'
  | `tape_${string}`;

interface RemotePlayerVisual {
  id: string;
  group: THREE.Group;
  guardMesh: THREE.Group;
  humanGeos: THREE.BufferGeometry[];
  humanMats: THREE.Material[];
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  knifeGroup: THREE.Group;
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
  currentYaw: number;
  moveSpeed: number;
  walkPhase: number;
  movingUntil: number;
  characterId: string;
  avatarSkin: string;
  workingRp: boolean;
  driving: boolean;
  alive: boolean;
  hp: number;
  name: string;
  chatBubble: string;
  bubbleUntil: number;
  heldItemId: string;
  heldFlashOn: boolean;
  heldVisual: ReturnType<typeof buildHeldItemMesh> | null;
  bodyPose: string;
  emote: string;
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

interface InitialSpawnInfo {
  x: number;
  z: number;
  characterId: string;
  avatarSkin: string;
  kills: number;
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

export default function OnlineMode(props: OnlineModeProps) {
  const { user, joinConfig, stats, onUpdateStats, shopGear, onUpdateShopGear, scanlines, lookSensitivity, lookClickButton = 'left', graphicsQuality = 'high', joystickStyle, paused = false, onPause, onWorkSolo3D, onExit } = props;

  const [roomInfo, setRoomInfo] = useState<{
    id: string;
    name: string;
    mode: OnlineServerMode;
    maxPlayers: number;
  }>({
    id: joinConfig.roomId,
    name: 'Connecting...',
    mode: 'rp',
    maxPlayers: 1,
  });
  const [joinedRoom, setJoinedRoom] = useState(false);
  const [spawnData, setSpawnData] = useState<InitialSpawnInfo | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<OnlinePlayerState[]>([]);
  const [myPlayerState, setMyPlayerState] = useState<OnlinePlayerState | null>(null);
  const [messages, setMessages] = useState<OnlineChatMessage[]>([]);
  const [hotelClaims, setHotelClaims] = useState<Map<number, OnlineHotelRoomClaim>>(() => new Map());
  const [nightshiftKey, setNightshiftKey] = useState(1);
  const [nightshiftResult, setNightshiftResult] = useState<{
    outcome: 'caught' | 'survived';
    attacker?: AnimatronicId;
  } | null>(null);
  const [nightshiftRoster] = useState(() => createInitialAnimatronics(1, 'normal'));

  const joinedRoomRef = useRef(false);
  const endedRef = useRef(false);
  const playerNameRef = useRef(joinConfig.playerName);
  playerNameRef.current = joinConfig.playerName;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const onUpdateStatsRef = useRef(onUpdateStats);
  onUpdateStatsRef.current = onUpdateStats;
  const statsRef = useRef(stats);
  statsRef.current = stats;

  // Firestore Room Lifecycle (does NOT rejoin/respawn when player changes name!)
  useEffect(() => {
    let closed = false;
    let unsubPlayers: (() => void) | null = null;
    let unsubMessages: (() => void) | null = null;
    let unsubRoom: (() => void) | null = null;
    let unsubClaims: (() => void) | null = null;
    joinedRoomRef.current = false;
    endedRef.current = false;
    setJoinedRoom(false);
    setSpawnData(null);
    setJoinError(null);
    setNightshiftResult(null);

    const init = async () => {
      try {
        const joined = await joinOnlineRoom(
          user,
          joinConfig.roomId,
          playerNameRef.current,
          joinConfig.characterId,
          joinConfig.avatarSkin
        );
        if (closed) return;

        joinedRoomRef.current = true;
        setJoinedRoom(true);
        setRoomInfo(joined.room);
        setSpawnData(joined.spawn);

        unsubRoom = subscribeOnlineRoom(joinConfig.roomId, (room) => {
          if (closed) return;
          if (!room) {
            if (!endedRef.current) {
              endedRef.current = true;
              joinedRoomRef.current = false;
              onExitRef.current();
            }
            return;
          }
          setRoomInfo(room);
        });

        unsubPlayers = subscribeRoomPlayers(joinConfig.roomId, (players) => {
          if (closed) return;
          const remotes: OnlinePlayerState[] = [];
          for (const p of players) {
            if (p.id === user.uid) {
              setMyPlayerState(p);
            } else {
              remotes.push(p);
            }
          }
          setRemotePlayers(remotes);
        });

        unsubClaims = subscribeHotelRoomClaims(joinConfig.roomId, (claims) => {
          if (!closed) setHotelClaims(claims);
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
            // ignore storage errors
          }
        });
      } catch (err) {
        if (closed) return;
        setJoinError(err instanceof Error ? err.message : 'Unable to join server.');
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
      if (unsubRoom) unsubRoom();
      if (unsubClaims) unsubClaims();
      if (joinedRoomRef.current) {
        joinedRoomRef.current = false;
        void leaveOnlineRoom(user.uid, joinConfig.roomId);
      }
    };
  }, [joinConfig.avatarSkin, joinConfig.characterId, joinConfig.roomId, user]);

  // Propagate live username edits without respawning or tearing down WebGL
  useEffect(() => {
    if (!joinedRoom) return;
    void syncPlayerNameInRoom(user, joinConfig.roomId, joinConfig.playerName);
  }, [joinedRoom, joinConfig.playerName, joinConfig.roomId, user]);

  // Real-time moderation watch
  useEffect(() => {
    const unsub = subscribeMyModeration(user.uid, (record) => {
      const eff = getEffectiveModerationState(record);
      if (eff.blocked && !endedRef.current) {
        endedRef.current = true;
        if (joinedRoomRef.current) {
          joinedRoomRef.current = false;
          void leaveOnlineRoom(user.uid, joinConfig.roomId);
        }
        onExitRef.current();
      }
    });
    return unsub;
  }, [joinConfig.roomId, user.uid]);

  // Real-time kick watch
  useEffect(() => {
    const unsub = subscribeAmIKicked(joinConfig.roomId, user.uid, () => {
      if (endedRef.current) return;
      endedRef.current = true;
      if (joinedRoomRef.current) {
        joinedRoomRef.current = false;
        void leaveOnlineRoom(user.uid, joinConfig.roomId);
      }
      window.setTimeout(() => {
        onExitRef.current();
      }, 350);
    });
    return unsub;
  }, [joinConfig.roomId, user.uid]);

  const handleSendChat = useCallback(
    (text: string, gifUrl?: string, audioUrl?: string) => {
      if (!joinedRoomRef.current) return;
      void sendOnlineChatMessage(
        user,
        joinConfig.roomId,
        playerNameRef.current,
        text,
        gifUrl,
        false,
        audioUrl
      );
    },
    [joinConfig.roomId, user]
  );

  if (joinError) {
    return (
      <div className="flex h-dvh w-dvw flex-col items-center justify-center bg-[#06070b] p-6 text-center text-stone-100">
        <h2 className="font-display text-2xl font-bold text-red-300 uppercase">Could Not Enter Server</h2>
        <p className="mt-2 max-w-md text-sm text-stone-300">{joinError}</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-5 min-h-[42px] cursor-pointer border border-stone-500 bg-stone-900 px-6 font-display text-sm font-bold uppercase hover:border-amber-300"
        >
          Back to Servers
        </button>
      </div>
    );
  }

  if (!spawnData) {
    return (
      <div className="flex h-dvh w-dvw flex-col items-center justify-center bg-[#06070b] p-6 text-center text-stone-100">
        <div className="font-display text-xl font-bold tracking-wider text-amber-200 uppercase">
          Joining {roomInfo.name}...
        </div>
        <button
          type="button"
          onClick={onExit}
          className="mt-5 cursor-pointer border border-stone-700 px-4 py-2 text-xs font-bold text-stone-400 uppercase hover:text-white"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (roomInfo.mode === 'nightshift') {
    return (
      <div className="relative h-dvh w-dvw overflow-hidden bg-black">
        <FreeRoamMode
          key={nightshiftKey}
          animatronics={nightshiftRoster}
          night={1}
          fasterNights={false}
          infinitePower={false}
          scanlines={scanlines}
          freezeAi={false}
          shopGear={shopGear}
          lookSensitivity={lookSensitivity}
          lookClickButton={lookClickButton}
          graphicsQuality={graphicsQuality}
          joystickStyle={joystickStyle}
          paused={paused || nightshiftResult !== null}
          onlineCoop={{
            user,
            roomId: roomInfo.id,
            roomName: roomInfo.name,
            maxPlayers: roomInfo.maxPlayers,
            playerName: joinConfig.playerName,
            avatarSkin: joinConfig.avatarSkin,
            remotePlayers,
            myPlayerState,
            messages,
            onSendChat: handleSendChat,
          }}
          onPause={onPause}
          onJumpscare={(attacker) => {
            audioEngine.playJumpscare();
            setNightshiftResult({ outcome: 'caught', attacker });
          }}
          onSurvive={() => {
            const cur = statsRef.current;
            onUpdateStatsRef.current({ ...cur, cash: Math.round(cur.cash) + 50 });
            setNightshiftResult({ outcome: 'survived' });
          }}
          onExit={onExit}
        />

        {nightshiftResult && (
          <div className="fixed inset-0 z-80 flex flex-col items-center justify-center bg-black/88 p-6 text-center text-stone-100">
            <h2
              className={`font-display text-4xl font-bold tracking-wider uppercase sm:text-5xl ${
                nightshiftResult.outcome === 'survived' ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {nightshiftResult.outcome === 'survived' ? '8:00 AM · Shift Survived!' : 'Shift Ended'}
            </h2>
            <p className="mt-2 max-w-md text-sm text-stone-300">
              {nightshiftResult.outcome === 'survived'
                ? `You escaped ${roomInfo.name} alive! (+$50 Cash Bonus)`
                : `Caught by ${
                    nightshiftResult.attacker
                      ? ANIMATRONIC_NAMES[nightshiftResult.attacker] || nightshiftResult.attacker
                      : 'an animatronic'
                  } inside ${roomInfo.name}!`}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setNightshiftResult(null);
                  setNightshiftKey((k) => k + 1);
                }}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 border border-amber-300 bg-amber-600/35 px-6 font-display text-base font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again (Same Server)</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] cursor-pointer border border-stone-600 bg-stone-900 px-5 font-display text-sm font-bold tracking-wider text-stone-200 uppercase hover:border-stone-300"
              >
                Leave Server
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <OnlineFreedomWorld
      {...props}
      roomInfo={roomInfo}
      initialSpawn={spawnData}
      remotePlayers={remotePlayers}
      myPlayerState={myPlayerState}
      messages={messages}
      hotelClaims={hotelClaims}
      joinedRoom={joinedRoom}
      onSendChat={handleSendChat}
    />
  );
}

interface OnlineFreedomWorldProps extends OnlineModeProps {
  roomInfo: { id: string; name: string; mode: OnlineServerMode; maxPlayers: number };
  initialSpawn: InitialSpawnInfo;
  remotePlayers: OnlinePlayerState[];
  myPlayerState: OnlinePlayerState | null;
  messages: OnlineChatMessage[];
  hotelClaims: Map<number, OnlineHotelRoomClaim>;
  joinedRoom: boolean;
  onSendChat: (text: string, gifUrl?: string, audioUrl?: string) => void;
}

function OnlineFreedomWorld({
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
  roomInfo,
  initialSpawn,
  remotePlayers,
  myPlayerState,
  messages,
  hotelClaims,
  joinedRoom,
  onSendChat,
}: OnlineFreedomWorldProps) {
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
  const joinedRoomRef = useRef<boolean>(joinedRoom);
  joinedRoomRef.current = joinedRoom;
  const hotelClaimsRef = useRef<Map<number, OnlineHotelRoomClaim>>(hotelClaims);
  hotelClaimsRef.current = hotelClaims;
  const playerNameRef = useRef<string>(joinConfig.playerName);
  playerNameRef.current = joinConfig.playerName;
  const lastAttackAtRef = useRef(0);
  const myCharRef = useRef<string>(initialSpawn.characterId);
  const lastSelfStateRef = useRef<{ hp: number; alive: boolean; kills: number }>({
    hp: 100,
    alive: true,
    kills: initialSpawn.kills,
  });
  const lastNetSentRef = useRef<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    driving: boolean;
    workingRp: boolean;
    avatarSkin: string;
    name: string;
    heldItem: string;
    flashlightOn: boolean;
    emote: string;
    bodyPose: string;
    at: number;
  }>({
    x: initialSpawn.x,
    y: 0,
    z: initialSpawn.z,
    yaw: FREEDOM_SPAWN.yaw,
    driving: false,
    workingRp: false,
    avatarSkin: initialSpawn.avatarSkin,
    name: joinConfig.playerName,
    heldItem: '',
    flashlightOn: false,
    emote: 'none',
    bodyPose: 'none',
    at: 0,
  });
  const chatFocusedRef = useRef(false);
  const [chatPrefs, setChatPrefs] = useState<ChatPrefs>(() => loadChatPrefs());
  const [running, setRunning] = useState(false);
  const [driving, setDriving] = useState(false);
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
  const activeEmoteRef = useRef<EmoteId>('none');
  activeEmoteRef.current = activeEmote;
  const [suiteModalRoomNum, setSuiteModalRoomNum] = useState<number | null>(null);
  const [radioOpen, setRadioOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [transfers, setTransfers] = useState<OnlinePlayerTransfer[]>([]);
  const refundedTransferIdsRef = useRef<Set<string>>(new Set());
  const [roundDoc, setRoundDoc] = useState<LiveStateDoc | null>(null);
  const roundDocRef = useRef<LiveStateDoc | null>(null);
  roundDocRef.current = roundDoc;
  const [heistDoc, setHeistDoc] = useState<LiveStateDoc | null>(null);
  const heistDocRef = useRef<LiveStateDoc | null>(null);
  heistDocRef.current = heistDoc;
  const pingBeaconRef = useRef<{ x: number; z: number; until: number; color: number }>({
    x: 0,
    z: 0,
    until: 0,
    color: 0x38bdf8,
  });
  const lastPingMsgIdRef = useRef('');
  const rewardedRoundSeqRef = useRef(0);
  const rewardedHeistSeqRef = useRef(0);
  const heistDrillAccumRef = useRef(0);
  const heistAlarmClockRef = useRef(0);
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
  const ripTargetRef = useRef<{ rp: RemotePlayerState; locker: HidingLockerDef } | null>(null);
  const [ripTargetLabelUi, setRipTargetLabelUi] = useState<string | null>(null);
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
  const [roundState, setRoundState] = useState<ActiveRoundState>({
    type: 'none',
    role: 'crew',
    timeLeft: 0,
    power: 100,
    doorsClosed: false,
  });
  const [roundSummary, setRoundSummary] = useState<RoundWinnerSummary | null>(null);
  const roundRef = useRef<ActiveRoundState>(roundState);
  roundRef.current = roundState;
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
    if (maxSlots === 11) {
      base.push(createItem('flashlight', 1), createItem('walkie', 1));
    }
    return resizeSlotsForDevice(base, maxSlots);
  });
  const [selectedSlot, setSelectedSlot] = useState(0);
  const selectedSlotRef = useRef(selectedSlot);
  selectedSlotRef.current = selectedSlot;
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
    px: initialSpawn.x,
    py: 0,
    vy: 0,
    pz: initialSpawn.z,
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
    roomMode: roomInfo.mode,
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
    jumpHeld: false,
    fallPeakY: 0,
    pendingLandDrop: 0,
  });

  simRef.current.ownedHouse = Boolean(stats.ownedHouse);
  simRef.current.ownedHotel = Boolean(stats.ownedHotel);
  simRef.current.sitBotEnabled = sitBotEnabled;
  simRef.current.sitBotVariant = sitBotVariant;

  const modalOpen =
    activeModal !== 'none' ||
    remapOpen ||
    suiteModalRoomNum !== null ||
    radioOpen ||
    tradeOpen;

  const propsRef = useRef({
    avatarSkin: joinConfig.avatarSkin,
    onUpdateStats,
    lookSensitivity,
    lookClickButton,
    graphicsQuality,
    paused: paused || modalOpen || reportOpen,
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
    paused: paused || modalOpen || reportOpen,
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
    if (paused || modalOpen || reportOpen || !myAlive) {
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
  }, [paused, modalOpen, reportOpen, myAlive]);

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

  const knownRemoteNamesRef = useRef<Map<string, string>>(new Map());
  const remoteInitRef = useRef(false);
  useEffect(() => {
    const nextMap = new Map<string, RemotePlayerState>();
    for (const rp of remotePlayers) {
      nextMap.set(rp.id, rp);
      if (remoteInitRef.current && !knownRemoteNamesRef.current.has(rp.id)) {
        pushCallout(`${rp.name} joined!`, 1600);
      }
      knownRemoteNamesRef.current.set(rp.id, rp.name);
    }
    remoteMapRef.current = nextMap;
    setPlayerCountUi(nextMap.size + 1);
    remoteInitRef.current = true;
  }, [pushCallout, remotePlayers]);

  useEffect(() => {
    hotel3dRef.current?.setOnlineRoomContext(user.uid, hotelClaims);
  }, [hotelClaims, user.uid]);

  useEffect(() => {
    if (!myPlayerState) return;
    const prevSelf = lastSelfStateRef.current;
    if (myPlayerState.kills > prevSelf.kills) {
      setMyKills(myPlayerState.kills);
    }
    if (myPlayerState.alive && myPlayerState.hp < prevSelf.hp) {
      setMyHp(myPlayerState.hp);
      audioEngine.playClick(260, 0.08, 0.14);
      pushCallout(`Hit! ${myPlayerState.hp} HP left`, 1200);
    } else if (myPlayerState.hp !== prevSelf.hp) {
      setMyHp(myPlayerState.hp);
    }
    if (!myPlayerState.alive && prevSelf.alive) {
      simRef.current.alive = false;
      simRef.current.driving = false;
      simRef.current.workingRp = false;
      simRef.current.maskOn = false;
      setDriving(false);
      setWorkingRp(false);
      setMaskOn(false);
      setMyHp(0);
      setMyAlive(false);
      setKilledBy(myPlayerState.lastHitByName || 'Another Player');
      audioEngine.playJumpscare();
    }
    lastSelfStateRef.current = {
      hp: myPlayerState.hp,
      alive: myPlayerState.alive,
      kills: myPlayerState.kills,
    };
  }, [myPlayerState, pushCallout]);

  const ensureKnifeSlot = useCallback(() => {
    setInventory((prev) => {
      if (prev.some((it) => it?.id === 'knife')) return prev;
      const batonIdx = prev.findIndex((it) => it?.id === 'stun_baton');
      if (batonIdx >= 0) {
        return prev.map((it, i) => (i === batonIdx ? createItem('knife', 1) : it));
      }
      const emptyIdx = prev.findIndex((it) => !it);
      if (emptyIdx >= 0) {
        return prev.map((it, i) => (i === emptyIdx ? createItem('knife', 1) : it));
      }
      return prev.map((it, i) => (i === 1 ? createItem('knife', 1) : it));
    });
  }, []);

  const prevModeRef = useRef<OnlineServerMode>(roomInfo.mode);
  useEffect(() => {
    simRef.current.roomMode = roomInfo.mode;
    if (roomInfo.mode === 'infection') {
      ensureKnifeSlot();
      if (prevModeRef.current !== 'infection') {
        pushCallout('Server switched to INFECTION mode! Equip your Knife & fight!', 3200);
      }
    } else if (prevModeRef.current !== roomInfo.mode) {
      pushCallout('Server switched to NORMAL RP mode! Have fun!', 3000);
    }
    prevModeRef.current = roomInfo.mode;
  }, [ensureKnifeSlot, pushCallout, roomInfo.mode]);

  const processedRipIdsRef = useRef<Set<string>>(new Set());
  const ripScanInitRef = useRef(false);
  useEffect(() => {
    if (!ripScanInitRef.current) {
      ripScanInitRef.current = true;
      for (const m of messages) processedRipIdsRef.current.add(m.id);
      return;
    }
    for (const m of messages) {
      if (
        !processedRipIdsRef.current.has(m.id) &&
        m.senderId === 'system' &&
        m.text.includes(`[RIP:${user.uid}]`)
      ) {
        processedRipIdsRef.current.add(m.id);
        const curLk = hidingLockerRef.current;
        if (curLk) {
          const exitPos = getLockerExitPos(curLk);
          stealthLockersRef.current?.setLockerDoorOpen(curLk.id, true);
          stealthLockersRef.current?.triggerLockerShake(curLk.id, 1.2);
          hidingLockerRef.current = null;
          setHidingLockerUi(null);
          simRef.current.px = exitPos.x;
          simRef.current.py = exitPos.y;
          simRef.current.pz = exitPos.z;
        }
        if (simRef.current.alive) {
          holdingBreathRef.current = false;
          setHoldingBreathUi(false);
          setBangingAlertUi(null);
          setSpottedAlertUi(null);
          simRef.current.alive = false;
          simRef.current.driving = false;
          simRef.current.workingRp = false;
          simRef.current.maskOn = false;
          setDriving(false);
          setWorkingRp(false);
          setMaskOn(false);
          setMyHp(0);
          setMyAlive(false);
          setKilledBy('Seeker Rip');
          audioEngine.playLockerBang();
          audioEngine.playJumpscare();
          if (joinedRoomRef.current) {
            void reportRpAnimatronicDeath(user, joinConfig.roomId, 'Seeker');
          }
        }
      }
      processedRipIdsRef.current.add(m.id);
    }
  }, [joinConfig.roomId, messages, user]);

  const standUpFromPose = useCallback(() => {
    const s = simRef.current;
    if (s.bodyPose === 'none' && !s.sleeping) return;
    if (s.poseIsBed) {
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
      if (s.driving || !s.alive) return;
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
    if (propsRef.current.paused || s.driving || !s.alive) return;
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
    if (!s.alive || s.sleeping) return;
    if (s.bodyPose !== 'none') standUpFromPose();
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
  }, [standUpFromPose]);

  const handleSleep = useCallback(
    (sourceLabel = 'Bed') => {
      const s = simRef.current;
      if (s.driving || !s.alive) return;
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

  const rentAndClaimHotelRoom = useCallback(
    async (preferredRoomNum?: number): Promise<boolean> => {
      const s = simRef.current;
      let existingOwnedRoom: number | undefined;
      for (const claim of hotelClaimsRef.current.values()) {
        if (claim.ownerUid === user.uid) {
          existingOwnedRoom = claim.roomNum;
          break;
        }
      }

      let targetRoom = preferredRoomNum ?? existingOwnedRoom;
      if (!targetRoom) {
        outer: for (let f = 2; f <= HOTEL_MAX_FLOOR; f++) {
          for (let r = 1; r <= HOTEL_ROOMS_PER_FLOOR; r++) {
            const num = getRoomNumber(f, r);
            if (!hotelClaimsRef.current.has(num)) {
              targetRoom = num;
              break outer;
            }
          }
        }
      }

      if (!targetRoom) {
        setModalMsg('All hotel suites are currently occupied!');
        pushCallout('All hotel suites are currently occupied!', 2400);
        return false;
      }

      const occupant = hotelClaimsRef.current.get(targetRoom);
      if (occupant && occupant.ownerUid !== user.uid) {
        const msg = `Room ${targetRoom} belongs to ${occupant.ownerName} — pick another suite!`;
        setModalMsg(msg);
        pushCallout(msg, 2400);
        return false;
      }

      if (occupant?.ownerUid === user.uid) {
        s.hunger = Math.min(100, s.hunger + 20);
        s.energy = 100;
        commitStats();
        setModalMsg(`You already own Private Room ${targetRoom}! Restored Energy to 100%.`);
        pushCallout(`Welcome back to your private Room ${targetRoom}!`, 2400);
        return true;
      }

      if (!s.ownedHotel && s.cash < HOTEL_ROOM_PRICE) {
        const msg = `Hotel rooms cost $${HOTEL_ROOM_PRICE.toLocaleString()} (you have $${Math.round(s.cash).toLocaleString()}).`;
        setModalMsg(msg);
        pushCallout(msg, 2400);
        return false;
      }

      try {
        await claimOnlineHotelRoom(user, joinConfig.roomId, targetRoom, playerNameRef.current);
        if (!s.ownedHotel) {
          s.cash -= HOTEL_ROOM_PRICE;
        }
        s.hunger = Math.min(100, s.hunger + 20);
        s.energy = 100;
        commitStats();
        audioEngine.playClick(780, 0.12, 0.13);
        const msg = s.ownedHotel
          ? `VIP Suite ${targetRoom} claimed free! Other players cannot enter your room.`
          : `Paid $${HOTEL_ROOM_PRICE.toLocaleString()} for Private Room ${targetRoom}! Other players cannot walk in.`;
        setModalMsg(msg);
        pushCallout(msg, 2800);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not claim hotel room.';
        setModalMsg(msg);
        pushCallout(msg, 2400);
        return false;
      }
    },
    [commitStats, joinConfig.roomId, pushCallout, user]
  );

  const handleRentHotelRoom = useCallback(() => {
    void rentAndClaimHotelRoom().then((ok) => {
      if (ok) handleSleep('Fazbear Grand Hotel Suite');
    });
  }, [handleSleep, rentAndClaimHotelRoom]);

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
      } else if (target === 'hotel3d') {
        const act = hotel3dActionRef.current;
        if (act && hotel3dRef.current) {
          hotel3dRef.current.triggerAction(act.id, {
            ownedHotel: simRef.current.ownedHotel,
            onSleep: handleSleep,
            onRentRoom: (roomNum) => rentAndClaimHotelRoom(roomNum),
            onManageSuite: (roomNum) => setSuiteModalRoomNum(roomNum),
            onPlayArcade: () => {
              setVenueLabel('Grand Hotel Arcade');
              setActiveModal('arcade');
            },
            onPlayJukebox: (roomNum) => {
              audioEngine.playJukeboxChord();
              pushCallout(`Suite ${roomNum} Jukebox playing retro synth!`, 2200);
            },
            onRoomService: (cost, label) => {
              if (cost > 0 && !handleSpendDecorCash(cost, label)) return false;
              simRef.current.hunger = Math.min(100, simRef.current.hunger + 35);
              simRef.current.energy = Math.min(100, simRef.current.energy + 15);
              commitStats();
              return true;
            },
            onAwardCash: handleAwardBonusCash,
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
          pushCallout('LOUD SLAM! Seekers & animatronics heard you hide!', 2200);
        } else {
          audioEngine.playLocker();
        }
      } else if (target === 'rip_locker') {
        const t = ripTargetRef.current;
        if (!t || !joinedRoomRef.current) return;
        stealthLockersRef.current?.setLockerDoorOpen(t.locker.id, true);
        stealthLockersRef.current?.triggerLockerShake(t.locker.id, 1.15);
        audioEngine.playLockerBang();
        simRef.current.cash = Math.round(simRef.current.cash) + 50;
        commitStats();
        pushCallout(`RIPPED ${t.rp.name} OUT OF LOCKER! +$50 Catch Bonus!`, 2600);
        void ripOpenLockerPlayer(
          user,
          joinConfig.playerName,
          myCharRef.current,
          joinConfig.roomId,
          simRef.current.roomMode,
          t.rp.id,
          t.rp.name,
          t.locker.zone
        );
        window.setTimeout(() => {
          stealthLockersRef.current?.setLockerDoorOpen(t.locker.id, false);
        }, 1200);
      } else if (target === 'millennium_crate') {
        const act = millenniumActionRef.current;
        if (act && markCrateOpened(act.crate.id)) {
          const reward = act.crate.kind === 'terminal' ? 40 : act.crate.kind === 'radio' ? 30 : 25;
          simRef.current.cash = Math.round(simRef.current.cash) + reward;
          speedBoostUntilRef.current = performance.now() + 8000;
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
            speedBoostUntilRef.current = performance.now() + 18_000;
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
    [commitStats, handleSleep, joinConfig.playerName, joinConfig.roomId, pushCallout, toggleDrive, user]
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
  const handleChatFocusChange = useCallback((focused: boolean) => {
    chatFocusedRef.current = focused;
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

  // Subscribe to Player Trades, Synced Rounds, and Co-op Vault Heists
  useEffect(() => {
    if (!joinedRoom) return;
    const unsubTransfers = subscribeRoomTransfers(joinConfig.roomId, user.uid, setTransfers);
    const unsubRound = subscribeLiveRoomState(joinConfig.roomId, 'round', setRoundDoc);
    const unsubHeist = subscribeLiveRoomState(joinConfig.roomId, 'heist', setHeistDoc);
    return () => {
      unsubTransfers();
      unsubRound();
      unsubHeist();
    };
  }, [joinConfig.roomId, joinedRoom, user.uid]);

  // Refund cash/items automatically if a sent transfer offer is declined or cancelled
  useEffect(() => {
    for (const tr of transfers) {
      if (
        tr.fromUid === user.uid &&
        (tr.status === 'declined' || tr.status === 'cancelled') &&
        !refundedTransferIdsRef.current.has(tr.id)
      ) {
        refundedTransferIdsRef.current.add(tr.id);
        if (tr.cashAmount > 0) {
          simRef.current.cash = Math.round(simRef.current.cash) + tr.cashAmount;
          commitStats();
        }
        if (tr.itemId && tr.itemQty > 0 && tr.itemId in ITEM_CATALOG) {
          setInventory((prev) =>
            addItemToSlots(prev, maxSlots, tr.itemId as InventoryItemId, tr.itemQty).nextSlots
          );
        }
        pushCallout(`${tr.toName} declined your trade — refunded!`, 2400);
      }
    }
  }, [commitStats, maxSlots, pushCallout, transfers, user.uid]);

  // Listen for incoming [PING:x,z] tactical radio callouts in chat
  useEffect(() => {
    if (messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (!latest || latest.id === lastPingMsgIdRef.current) return;
    lastPingMsgIdRef.current = latest.id;
    const match = latest.text.match(/\[PING:(-?\d+),(-?\d+)\]/);
    if (!match) return;
    if (Date.now() - latest.createdAt > 14000) return;
    const px = Number(match[1]);
    const pz = Number(match[2]);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
    pingBeaconRef.current = {
      x: px,
      z: pz,
      until: performance.now() + 10000,
      color: 0x38bdf8,
    };
    audioEngine.playRadioChirp();
    if (latest.senderId !== user.uid) {
      pushCallout(`RADIO PING from ${latest.senderName}! Follow cyan sky beam!`, 3200);
    }
  }, [messages, pushCallout, user.uid]);

  const handleSuiteUpdateSettings = useCallback(
    (updates: {
      locked?: boolean;
      openParty?: boolean;
      guestUids?: string[];
      suiteNeon?: SuiteNeonTheme;
    }) => {
      if (suiteModalRoomNum === null) return;
      void updateOnlineHotelSuite(joinConfig.roomId, suiteModalRoomNum, updates);
    },
    [joinConfig.roomId, suiteModalRoomNum]
  );

  const handleSuiteBuyUpgrade = useCallback(
    (upgrade: 'jukebox' | 'arcade' | 'luxury_bed', cost: number) => {
      if (suiteModalRoomNum === null) return;
      const claim = hotelClaimsRef.current.get(suiteModalRoomNum);
      if (!claim || claim.ownerUid !== user.uid) return;
      if (Math.round(simRef.current.cash) < cost) {
        pushCallout(`Need $${cost} Cash for this suite upgrade.`, 2000);
        return;
      }
      simRef.current.cash = Math.round(simRef.current.cash) - cost;
      commitStats();
      audioEngine.playClick(880, 0.12, 0.14);
      const patch =
        upgrade === 'jukebox'
          ? { hasJukebox: true }
          : upgrade === 'arcade'
          ? { hasArcadeTv: true }
          : { hasLuxuryBed: true };
      void updateOnlineHotelSuite(joinConfig.roomId, suiteModalRoomNum, patch);
      pushCallout(`Upgraded Suite ${suiteModalRoomNum}! Everyone sees it in 3D!`, 2600);
    },
    [commitStats, joinConfig.roomId, pushCallout, suiteModalRoomNum, user.uid]
  );

  const handleSuiteStashChange = useCallback(
    (deltaCash: number) => {
      if (suiteModalRoomNum === null) return;
      const claim = hotelClaimsRef.current.get(suiteModalRoomNum);
      if (!claim || claim.ownerUid !== user.uid) return;
      if (deltaCash > 0) {
        if (Math.round(simRef.current.cash) < deltaCash) {
          pushCallout('Not enough cash to deposit.', 1800);
          return;
        }
        simRef.current.cash = Math.round(simRef.current.cash) - deltaCash;
        commitStats();
        void updateOnlineHotelSuite(joinConfig.roomId, suiteModalRoomNum, {
          stashCash: claim.stashCash + deltaCash,
        });
        audioEngine.playClick(760, 0.08, 0.12);
        pushCallout(`Deposited $${deltaCash} into Suite Safe!`, 1800);
      } else if (deltaCash < 0) {
        const take = Math.min(claim.stashCash, -deltaCash);
        if (take <= 0) return;
        simRef.current.cash = Math.round(simRef.current.cash) + take;
        commitStats();
        void updateOnlineHotelSuite(joinConfig.roomId, suiteModalRoomNum, {
          stashCash: claim.stashCash - take,
        });
        audioEngine.playClick(840, 0.08, 0.12);
        pushCallout(`Withdrew $${take} from Suite Safe!`, 1800);
      }
    },
    [commitStats, joinConfig.roomId, pushCallout, suiteModalRoomNum, user.uid]
  );

  const handleSendRadioCallout = useCallback(
    (callout: RadioCallout) => {
      const s = simRef.current;
      const rx = Math.round(s.px);
      const rz = Math.round(s.pz);
      const parsedColor = parseInt(callout.color.replace('#', ''), 16);
      pingBeaconRef.current = {
        x: s.px,
        z: s.pz,
        until: performance.now() + 10000,
        color: Number.isFinite(parsedColor) ? parsedColor : 0x38bdf8,
      };
      audioEngine.playRadioChirp();
      pushCallout(`${callout.label} — 10s Waypoint placed!`, 2400);
      if (joinedRoomRef.current) {
        onSendChat(`[${callout.label}] ${callout.message} [PING:${rx},${rz}]`);
      }
    },
    [onSendChat, pushCallout]
  );

  const handleSendTradeOffer = useCallback(
    async (target: OnlinePlayerState, cashAmount: number, itemId: string, itemQty: number) => {
      const cleanCash = Math.max(0, Math.round(cashAmount));
      if (cleanCash > Math.round(simRef.current.cash)) {
        throw new Error('Not enough cash.');
      }
      if (itemId) {
        const slotIdx = inventoryRef.current.findIndex((it) => it && it.id === itemId && it.count > 0);
        if (slotIdx < 0) {
          throw new Error('You no longer have that item in your bag.');
        }
        setInventory((prev) => consumeItemAtSlot(prev, slotIdx));
      }
      if (cleanCash > 0) {
        simRef.current.cash = Math.round(simRef.current.cash) - cleanCash;
        commitStats();
      }
      await sendPlayerTransfer(
        user,
        joinConfig.roomId,
        playerNameRef.current,
        target.id,
        target.name,
        cleanCash,
        itemId,
        itemQty
      );
      audioEngine.playClick(820, 0.08, 0.12);
      pushCallout(`Sent offer to ${target.name}!`, 2200);
    },
    [commitStats, joinConfig.roomId, pushCallout, user]
  );

  const handleRespondIncomingTransfer = useCallback(
    async (tr: OnlinePlayerTransfer, accept: boolean) => {
      try {
        await respondPlayerTransfer(joinConfig.roomId, tr.id, accept ? 'accepted' : 'declined');
        if (accept) {
          if (tr.cashAmount > 0) {
            simRef.current.cash = Math.round(simRef.current.cash) + tr.cashAmount;
            commitStats();
          }
          if (tr.itemId && tr.itemQty > 0 && tr.itemId in ITEM_CATALOG) {
            setInventory((prev) =>
              addItemToSlots(prev, maxSlots, tr.itemId as InventoryItemId, tr.itemQty).nextSlots
            );
          }
          audioEngine.playClick(920, 0.1, 0.14);
          const itemName =
            tr.itemId && tr.itemId in ITEM_CATALOG
              ? ITEM_CATALOG[tr.itemId as InventoryItemId].name
              : tr.itemId;
          pushCallout(
            `Accepted trade from ${tr.fromName}: ${tr.cashAmount > 0 ? `$${tr.cashAmount}` : ''}${
              tr.itemId ? ` + ${itemName}` : ''
            }!`,
            2800
          );
        } else {
          pushCallout(`Declined trade from ${tr.fromName}.`, 1800);
        }
      } catch (e) {
        pushCallout(e instanceof Error ? e.message : 'Unable to respond to trade.', 2000);
      }
    },
    [commitStats, joinConfig.roomId, maxSlots, pushCallout]
  );

  const handleStartRound = useCallback(
    (type: 'hide_seek' | 'coop_night' | 'infection_match') => {
      const nowMs = Date.now();
      const nextSeq = (roundDocRef.current?.seq ?? 0) + 1;
      const allUids = [user.uid, ...Array.from(remoteMapRef.current.keys())];
      const randomUid = allUids[Math.floor(Math.random() * allUids.length)] || user.uid;
      const seekerName =
        randomUid === user.uid
          ? joinConfig.playerName
          : remoteMapRef.current.get(randomUid)?.name || 'Player';
      const durationSec = type === 'coop_night' ? 120 : 90;
      const kind: SyncedRoundPayload['kind'] =
        type === 'infection_match' ? 'infection' : type === 'hide_seek' ? 'hide' : 'coop';

      const payload: SyncedRoundPayload = {
        kind,
        roundNo: nextSeq,
        durationSec,
        seekerUid: type === 'hide_seek' ? randomUid : '',
        seekerName: type === 'hide_seek' ? seekerName : '',
        infectedUids: type === 'infection_match' ? [randomUid] : [],
        foundUids: [],
        winnerLabel: '',
      };

      setRoundSummary(null);
      if (joinedRoomRef.current) {
        void upsertLiveRoomState(user, joinConfig.roomId, 'round', {
          status: 'active',
          leaderUid: user.uid,
          leaderName: joinConfig.playerName,
          startedAtMs: nowMs,
          endsAtMs: nowMs + durationSec * 1000,
          seq: nextSeq,
          payload,
        });
        void sendOnlineChatMessage(
          user,
          joinConfig.roomId,
          'System',
          type === 'hide_seek'
            ? `${joinConfig.playerName} started a synced 90s Hide & Seek! Seeker: ${seekerName}`
            : type === 'infection_match'
            ? `${joinConfig.playerName} started a synced Infection Match! Patient Zero: ${seekerName}`
            : `${joinConfig.playerName} started a synced Co-op Nightshift Defense round!`,
          '',
          true
        );
      } else {
        setRoundState({
          type,
          role: type === 'hide_seek' ? (randomUid === user.uid ? 'seeker' : 'hider') : type === 'infection_match' ? (randomUid === user.uid ? 'infected' : 'survivor') : 'crew',
          timeLeft: durationSec,
          power: 100,
          doorsClosed: false,
        });
      }
      pushCallout(
        type === 'hide_seek'
          ? randomUid === user.uid
            ? 'HIDE & SEEK: You are the FOXY SEEKER (+28% Speed)! Check lockers!'
            : `HIDE & SEEK: Hide in 3D Lockers! Seeker: ${seekerName}`
          : type === 'infection_match'
          ? randomUid === user.uid
            ? 'INFECTION MATCH: You are INFECTED! Tag all Guards!'
            : `INFECTION MATCH: Survive ${seekerName} for 90s!`
          : 'Co-op Nightshift Defense started! Save Power & survive!',
        3800
      );
    },
    [joinConfig.playerName, joinConfig.roomId, pushCallout, user]
  );

  const finishRound = useCallback(
    (endedEarly = false) => {
      const r = roundRef.current;
      const docNow = roundDocRef.current;
      if (docNow && docNow.status === 'active' && joinedRoomRef.current) {
        const parsed = safeParseJson<SyncedRoundPayload>(docNow.stateJson, {
          kind: 'hide',
          roundNo: docNow.seq,
          durationSec: 90,
          seekerUid: '',
          seekerName: '',
          infectedUids: [],
          foundUids: [],
          winnerLabel: '',
        });
        void upsertLiveRoomState(user, joinConfig.roomId, 'round', {
          status: endedEarly ? 'idle' : 'win',
          leaderUid: docNow.leaderUid,
          leaderName: docNow.leaderName,
          startedAtMs: docNow.startedAtMs,
          endsAtMs: Date.now(),
          seq: docNow.seq,
          payload: {
            ...parsed,
            winnerLabel: endedEarly
              ? 'Ended Early'
              : parsed.kind === 'infection'
              ? parsed.infectedUids.length >= remoteMapRef.current.size + 1
                ? 'Infected Won!'
                : 'Guards Survived!'
              : parsed.kind === 'hide'
              ? 'Hide & Seek Over!'
              : '6 AM! Shift Complete!',
          },
        });
      }
      if (r.type === 'none') return;
      if (endedEarly) {
        setRoundState({ type: 'none', role: 'crew', timeLeft: 0, power: 100, doorsClosed: false });
      }
    },
    [joinConfig.roomId, user]
  );

  const handleStartHeist = useCallback(() => {
    const v = COOP_HEIST_VAULTS[Math.floor(Math.random() * COOP_HEIST_VAULTS.length)];
    const nextSeq = (heistDocRef.current?.seq ?? 0) + 1;
    const nowMs = Date.now();
    const payload: SyncedHeistPayload = {
      targetId: v.id,
      targetName: v.name,
      x: v.x,
      z: v.z,
      progress: 0,
      alarmOn: true,
      payout: v.payout,
      participants: [user.uid],
      winnerLabel: '',
    };
    audioEngine.playHeistAlarm();
    pushCallout(`VAULT HEIST STARTED: Follow yellow beam to ${v.name}!`, 3800);
    if (joinedRoomRef.current) {
      void upsertLiveRoomState(user, joinConfig.roomId, 'heist', {
        status: 'drilling',
        leaderUid: user.uid,
        leaderName: joinConfig.playerName,
        startedAtMs: nowMs,
        endsAtMs: nowMs + 240_000,
        seq: nextSeq,
        payload,
      });
      void sendOnlineChatMessage(
        user,
        joinConfig.roomId,
        'HEIST',
        `${joinConfig.playerName} started a Co-op Vault Heist at ${v.name} (+$${v.payout})! [PING:${v.x},${v.z}]`,
        '',
        true
      );
    }
  }, [joinConfig.playerName, joinConfig.roomId, pushCallout, user]);

  // Sync live Firestore `roundDoc` into HUD state & award team winners once per round seq
  useEffect(() => {
    if (!roundDoc) return;
    const parsed = safeParseJson<SyncedRoundPayload>(roundDoc.stateJson, {
      kind: 'hide',
      roundNo: roundDoc.seq,
      durationSec: 90,
      seekerUid: '',
      seekerName: '',
      infectedUids: [],
      foundUids: [],
      winnerLabel: '',
    });
    const roundType: ActiveRoundState['type'] =
      parsed.kind === 'infection'
        ? 'infection_match'
        : parsed.kind === 'hide'
        ? 'hide_seek'
        : 'coop_night';

    if (roundDoc.status === 'active') {
      const remSec = Math.max(0, Math.ceil((roundDoc.endsAtMs - Date.now()) / 1000));
      const totalPlayers = remoteMapRef.current.size + 1;
      const infCount = parsed.infectedUids.length;
      const role: ActiveRoundState['role'] =
        roundType === 'hide_seek'
          ? parsed.seekerUid === user.uid
            ? 'seeker'
            : 'hider'
          : roundType === 'infection_match'
          ? parsed.infectedUids.includes(user.uid)
            ? 'infected'
            : 'survivor'
          : 'crew';
      setRoundState((prev) => ({
        type: roundType,
        role,
        timeLeft: remSec,
        power: prev.type === 'coop_night' ? prev.power : 100,
        doorsClosed: prev.doorsClosed,
        infectedCount: infCount,
        survivorCount: Math.max(0, totalPlayers - infCount),
      }));
    } else {
      setRoundState({ type: 'none', role: 'crew', timeLeft: 0, power: 100, doorsClosed: false });
      if (roundDoc.status === 'win' && rewardedRoundSeqRef.current !== roundDoc.seq) {
        rewardedRoundSeqRef.current = roundDoc.seq;
        const reward = roundType === 'infection_match' ? 110 : roundType === 'hide_seek' ? 100 : 85;
        simRef.current.cash = Math.round(simRef.current.cash) + reward;
        commitStats();
        const standings = [
          {
            name: joinConfig.playerName,
            status:
              roundType === 'infection_match'
                ? parsed.infectedUids.includes(user.uid)
                  ? 'Infected'
                  : 'Survived'
                : 'Finished',
          },
          ...Array.from(remoteMapRef.current.values())
            .slice(0, 4)
            .map((rp) => ({
              name: rp.name,
              status:
                roundType === 'infection_match'
                  ? parsed.infectedUids.includes(rp.id)
                    ? 'Infected'
                    : 'Survived'
                  : rp.alive
                  ? 'Finished'
                  : 'Out',
            })),
        ];
        setRoundSummary({
          type: roundType,
          title: parsed.winnerLabel || 'Round Complete!',
          subtitle: `${roundDoc.leaderName}'s synced match finished!`,
          rewardCash: reward,
          standings,
        });
        audioEngine.playClick(940, 0.16, 0.14);
      }
    }
  }, [commitStats, joinConfig.playerName, roundDoc, user.uid]);

  // Reward team when synced Co-op Vault Heist finishes (`status === 'win'`)
  useEffect(() => {
    if (!heistDoc || heistDoc.status !== 'win') return;
    if (rewardedHeistSeqRef.current === heistDoc.seq) return;
    rewardedHeistSeqRef.current = heistDoc.seq;
    const parsed = safeParseJson<SyncedHeistPayload>(heistDoc.stateJson, {
      targetId: 'bank_vault',
      targetName: 'Vault',
      x: 0,
      z: 0,
      progress: 100,
      alarmOn: false,
      payout: 450,
      participants: [],
      winnerLabel: '',
    });
    simRef.current.cash = Math.round(simRef.current.cash) + parsed.payout;
    commitStats();
    audioEngine.playClick(980, 0.2, 0.16);
    pushCallout(
      `HEIST COMPLETE! ${parsed.winnerLabel || 'Crew'} escaped with +$${parsed.payout} Cash for the team!`,
      4200
    );
  }, [commitStats, heistDoc, pushCallout]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const cur = townEventRef.current;
      if (cur) {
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
      }

      const docNow = roundDocRef.current;
      if (docNow && docNow.status === 'active') {
        const remSec = Math.max(0, Math.ceil((docNow.endsAtMs - Date.now()) / 1000));
        const r = roundRef.current;
        const nextPower =
          r.type === 'coop_night' ? Math.max(0, r.power - (r.doorsClosed ? 1.55 : 0.35)) : r.power;
        setRoundState((prev) => ({
          ...prev,
          timeLeft: remSec,
          power: nextPower,
        }));
        const allIds = [user.uid, ...Array.from(remoteMapRef.current.keys())].sort();
        if (allIds[0] === user.uid && (remSec <= 0 || (r.type === 'coop_night' && nextPower <= 0))) {
          finishRound(false);
        }
      } else {
        const r = roundRef.current;
        if (r.type !== 'none') {
          const nextPower =
            r.type === 'coop_night' ? Math.max(0, r.power - (r.doorsClosed ? 1.55 : 0.35)) : r.power;
          const nextLeft = r.timeLeft - 1;
          if (nextLeft <= 0 || (r.type === 'coop_night' && nextPower <= 0)) {
            finishRound(false);
          } else {
            setRoundState((prev) => ({ ...prev, timeLeft: nextLeft, power: nextPower }));
          }
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [commitStats, finishRound, pushCallout, user.uid]);

  useEffect(() => {
    const onHorn = (e: KeyboardEvent) => {
      if (
        matchesKeyBinding(e, controlsCfgRef.current.keys.horn) &&
        simRef.current.driving &&
        !chatFocusedRef.current &&
        !e.repeat
      ) {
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
    if (propsRef.current.paused || !s.alive) return;
    if (s.driving) {
      toggleDrive();
      return;
    }
    if (hidingLockerRef.current) {
      openNearAction('locker');
      return;
    }
    if (nearTarget !== 'none') {
      openNearAction(nearTarget);
    }
  }, [nearTarget, openNearAction, standUpFromPose, toggleDrive]);

  const handleAttack = useCallback(() => {
    const s = simRef.current;
    const syncedInfActive =
      roundDocRef.current?.status === 'active' && roundRef.current.type === 'infection_match';
    if ((s.roomMode !== 'infection' && !syncedInfActive) || !s.alive || s.driving || !joinedRoomRef.current) return;
    if (syncedInfActive && roundRef.current.role !== 'infected') {
      pushCallout('Only Infected players can tag Survivors!', 1600);
      return;
    }
    const now = performance.now();
    if (now - lastAttackAtRef.current < 420) return;

    const heldItem = inventoryRef.current[selectedSlotRef.current] ?? null;
    const hasKnife = heldItem?.id === 'knife';
    const isAnimatronicAttacker = myCharRef.current !== 'guard';

    // Animatronics cannot kill each other or players without a knife equipped!
    if (s.roomMode === 'infection' && isAnimatronicAttacker && !hasKnife) {
      pushCallout('Animatronics need a Knife equipped to attack!', 1800);
      audioEngine.playClick(220, 0.08, 0.12);
      return;
    }

    lastAttackAtRef.current = now;
    let nearest: RemotePlayerState | null = null;
    let bestD = 4.9;
    remoteMapRef.current.forEach((rp) => {
      if (!rp.alive || Math.abs(rp.y - s.py) > 3.2) return;
      const d = Math.hypot(rp.x - s.px, rp.z - s.pz);
      if (d < bestD) {
        bestD = d;
        nearest = rp;
      }
    });
    audioEngine.playFlashStun();
    if (nearest) {
      const target = nearest as RemotePlayerState;
      if (syncedInfActive && roundDocRef.current) {
        const docNow = roundDocRef.current;
        const parsed = safeParseJson<SyncedRoundPayload>(docNow.stateJson, {
          kind: 'infection',
          roundNo: docNow.seq,
          durationSec: 90,
          seekerUid: '',
          seekerName: '',
          infectedUids: [],
          foundUids: [],
          winnerLabel: '',
        });
        if (!parsed.infectedUids.includes(target.id)) {
          const nextInfected = [...parsed.infectedUids, target.id];
          const allCount = remoteMapRef.current.size + 1;
          const allTagged = nextInfected.length >= allCount;
          void upsertLiveRoomState(user, joinConfig.roomId, 'round', {
            status: allTagged ? 'win' : 'active',
            leaderUid: docNow.leaderUid,
            leaderName: docNow.leaderName,
            startedAtMs: docNow.startedAtMs,
            endsAtMs: allTagged ? Date.now() : docNow.endsAtMs,
            seq: docNow.seq,
            payload: {
              ...parsed,
              infectedUids: nextInfected,
              winnerLabel: allTagged ? 'Infected Won!' : parsed.winnerLabel,
            },
          });
          pushCallout(`INFECTED ${target.name}!`, 2000);
          return;
        }
      }
      void attackOnlinePlayer(
        user,
        playerNameRef.current,
        myCharRef.current,
        joinConfig.roomId,
        target.id,
        target.hp,
        target.name,
        hasKnife || syncedInfActive
      ).then((res) => {
        if (res.blockedNoKnife) {
          pushCallout('Equip your Knife to attack!', 1600);
        } else if (res.alreadyDown) {
          pushCallout(`${target.name} is already eliminated!`, 1200);
        } else if (res.eliminated) {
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
  }, [joinConfig.roomId, pushCallout, user]);

  const handleGrabKnife = useCallback(() => {
    const alreadyHas = inventoryRef.current.some((it) => it?.id === 'knife');
    if (alreadyHas) {
      setModalMsg('You already have a Knife in your inventory!');
      return;
    }
    const res = addItemToSlots(inventoryRef.current, maxSlots, 'knife', 1);
    if (!res.added) {
      setModalMsg(res.reason || 'Inventory full — make room for the Knife!');
      return;
    }
    setInventory(res.nextSlots);
    setSelectedSlot(res.slotIndex);
    setModalMsg('Knife added to your inventory! Hold it to attack.');
    audioEngine.playClick(760, 0.08, 0.11);
  }, [maxSlots]);

  const handleRetryInfection = useCallback(() => {
    if (!joinedRoomRef.current) return;
    void respawnAsRandomAnimatronic(user, joinConfig.roomId, playerNameRef.current, propsRef.current.avatarSkin).then(
      (res) => {
        simRef.current.px = res.x;
        simRef.current.pz = res.z;
        simRef.current.py = 0;
        simRef.current.vy = 0;
        simRef.current.fallPeakY = 0;
        simRef.current.pendingLandDrop = 0;
        simRef.current.inHelicopter = false;
        simRef.current.inVent = false;
        simRef.current.onFerris = false;
        simRef.current.onZipline = false;
        simRef.current.onCoaster = false;
        simRef.current.inBoat = false;
        simRef.current.boatSpeed = 0;
        simRef.current.parachuteOpen = false;
        simRef.current.jumpHeld = false;
        simRef.current.alive = true;
        myCharRef.current = res.characterId;
        lastSelfStateRef.current = {
          ...lastSelfStateRef.current,
          hp: 100,
          alive: true,
        };
        ensureKnifeSlot();
        setInHeliUi(false);
        setInVentUi(false);
        setOnFerrisUi(false);
        setOnZiplineUi(false);
        setOnCoasterUi(false);
        setInBoatUi(false);
        setParachuteUi(false);
        setInAirHighUi(false);
        setMyHp(100);
        setMyAlive(true);
        setMyChar(res.characterId);
        setKilledBy('');
        pushCallout(`Rejoined ${roomInfo.name} as ${res.label}!`, 2600);
      }
    );
  }, [ensureKnifeSlot, joinConfig.roomId, pushCallout, roomInfo.name, user]);

  const handleRetryRpSameServer = useCallback(() => {
    if (!joinedRoomRef.current) return;
    void respawnSameRoom(
      user,
      joinConfig.roomId,
      playerNameRef.current,
      myCharRef.current,
      propsRef.current.avatarSkin
    ).then((res) => {
      simRef.current.px = res.x;
      simRef.current.pz = res.z;
      simRef.current.py = 0;
      simRef.current.vy = 0;
      simRef.current.fallPeakY = 0;
      simRef.current.pendingLandDrop = 0;
      simRef.current.inHelicopter = false;
      simRef.current.inVent = false;
      simRef.current.onFerris = false;
      simRef.current.onZipline = false;
      simRef.current.onCoaster = false;
      simRef.current.inBoat = false;
      simRef.current.boatSpeed = 0;
      simRef.current.parachuteOpen = false;
      simRef.current.jumpHeld = false;
      simRef.current.alive = true;
      simRef.current.workingRp = false;
      simRef.current.maskOn = false;
      lastSelfStateRef.current = {
        ...lastSelfStateRef.current,
        hp: 100,
        alive: true,
      };
      setInHeliUi(false);
      setInVentUi(false);
      setOnFerrisUi(false);
      setOnZiplineUi(false);
      setOnCoasterUi(false);
      setInBoatUi(false);
      setParachuteUi(false);
      setInAirHighUi(false);
      setMyHp(100);
      setMyAlive(true);
      setWorkingRp(false);
      setMaskOn(false);
      setKilledBy('');
      pushCallout(`Respawned inside ${roomInfo.name}!`, 2200);
    });
  }, [joinConfig.roomId, pushCallout, roomInfo.name, user]);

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
          if (myCharRef.current !== 'guard') {
            pushCallout('Animatronics need a Knife equipped to attack!', 1600);
          } else {
            handleAttack();
          }
        } else {
          audioEngine.playFlashStun();
          pushCallout('Stun Baton crackles!', 1500);
        }
        return;
      }

      if (item.id === 'knife') {
        if (s.roomMode === 'infection') {
          handleAttack();
        } else {
          audioEngine.playClick(920, 0.06, 0.11);
          pushCallout('Knife equipped! (Only Infection lets players eliminate each other)', 1600);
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
      simRef.current.jumpHeld = false;
      setRunning(false);
    };
    const down = (e: KeyboardEvent) => {
      if (remapOpen || chatFocusedRef.current || reportOpen || isEditableTarget(e.target)) return;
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
      if (k === 'escape') {
        if (suiteModalRoomNum !== null) {
          setSuiteModalRoomNum(null);
          return;
        }
        if (radioOpen) {
          setRadioOpen(false);
          return;
        }
        if (tradeOpen) {
          setTradeOpen(false);
          return;
        }
        if (activeModal !== 'none') {
          setActiveModal('none');
          return;
        }
        if (simRef.current.bodyPose !== 'none') {
          standUpFromPose();
          return;
        }
      }
      if (k === 'v' && !e.repeat && !reportOpen && !remapOpen && activeModal === 'none') {
        setRadioOpen((v) => !v);
        return;
      }
      if (k === 't' && !e.repeat && !reportOpen && !remapOpen && activeModal === 'none') {
        setTradeOpen((v) => !v);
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
      if (matchesKeyBinding(e, cfgKeys.action)) {
        if (simRef.current.roomMode === 'infection' || roundRef.current.type === 'infection_match') {
          handleAttack();
        } else {
          rpFlashTriggerRef.current?.();
        }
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
      if (remapOpen || chatFocusedRef.current || propsRef.current.paused) return;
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
  }, [activeModal, handleAttack, handleJump, handlePrimaryInteract, handleUseSlot, maxSlots, radioOpen, remapOpen, reportOpen, selectedSlot, standUpFromPose, startPose, suiteModalRoomNum, tradeOpen]);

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
    scene.fog = new THREE.FogExp2(0x050812, 0.0036);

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
    const megaLayer = createMegaWorldLayer(scene, world.carGroup);
    megaLayerRef.current = megaLayer;
    const ultimateLayer = createUltimateWorldLayer(scene);
    const hotel3d = createHotelWorld3D(scene);
    hotel3d.setOnlineRoomContext(user.uid, hotelClaimsRef.current);
    hotel3dRef.current = hotel3d;
    const super3d = createSuperWorld3D(scene);
    super3dRef.current = super3d;
    const megaSky = createMegaSkyExpansion3D(scene, world.group, maxAniso);
    megaSkyRef.current = megaSky;
    const sittingBedSys = createSittingBedSystem(
      scene,
      isSoftwareGl,
      propsRef.current.avatarSkin || 'nightguard'
    );
    sittingSysRef.current = sittingBedSys;

    // 3D Peekable Hiding Lockers across town landmarks
    const stealthLockers = createStealthLockers3D(scene, maxAniso);
    stealthLockersRef.current = stealthLockers;

    const millenniumWorld = createMillenniumWorld3D(scene, maxAniso);
    millenniumWorldRef.current = millenniumWorld;

    const realismEngine = createRealismEngine3D(scene, {
      outdoor: true,
      isSoftwareGl,
      maxAniso,
    });
    let carPitch = 0;
    let carRoll = 0;
    let prevCarSpeed = 0;
    let lastStepBobPi = 0;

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

    // Pizzeria Animatronics (active in RP mode — can kill even in RP!)
    const rpAnimatronics = createRpAnimatronicSystem(scene, maxAniso);
    rpFlashTriggerRef.current = () => {
      const s = simRef.current;
      if (!s.alive || s.sleeping) return;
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

    // 10s tactical radio ping sky beacon
    const pingBeaconGroup = new THREE.Group();
    const pingColGeo = new THREE.CylinderGeometry(0.6, 1.05, 32, 12, 1, true);
    const pingColMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pingColMesh = new THREE.Mesh(pingColGeo, pingColMat);
    pingColMesh.position.y = 16;
    const pingRingGeo = new THREE.RingGeometry(1.1, 1.7, 24);
    const pingRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pingRingMesh = new THREE.Mesh(pingRingGeo, pingRingMat);
    pingRingMesh.rotation.x = -Math.PI / 2;
    pingRingMesh.position.y = 0.08;
    pingBeaconGroup.add(pingColMesh, pingRingMesh);
    pingBeaconGroup.visible = false;
    scene.add(pingBeaconGroup);
    sharedGeos.push(pingColGeo, pingRingGeo);
    sharedMats.push(pingColMat, pingRingMat);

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
        leftLegPivot: builtSkin.leftLegPivot,
        rightLegPivot: builtSkin.rightLegPivot,
        leftArmPivot: builtSkin.leftArmPivot,
        rightArmPivot: builtSkin.rightArmPivot,
        knifeGroup: builtSkin.knifeGroup,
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
        currentYaw: rp.yaw,
        moveSpeed: 0,
        walkPhase: 0,
        movingUntil: 0,
        characterId: rp.characterId,
        avatarSkin: rp.avatarSkin,
        workingRp: rp.workingRp,
        driving: rp.driving,
        alive: rp.alive,
        hp: rp.hp,
        name: rp.name,
        chatBubble: rp.chatBubble || '',
        bubbleUntil: rp.chatBubble ? performance.now() + 4500 : 0,
        heldItemId: '',
        heldFlashOn: false,
        heldVisual: null,
        bodyPose: rp.bodyPose || 'stand',
        emote: rp.emote || 'none',
      };
    };

    const removeRemoteVisual = (id: string) => {
      const v = visuals.get(id);
      if (!v) return;
      if (v.heldVisual) {
        v.heldVisual.group.parent?.remove(v.heldVisual.group);
        v.heldVisual.dispose();
        v.heldVisual = null;
      }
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
          baseFar: 860,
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
        const prevTargetX = vis.targetX;
        const prevTargetZ = vis.targetZ;
        vis.targetX = rp.x;
        vis.targetY = rp.y;
        vis.targetZ = rp.z;
        vis.targetYaw = rp.yaw;
        vis.characterId = rp.characterId;
        vis.workingRp = rp.workingRp;
        vis.driving = rp.driving;
        vis.alive = rp.alive;
        vis.hp = rp.hp;

        const targetMovedDist = Math.hypot(rp.x - prevTargetX, rp.z - prevTargetZ);
        if (targetMovedDist > 0.04) {
          vis.movingUntil = now + 380;
        }

        // Live swap human skin mesh if player changed their character skin!
        if (rp.avatarSkin !== vis.avatarSkin) {
          if (vis.heldVisual) {
            vis.heldVisual.group.parent?.remove(vis.heldVisual.group);
            vis.heldVisual.dispose();
            vis.heldVisual = null;
          }
          vis.heldItemId = '';
          vis.guardMesh.clear();
          vis.humanGeos.forEach((g) => g.dispose());
          vis.humanMats.forEach((m) => m.dispose());
          const rebuilt = buildHumanAvatarMesh(rp.avatarSkin, isSoftwareGl);
          vis.guardMesh.add(rebuilt.group);
          vis.humanGeos = rebuilt.geos;
          vis.humanMats = rebuilt.mats;
          vis.leftLegPivot = rebuilt.leftLegPivot;
          vis.rightLegPivot = rebuilt.rightLegPivot;
          vis.leftArmPivot = rebuilt.leftArmPivot;
          vis.rightArmPivot = rebuilt.rightArmPivot;
          vis.knifeGroup = rebuilt.knifeGroup;
          vis.avatarSkin = rp.avatarSkin;
        }

        // Sync visible 3D held item / mask / flashlight beam on remote guard avatars
        const rawHeld = rp.heldItem || '';
        const mappedHeld =
          rawHeld === 'pizza_slice'
            ? 'pizza'
            : rawHeld === 'energy_soda'
            ? 'soda'
            : rawHeld === 'coffee_cup'
            ? 'coffee'
            : rawHeld === 'first_aid'
            ? 'medkit'
            : rawHeld === 'spare_fuse' || rawHeld === 'battery_cell'
            ? 'fuse'
            : rawHeld === 'flashlight' || rawHeld === 'wrench' || rawHeld === 'knife' || rawHeld === 'mask'
            ? rawHeld
            : '';
        if (rp.characterId === 'guard' && mappedHeld !== vis.heldItemId) {
          if (vis.heldVisual) {
            vis.heldVisual.group.parent?.remove(vis.heldVisual.group);
            vis.heldVisual.dispose();
            vis.heldVisual = null;
          }
          if (mappedHeld) {
            const builtHeld = buildHeldItemMesh(mappedHeld, false);
            if (mappedHeld === 'mask') {
              builtHeld.group.position.set(0, 1.66, 0);
              vis.guardMesh.add(builtHeld.group);
            } else {
              builtHeld.group.position.set(0, -0.36, -0.06);
              vis.rightArmPivot.add(builtHeld.group);
            }
            vis.heldVisual = builtHeld;
          }
          vis.heldItemId = mappedHeld;
          vis.knifeGroup.visible = !vis.heldVisual;
        }
        vis.heldFlashOn = Boolean(rp.flashlightOn);
        if (vis.heldVisual?.beamMesh) {
          vis.heldVisual.beamMesh.visible = vis.heldFlashOn;
        }
        vis.bodyPose = rp.bodyPose || 'stand';
        vis.emote = rp.emote || 'none';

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

        const oldPosX = vis.group.position.x;
        const oldPosZ = vis.group.position.z;
        vis.group.visible = vis.alive;
        vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, vis.targetX, 11, dt);
        vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, vis.targetY, 12, dt);
        vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, vis.targetZ, 11, dt);

        // Smooth shortest-angle yaw interpolation
        const yawDiff = Math.atan2(
          Math.sin(vis.targetYaw - vis.currentYaw),
          Math.cos(vis.targetYaw - vis.currentYaw)
        );
        vis.currentYaw += yawDiff * Math.min(1, dt * 12);

        // Compute real-time movement speed for walking limb / sprite animations
        const instantSpeed = Math.hypot(vis.group.position.x - oldPosX, vis.group.position.z - oldPosZ) / Math.max(dt, 0.001);
        const remainingDist = Math.hypot(vis.targetX - vis.group.position.x, vis.targetZ - vis.group.position.z);
        const targetSpeed = remainingDist > 0.04 || now < vis.movingUntil ? Math.max(instantSpeed, 2.2) : 0;
        vis.moveSpeed = THREE.MathUtils.damp(vis.moveSpeed, targetSpeed, 10, dt);
        const isMoving = vis.moveSpeed > 0.35;

        if (isMoving) {
          vis.walkPhase += dt * Math.min(14, Math.max(6, vis.moveSpeed * 1.4));
        }

        vis.bubbleSprite.visible = vis.alive && now < vis.bubbleUntil;

        if (vis.driving) {
          vis.carGroup.visible = true;
          vis.carGroup.rotation.y = vis.currentYaw;
          vis.guardMesh.visible = false;
          vis.spriteMesh.visible = false;
        } else if (vis.characterId === 'guard') {
          vis.carGroup.visible = false;
          vis.guardMesh.visible = true;
          vis.guardMesh.rotation.order = 'YXZ';
          vis.guardMesh.rotation.y = vis.currentYaw;
          if (vis.bodyPose === 'sleep') {
            vis.guardMesh.rotation.x = -Math.PI / 2;
            vis.guardMesh.position.y = 0.25;
            vis.leftLegPivot.rotation.x = 0;
            vis.rightLegPivot.rotation.x = 0;
            vis.leftArmPivot.rotation.x = 0;
            vis.rightArmPivot.rotation.x = 0;
          } else if (vis.bodyPose === 'sit' || vis.bodyPose === 'sit_bed') {
            vis.guardMesh.rotation.x = 0;
            vis.guardMesh.position.y = -0.32;
            vis.leftLegPivot.rotation.x = -Math.PI / 2;
            vis.rightLegPivot.rotation.x = -Math.PI / 2;
            vis.leftArmPivot.rotation.x = -0.22;
            vis.rightArmPivot.rotation.x = -0.22;
          } else if (vis.bodyPose === 'downed') {
            vis.guardMesh.rotation.x = -Math.PI / 2.2;
            vis.guardMesh.position.y = 0.18;
            vis.leftLegPivot.rotation.x = 0.15;
            vis.rightLegPivot.rotation.x = -0.15;
            vis.leftArmPivot.rotation.x = -0.3;
            vis.rightArmPivot.rotation.x = 0.3;
          } else {
            vis.guardMesh.rotation.x = 0;
            const swingAmp = isMoving ? Math.min(0.68, 0.25 + vis.moveSpeed * 0.045) : 0;
            const swing = Math.sin(vis.walkPhase) * swingAmp;
            vis.leftLegPivot.rotation.x = swing;
            vis.rightLegPivot.rotation.x = -swing;
            vis.leftArmPivot.rotation.x = -swing * 0.85;
            vis.rightArmPivot.rotation.x =
              vis.emote === 'wave'
                ? -2.35 + Math.sin(spriteAnimClock * 8) * 0.35
                : vis.heldVisual && vis.heldItemId !== 'mask'
                ? -0.65 + swing * 0.22
                : swing * 0.85;
            vis.guardMesh.position.y = isMoving ? Math.abs(Math.sin(vis.walkPhase)) * 0.065 : 0;
          }
          vis.spriteMesh.visible = false;
        } else {
          vis.carGroup.visible = false;
          vis.guardMesh.visible = false;
          vis.spriteMesh.visible = true;
          const frameIdx = isMoving ? Math.floor(vis.walkPhase * 1.1) : 0;
          const url = getSpriteFrame(vis.characterId as AnimatronicId, 'walk', frameIdx);
          if (url !== vis.appliedUrl) {
            const tex = getFreshSpriteTex(url);
            if (tex) {
              vis.spriteMat.map = tex;
              vis.spriteMat.opacity = 1;
              vis.spriteMat.needsUpdate = true;
              vis.appliedUrl = url;
            }
          }
          const spriteBob = isMoving ? Math.abs(Math.sin(vis.walkPhase)) * 0.08 : 0;
          vis.spriteMesh.position.y = 1.24 + spriteBob;
          vis.spriteMesh.lookAt(camera.position.x, vis.group.position.y + 1.24 + spriteBob, camera.position.z);
        }
      });

      if (!p.paused && s.alive) {
        const keys = keysRef.current;
        const keyMap = controlsCfgRef.current.keys;
        const hasBound = (bound: string) => {
          const b = bound.toLowerCase();
          if (b === ' ' && keys.has(' ')) return true;
          return keys.has(b);
        };
        let jx = joyVecRef.current.x;
        let jy = joyVecRef.current.y;
        if (!chatFocusedRef.current) {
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
        }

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
          s.py = 0.28 + Math.sin(spriteAnimClock * 2.8) * 0.08;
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
          if (throttle > 0.05) s.carSpeed += throttle * 20.0 * carDef.speedMult * dt;
          else if (throttle < -0.05) {
            s.carSpeed += throttle * (s.carSpeed > 0.6 ? 30.0 : 11.5) * dt;
          } else {
            s.carSpeed *= Math.max(0, 1 - dt * 2.6);
            if (Math.abs(s.carSpeed) < 0.06) s.carSpeed = 0;
          }
          s.carSpeed = Math.max(-11, Math.min(28 * carDef.speedMult, s.carSpeed));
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

          const accelCar = (s.carSpeed - prevCarSpeed) / Math.max(dt, 0.008);
          prevCarSpeed = s.carSpeed;
          const targetPitch = THREE.MathUtils.clamp(-accelCar * 0.0032, -0.055, 0.055);
          const targetRoll = THREE.MathUtils.clamp(
            -steerInput * Math.min(1, Math.abs(s.carSpeed) / 14) * 0.065,
            -0.075,
            0.075
          );
          carPitch = THREE.MathUtils.damp(carPitch, targetPitch, 9, dt);
          carRoll = THREE.MathUtils.damp(carRoll, targetRoll, 9, dt);
          const carRumble =
            Math.abs(s.carSpeed) > 1.2
              ? Math.sin(spriteAnimClock * 26) * 0.009 * Math.min(1, Math.abs(s.carSpeed) / 16)
              : 0;
          world.carGroup.position.set(s.carX, carRumble, s.carZ);
          world.carGroup.rotation.order = 'YXZ';
          world.carGroup.rotation.set(carPitch, s.carYaw, carRoll);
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
        } else if (s.bodyPose !== 'none') {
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
        } else {
          const mLen = Math.hypot(jx, jy);
          if (mLen > 1) {
            jx /= mLen;
            jy /= mLen;
          }
          const seekerBoost =
            roundRef.current.type === 'hide_seek' && roundRef.current.role === 'seeker' ? 1.28 : 1;
          const perkSpeedBoost =
            millenniumStateRef.current.activeSpeedPerkUntil > Date.now() ? 1.22 : 1;
          const boostMult =
            (now < speedBoostUntilRef.current ? 1.35 : 1) *
            (ultimateRef.current.hoverboardOn ? 1.48 : 1) *
            (s.parachuteOpen ? 1.55 : 1) *
            seekerBoost *
            perkSpeedBoost;
          const speed = s.inVent ? 6.8 : (s.running ? SPRINT_SPEED : WALK_SPEED) * boostMult;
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
          const onRoofTerrace =
            s.py >= 145.7 &&
            s.px >= 130.0 &&
            s.px <= 195.0 &&
            s.pz >= 31.5 &&
            s.pz <= 116.5;
          if (s.inVent) {
            s.px = Math.max(-75.2, Math.min(-42.0, s.px + moveX));
            s.pz = Math.max(-77.4, Math.min(-57.2, s.pz + moveZ));
          } else if (hotel3d.isUpperHotelZone(s.px, s.py, s.pz)) {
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
            const resolved = resolveCircleCollisions(
              s.px + moveX,
              s.pz + moveZ,
              PLAYER_RADIUS,
              [...world.colliders, ...hotel3d.lobbyWallColliders]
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

          const roomBarrier = hotel3d.enforceRoomBarrier(s.px, s.py, s.pz);
          if (roomBarrier.pushed) {
            s.px = roomBarrier.x;
            s.pz = roomBarrier.z;
            if (roomBarrier.ownerName) {
              p.pushCallout(`Private Room belongs to ${roomBarrier.ownerName} — locked out!`, 1800);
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
          if (mLen > 0.15 && s.py <= floorY + 0.03) {
            s.bobTime += dt * (s.running ? 15 : 11);
            const bobPi = Math.floor(s.bobTime / Math.PI);
            if (bobPi !== lastStepBobPi && !s.inHelicopter && !s.inVent) {
              lastStepBobPi = bobPi;
              const stepSurface: 'asphalt' | 'tile' | 'grass' | 'wood' =
                isInsidePizzeria(s.px, s.pz) ||
                hotel3d.isUpperHotelZone(s.px, s.py, s.pz) ||
                (s.px >= 146 && s.px <= 178 && s.pz >= 48 && s.pz <= 94)
                  ? 'tile'
                  : s.px < -155 && s.pz > 135
                  ? 'wood'
                  : Math.abs(s.px) < 12 || Math.abs(s.pz) < 12
                  ? 'asphalt'
                  : 'grass';
              audioEngine.playPlayerStep(stepSurface);
            }
          }
          const cabNow = hotel3d.getCabState();
          const freefallShake =
            cabNow.status === 'freefall' && hotel3d.isInsideCab(s.px, s.py, s.pz)
              ? (Math.random() - 0.5) * 0.16
              : 0;
          const bobOffset =
            mLen > 0.12 && s.py <= floorY + 0.03 ? Math.sin(s.bobTime) * 0.052 : 0;
          const idleBreath = s.py <= floorY + 0.03 && !hidingLockerRef.current ? Math.sin(spriteAnimClock * 1.65) * 0.014 : 0;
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
          camera.fov = THREE.MathUtils.damp(camera.fov, s.running ? 84 : 75, 7, dt);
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
        stealthLockers.update(dt, spriteAnimClock);

        const mState = millenniumStateRef.current;
        const millRes = millenniumWorld.update({
          dt,
          time: spriteAnimClock,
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

        // RP Pizzeria Animatronics (active in RP mode — with Foxy line-of-sight locker catch!)
        const inPizz = isInsidePizzeria(s.px, s.pz);
        if (s.roomMode === 'rp') {
          const aiRes = rpAnimatronics.update(
            dt,
            s.px,
            s.pz,
            s.workingRp || roundRef.current.type === 'hide_seek',
            s.maskOn,
            p.paused || s.sleeping,
            camera,
            spriteAnimClock,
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

          for (const se of aiRes.stepEvents) {
            audioEngine.playCharacterFootstep(se.id, se.dist);
          }
          if (aiRes.motionAlertLabel) {
            setMotionAlertUi(aiRes.motionAlertLabel);
            motionTimerRef.current = 4.2;
            audioEngine.playCameraMotionBeep();
          }
          if (aiRes.sawHideBy) {
            setSpottedAlertUi(`${aiRes.sawHideBy} SAW YOU HIDE — Coming for your locker!`);
            alertTimerRef.current = 4.5;
            if (activeLocker) stealthLockers.setLockerStatus(activeLocker.id, 'danger');
          }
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
          if ((activeLocker && aiRes.nearestDist < 12) || (blackoutNow && aiRes.nearestDist < 15)) {
            const intensity = Math.max(0.15, Math.min(1, 1 - aiRes.nearestDist / 14));
            heartbeatAccumRef.current += dt;
            const interval = 1.1 - intensity * 0.58;
            if (heartbeatAccumRef.current >= interval) {
              heartbeatAccumRef.current = 0;
              audioEngine.playHeartbeat(intensity);
            }
          }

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
            s.alive = false;
            s.driving = false;
            s.workingRp = false;
            s.maskOn = false;
            setDriving(false);
            setWorkingRp(false);
            setMaskOn(false);
            setMyHp(0);
            setMyAlive(false);
            setKilledBy(aiRes.yankedFromLockerBy);
            audioEngine.playLockerBang();
            audioEngine.playJumpscare();
            if (joinedRoomRef.current) {
              void reportRpAnimatronicDeath(user, joinConfig.roomId, aiRes.yankedFromLockerBy);
            }
          } else if (aiRes.killedBy && !activeLocker && s.py < 2.2) {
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
          justHidLockerRef.current = null;
          loudSlamRef.current = false;
          gaspedRef.current = false;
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
        const curName = playerNameRef.current;
        const curHeldItem =
          inventoryRef.current[selectedSlotRef.current]?.id ?? (s.maskOn ? 'mask' : '');
        const curFlashOn = headlampConeMesh.visible;
        const curEmote = activeEmoteRef.current;
        const curBodyPose = s.bodyPose;
        const moved =
          Math.hypot(s.px - prev.x, s.pz - prev.z) > 0.05 ||
          Math.abs(s.py - prev.y) > 0.04 ||
          Math.abs(curYaw - prev.yaw) > 0.035 ||
          s.driving !== prev.driving ||
          s.workingRp !== prev.workingRp ||
          curSkin !== prev.avatarSkin ||
          curName !== prev.name ||
          curHeldItem !== prev.heldItem ||
          curFlashOn !== prev.flashlightOn ||
          curEmote !== prev.emote ||
          curBodyPose !== prev.bodyPose;
        const elapsedSince = now - prev.at;
        if ((moved && elapsedSince > 180) || elapsedSince > 8_000) {
          lastNetSentRef.current = {
            x: s.px,
            y: s.py,
            z: s.pz,
            yaw: curYaw,
            driving: s.driving,
            workingRp: s.workingRp,
            avatarSkin: curSkin,
            name: curName,
            heldItem: curHeldItem,
            flashlightOn: curFlashOn,
            emote: curEmote,
            bodyPose: curBodyPose,
            at: now,
          };
          void updateMyPlayerTransform(
            user.uid,
            joinConfig.roomId,
            curName,
            s.px,
            s.py,
            s.pz,
            curYaw,
            s.driving,
            curSkin,
            s.workingRp,
            {
              heldItem: curHeldItem,
              flashlightOn: curFlashOn,
              emote: curEmote,
              bodyPose: curBodyPose,
            }
          );
        }
      }

      // Update React HUD / Minimap / Building proximity (~7 Hz)
      if (now - s.lastHudPush > 140) {
        s.lastHudPush = now;
        setMphUi(Math.round(Math.abs(s.carSpeed) * 2.4));
        setInsidePizzUi(isInsidePizzeria(s.px, s.pz));

        let nextNear: NearTarget = 'none';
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
        const act3d = !s.driving && s.alive ? hotel3d.getNearAction(s.px, s.py, s.pz, s.ownedHotel) : null;
        hotel3dActionRef.current = act3d;
        setHotel3dAction((prev) =>
          prev?.id === act3d?.id && prev?.label === act3d?.label ? prev : act3d
        );
        const cabFloor = hotel3d.getCabState().currentFloor;
        const nb = !s.driving && s.alive ? getNearestBed(s.px, s.py, s.pz, cabFloor) : null;
        nearBedRef.current = nb?.bed ?? null;
        setNearBedUi((prev) => (prev?.id === nb?.bed.id ? prev : nb?.bed ?? null));
        const nBot = !s.driving && s.alive ? sittingBedSys.getNearStaticBot(s.px, s.py, s.pz) : null;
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

        const nearLk = stealthLockers.getNearestLocker(s.px, s.py, s.pz, 2.9);
        nearLockerRef.current = nearLk;
        setNearLockerLabel(nearLk ? nearLk.label : null);

        let foundRipTarget: { rp: RemotePlayerState; locker: HidingLockerDef } | null = null;
        if (
          nearLk &&
          !hidingLockerRef.current &&
          ((roundRef.current.type === 'hide_seek' && roundRef.current.role === 'seeker') ||
            s.roomMode === 'infection')
        ) {
          remotes.forEach((rp) => {
            if (!rp.alive || foundRipTarget) return;
            if (
              Math.hypot(rp.x - nearLk.x, rp.z - nearLk.z) < 0.95 &&
              Math.abs(rp.y - nearLk.y) < 1.5
            ) {
              foundRipTarget = { rp, locker: nearLk };
            }
          });
        }
        ripTargetRef.current = foundRipTarget;
        setRipTargetLabelUi((prev) => {
          const nxt = foundRipTarget ? `${foundRipTarget.rp.name}` : null;
          return prev === nxt ? prev : nxt;
        });

        const nearMill = millenniumActionRef.current;
        setNearCrateLabel((prev) =>
          prev === (nearMill?.label ?? null) ? prev : nearMill?.label ?? null
        );

        if (hidingLockerRef.current) {
          nextNear = 'locker';
        } else if (s.driving) {
          nextNear = 'car';
        } else if (foundRipTarget) {
          nextNear = 'rip_locker';
        } else if (mskyAct) {
          nextNear = 'megaSky';
        } else if (supAct) {
          nextNear = 'super3d';
        } else if (act3d) {
          nextNear = 'hotel3d';
        } else if (nearLk) {
          nextNear = 'locker';
        } else if (nearMill) {
          nextNear = 'millennium_crate';
        } else if (Math.hypot(s.px - WORK_SPOT.x, s.pz - WORK_SPOT.z) < 4.3) {
          nextNear = 'work';
        } else if (nBot) {
          nextNear = 'sit_bot';
        } else if (nearTape) {
          nextNear = `tape_${nearTape.id}`;
        } else if (nearChest) {
          nextNear = 'secret_chest';
        } else if (nearSega) {
          nextNear = `sega_${nearSega.id}` as NearTarget;
        } else if (Math.hypot(s.px - ARCADE_DINER_SPOT.x, s.pz - ARCADE_DINER_SPOT.z) < 3.4) {
          nextNear = 'arcade_diner';
        } else if (Math.hypot(s.px - EAT_SPOT.x, s.pz - EAT_SPOT.z) < 4.0) {
          nextNear = 'food_diner';
        } else if (Math.hypot(s.px - MART_SPOT.x, s.pz - MART_SPOT.z) < 4.0) {
          nextNear = 'food_mart';
        } else if (Math.hypot(s.px - TRUCK_FOOD_SPOT.x, s.pz - TRUCK_FOOD_SPOT.z) < 4.2) {
          nextNear = 'food_truck';
        } else if (Math.hypot(s.px - ARCADE_SHOP_SPOT.x, s.pz - ARCADE_SHOP_SPOT.z) < 3.4) {
          nextNear = 'arcade_shop';
        } else if (Math.hypot(s.px - SHOP_SPOT.x, s.pz - SHOP_SPOT.z) < 4.0) {
          nextNear = 'shop';
        } else if (s.py < 2.2 && Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z) < 4.3) {
          nextNear = 'hotel';
        } else if (Math.hypot(s.px - HOUSE_SPOT.x, s.pz - HOUSE_SPOT.z) < 4.2) {
          nextNear = 'house';
        } else if (Math.hypot(s.px - SLEEP_SPOT.x, s.pz - SLEEP_SPOT.z) < 4.0) {
          nextNear = 'sleep_apt';
        } else if (Math.hypot(s.px - CABIN_SLEEP_SPOT.x, s.pz - CABIN_SLEEP_SPOT.z) < 4.0) {
          nextNear = 'sleep_cabin';
        } else if (s.py < 2.5 && Math.hypot(s.px - s.carX, s.pz - s.carZ) < 4.5) {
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

        const cabSt = hotel3d.getCabState();
        const inCab = s.alive && !s.driving && hotel3d.isInsideCab(s.px, s.py, s.pz);
        setCabHud((prev) =>
          prev.visible === inCab &&
          prev.currentFloor === cabSt.currentFloor &&
          prev.status === cabSt.status
            ? prev
            : { visible: inCab, currentFloor: cabSt.currentFloor, status: cabSt.status }
        );
      }

      const sz = segaZoomRef.current;
      if (sz.active && sz.game) {
        sz.progress = Math.min(1, sz.progress + dt * 1.45);
        const ease = 1 - Math.pow(1 - sz.progress, 3);
        const gx = sz.game.cabinetX;
        const gy = 1.44;
        const gz = sz.game.cabinetZ + 1.3;
        camera.position.set(
          THREE.MathUtils.lerp(s.px, gx, ease),
          THREE.MathUtils.lerp(EYE_HEIGHT + s.py, gy, ease),
          THREE.MathUtils.lerp(s.pz, gz, ease)
        );
        camera.lookAt(
          THREE.MathUtils.lerp(s.px - Math.sin(s.yaw) * 6, gx, ease),
          THREE.MathUtils.lerp(EYE_HEIGHT + s.py + Math.sin(s.pitch) * 6, 1.42, ease),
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
        enhancements.update({
          dt,
          time: spriteAnimClock,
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
        const realismTimeMode: 'auto' | 'day' | 'sunset' | 'midnight' =
          pr.timeMode !== 'auto'
            ? pr.timeMode
            : s3dState.dayTimeMode === 'day'
            ? 'day'
            : s3dState.dayTimeMode === 'sunset'
            ? 'sunset'
            : 'midnight';
        realismEngine.update({
          dt,
          time: spriteAnimClock,
          playerX: s.px,
          playerY: s.py,
          playerZ: s.pz,
          weather: mappedWeather === 'auto' ? 'clear' : mappedWeather,
          timeMode: realismTimeMode,
        });

        // Update 10s tactical radio ping beacon
        const pb = pingBeaconRef.current;
        if (now < pb.until) {
          pingBeaconGroup.visible = true;
          pingBeaconGroup.position.set(pb.x, 0, pb.z);
          pingColMat.color.setHex(pb.color);
          pingRingMat.color.setHex(pb.color);
          const pulseScale = 1 + Math.sin(spriteAnimClock * 6) * 0.16;
          pingRingMesh.scale.set(pulseScale, pulseScale, 1);
          pingColMat.opacity = 0.22 + Math.sin(spriteAnimClock * 5) * 0.08;
        } else {
          pingBeaconGroup.visible = false;
        }

        // Sync Co-op Vault Heist sky beacon, proximity drilling & extraction escape
        const hDoc = heistDocRef.current;
        if (hDoc && (hDoc.status === 'drilling' || hDoc.status === 'escape')) {
          const hp = safeParseJson<SyncedHeistPayload>(hDoc.stateJson, {
            targetId: 'bank_vault',
            targetName: 'Vault',
            x: 24,
            z: 71,
            progress: 0,
            alarmOn: true,
            payout: 450,
            participants: [],
            winnerLabel: '',
          });
          const isExtract = hDoc.status === 'escape';
          realismEngine.setHeistBeacon(true, hp.x, hp.z, 0xfbbf24, isExtract);
          if (joinedRoomRef.current && s.alive) {
            if (!isExtract) {
              const distVault = Math.hypot(s.px - hp.x, s.pz - hp.z);
              if (distVault < 6.2) {
                heistDrillAccumRef.current += dt;
                heistAlarmClockRef.current += dt;
                if (heistAlarmClockRef.current >= 2.4) {
                  heistAlarmClockRef.current = 0;
                  audioEngine.playHeistAlarm();
                }
                if (heistDrillAccumRef.current >= 0.75) {
                  heistDrillAccumRef.current = 0;
                  const nextProg = Math.min(100, Math.round(hp.progress + 8));
                  const nextParts = hp.participants.includes(user.uid)
                    ? hp.participants
                    : [...hp.participants, user.uid].slice(0, 20);
                  void upsertLiveRoomState(user, joinConfig.roomId, 'heist', {
                    status: nextProg >= 100 ? 'escape' : 'drilling',
                    leaderUid: hDoc.leaderUid,
                    leaderName: hDoc.leaderName,
                    startedAtMs: hDoc.startedAtMs,
                    endsAtMs: hDoc.endsAtMs,
                    seq: hDoc.seq,
                    payload: {
                      ...hp,
                      progress: nextProg,
                      participants: nextParts,
                    },
                  });
                  if (nextProg >= 100) {
                    pushCallout(
                      'VAULT OPEN! Rush South Highway Getaway Van (green beam)!',
                      3600
                    );
                  }
                }
              }
            } else {
              const distExtract = Math.hypot(
                s.px - HEIST_EXTRACTION_SPOT.x,
                s.pz - HEIST_EXTRACTION_SPOT.z
              );
              if (distExtract < 5.8) {
                void upsertLiveRoomState(user, joinConfig.roomId, 'heist', {
                  status: 'win',
                  leaderUid: hDoc.leaderUid,
                  leaderName: hDoc.leaderName,
                  startedAtMs: hDoc.startedAtMs,
                  endsAtMs: Date.now(),
                  seq: hDoc.seq,
                  payload: {
                    ...hp,
                    progress: 100,
                    alarmOn: false,
                    winnerLabel: playerNameRef.current,
                  },
                });
              }
            }
          }
        } else {
          realismEngine.setHeistBeacon(false, 0, 0, 0xfbbf24, false);
        }
        const megaRes = megaLayer.update({
          dt,
          time: spriteAnimClock,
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
          time: spriteAnimClock,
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
          time: spriteAnimClock,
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
        } else if (s.pendingLandDrop >= 13.5 && s.alive) {
          s.pendingLandDrop = 0;
          s.alive = false;
          s.driving = false;
          s.workingRp = false;
          s.maskOn = false;
          s.inVent = false;
          s.onFerris = false;
          s.onZipline = false;
          s.onCoaster = false;
          s.inBoat = false;
          s.boatSpeed = 0;
          s.parachuteOpen = false;
          s.inHelicopter = false;
          setDriving(false);
          setWorkingRp(false);
          setMaskOn(false);
          setInVentUi(false);
          setOnFerrisUi(false);
          setOnZiplineUi(false);
          setOnCoasterUi(false);
          setInBoatUi(false);
          setParachuteUi(false);
          setInAirHighUi(false);
          setInHeliUi(false);
          setMyHp(0);
          setMyAlive(false);
          setKilledBy('High Fall');
          audioEngine.playJumpscare();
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
          time: spriteAnimClock,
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
        megaSky.setParachuteState(s.parachuteOpen, s.px, s.py, s.pz, s.yaw, joyVecRef.current.x);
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
          time: spriteAnimClock,
          pose: s.bodyPose,
          anchorX: s.bodyPose !== 'none' ? s.poseX : s.px,
          anchorY: s.bodyPose !== 'none' ? s.poseY : s.py + 0.56,
          anchorZ: s.bodyPose !== 'none' ? s.poseZ : s.pz,
          anchorYaw: s.bodyPose !== 'none' ? s.poseYaw : s.yaw,
          sitBotEnabled: s.sitBotEnabled && !s.driving && !s.inHelicopter && s.alive,
          sitBotVariant: s.sitBotVariant,
          avatarSkin: p.avatarSkin || 'nightguard',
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
      megaSky.dispose();
      super3d.dispose();
      hotel3d.dispose();
      ultimateLayer.dispose();
      megaLayer.dispose();
      realismEngine.dispose();
      enhancements.dispose();
      stealthLockers.dispose();
      rpAnimatronics.dispose();
      headlampConeGeo.dispose();
      headlampConeMat.dispose();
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
  }, [commitStats, joinConfig.roomId, user]);

  const isInf = roomInfo.mode === 'infection';
  const skinMeta = getAvatarSkin(joinConfig.avatarSkin);
  const formLabel =
    myChar === 'guard'
      ? skinMeta.name
      : ANIMATRONIC_NAMES[myChar as AnimatronicId] || myChar.toUpperCase();

  const activeSuiteClaim =
    suiteModalRoomNum !== null ? hotelClaims.get(suiteModalRoomNum) ?? null : null;
  const pendingIncomingTrade =
    transfers.find((t) => t.toUid === user.uid && t.status === 'pending') ?? null;
  const tradableItems: TradableInventoryItem[] = inventory
    .filter((it): it is InventoryItem => Boolean(it && it.count > 0 && it.id !== 'car_key'))
    .map((it) => ({
      id: it.id,
      label: it.name || ITEM_CATALOG[it.id]?.name || it.id,
      count: it.count,
    }));
  const activeHeistBanner: ActiveHeistBanner | null = (() => {
    if (!heistDoc || (heistDoc.status !== 'drilling' && heistDoc.status !== 'escape')) return null;
    const hp = safeParseJson<SyncedHeistPayload>(heistDoc.stateJson, {
      targetId: 'bank_vault',
      targetName: 'Vault',
      x: 24,
      z: 71,
      progress: 0,
      alarmOn: true,
      payout: 450,
      participants: [],
      winnerLabel: '',
    });
    return {
      active: true,
      targetName: hp.targetName,
      phase: heistDoc.status === 'escape' ? 'escape' : 'drilling',
      progress: hp.progress,
      payout: hp.payout,
    };
  })();

  return (
    <div
      className="relative h-dvh w-dvw overflow-hidden bg-black touch-none"
      onContextMenu={(e) => {
        if ((propsRef.current.lookClickButton ?? 'left') === 'right') e.preventDefault();
      }}
      onPointerDown={(e) => {
        if (paused || modalOpen || reportOpen || !myAlive) return;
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
        if (simRef.current.driving || simRef.current.bodyPose !== 'none') {
          simRef.current.camOrbitOffset -= dx * 0.0045 * sens;
          simRef.current.pitch = Math.max(-1.15, Math.min(0.65, simRef.current.pitch - dy * 0.0035 * sens));
        } else {
          simRef.current.yaw -= dx * 0.0055 * sens;
          simRef.current.pitch = Math.max(-1.45, Math.min(1.35, simRef.current.pitch - dy * 0.0045 * sens));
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
            {equippedTitleUi && (
              <span className="border border-amber-300/70 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 uppercase">
                {equippedTitleUi}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[10px] text-stone-300">
            Online: {playerCountUi} · Skin: {formLabel} · Cash ${Math.round(stats.cash)}
            {driving ? ` · ${mphUi} MPH` : ''}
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
            onClick={() => setRadioOpen(true)}
            title="Tactical Radio & Waypoint Ping (V)"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-cyan-400/75 bg-black/75 px-2.5 font-display text-xs font-bold tracking-wider text-cyan-100 uppercase transition-colors hover:border-cyan-300"
          >
            <Radio className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Radio</span>
          </button>
          <button
            type="button"
            onClick={() => setTradeOpen(true)}
            title="Trade Cash or Items with Players (T)"
            className="flex h-9 cursor-pointer touch-manipulation select-none items-center gap-1 border border-emerald-400/75 bg-black/75 px-2.5 font-display text-xs font-bold tracking-wider text-emerald-100 uppercase transition-colors hover:border-emerald-300"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Trade</span>
          </button>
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
        customLayout={controlsCfg.layout.minimap}
      />

      {/* Shared Live Chat with 3-Lines Menu (Chat Filtering + OS GIF ON/OFF) */}
      <OnlineChat
        messages={messages}
        prefs={chatPrefs}
        onUpdatePrefs={setChatPrefs}
        onInputFocusChange={handleChatFocusChange}
        onSendMessage={onSendChat}
        customLayout={controlsCfg.layout.chat}
      />

      {statusCallout && (
        <div className="pointer-events-none fixed top-12 left-1/2 z-40 max-w-[85vw] -translate-x-1/2 border border-sky-400/70 bg-black/90 px-3 py-1 text-center text-[10px] font-bold tracking-wider text-sky-100 uppercase">
          {statusCallout}
        </div>
      )}

      {pendingIncomingTrade && (
        <div
          data-chat-box
          className="fixed top-24 right-3 z-45 flex max-w-xs flex-col gap-2 border border-emerald-400/80 bg-[#071310]/95 p-3 text-xs text-stone-100 shadow-2xl"
        >
          <div className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-emerald-300 uppercase">
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>Trade Offer · {pendingIncomingTrade.fromName}</span>
          </div>
          <div className="text-[11px] text-stone-200">
            {pendingIncomingTrade.cashAmount > 0 ? `$${pendingIncomingTrade.cashAmount} Cash` : ''}
            {pendingIncomingTrade.cashAmount > 0 && pendingIncomingTrade.itemId ? ' + ' : ''}
            {pendingIncomingTrade.itemId
              ? `${pendingIncomingTrade.itemQty}× ${
                  pendingIncomingTrade.itemId in ITEM_CATALOG
                    ? ITEM_CATALOG[pendingIncomingTrade.itemId as InventoryItemId].name
                    : pendingIncomingTrade.itemId
                }`
              : ''}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleRespondIncomingTransfer(pendingIncomingTrade, true)}
              className="flex-1 cursor-pointer border border-emerald-300 bg-emerald-600/40 px-2.5 py-1 text-[10px] font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/60"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => void handleRespondIncomingTransfer(pendingIncomingTrade, false)}
              className="flex-1 cursor-pointer border border-red-400/70 bg-red-950/80 px-2.5 py-1 text-[10px] font-bold tracking-wider text-red-200 uppercase hover:bg-red-900"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Contextual Interact Prompt + Sit on Top of Bed button */}
      {myAlive && !sleepingOverlay && (nearTarget !== 'none' || nearBedUi) && (() => {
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
                className="flex min-h-[40px] cursor-pointer touch-manipulation select-none items-center gap-2 border border-amber-300 bg-[#181207]/95 px-5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/90"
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
                {nearTarget === 'rip_locker' && <Swords className="h-4 w-4 text-red-400" />}
                <span>
                  {nearTarget === 'locker'
                    ? hidingLockerUi
                      ? `Exit Locker (${formatKeyLabel(controlsCfg.keys.interact)})`
                      : `Hide in ${nearLockerLabel || 'Locker'} (${formatKeyLabel(controlsCfg.keys.interact)})`
                    : nearTarget === 'rip_locker'
                    ? `Rip Open Locker (${ripTargetLabelUi || 'Player'}) (${formatKeyLabel(controlsCfg.keys.interact)})`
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
                    ? `Work: Solo 3D or Work RP (${formatKeyLabel(controlsCfg.keys.interact)})`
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
                className="flex min-h-[40px] cursor-pointer touch-manipulation select-none items-center gap-1.5 border border-sky-300 bg-[#081627]/95 px-4 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-900/90"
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

      {/* Changeable Joystick (Original vs Roblox) */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused || modalOpen || reportOpen || !myAlive}
        accent="sky"
        customLayout={controlsCfg.layout.joystick}
        vecRef={joyVecRef}
      />

      {/* Right Edge & Custom Remappable Controls */}
      {myAlive && (() => {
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
                {isInf && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAttack();
                    }}
                    style={customBtnStyle('attack')}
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

      {/* 3D Pose / Sleeping Status Pill */}
      {myAlive && (bodyPoseUi !== 'none' || sleepingOverlay) && (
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

      {/* Infection OR RP Death Overlay -> Retry Returns Directly in the Exact Same Server! */}
      {!myAlive && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-65 flex flex-col items-center justify-center bg-black/88 px-6 text-center text-stone-100"
        >
          <Skull className="mb-3 h-12 w-12 text-red-400" />
          <h2 className="font-display text-3xl font-bold tracking-wider text-red-200 uppercase sm:text-4xl">
            {killedBy === 'High Fall' ? 'Fell From a High Place!' : isInf ? 'Eliminated!' : 'Caught in RP!'}
          </h2>
          <p className="mt-1.5 text-xs text-stone-300 sm:text-sm">
            {killedBy === 'High Fall' ? (
              'You fell from too high up — press Retry to respawn back in the server.'
            ) : isInf ? (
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

      {myAlive && !sleepingOverlay && !photoMode && (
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
        user={user}
        playerName={joinConfig.playerName}
        onClose={handleCloseModal}
        onAwardCash={handleArcadeCash}
      />

      {/* Numeric Codes Modal (forces numeric keyboard on mobile/tablet) */}
      {activeModal === 'codes' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Codes"
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/85 p-3"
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

      {/* Hide & Seek / Co-op Nightshift Defense Rounds + Winner Podium */}
      {myAlive && !sleepingOverlay && (
        <OnlineRoundHud
          round={roundState}
          heist={activeHeistBanner}
          summary={roundSummary}
          playerCount={playerCountUi}
          customLayout={controlsCfg.layout.rounds}
          onStartRound={handleStartRound}
          onStartHeist={handleStartHeist}
          onToggleDoors={() => setRoundState((prev) => ({ ...prev, doorsClosed: !prev.doorsClosed }))}
          onEndRound={() => finishRound(true)}
          onCloseSummary={() => setRoundSummary(null)}
        />
      )}

      {/* Live Town Event Banner */}
      {activeTownEvent && (
        <div
          className="pointer-events-none fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border border-amber-400/80 bg-black/90 px-3 py-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase"
          style={{ top: roundState.type !== 'none' ? 'max(5.5rem, calc(env(safe-area-inset-top) + 5rem))' : 'max(2.9rem, calc(env(safe-area-inset-top) + 2.5rem))' }}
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
      {myAlive && !sleepingOverlay && !photoMode && (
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
      {myAlive && !sleepingOverlay && !photoMode && (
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

      {/* Active Mode Labels for Vehicles / Rides / Parachute */}
      {(inHeliUi ||
        inVentUi ||
        onFerrisUi ||
        onZiplineUi ||
        onCoasterUi ||
        inBoatUi ||
        parachuteUi) &&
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
          </div>
        )}

      {/* Extras Drawer: Cars, Buddies, Wardrobe, Quests, Radio, Emotes, Weather, Lore, Decor */}
      {myAlive && !sleepingOverlay && (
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
          style={{ top: 'max(6.4rem, calc(env(safe-area-inset-top) + 5.8rem))' }}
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
      {myAlive && !sleepingOverlay && !photoMode && (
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

      {/* Report Player to Owner Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report Player"
          className="fixed inset-0 z-65 flex items-center justify-center bg-black/82 p-4"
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

      {/* Screen-Fitted Inventory Hotbar */}
      <InventoryHotbar
        slots={inventory}
        maxSlots={maxSlots}
        slotLabels={slotLabels}
        selectedIndex={selectedSlot}
        hidden={!myAlive || sleepingOverlay || Boolean(hidingLockerUi)}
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
      {myAlive && !sleepingOverlay && (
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

      {/* Hotel Suite Owner Management Modal (Guest Keys, Party Access, 3D Upgrades & Safe Stash) */}
      {activeSuiteClaim && (
        <HotelSuiteModal
          claim={activeSuiteClaim}
          players={remotePlayers}
          myCash={Math.round(stats.cash)}
          onClose={() => setSuiteModalRoomNum(null)}
          onUpdateSettings={handleSuiteUpdateSettings}
          onBuyUpgrade={handleSuiteBuyUpgrade}
          onStashChange={handleSuiteStashChange}
        />
      )}

      {/* Tactical Radio Callout & 10s Sky Ping Wheel (V) */}
      {radioOpen && (
        <RadioWheel
          onSendCallout={handleSendRadioCallout}
          onClose={() => setRadioOpen(false)}
        />
      )}

      {/* Player-to-Player Cash & Item Trading Modal (T) */}
      {tradeOpen && (
        <PlayerTradeModal
          players={remotePlayers}
          myUid={user.uid}
          myCash={Math.round(stats.cash)}
          items={tradableItems}
          onSend={handleSendTradeOffer}
          onClose={() => setTradeOpen(false)}
        />
      )}
    </div>
  );
}
