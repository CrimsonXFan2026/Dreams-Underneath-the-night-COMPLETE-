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
  Flashlight,
  Home,
  LogOut,
  Pause,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  Utensils,
  Zap,
} from 'lucide-react';
import InventoryHotbar from './InventoryHotbar';
import MaskOverlay from './MaskOverlay';
import VirtualJoystick from './VirtualJoystick';
import WorldInteractModals, {
  ActiveBuildingModal,
  FOOD_CATALOG,
  FoodCatalogItem,
  HOTEL_OWN_PRICE,
  HOTEL_ROOM_PRICE,
  HOUSE_PRICE,
} from './WorldInteractModals';
import WorldMapHud from './WorldMapHud';
import { audioEngine } from '../game/audio';
import {
  CABIN_SLEEP_SPOT,
  CAR_SPAWN,
  EAT_SPOT,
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
import { createRpAnimatronicSystem, isInsidePizzeria } from '../game/rpAnimatronics';
import { ShopGearState, ShopItemId, purchaseShopItem } from '../game/shop';
import { FreedomStats } from '../game/types';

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
  | 'shop';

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
    if (maxSlots === 10) {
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
    lastStatSave: 0,
    camX: FREEDOM_SPAWN.x,
    camY: EYE_HEIGHT,
    camZ: FREEDOM_SPAWN.z,
  });

  // Sync incoming house/hotel ownership from stats if updated
  simRef.current.ownedHouse = Boolean(stats.ownedHouse);
  simRef.current.ownedHotel = Boolean(stats.ownedHotel);

  const modalOpen = activeModal !== 'none';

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

  const handleJump = useCallback(() => {
    const s = simRef.current;
    if (propsRef.current.paused || s.driving || s.sleeping || s.dead) return;
    if (s.py <= 0.14) {
      s.vy = JUMP_VELOCITY;
      audioEngine.playJump();
    }
  }, []);

  const toggleDrive = useCallback(() => {
    const s = simRef.current;
    if (s.sleeping || s.dead) return;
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
  }, [pushCallout]);

  const handleSleep = useCallback(
    (sourceLabel = 'Bed') => {
      const s = simRef.current;
      if (s.driving || s.sleeping || s.dead) return;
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
      }, 1100);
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
    if (propsRef.current.paused || s.sleeping || s.dead) return;
    if (s.driving) {
      toggleDrive();
      return;
    }
    if (nearTarget !== 'none') {
      openNearAction(nearTarget);
    }
  }, [nearTarget, openNearAction, toggleDrive]);

  const handleRetryRpDeath = useCallback(() => {
    const s = simRef.current;
    s.px = FREEDOM_SPAWN.x;
    s.pz = FREEDOM_SPAWN.z;
    s.py = 0;
    s.vy = 0;
    s.yaw = FREEDOM_SPAWN.yaw;
    s.dead = false;
    s.maskOn = false;
    setMaskOn(false);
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
      if (k === 'f') {
        rpFlashTriggerRef.current?.();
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
      if (k === 'escape') {
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (simRef.current.driving) {
          toggleDrive();
        } else {
          simRef.current.ended = true;
          propsRef.current.onExit();
        }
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
  }, [activeModal, handleJump, handlePrimaryInteract, handleUseSlot, maxSlots, selectedSlot, toggleDrive]);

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
    scene.fog = new THREE.FogExp2(0x060914, 0.0068);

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

    const rpAnimatronics = createRpAnimatronicSystem(scene, maxAniso);
    rpFlashTriggerRef.current = () => {
      const s = simRef.current;
      if (s.dead || s.sleeping) return;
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
          baseFar: 340,
        });
      }

      if (p.paused || s.sleeping || s.dead) {
        rpAnimatronics.update(dt, s.px, s.pz, s.workingRp, s.maskOn, true, camera, spriteClock, world.colliders);
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = window.requestAnimationFrame(tick);
        return;
      }

      const keys = keysRef.current;
      let jx = joyVecRef.current.x;
      let jy = joyVecRef.current.y;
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
          s.cash += 15;
          audioEngine.playClick(760, 0.06, 0.1);
          p.pushCallout('RP Security Paycheck: +$15!', 1600);
        }
      }

      if (s.driving) {
        let throttle = -jy;
        if (s.gasHeld) throttle += 1;
        if (s.brakeHeld) throttle -= 1;
        throttle = Math.max(-1, Math.min(1, throttle));

        const steerInput = Math.max(-1, Math.min(1, jx));
        if (throttle > 0.05) {
          s.carSpeed += throttle * 20.0 * dt;
        } else if (throttle < -0.05) {
          s.carSpeed += throttle * (s.carSpeed > 0.6 ? 30.0 : 11.5) * dt;
        } else {
          s.carSpeed *= Math.max(0, 1 - dt * 2.6);
          if (Math.abs(s.carSpeed) < 0.06) s.carSpeed = 0;
        }
        s.carSpeed = Math.max(-10, Math.min(26, s.carSpeed));

        if (Math.abs(s.carSpeed) > 0.35) {
          const dirSign = s.carSpeed >= 0 ? 1 : -1;
          const turnRate = 2.05 * Math.min(1, Math.abs(s.carSpeed) / 6.5);
          s.carYaw -= steerInput * turnRate * dirSign * dt;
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

        world.carGroup.position.set(s.carX, 0, s.carZ);
        world.carGroup.rotation.y = s.carYaw;
        for (let w = 0; w < world.carWheels.length; w++) {
          world.carWheels[w].rotation.x -= (s.carSpeed * dt) / 0.38;
        }
        const braking = s.brakeHeld || throttle < -0.05;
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
      } else {
        const mLen = Math.hypot(jx, jy);
        if (mLen > 1) {
          jx /= mLen;
          jy /= mLen;
        }

        const canSprint = s.running && s.energy > 3 && mLen > 0.1;
        const speed = canSprint ? SPRINT_SPEED : WALK_SPEED;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        const moveX = (-sinY * -jy + cosY * jx) * speed * dt;
        const moveZ = (-cosY * -jy - sinY * jx) * speed * dt;

        const allColliders = [
          ...world.colliders,
          {
            minX: s.carX - 1.15,
            maxX: s.carX + 1.15,
            minZ: s.carZ - 1.15,
            maxZ: s.carZ + 1.15,
          },
        ];
        const resolved = resolveCircleCollisions(s.px + moveX, s.pz + moveZ, PLAYER_RADIUS, allColliders);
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
        if (mLen > 0.12 && s.py <= 0.02) s.bobTime += dt * (canSprint ? 15 : 11);

        const bobOffset = mLen > 0.12 && s.py <= 0.02 ? Math.sin(s.bobTime) * 0.055 : 0;
        const eyeY = EYE_HEIGHT + s.py + bobOffset;
        s.camX = s.px;
        s.camY = eyeY;
        s.camZ = s.pz;
        camera.position.set(s.px, eyeY, s.pz);
        camera.lookAt(
          s.px - Math.sin(s.yaw) * Math.cos(s.pitch) * 10,
          eyeY + Math.sin(s.pitch) * 10,
          s.pz - Math.cos(s.yaw) * Math.cos(s.pitch) * 10
        );

        camera.fov = THREE.MathUtils.damp(camera.fov, canSprint ? 84 : s.py > 0.1 ? 78 : 75, 7, dt);
        camera.updateProjectionMatrix();

        world.headlightLeft.intensity = 14;
        world.headlightRight.intensity = 14;
      }

      // Roaming Pizzeria animatronics can hunt & kill players even in Work RP!
      const aiRes = rpAnimatronics.update(
        dt,
        s.px,
        s.pz,
        s.workingRp,
        s.maskOn,
        false,
        camera,
        spriteClock,
        world.colliders
      );
      if (aiRes.killedBy && !s.driving) {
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
          const dHotel = Math.hypot(s.px - HOTEL_SPOT.x, s.pz - HOTEL_SPOT.z);
          const dShop = Math.hypot(s.px - SHOP_SPOT.x, s.pz - SHOP_SPOT.z);
          const dCar = Math.hypot(s.px - s.carX, s.pz - s.carZ);

          if (dWork < 4.2) setNearTarget('work');
          else if (dEat < 4.2) setNearTarget('food_diner');
          else if (dMart < 4.2) setNearTarget('food_mart');
          else if (dTruck < 4.2) setNearTarget('food_truck');
          else if (dHouse < 4.4) setNearTarget('house');
          else if (dHotel < 4.6) setNearTarget('hotel');
          else if (dSleep < 4.2) setNearTarget('sleep_apt');
          else if (dCabin < 4.2) setNearTarget('sleep_cabin');
          else if (dShop < 4.4) setNearTarget('shop');
          else if (dCar < 4.2) setNearTarget('car');
          else setNearTarget('none');
        }
      }

      if (now - s.lastStatSave > 1500) {
        s.lastStatSave = now;
        commitStats();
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
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      rpAnimatronics.dispose();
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
        if (simRef.current.driving) {
          simRef.current.camOrbitOffset -= delta.dx * 0.0045 * sens;
          simRef.current.pitch = Math.max(-0.45, Math.min(0.25, simRef.current.pitch - delta.dy * 0.003 * sens));
        } else {
          simRef.current.yaw -= delta.dx * 0.0055 * sens;
          simRef.current.pitch = Math.max(-0.55, Math.min(0.55, simRef.current.pitch - delta.dy * 0.004 * sens));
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
        <div>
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
          </div>
          <div className="mt-0.5 text-[10px] text-stone-300 sm:text-[11px]">
            Enter Buildings · Buy House/Hotel/Food · Work Solo 3D or Work RP
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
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

      {/* Contextual Interact Prompt lifted cleanly above the Inventory Hotbar */}
      {!sleepingOverlay && !rpKilledBy && nearTarget !== 'none' && (
        <div
          className="fixed bottom-28 left-1/2 z-40 -translate-x-1/2 sm:bottom-30"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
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
            {nearTarget === 'hotel' && <Building2 className="h-4 w-4 text-amber-300" />}
            {(nearTarget === 'sleep_apt' || nearTarget === 'sleep_cabin') && (
              <BedDouble className="h-4 w-4 text-emerald-300" />
            )}
            {nearTarget === 'shop' && <ShoppingBag className="h-4 w-4 text-emerald-300" />}
            {nearTarget === 'car' && (driving ? <LogOut className="h-4 w-4" /> : <Car className="h-4 w-4" />)}
            <span>
              {nearTarget === 'work'
                ? 'Choose Work (Solo 3D or Work RP) (E)'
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

      {/* Live City Minimap & Expandable World Map */}
      <WorldMapHud
        playerX={mapPos.x}
        playerZ={mapPos.z}
        playerYaw={mapPos.yaw}
        carX={mapPos.carX}
        carZ={mapPos.carZ}
      />

      {/* Left Virtual Joystick */}
      <VirtualJoystick
        styleMode={joystickStyle}
        paused={paused || sleepingOverlay || Boolean(rpKilledBy)}
        accent="sky"
        vecRef={joyVecRef}
      />

      {/* Right Edge Touch/Click Controls */}
      {!rpKilledBy && (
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
              {(workingRp || insidePizzUi) && (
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

      {/* RP Jumpscare Death Overlay with Retry */}
      {rpKilledBy && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-70 flex flex-col items-center justify-center bg-black/90 px-6 text-center text-stone-100 backdrop-blur-sm"
        >
          <Skull className="mb-3 h-12 w-12 text-red-400" />
          <h2 className="font-display text-3xl font-bold tracking-wider text-red-200 uppercase sm:text-5xl">
            Killed in Pizzeria RP!
          </h2>
          <p className="mt-2 text-xs text-stone-300 sm:text-sm">
            Caught by <span className="font-bold text-amber-300">{rpKilledBy}</span> inside Freddy&apos;s Pizzeria.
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
      />

      {/* Screen-Fitted Inventory Hotbar */}
      <InventoryHotbar
        slots={inventory}
        maxSlots={maxSlots}
        slotLabels={slotLabels}
        selectedIndex={selectedSlot}
        hidden={sleepingOverlay || modalOpen || Boolean(rpKilledBy)}
        accent="sky"
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onUseSelected={handleUseSlot}
        onDropSelected={handleDropSlot}
        walkingBob={running && !driving}
      />
    </div>
  );
}
