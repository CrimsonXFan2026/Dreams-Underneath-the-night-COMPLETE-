import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  BookOpen,
  Camera,
  EyeOff,
  Fan,
  Flashlight,
  Pause,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import AccountModal from './components/AccountModal';
import AvatarSkinModal from './components/AvatarSkinModal';
import CameraMonitor from './components/CameraMonitor';
import DeathScreen from './components/DeathScreen';
import FreedomMode, { FreedomStats } from './components/FreedomMode';
import FreeRoamMode from './components/FreeRoamMode';
import JumpscareView from './components/JumpscareView';
import LandscapeGuard, { requestLandscapeLock as enforceLandscapeFullscreen } from './components/LandscapeGuard';
import LoadingScreen from './components/LoadingScreen';
import { LockerStealthHud } from './components/LockerStealthHud';
import MaskOverlay from './components/MaskOverlay';
import OnlineBrowser, { OnlineJoinConfig } from './components/OnlineBrowser';
import OnlineMode from './components/OnlineMode';
import OptionsExtrasModals, { SharedModalKind } from './components/OptionsExtrasModals';
import OwnerPanel from './components/OwnerPanel';
import PauseMenu from './components/PauseMenu';
import PowerMonitor from './components/PowerMonitor';
import TitleScreen from './components/TitleScreen';
import VentMonitor from './components/VentMonitor';
import { User, auth, loadCloudSave, onAuthStateChanged, saveCloudSave } from './firebase';
import { audioEngine } from './game/audio';
import { DEFAULT_AVATAR_SKIN_ID, isValidAvatarSkinId } from './game/avatarSkins';
import {
  MillenniumState,
  loadMillenniumState,
  recordMillenniumStat,
  subscribeMillenniumState,
} from './game/millenniumCatalog';
import { isOwnerAccount } from './game/moderationSync';
import { syncPlayerNameEverywhere } from './game/onlineSync';
import { ShopGearState, loadShopGear, saveShopGear } from './game/shop';
import {
  ASSETS,
  ANIMATRONIC_NAMES,
  AnimatronicId,
  AnimatronicState,
  CameraDef,
  ExtraModifiers,
  FLASH_LEAVE_DELAY_SECONDS,
  FOXY_FLASHES_NEEDED,
  FOXY_GRATE_TIME_SECONDS,
  GameOptions,
  GameScreen,
  LocationId,
  NIGHT_DURATION_SECONDS,
  OFFICE_INACTIVITY_JUMPSCARE_SECONDS,
  OfficeView,
  STUN_DURATION_SECONDS,
  SavedProgress,
  VENT_DOOR_OVERLOAD_SECONDS,
  VentDoorId,
  VentId,
  createCustomAnimatronics,
  createInitialAnimatronics,
  formatHourHeader,
  formatNightTime,
  getSpriteFrame,
} from './game/types';

const STORAGE_KEY = 'dutn_save_v1';
const OWNER_KEY = 'dutn_owner_unlocked_v1';
const OPTIONS_KEY = 'dutn_options_v1';
const FREEDOM_KEY = 'dutn_freedom_v1';
const OWNER_PIN = '1987';

function loadOptions(): GameOptions {
  try {
    const raw = window.localStorage.getItem(OPTIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameOptions>;
      const savedLocked =
        typeof parsed.lockedUsername === 'string' && parsed.lockedUsername.trim().length >= 2
          ? parsed.lockedUsername.trim().slice(0, 20)
          : undefined;
      return {
        muted: Boolean(parsed.muted),
        scanlines: parsed.scanlines !== undefined ? Boolean(parsed.scanlines) : true,
        difficulty: parsed.difficulty === 'hard' ? 'hard' : 'normal',
        lookSensitivity:
          typeof parsed.lookSensitivity === 'number' && !Number.isNaN(parsed.lookSensitivity)
            ? Math.max(0.3, Math.min(2.5, parsed.lookSensitivity))
            : 1.0,
        joystickStyle: parsed.joystickStyle === 'roblox' ? 'roblox' : 'original',
        lookClickButton: parsed.lookClickButton === 'right' ? 'right' : 'left',
        graphicsQuality:
          parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium'
            ? parsed.graphicsQuality
            : 'high',
        lockedUsername: savedLocked,
        avatarSkin: isValidAvatarSkinId(parsed.avatarSkin) ? parsed.avatarSkin : undefined,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    muted: false,
    scanlines: true,
    difficulty: 'normal',
    lookSensitivity: 1.0,
    joystickStyle: 'original',
    lookClickButton: 'left',
    graphicsQuality: 'high',
  };
}

function loadFreedomStats(): FreedomStats {
  try {
    const raw = window.localStorage.getItem(FREEDOM_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FreedomStats>;
      return {
        hunger: typeof parsed.hunger === 'number' ? Math.max(0, Math.min(100, parsed.hunger)) : 90,
        energy: typeof parsed.energy === 'number' ? Math.max(0, Math.min(100, parsed.energy)) : 95,
        cash: typeof parsed.cash === 'number' ? Math.max(0, parsed.cash) : 45,
        ownedHouse: Boolean(parsed.ownedHouse),
        ownedHotel: Boolean(parsed.ownedHotel),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { hunger: 90, energy: 95, cash: 45, ownedHouse: false, ownedHotel: false };
}

function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      const nightsCleared = Math.max(0, Number(parsed.nightsCleared) || 0);
      return {
        highestNight: Math.max(1, Number(parsed.highestNight) || 1),
        nightsCleared,
        bestTimeLabel: parsed.bestTimeLabel || '12:00 AM',
        fiveNightsBeaten: Boolean(parsed.fiveNightsBeaten) || nightsCleared >= 5,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { highestNight: 1, nightsCleared: 0, bestTimeLabel: '12:00 AM', fiveNightsBeaten: false };
}

function saveProgress(p: SavedProgress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [night, setNight] = useState(1);
  const [isCustomNight, setIsCustomNight] = useState(false);
  const [customNightMode, setCustomNightMode] = useState<'2d' | '3d'>('2d');
  const [customRosterRefData, setCustomRosterRefData] = useState<Partial<Record<AnimatronicId, number>> | null>(null);
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [options, setOptions] = useState<GameOptions>(() => loadOptions());
  const [freedomStats, setFreedomStats] = useState<FreedomStats>(() => loadFreedomStats());
  const [shopGear, setShopGear] = useState<ShopGearState>(() => loadShopGear());
  const [startedFromFreedom, setStartedFromFreedom] = useState(false);
  const [returnOnlineConfig, setReturnOnlineConfig] = useState<OnlineJoinConfig | null>(null);
  const [onlineConfig, setOnlineConfig] = useState<OnlineJoinConfig | null>(null);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [avatarPickerRequired, setAvatarPickerRequired] = useState(false);
  const pendingAfterSkinRef = useRef<'freedom' | 'online' | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountRequiredForOnline, setAccountRequiredForOnline] = useState(false);
  const cloudLoadedUidRef = useRef<string | null>(null);
  const lastSavedHashRef = useRef<string>('');
  const [modifiers, setModifiers] = useState<ExtraModifiers>({
    arMask: false,
    fasterNights: false,
    infinitePower: false,
    aggressiveFoxy: false,
    blackoutShift: false,
    overclockedAi: false,
  });
  const [millenniumSt, setMillenniumSt] = useState<MillenniumState>(() => loadMillenniumState());
  useEffect(() => {
    return subscribeMillenniumState(setMillenniumSt);
  }, []);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerUnlocked, setOwnerUnlocked] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(OWNER_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [freezeAi, setFreezeAi] = useState(false);
  const [openExtrasNonce, setOpenExtrasNonce] = useState(0);
  const [openOptionsNonce, setOpenOptionsNonce] = useState(0);
  const [paused, setPaused] = useState(false);
  const [overlayModal, setOverlayModal] = useState<SharedModalKind>('none');
  const [isTestJumpscare, setIsTestJumpscare] = useState(false);
  const [diedInFreeRoam, setDiedInFreeRoam] = useState(false);
  const [nightClearButtonsReady, setNightClearButtonsReady] = useState(false);
  const lastActionRef = useRef<number>(performance.now());
  const markPlayerAction = useCallback(() => {
    lastActionRef.current = performance.now();
  }, []);

  // Live gameplay states
  const [view, setView] = useState<OfficeView>('FRONT');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [battery, setBattery] = useState(100);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [maskOn, setMaskOn] = useState(false);
  const [hiding, setHiding] = useState(false);

  // Yellow Security Cameras
  const [camerasOpen, setCamerasOpen] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraDef['id']>('CAM_1A');
  const [camFlashActive, setCamFlashActive] = useState(false);

  // Blue Vent Cameras & 2 Vent Doors
  const [ventsOpen, setVentsOpen] = useState(false);
  const [activeVent, setActiveVent] = useState<VentId>('VENT_CENTER');
  const [zapActive, setZapActive] = useState(false);
  const [ventDoorsClosed, setVentDoorsClosed] = useState<Record<VentDoorId, boolean>>({
    west: false,
    east: false,
  });
  const [ventDoorClosedTime, setVentDoorClosedTime] = useState<Record<VentDoorId, number>>({
    west: 0,
    east: 0,
  });

  // Red Power & Flashlight Reboot Monitor (behind/rear office only)
  const [powerOpen, setPowerOpen] = useState(false);
  const [powerPage, setPowerPage] = useState<'power' | 'reboot'>('power');
  const [generatingPower, setGeneratingPower] = useState(false);
  const [lightFailed, setLightFailed] = useState(false);
  const [lightUseCount, setLightUseCount] = useState(0);
  const [rebootingLight, setRebootingLight] = useState(false);
  const [rebootProgress, setRebootProgress] = useState(0);

  // Nightmare Bonnie 4 tiny desk minis mechanic
  const [deskMinis, setDeskMinis] = useState(0);
  const [miniSpawnTimer, setMiniSpawnTimer] = useState(9);

  const [animatronics, setAnimatronics] = useState<AnimatronicState[]>(() =>
    createInitialAnimatronics(1, 'normal')
  );
  const [killer, setKiller] = useState<AnimatronicId>('freddy');
  const [spriteTick, setSpriteTick] = useState(0);
  const [panX, setPanX] = useState(0);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);

  // Foxy under-desk grate ambush (non-explicit flashlight defense)
  const [foxyGrateActive, setFoxyGrateActive] = useState(false);
  const [foxyGrateTimer, setFoxyGrateTimer] = useState(FOXY_GRATE_TIME_SECONDS);
  const [foxyFlashHits, setFoxyFlashHits] = useState(0);
  const [foxyBurstPulse, setFoxyBurstPulse] = useState(false);
  const [officeHoldBreath, setOfficeHoldBreath] = useState(false);
  const [officeBreathLevel, setOfficeBreathLevel] = useState(100);
  const [officeSawHideMsg, setOfficeSawHideMsg] = useState<string | null>(null);
  const [officeRehideCooldown, setOfficeRehideCooldown] = useState(0);
  const [officeMotionAlert, setOfficeMotionAlert] = useState<string | null>(null);
  const officeBreathRef = useRef(100);
  const officeHoldRef = useRef(false);
  const officeHeartbeatRef = useRef(0);
  const officeBreathStatRef = useRef(0);
  const officeRehideRef = useRef(0);
  const officeMotionTimerRef = useRef(0);

  const noticeTimeoutRef = useRef<number | null>(null);
  const camFlashTimeoutRef = useRef<number | null>(null);
  const zapTimeoutRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const stateRef = useRef({
    screen,
    view,
    maskOn,
    hiding,
    camerasOpen,
    ventsOpen,
    powerOpen,
    powerPage,
    generatingPower,
    lightFailed,
    lightUseCount,
    rebootingLight,
    rebootProgress,
    flashlightOn,
    battery,
    foxyGrateActive,
    foxyGrateTimer,
    night,
    isCustomNight,
    elapsedSeconds,
    animatronics,
    ventDoorsClosed,
    ventDoorClosedTime,
    deskMinis,
    miniSpawnTimer,
    modifiers,
    shopGear,
    freezeAi,
    ownerOpen,
    paused,
  });

  stateRef.current = {
    screen,
    view,
    maskOn,
    hiding,
    camerasOpen,
    ventsOpen,
    powerOpen,
    powerPage,
    generatingPower,
    lightFailed,
    lightUseCount,
    rebootingLight,
    rebootProgress,
    flashlightOn,
    battery,
    foxyGrateActive,
    foxyGrateTimer,
    night,
    isCustomNight,
    elapsedSeconds,
    animatronics,
    ventDoorsClosed,
    ventDoorClosedTime,
    deskMinis,
    miniSpawnTimer,
    modifiers,
    shopGear,
    freezeAi,
    ownerOpen,
    paused,
  };

  useEffect(() => {
    audioEngine.setMuted(options.muted);
    try {
      window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
    } catch {
      // ignore storage errors
    }
  }, [options]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FREEDOM_KEY, JSON.stringify(freedomStats));
    } catch {
      // ignore storage errors
    }
  }, [freedomStats]);

  useEffect(() => {
    saveShopGear(shopGear);
  }, [shopGear]);

  const handleConsumeShopGear = useCallback((kind: 'battery_pack' | 'spare_fuse' | 'fizzy_pack') => {
    setShopGear((prev) => {
      if (kind === 'battery_pack') return { ...prev, batteryPacks: Math.max(0, prev.batteryPacks - 1) };
      if (kind === 'spare_fuse') return { ...prev, spareFuses: Math.max(0, prev.spareFuses - 1) };
      return { ...prev, fizzyPacks: Math.max(0, prev.fizzyPacks - 1) };
    });
  }, []);

  const handleUpdateOptions = useCallback(
    (next: GameOptions) => {
      const prevName = options.lockedUsername?.trim().slice(0, 20) || '';
      const nextName = next.lockedUsername?.trim().slice(0, 20) || '';
      setOptions(next);
      if (nextName.length >= 2 && nextName !== prevName) {
        setOnlineConfig((prev) => (prev ? { ...prev, playerName: nextName } : prev));
        setReturnOnlineConfig((prev) => (prev ? { ...prev, playerName: nextName } : prev));
        if (user) {
          const activeRoomId = onlineConfig?.roomId || returnOnlineConfig?.roomId;
          void syncPlayerNameEverywhere(user, nextName, activeRoomId).catch(() => {});
          if (user.emailVerified && cloudLoadedUidRef.current === user.uid) {
            const nextHash = JSON.stringify({ progress, freedomStats, options: next, shopGear });
            lastSavedHashRef.current = nextHash;
            void saveCloudSave(user, { progress, freedomStats, options: next, shopGear }).catch(() => {});
          }
        } else {
          try {
            window.localStorage.setItem('dutn_online_name_v1', nextName);
          } catch {
            // ignore storage errors
          }
        }
      }
    },
    [freedomStats, onlineConfig?.roomId, options.lockedUsername, progress, returnOnlineConfig?.roomId, shopGear, user]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      cloudLoadedUidRef.current = null;
      lastSavedHashRef.current = '';
      if (screen === 'ONLINE_BROWSER' || screen === 'ONLINE_GAME') {
        setScreen('TITLE');
        setAccountRequiredForOnline(true);
        setAccountModalOpen(true);
      }
      return;
    }

    if (cloudLoadedUidRef.current === user.uid) return;
    let cancelled = false;

    (async () => {
      try {
        const cloud = await loadCloudSave(user);
        if (cancelled) return;
        cloudLoadedUidRef.current = user.uid;
        if (cloud) {
          setProgress((prev) => {
            const merged: SavedProgress = {
              highestNight: Math.max(prev.highestNight, cloud.progress.highestNight),
              nightsCleared: Math.max(prev.nightsCleared, cloud.progress.nightsCleared),
              bestTimeLabel:
                cloud.progress.nightsCleared > prev.nightsCleared || cloud.progress.bestTimeLabel === '8:00 AM'
                  ? cloud.progress.bestTimeLabel
                  : prev.bestTimeLabel,
              fiveNightsBeaten: Boolean(prev.fiveNightsBeaten || cloud.progress.fiveNightsBeaten),
            };
            saveProgress(merged);
            lastSavedHashRef.current = JSON.stringify({
              progress: merged,
              freedomStats: cloud.freedomStats,
              options: cloud.options,
              shopGear: cloud.shopGear,
            });
            return merged;
          });
          setFreedomStats(cloud.freedomStats);
          setOptions((prev) => ({
            ...cloud.options,
            lockedUsername: cloud.options.lockedUsername || prev.lockedUsername,
            avatarSkin: cloud.options.avatarSkin || prev.avatarSkin,
          }));
          if (cloud.shopGear) {
            setShopGear(cloud.shopGear);
          }
        }
      } catch {
        if (!cancelled) {
          cloudLoadedUidRef.current = user.uid;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [screen, user]);

  useEffect(() => {
    if (!user || !user.emailVerified || cloudLoadedUidRef.current !== user.uid) return;
    const hash = JSON.stringify({ progress, freedomStats, options, shopGear });
    if (hash === lastSavedHashRef.current) return;

    const timer = window.setTimeout(() => {
      lastSavedHashRef.current = hash;
      void saveCloudSave(user, { progress, freedomStats, options, shopGear }).catch(() => {
        // Error already surfaced to console via handleFirestoreError
      });
    }, 1400);

    return () => window.clearTimeout(timer);
  }, [freedomStats, options, progress, shopGear, user]);

  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = window.setInterval(() => setSpriteTick((t) => t + 1), 150);
    return () => window.clearInterval(id);
  }, [screen]);

  const showNotice = useCallback((msg: string, ms = 2200) => {
    setBriefNotice(msg);
    if (noticeTimeoutRef.current) window.clearTimeout(noticeTimeoutRef.current);
    noticeTimeoutRef.current = window.setTimeout(() => setBriefNotice(null), ms);
  }, []);

  const triggerJumpscare = useCallback(
    (attackerId: AnimatronicId, opts?: { isTest?: boolean; fromFreeRoam?: boolean }) => {
      const curScreen = stateRef.current.screen;
      if (curScreen !== 'PLAYING' && curScreen !== 'FREE_ROAM' && curScreen !== 'TITLE') return;
      const isTest = Boolean(opts?.isTest);
      const fromFreeRoam = !isTest && (Boolean(opts?.fromFreeRoam) || curScreen === 'FREE_ROAM');
      audioEngine.unlock();
      audioEngine.stopAmbience();
      audioEngine.playJumpscare();
      setKiller(attackerId);
      setIsTestJumpscare(isTest);
      setDiedInFreeRoam(fromFreeRoam);
      setOwnerOpen(false);
      setOverlayModal('none');
      setPaused(false);
      setCamerasOpen(false);
      setVentsOpen(false);
      setPowerOpen(false);
      setGeneratingPower(false);
      setRebootingLight(false);
      audioEngine.stopWindUpLoop();
      setMaskOn(false);
      setHiding(false);
      setFoxyGrateActive(false);
      setFlashlightOn(false);
      setScreen('JUMPSCARE');
    },
    []
  );

  const resetCommonNightState = useCallback(() => {
    setView('FRONT');
    setElapsedSeconds(0);
    setBattery(100);
    setFlashlightOn(false);
    setMaskOn(false);
    setHiding(false);
    setCamerasOpen(false);
    setVentsOpen(false);
    setPowerOpen(false);
    setPowerPage(modifiers.infinitePower ? 'reboot' : 'power');
    setGeneratingPower(false);
    setLightFailed(false);
    setLightUseCount(0);
    setRebootingLight(false);
    setRebootProgress(0);
    audioEngine.stopWindUpLoop();
    setActiveCam('CAM_1A');
    setActiveVent('VENT_CENTER');
    setCamFlashActive(false);
    setZapActive(false);
    setVentDoorsClosed({ west: false, east: false });
    setVentDoorClosedTime({ west: 0, east: 0 });
    setDeskMinis(0);
    setMiniSpawnTimer(9);
    setFoxyGrateActive(false);
    setFoxyGrateTimer(FOXY_GRATE_TIME_SECONDS);
    setFoxyFlashHits(0);
    setOfficeSawHideMsg(null);
    setOfficeMotionAlert(null);
    setOfficeRehideCooldown(0);
    officeRehideRef.current = 0;
    officeMotionTimerRef.current = 0;
    setOverlayModal('none');
    setPaused(false);
    setIsTestJumpscare(false);
    setDiedInFreeRoam(false);
    lastActionRef.current = performance.now();
  }, [modifiers.infinitePower]);

  const requestLandscapeLock = useCallback(() => {
    void enforceLandscapeFullscreen(true, true);
  }, []);

  // Play the 8:00 AM Stage Act Clear WAV first, and show buttons ONLY after it finishes!
  useEffect(() => {
    if (screen !== 'NIGHT_COMPLETE') {
      audioEngine.stopNightClear();
      return;
    }
    setNightClearButtonsReady(false);
    const cleanup = audioEngine.playNightClear(() => {
      setNightClearButtonsReady(true);
    });
    return cleanup;
  }, [screen]);

  const startNight = useCallback(
    (targetNight: number) => {
      requestLandscapeLock();
      audioEngine.unlock();
      audioEngine.startAmbience();
      audioEngine.playClick(420, 0.08, 0.1);
      setIsCustomNight(false);
      setCustomRosterRefData(null);
      setNight(targetNight);
      resetCommonNightState();
      setAnimatronics(createInitialAnimatronics(targetNight, options.difficulty));
      setScreen('PLAYING');
      showNotice(`Night ${targetNight} · 12:00 AM`, 2400);
    },
    [options.difficulty, requestLandscapeLock, resetCommonNightState, showNotice]
  );

  const startCustomNight = useCallback(
    (roster: Partial<Record<AnimatronicId, number>>, mode: '2d' | '3d' = '2d') => {
      const list = createCustomAnimatronics(roster);
      if (list.length === 0) return;
      requestLandscapeLock();
      audioEngine.unlock();
      audioEngine.startAmbience();
      audioEngine.playClick(520, 0.09, 0.12);
      setIsCustomNight(true);
      setCustomNightMode(mode);
      setCustomRosterRefData(roster);
      setNight(6);
      resetCommonNightState();
      setAnimatronics(list);
      if (mode === '3d') {
        setOwnerOpen(false);
        setScreen('LOADING_FREEROAM');
      } else {
        setScreen('PLAYING');
        showNotice(`Custom Night · 2D · ${list.length} Active`, 2600);
      }
    },
    [requestLandscapeLock, resetCommonNightState, showNotice]
  );

  const enterFreeRoamNow = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    audioEngine.startAmbience();
    audioEngine.playClick(480, 0.08, 0.1);
    setOwnerOpen(false);
    resetCommonNightState();
    setAnimatronics((prev) =>
      prev.length > 0 ? prev : createInitialAnimatronics(Math.max(1, night), options.difficulty)
    );
    setScreen('FREE_ROAM');
  }, [night, options.difficulty, requestLandscapeLock, resetCommonNightState]);

  const startFreeRoam = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    audioEngine.playClick(480, 0.08, 0.1);
    setOwnerOpen(false);
    resetCommonNightState();
    setAnimatronics((prev) =>
      prev.length > 0 ? prev : createInitialAnimatronics(Math.max(1, night), options.difficulty)
    );
    setScreen('LOADING_FREEROAM');
  }, [night, options.difficulty, requestLandscapeLock, resetCommonNightState]);

  const enterFreedomNow = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    audioEngine.stopAmbience();
    setOwnerOpen(false);
    setOverlayModal('none');
    setPaused(false);
    setStartedFromFreedom(false);
    setReturnOnlineConfig(null);
    setScreen('FREEDOM');
  }, [requestLandscapeLock]);

  const enterFreedomWorld = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    audioEngine.stopAmbience();
    audioEngine.playClick(500, 0.08, 0.1);
    setOwnerOpen(false);
    setOverlayModal('none');
    setPaused(false);
    setStartedFromFreedom(false);
    setReturnOnlineConfig(null);
    setScreen('LOADING_FREEDOM');
  }, [requestLandscapeLock]);

  const startFreedom = useCallback(() => {
    if (!options.avatarSkin) {
      pendingAfterSkinRef.current = 'freedom';
      setAvatarPickerRequired(true);
      setAvatarPickerOpen(true);
      return;
    }
    enterFreedomWorld();
  }, [enterFreedomWorld, options.avatarSkin]);

  const handleGoWorkFromFreedom = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    setOwnerOpen(false);
    setOverlayModal('none');
    setPaused(false);
    setReturnOnlineConfig(null);
    setStartedFromFreedom(true);
    setScreen('LOADING_WORK');
  }, [requestLandscapeLock]);

  const handleGoWorkFromOnline = useCallback(
    (cfg: OnlineJoinConfig) => {
      requestLandscapeLock();
      audioEngine.unlock();
      setOwnerOpen(false);
      setOverlayModal('none');
      setPaused(false);
      setStartedFromFreedom(false);
      setReturnOnlineConfig(cfg);
      setScreen('LOADING_WORK');
    },
    [requestLandscapeLock]
  );

  const handleUnlockOwner = useCallback(
    (pin: string) => {
      if (!isOwnerAccount(user)) return false;
      if (pin === OWNER_PIN) {
        setOwnerUnlocked(true);
        try {
          window.localStorage.setItem(OWNER_KEY, '1');
        } catch {
          // ignore storage errors
        }
        audioEngine.playClick(640, 0.08, 0.1);
        return true;
      }
      return false;
    },
    [user]
  );

  const handleOwnerUnlockAllNights = useCallback(() => {
    const nextProg: SavedProgress = {
      highestNight: 5,
      nightsCleared: 5,
      bestTimeLabel: '8:00 AM',
      fiveNightsBeaten: true,
    };
    setProgress(nextProg);
    saveProgress(nextProg);
    showNotice('All 5 nights unlocked! Free Roam & Custom Night ready.', 2400);
  }, [showNotice]);

  const handleOwnerSkipToSixAm = useCallback(() => {
    audioEngine.stopAmbience();
    audioEngine.stopWindUpLoop();
    setCamerasOpen(false);
    setVentsOpen(false);
    setPowerOpen(false);
    setMaskOn(false);
    setHiding(false);
    setFoxyGrateActive(false);
    setFlashlightOn(false);
    if (stateRef.current.screen === 'FREE_ROAM') {
      setFreedomStats((prev) => ({
        ...prev,
        cash: prev.cash + 50,
        energy: Math.max(15, prev.energy - 20),
      }));
    }
    setScreen('NIGHT_COMPLETE');
  }, []);

  const handleOwnerRepelAll = useCallback(() => {
    setDeskMinis(0);
    setFoxyGrateActive(false);
    setAnimatronics((prev) =>
      prev.map((bot) => ({
        ...bot,
        location: bot.path[0],
        pathIndex: 0,
        stunTimer: 0,
        flashAnimTimer: 0,
        attackTimer: 0,
        maskLeaveTimer: 0,
        leaveAfterStun: false,
        passingBy: false,
        passProgress: 0,
        moveCooldown: 14,
      }))
    );
    showNotice('All animatronics repelled to start positions.', 2000);
  }, [showNotice]);

  // Flashlight pulse (stuns door bots, repels Foxy/Chica, and clears tiny Nightmare Bonnie desk minis!)
  const pulseFlashlight = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING') return;
    if (s.camerasOpen || s.ventsOpen || s.powerOpen) return;
    markPlayerAction();

    // Foxy under-desk grate ambush defense
    if (s.foxyGrateActive) {
      audioEngine.playFlashStun();
      setFoxyBurstPulse(true);
      window.setTimeout(() => setFoxyBurstPulse(false), 120);
      setFoxyFlashHits((prev) => {
        const next = prev + 1;
        if (next >= FOXY_FLASHES_NEEDED) {
          setFoxyGrateActive(false);
          setFoxyGrateTimer(FOXY_GRATE_TIME_SECONDS);
          setHiding(false);
          audioEngine.playLocker();
          setAnimatronics((list) =>
            list.map((a) =>
              a.id === 'foxy'
                ? { ...a, location: 'GONE_NIGHT', attackTimer: 0, stunTimer: 0, flashAnimTimer: 0, leaveAfterStun: false }
                : a
            )
          );
          showNotice('Foxy retreated until next night.', 3200);
          return 0;
        }
        return next;
      });
      return;
    }

    if (s.maskOn || s.hiding) {
      showNotice(s.maskOn ? 'Remove mask to use flashlight' : 'Exit desk to shine hallway', 1400);
      return;
    }
    if (s.lightFailed) {
      showNotice('Light failure! Turn behind you → Power → > → Reboot', 2200);
      return;
    }
    if (!s.modifiers.infinitePower && s.battery <= 0.4) {
      showNotice('Power depleted', 1400);
      return;
    }

    audioEngine.playClick(760, 0.04, 0.09);
    setFlashlightOn(true);
    if (!s.modifiers.infinitePower) {
      setBattery((b) => Math.max(0, b - (s.shopGear.flashlightCapacitor ? 0.65 : 1.1)));
    }

    // Trigger occasional Light Failure after heavy flashlight usage (12 flashes, or 24 with Capacitor)
    const maxFlashesBeforeFail = s.shopGear.flashlightCapacitor ? 24 : 12;
    setLightUseCount((c) => {
      const next = c + 1;
      if (next >= maxFlashesBeforeFail) {
        setLightFailed(true);
        setFlashlightOn(false);
        showNotice('Light failure! Turn right → Power → > to reboot', 2600);
        return 0;
      }
      return next;
    });

    // Clear tiny Nightmare Bonnie desk minis on each flash!
    if (s.deskMinis > 0 && s.view === 'FRONT') {
      setDeskMinis((m) => {
        const next = Math.max(0, m - 1);
        showNotice(next === 0 ? 'Desk cleared!' : `Mini cleared (${next}/4 left)`, 1100);
        return next;
      });
      setMiniSpawnTimer(6.5);
    }

    const targetDoor = s.view === 'FRONT' ? 'OFFICE_FRONT' : 'OFFICE_RIGHT';

    let stunnedNow = 0;
    setAnimatronics((prev) =>
      prev.map((bot) => {
        if (bot.location !== targetDoor) return bot;

        // Hiding-only characters (Nightmare Freddy, Nightmare Bonnie, Spring Bonnie) are NOT stopped by flashlight!
        if (bot.hidingOnly) {
          showNotice(`${bot.name} ignores the light — hide under the desk!`, 1800);
          return { ...bot, flashAnimTimer: 0.4 };
        }

        // Flashing any stun-able or flash-repel animatronic holds them 10 seconds longer, THEN they leave!
        if (bot.stunTimer <= 0.2 || !bot.leaveAfterStun) {
          stunnedNow++;
          audioEngine.playFlashStun();
          showNotice(`${bot.name} stunned — stays 10s then leaves`, 2200);
        }
        return {
          ...bot,
          stunTimer: FLASH_LEAVE_DELAY_SECONDS,
          flashAnimTimer: 1.5,
          attackTimer: 0,
          leaveAfterStun: true,
        };
      })
    );
    if (stunnedNow > 0) recordMillenniumStat('botsFlashed', stunnedNow);
  }, [markPlayerAction, showNotice]);

  const releaseFlashlight = useCallback(() => {
    setFlashlightOn(false);
  }, []);

  const toggleMask = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING' || s.foxyGrateActive) return;
    markPlayerAction();
    if (s.hiding) {
      showNotice('Exit hiding spot first', 1300);
      return;
    }
    if (s.camerasOpen) setCamerasOpen(false);
    if (s.ventsOpen) setVentsOpen(false);
    setFlashlightOn(false);
    setMaskOn((prev) => {
      const next = !prev;
      audioEngine.playMaskToggle(next);
      return next;
    });
  }, [markPlayerAction, showNotice]);

  const toggleHiding = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING') return;
    markPlayerAction();
    if (s.foxyGrateActive) {
      showNotice('Foxy has the grate — spam Flash!', 1400);
      return;
    }
    if (!s.hiding && officeRehideRef.current > 0.05) {
      showNotice(`Desk latch cooling (${officeRehideRef.current.toFixed(1)}s)`, 1200);
      return;
    }
    if (s.maskOn) setMaskOn(false);
    if (s.camerasOpen) setCamerasOpen(false);
    if (s.ventsOpen) setVentsOpen(false);
    setFlashlightOn(false);
    audioEngine.playLocker();
    setOfficeHoldBreath(false);
    officeHoldRef.current = false;
    setHiding((prev) => {
      const entering = !prev;
      if (entering) {
        recordMillenniumStat('lockersHidden', 1);
        const foxy = s.animatronics.find((a) => a.id === 'foxy');
        const foxySaw =
          foxy &&
          foxy.stunTimer <= 0 &&
          foxy.location !== 'GONE_NIGHT' &&
          (foxy.location === 'OFFICE_FRONT' ||
            foxy.location === 'OFFICE_RIGHT' ||
            foxy.location === 'CAM_2B');
        if (foxySaw) {
          audioEngine.playLockerBang();
          setOfficeSawHideMsg('Foxy saw you hide! He is coming straight for the grate!');
          showNotice('Foxy saw you hide — get ready to FLASH!', 2600);
          setFoxyGrateActive(true);
          setFoxyGrateTimer(
            Math.max(4.0, FOXY_GRATE_TIME_SECONDS - (s.modifiers.aggressiveFoxy ? 2.2 : 1.2))
          );
          setFoxyFlashHits(0);
        } else {
          setOfficeSawHideMsg(null);
        }
      } else {
        setOfficeSawHideMsg(null);
        officeRehideRef.current = 1.8;
        setOfficeRehideCooldown(1.8);
      }
      return entering;
    });
  }, [markPlayerAction, showNotice]);

  const toggleCameras = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING' || s.foxyGrateActive) return;
    markPlayerAction();
    if (s.hiding) {
      showNotice('Exit desk to view cameras', 1300);
      return;
    }
    if (s.maskOn) setMaskOn(false);
    if (s.ventsOpen) setVentsOpen(false);
    setFlashlightOn(false);
    setCamerasOpen((prev) => {
      audioEngine.playCameraStatic();
      return !prev;
    });
  }, [markPlayerAction, showNotice]);

  const toggleVents = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING' || s.foxyGrateActive) return;
    markPlayerAction();
    if (s.hiding) {
      showNotice('Exit desk to check vent cameras', 1300);
      return;
    }
    if (s.maskOn) setMaskOn(false);
    if (s.camerasOpen) setCamerasOpen(false);
    setFlashlightOn(false);
    setVentsOpen((prev) => {
      audioEngine.playCameraStatic();
      return !prev;
    });
  }, [markPlayerAction, showNotice]);

  const handleToggleVentDoor = useCallback((door: VentDoorId) => {
    const s = stateRef.current;
    markPlayerAction();
    if (!s.modifiers.infinitePower && s.battery <= 0.5 && !s.ventDoorsClosed[door]) {
      showNotice('Not enough power to close vent door', 1400);
      return;
    }
    setVentDoorsClosed((prev) => {
      const next = !prev[door];
      audioEngine.playVentDoor(next);
      return { ...prev, [door]: next };
    });
  }, [markPlayerAction, showNotice]);

  const handleZapVent = useCallback(() => {
    const s = stateRef.current;
    markPlayerAction();
    if (!s.modifiers.infinitePower && s.battery <= 1) {
      showNotice('Not enough power to zap vent', 1400);
      return;
    }
    audioEngine.playVentZap();
    if (!s.modifiers.infinitePower) setBattery((b) => Math.max(0, b - 3.2));
    setZapActive(true);
    if (zapTimeoutRef.current) window.clearTimeout(zapTimeoutRef.current);
    zapTimeoutRef.current = window.setTimeout(() => setZapActive(false), 320);

    let zappedAny = false;
    setAnimatronics((prev) =>
      prev.map((bot) => {
        if (bot.location !== activeVent) return bot;
        zappedAny = true;
        showNotice(`${bot.name} zapped back!`, 1800);
        return {
          ...bot,
          location: 'VENT_CENTER',
          pathIndex: 0,
          stunTimer: 8,
          flashAnimTimer: 1.0,
          attackTimer: 0,
          moveCooldown: Math.max(9, 17 - bot.aiLevel * 0.4),
        };
      })
    );
    if (!zappedAny) {
      showNotice('Vent zapped — duct clear', 1200);
    }
  }, [activeVent, markPlayerAction, showNotice]);

  const togglePowerPanel = useCallback(() => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING' || s.foxyGrateActive || s.view !== 'RIGHT') return;
    markPlayerAction();
    if (s.maskOn) setMaskOn(false);
    setFlashlightOn(false);
    setPowerOpen((prev) => {
      const next = !prev;
      if (!next) {
        setGeneratingPower(false);
        setRebootingLight(false);
        audioEngine.stopWindUpLoop();
      } else {
        setPowerPage(s.modifiers.infinitePower ? 'reboot' : 'power');
        audioEngine.playCameraStatic();
      }
      return next;
    });
  }, [markPlayerAction]);

  const handleToggleGeneratePower = useCallback(() => {
    markPlayerAction();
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
  }, [markPlayerAction]);

  const handleStartRebootLight = useCallback(() => {
    const s = stateRef.current;
    markPlayerAction();
    if (s.rebootingLight) return;
    setGeneratingPower(false);
    setRebootProgress(0);
    setRebootingLight(true);
    audioEngine.startWindUpLoop();
  }, [markPlayerAction]);

  const turnView = useCallback((next: OfficeView) => {
    const s = stateRef.current;
    if (s.screen !== 'PLAYING' || s.hiding || s.camerasOpen || s.ventsOpen || s.powerOpen || s.foxyGrateActive) return;
    markPlayerAction();
    if (s.view !== next) {
      audioEngine.playClick(300, 0.05, 0.06);
      setView(next);
      setFlashlightOn(false);
      if (next === 'FRONT') {
        setPowerOpen(false);
        setGeneratingPower(false);
        setRebootingLight(false);
        audioEngine.stopWindUpLoop();
      }
    }
  }, [markPlayerAction]);

  const handleSelectCam = useCallback((cam: CameraDef['id']) => {
    markPlayerAction();
    audioEngine.playCameraStatic();
    setActiveCam(cam);
  }, [markPlayerAction]);

  const handleFlashCam = useCallback(() => {
    const s = stateRef.current;
    markPlayerAction();
    if (!s.modifiers.infinitePower && s.battery <= 1) return;
    audioEngine.playFlashStun();
    if (!s.modifiers.infinitePower) setBattery((b) => Math.max(0, b - 2.4));
    setCamFlashActive(true);
    if (camFlashTimeoutRef.current) window.clearTimeout(camFlashTimeoutRef.current);
    camFlashTimeoutRef.current = window.setTimeout(() => setCamFlashActive(false), 650);

    let camFlashed = 0;
    setAnimatronics((prev) =>
      prev.map((bot) => {
        if (bot.location !== activeCam) return bot;
        camFlashed++;
        if (bot.id === 'foxy') {
          showNotice('Foxy spotted & stalled!', 1600);
          return { ...bot, stunTimer: Math.max(bot.stunTimer, STUN_DURATION_SECONDS), flashAnimTimer: 1 };
        }
        return { ...bot, stunTimer: Math.max(bot.stunTimer, 6), flashAnimTimer: 0.9 };
      })
    );
    if (camFlashed > 0) recordMillenniumStat('botsFlashed', camFlashed);
  }, [activeCam, markPlayerAction, showNotice]);

  // Keyboard bindings
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'arrowleft') {
        turnView('FRONT');
      } else if (key === 'd' || key === 'arrowright') {
        turnView('RIGHT');
      } else if (key === 'f' || e.code === 'Space') {
        e.preventDefault();
        pulseFlashlight();
      } else if (key === 'm' || key === 'shift') {
        toggleMask();
      } else if (key === 'b' && stateRef.current.hiding) {
        officeHoldRef.current = true;
        setOfficeHoldBreath(true);
      } else if (key === 'h' || key === 'e' || key === 's' || key === 'arrowdown') {
        toggleHiding();
      } else if (key === 'c' || key === 'tab') {
        e.preventDefault();
        toggleCameras();
      } else if (key === 'v') {
        toggleVents();
      } else if (key === 'p') {
        if (overlayModal !== 'none') return;
        setPaused((prev) => {
          if (prev) markPlayerAction();
          return !prev;
        });
      } else if (key === 'escape') {
        if (overlayModal !== 'none') {
          setOverlayModal('none');
          return;
        }
        if (stateRef.current.camerasOpen) toggleCameras();
        else if (stateRef.current.ventsOpen) toggleVents();
        else {
          setPaused((prev) => {
            if (prev) markPlayerAction();
            return !prev;
          });
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'f' || e.code === 'Space') releaseFlashlight();
      if (key === 'b') {
        officeHoldRef.current = false;
        setOfficeHoldBreath(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [markPlayerAction, overlayModal, pulseFlashlight, releaseFlashlight, screen, toggleCameras, toggleHiding, toggleMask, toggleVents, turnView]);

  // Main simulation loop
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    lastFrameRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      const dt = Math.min(0.1, Math.max(0, rawDt));

      const s = stateRef.current;

      // Pause simulation while Owner Panel or Pause Menu is open
      if (s.ownerOpen || s.paused) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Advance night clock (gradually accelerates if Faster Nights is enabled!)
      const progressRatio = Math.min(1, s.elapsedSeconds / NIGHT_DURATION_SECONDS);
      const clockMult = s.modifiers.fasterNights ? 1 + progressRatio * 1.4 : 1;
      const nextElapsed = s.elapsedSeconds + dt * clockMult;
      if (nextElapsed >= NIGHT_DURATION_SECONDS) {
        audioEngine.stopAmbience();
        setElapsedSeconds(NIGHT_DURATION_SECONDS);
        setCamerasOpen(false);
        setVentsOpen(false);
        setMaskOn(false);
        setHiding(false);
        setFoxyGrateActive(false);
        setFlashlightOn(false);
        if (!s.isCustomNight) {
          const nextCleared = Math.max(progress.nightsCleared, s.night);
          const beatenAll5 = Boolean(progress.fiveNightsBeaten) || nextCleared >= 5;
          const nextProg: SavedProgress = {
            highestNight: Math.min(5, Math.max(progress.highestNight, s.night + 1)),
            nightsCleared: nextCleared,
            bestTimeLabel: '8:00 AM',
            fiveNightsBeaten: beatenAll5,
          };
          setProgress(nextProg);
          saveProgress(nextProg);
        }
        setScreen('NIGHT_COMPLETE');
        return;
      }
      setElapsedSeconds(nextElapsed);

      // POWER DRAIN ONLY — NEVER recharges when unused! (Locked at 100% if Infinite Power is ON)
      if (s.modifiers.infinitePower) {
        if (s.battery < 100) setBattery(100);
      } else {
        const closedVentCount = (s.ventDoorsClosed.west ? 1 : 0) + (s.ventDoorsClosed.east ? 1 : 0);
        const flashMult = s.shopGear.flashlightCapacitor ? 0.72 : 1.0;
        const cryoMult = s.shopGear.ventCooler ? 0.68 : 1.0;
        let drainRate = 0;
        if (s.flashlightOn) drainRate += 4.2 * flashMult;
        if (s.camerasOpen) drainRate += 0.65 * cryoMult;
        if (s.ventsOpen) drainRate += 0.65 * cryoMult;
        if (closedVentCount > 0) drainRate += closedVentCount * 1.15 * cryoMult;

        if (drainRate > 0) {
          const blackoutMult = s.modifiers.blackoutShift ? 1.45 : 1.0;
          setBattery((b) => {
            const nb = Math.max(0, b - dt * drainRate * blackoutMult);
            if (nb <= 0.1) {
              setFlashlightOn(false);
              setVentDoorsClosed({ west: false, east: false });
            }
            return nb;
          });
        }
      }

      // 15-SECOND INACTIVITY JUMPSCARE: If player does nothing for 15s and ANY animatronic is in the office, THAT animatronic jumpscares!
      if (!s.freezeAi) {
        const idleSeconds = (now - lastActionRef.current) / 1000;
        if (idleSeconds >= OFFICE_INACTIVITY_JUMPSCARE_SECONDS) {
          const officeIntruder = s.animatronics.find(
            (a) =>
              (a.location === 'OFFICE_FRONT' || a.location === 'OFFICE_RIGHT') &&
              !a.passingBy
          );
          if (officeIntruder) {
            showNotice(`${officeIntruder.name} caught you idle!`, 1800);
            triggerJumpscare(officeIntruder.id);
            return;
          }
        }
      }

      // Active Power Generation on Red Tablet (disabled when Infinite Power removes generator)
      if (!s.modifiers.infinitePower && s.generatingPower && s.powerOpen && s.powerPage === 'power') {
        setBattery((b) => {
          const genRate = s.shopGear.goldenWrench ? 19.0 : 9.5;
          const nb = Math.min(100, b + dt * genRate);
          if (nb >= 100) {
            setGeneratingPower(false);
            audioEngine.stopWindUpLoop();
            showNotice('Power fully charged (100%)', 1600);
          }
          return nb;
        });
      }

      // Active Flashlight Reboot on Red Tablet (loops wind-up audio until complete, then stops)
      if (s.rebootingLight && s.powerOpen) {
        setRebootProgress((p) => {
          const rebootRate = s.shopGear.goldenWrench ? 52 : 26;
          const np = Math.min(100, p + dt * rebootRate); // ~3.8s reboot (2x faster with Golden Wrench)
          if (np >= 100) {
            setRebootingLight(false);
            setLightFailed(false);
            setLightUseCount(0);
            audioEngine.stopWindUpLoop();
            showNotice('Flashlight rebooted!', 1800);
            return 0;
          }
          return np;
        });
      }

      // Vent door overload pressure (only breaches if a vent animatronic is active; otherwise auto-releases safely)
      let ventOverloadKiller: AnimatronicId | null = null;
      const activeVentBot = s.animatronics.find((a) => a.routeType === 'vent' && a.location !== 'GONE_NIGHT');
      const nextDoorTimes = { ...s.ventDoorClosedTime };
      const releasedDoors: VentDoorId[] = [];
      const ventOverloadLimit = s.shopGear.ventCooler ? 22 : VENT_DOOR_OVERLOAD_SECONDS;
      (['west', 'east'] as VentDoorId[]).forEach((door) => {
        if (s.ventDoorsClosed[door]) {
          nextDoorTimes[door] += dt;
          if (nextDoorTimes[door] >= ventOverloadLimit) {
            if (activeVentBot) {
              ventOverloadKiller = activeVentBot.id;
            } else {
              releasedDoors.push(door);
              nextDoorTimes[door] = 0;
            }
          }
        } else {
          nextDoorTimes[door] = Math.max(0, nextDoorTimes[door] - dt * 1.5);
        }
      });
      setVentDoorClosedTime(nextDoorTimes);
      if (releasedDoors.length > 0) {
        audioEngine.playVentDoor(false);
        setVentDoorsClosed((prev) => {
          const next = { ...prev };
          releasedDoors.forEach((d) => { next[d] = false; });
          return next;
        });
        showNotice('Vent pressure released — door opened', 1600);
      }
      if (ventOverloadKiller) {
        showNotice('Vent door held closed too long!', 2000);
        triggerJumpscare(ventOverloadKiller);
        return;
      }

      // Nightmare Bonnie 4 tiny desk minis mechanic
      const nBonnieActive = s.animatronics.some((a) => a.id === 'n_bonnie' && a.location !== 'GONE_NIGHT');
      if (nBonnieActive && !s.hiding) {
        let mTimer = s.miniSpawnTimer - dt;
        if (mTimer <= 0) {
          const nextMinis = s.deskMinis + 1;
          setDeskMinis(nextMinis);
          audioEngine.playClick(240 + nextMinis * 60, 0.06, 0.08);
          if (nextMinis >= 4) {
            triggerJumpscare('n_bonnie');
            return;
          }
          showNotice(`Tiny Nightmare Bonnie on desk (${nextMinis}/4) — Flash!`, 1800);
          mTimer = 7.5;
        }
        setMiniSpawnTimer(mTimer);
      }

      // Re-hide cooldown & Motion alert decay
      if (officeRehideRef.current > 0) {
        officeRehideRef.current = Math.max(0, officeRehideRef.current - dt);
        setOfficeRehideCooldown(officeRehideRef.current);
      }
      if (officeMotionTimerRef.current > 0) {
        officeMotionTimerRef.current = Math.max(0, officeMotionTimerRef.current - dt);
        if (officeMotionTimerRef.current === 0) setOfficeMotionAlert(null);
      }

      // Night Office Hold-Your-Breath & proximity heartbeat while hiding
      let breathGaspedThisFrame = false;
      if (s.hiding) {
        if (officeHoldRef.current) {
          const stealthPerk = millenniumSt.activeStealthPerkUntil > Date.now();
          officeBreathRef.current = Math.max(0, officeBreathRef.current - dt * (stealthPerk ? 11 : 18));
          setOfficeBreathLevel(officeBreathRef.current);
          officeBreathStatRef.current += dt;
          if (officeBreathStatRef.current >= 1) {
            const whole = Math.floor(officeBreathStatRef.current);
            officeBreathStatRef.current -= whole;
            recordMillenniumStat('breathSeconds', whole);
          }
          if (officeBreathRef.current <= 0.5) {
            officeHoldRef.current = false;
            setOfficeHoldBreath(false);
            breathGaspedThisFrame = true;
            audioEngine.playBreathGasp();
            setOfficeSawHideMsg('YOU GASPED LOUDLY! Office bots heard you!');
            showNotice('You gasped loudly! An animatronic heard you!', 2200);
          }
        } else if (officeBreathRef.current < 100) {
          officeBreathRef.current = Math.min(100, officeBreathRef.current + dt * 24);
          setOfficeBreathLevel(officeBreathRef.current);
        }

        const dangerBot = s.animatronics.some(
          (a) =>
            a.location === 'OFFICE_FRONT' ||
            a.location === 'OFFICE_RIGHT' ||
            a.passingBy
        );
        if (dangerBot || s.foxyGrateActive) {
          officeHeartbeatRef.current += dt;
          const beatEvery = s.foxyGrateActive ? 0.56 : 0.92;
          if (officeHeartbeatRef.current >= beatEvery) {
            officeHeartbeatRef.current = 0;
            audioEngine.playHeartbeat(s.foxyGrateActive ? 0.95 : 0.55);
          }
        }
      } else if (officeBreathRef.current < 100) {
        officeBreathRef.current = 100;
        setOfficeBreathLevel(100);
      }

      // Foxy under-desk grate ambush countdown
      if (s.foxyGrateActive) {
        setFoxyGrateTimer((t) => {
          const nt = t - dt;
          if (nt <= 0) {
            triggerJumpscare('foxy');
            return 0;
          }
          return nt;
        });
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // Update animatronic AI (skipped if Freeze AI is toggled in Owner Panel)
      if (s.freezeAi) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      let lethalAttacker: AnimatronicId | null = null;
      let startFoxyGrate = false;

      const aiRateMult = s.modifiers.overclockedAi ? 1.25 : 1.0;

      setAnimatronics((prev) =>
        prev.map((bot) => {
          if (bot.location === 'GONE_NIGHT') return bot;

          let stunTimer = Math.max(0, bot.stunTimer - dt);
          let flashAnimTimer = Math.max(0, bot.flashAnimTimer - dt);
          let attackTimer = bot.attackTimer;
          let maskLeaveTimer = bot.maskLeaveTimer;
          let moveCooldown = bot.moveCooldown;
          let pathIndex = bot.pathIndex;
          let location: LocationId = bot.location;
          let passingBy = bot.passingBy;
          let passProgress = bot.passProgress;

          if (passingBy) {
            passProgress += dt * (officeHoldRef.current ? 0.36 : 0.44);
            if (passProgress >= 1) {
              return {
                ...bot,
                passingBy: false,
                passProgress: 0,
                location: bot.path[0],
                pathIndex: 0,
                attackTimer: 0,
                maskLeaveTimer: 0,
                moveCooldown: Math.max(9, 17 - bot.aiLevel * 0.35) + Math.random() * 4,
              };
            }
            return { ...bot, passProgress, stunTimer, flashAnimTimer };
          }

          if (stunTimer > 0) {
            return { ...bot, stunTimer, flashAnimTimer };
          }

          // After staying 10s longer stunned by the flashlight, automatically retreat/leave!
          if (bot.leaveAfterStun) {
            audioEngine.playFootstep();
            showNotice(`${bot.name} left the doorway.`, 1800);
            return {
              ...bot,
              location: bot.path[0],
              pathIndex: 0,
              attackTimer: 0,
              stunTimer: 0,
              maskLeaveTimer: 0,
              flashAnimTimer: 0,
              leaveAfterStun: false,
              moveCooldown: Math.max(9, 17 - bot.aiLevel * 0.35) + Math.random() * 4,
            };
          }

          const atOffice = location === 'OFFICE_FRONT' || location === 'OFFICE_RIGHT';

          if (atOffice) {
            // Classic Foxy special grate ambush
            if (bot.id === 'foxy') {
              if (s.hiding) {
                startFoxyGrate = true;
                return { ...bot, stunTimer, flashAnimTimer, attackTimer: 0 };
              }
              attackTimer += dt * (s.modifiers.aggressiveFoxy ? 1.3 : 1.0) * aiRateMult;
              const foxyLimit = s.night >= 4 ? 6.0 : 8.5;
              if (attackTimer >= foxyLimit) lethalAttacker = 'foxy';
              return { ...bot, stunTimer, flashAnimTimer, attackTimer };
            }

            // Nightmare Cupcake special: hiding stops him ONLY in vents/before entering office!
            if (bot.id === 'cupcake') {
              attackTimer += dt * aiRateMult;
              if (attackTimer >= 6.5) lethalAttacker = 'cupcake';
              return { ...bot, stunTimer, flashAnimTimer, attackTimer };
            }

            // Hiding stops this animatronic — UNLESS you just gasped loudly at 0% breath!
            if (s.hiding && bot.hidingStops && !breathGaspedThisFrame) {
              return {
                ...bot,
                passingBy: true,
                passProgress: 0,
                attackTimer: 0,
                maskLeaveTimer: 0,
              };
            }

            // Mask fools this animatronic — EXCEPT under AR Mask mode, some animatronics see through it!
            const arMaskBypasses =
              s.modifiers.arMask &&
              (bot.id === 'bonnie' ||
                bot.id === 'w_foxy_alt' ||
                bot.id === 'w_golden_freddy' ||
                bot.id === 'chica');
            if (s.maskOn && bot.usesMaskToLeave && !arMaskBypasses) {
              maskLeaveTimer += dt;
              if (maskLeaveTimer >= 2.2) {
                audioEngine.playFootstep();
                showNotice(`${bot.name} fooled by the mask & left.`, 1900);
                return {
                  ...bot,
                  location: bot.path[0],
                  pathIndex: 0,
                  attackTimer: 0,
                  maskLeaveTimer: 0,
                  moveCooldown: Math.max(8, 16 - bot.aiLevel * 0.35) + Math.random() * 4,
                };
              }
              return { ...bot, maskLeaveTimer, stunTimer, flashAnimTimer };
            }

            // Vulnerable in office -> countdown to jumpscare!
            attackTimer += dt * aiRateMult + (breathGaspedThisFrame ? 2.8 : 0);
            const limit = bot.flashOnly ? 6.5 : Math.max(4.5, 9.2 - s.night * 0.65);
            if (attackTimer >= limit) lethalAttacker = bot.id;
            return { ...bot, stunTimer, flashAnimTimer, attackTimer, maskLeaveTimer: 0 };
          }

          // Not yet at office -> advance along door or vent path
          const foxyBoost = bot.id === 'foxy' && s.modifiers.aggressiveFoxy ? 1.45 : 1.0;
          moveCooldown -= dt * aiRateMult * foxyBoost + (breathGaspedThisFrame ? 3.5 : 0);
          if (moveCooldown <= 0) {
            const moveChance = Math.min(0.92, 0.32 + bot.aiLevel * 0.032 + (s.modifiers.aggressiveFoxy && bot.id === 'foxy' ? 0.2 : 0));
            if (Math.random() < moveChance && pathIndex < bot.path.length - 1) {
              const nextLoc = bot.path[pathIndex + 1];

              // Cupcake: hiding stops him while still in the vent!
              if (bot.id === 'cupcake' && nextLoc === 'OFFICE_FRONT' && s.hiding) {
                showNotice('You hid in time — Cupcake turned back!', 1800);
                return {
                  ...bot,
                  location: 'VENT_CENTER',
                  pathIndex: 0,
                  moveCooldown: 10 + Math.random() * 4,
                };
              }

              // Vent door blocking check!
              if (bot.routeType === 'vent') {
                const blockedWest = location === 'VENT_WEST' && s.ventDoorsClosed.west;
                const blockedEast = location === 'VENT_EAST' && s.ventDoorsClosed.east;
                if (blockedWest || blockedEast) {
                  audioEngine.playVentDoor(true);
                  return {
                    ...bot,
                    location: 'VENT_CENTER',
                    pathIndex: 0,
                    moveCooldown: 9 + Math.random() * 4,
                  };
                }
              }

              pathIndex += 1;
              location = nextLoc;
              if (location === 'OFFICE_FRONT' || location === 'OFFICE_RIGHT') {
                audioEngine.playFootstep();
                if (bot.id === 'foxy' && s.hiding) startFoxyGrate = true;
              } else if (
                location === 'CAM_2A' ||
                location === 'CAM_2B' ||
                location === 'VENT_WEST' ||
                location === 'VENT_EAST'
              ) {
                setOfficeMotionAlert(`CAM MOTION: ${bot.name} entered ${location.replace('_', ' ')}`);
                officeMotionTimerRef.current = 3.5;
                audioEngine.playCameraMotionBeep();
              }
            }
            moveCooldown =
              Math.max(4.5, 13 - bot.aiLevel * 0.28) + Math.random() * 4;
          }

          return {
            ...bot,
            location,
            pathIndex,
            moveCooldown,
            stunTimer,
            flashAnimTimer,
            attackTimer: 0,
            maskLeaveTimer: 0,
          };
        })
      );

      if (startFoxyGrate) {
        audioEngine.playGrateScrape();
        setFoxyGrateActive(true);
        setFoxyGrateTimer(FOXY_GRATE_TIME_SECONDS);
        setFoxyFlashHits(0);
        showNotice('Foxy broke the grate! Spam FLASH within 10s!', 3400);
      } else if (lethalAttacker) {
        triggerJumpscare(lethalAttacker);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [progress.fiveNightsBeaten, progress.highestNight, progress.nightsCleared, screen, showNotice, triggerJumpscare]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (screen !== 'PLAYING' || hiding || camerasOpen || ventsOpen) return;
    const isPortraitCss = window.innerHeight > window.innerWidth;
    const xPos = isPortraitCss ? e.clientY : e.clientX;
    const landscapeWidth = isPortraitCss ? window.innerHeight : window.innerWidth;
    const pct = (xPos / Math.max(1, landscapeWidth) - 0.5) * 2;
    setPanX(pct * -18);
  };

  const renderOwnerPanel = () => (
    <OwnerPanel
      open={ownerOpen}
      user={user}
      onClose={() => {
        setOwnerOpen(false);
        markPlayerAction();
      }}
      unlocked={ownerUnlocked && isOwnerAccount(user)}
      onUnlock={handleUnlockOwner}
      modifiers={modifiers}
      onChangeModifiers={(next) => {
        setModifiers(next);
        if (next.infinitePower) {
          setBattery(100);
          setGeneratingPower(false);
          setPowerPage('reboot');
          audioEngine.stopWindUpLoop();
        }
      }}
      freezeAi={freezeAi}
      onToggleFreezeAi={() => setFreezeAi((v) => !v)}
      inGame={screen === 'PLAYING'}
      onOpenCustomNight={() => {
        handleOwnerUnlockAllNights();
        if (screen === 'PLAYING' || screen === 'FREE_ROAM' || screen === 'FREEDOM') {
          setOwnerOpen(false);
          setPaused(true);
          setOverlayModal('extras');
        } else {
          setOwnerOpen(false);
          setOpenExtrasNonce((n) => n + 1);
        }
      }}
      onStartFreeRoam={startFreeRoam}
      onUnlockAllNights={handleOwnerUnlockAllNights}
      onSkipToSixAm={handleOwnerSkipToSixAm}
      onRefillPower={() => {
        setBattery(100);
        showNotice('Power refilled to 100%', 1600);
      }}
      onFixLight={() => {
        setLightFailed(false);
        setLightUseCount(0);
        setRebootingLight(false);
        setRebootProgress(0);
        audioEngine.stopWindUpLoop();
        showNotice('Flashlight repaired!', 1600);
      }}
      onForceLightFail={() => {
        setLightFailed(true);
        setFlashlightOn(false);
        showNotice('Light failure triggered!', 1800);
      }}
      onRepelAll={handleOwnerRepelAll}
      onTestJumpscare={(bid) => triggerJumpscare(bid, { isTest: true })}
    />
  );

  const renderPauseMenu = () => (
    <>
      <PauseMenu
        open={paused && overlayModal === 'none'}
        onResume={() => {
          setOverlayModal('none');
          setPaused(false);
          markPlayerAction();
        }}
        onOpenOptions={() => {
          setOverlayModal('options');
        }}
        onOpenExtras={() => {
          setOverlayModal('extras');
        }}
        onOpenCodes={() => {
          setOwnerOpen(true);
        }}
        onMainMenu={() => {
          audioEngine.stopAmbience();
          audioEngine.stopWindUpLoop();
          setOverlayModal('none');
          setPaused(false);
          setIsTestJumpscare(false);
          setDiedInFreeRoam(false);
          setScreen('TITLE');
        }}
      />
      <OptionsExtrasModals
        modal={overlayModal}
        onClose={() => setOverlayModal('none')}
        progress={progress}
        options={options}
        modifiers={modifiers}
        onUpdateOptions={handleUpdateOptions}
        onChangeModifiers={(next) => {
          setModifiers(next);
          if (next.infinitePower) {
            setBattery(100);
            setGeneratingPower(false);
            setPowerPage('reboot');
            audioEngine.stopWindUpLoop();
          }
        }}
        onStartCustomNight={(roster, mode) => {
          setOverlayModal('none');
          setPaused(false);
          startCustomNight(roster, mode);
        }}
        onStartFreeRoam={() => {
          setOverlayModal('none');
          setPaused(false);
          startFreeRoam();
        }}
        onOpenSkinPicker={() => {
          pendingAfterSkinRef.current = null;
          setAvatarPickerRequired(false);
          setAvatarPickerOpen(true);
        }}
        returnToActiveShift={screen === 'PLAYING' || screen === 'FREE_ROAM' || screen === 'FREEDOM' || screen === 'ONLINE_GAME'}
      />
    </>
  );

  const enterOnlineBrowserNow = useCallback(() => {
    requestLandscapeLock();
    audioEngine.unlock();
    audioEngine.stopAmbience();
    setPaused(false);
    setOverlayModal('none');
    setScreen('ONLINE_BROWSER');
  }, [requestLandscapeLock]);

  const enterOnlineBrowser = useCallback(() => {
    enterOnlineBrowserNow();
  }, [enterOnlineBrowserNow]);

  const renderAvatarSkinModal = () => (
    <AvatarSkinModal
      open={avatarPickerOpen}
      initialSkinId={options.avatarSkin || DEFAULT_AVATAR_SKIN_ID}
      requiredFirstPick={avatarPickerRequired}
      onClose={() => {
        pendingAfterSkinRef.current = null;
        setAvatarPickerRequired(false);
        setAvatarPickerOpen(false);
      }}
      onConfirm={(skinId) => {
        setOptions((prev) => ({ ...prev, avatarSkin: skinId }));
        setOnlineConfig((prev) => (prev ? { ...prev, avatarSkin: skinId } : prev));
        setReturnOnlineConfig((prev) => (prev ? { ...prev, avatarSkin: skinId } : prev));
        const nextDest = pendingAfterSkinRef.current;
        pendingAfterSkinRef.current = null;
        setAvatarPickerRequired(false);
        setAvatarPickerOpen(false);
        if (nextDest === 'freedom') {
          enterFreedomWorld();
        } else if (nextDest === 'online') {
          enterOnlineBrowserNow();
        }
      }}
    />
  );

  const renderAccountModal = () => (
    <AccountModal
      open={accountModalOpen}
      user={user}
      authReady={authReady}
      requireForOnline={accountRequiredForOnline}
      onClose={() => {
        setAccountModalOpen(false);
        setAccountRequiredForOnline(false);
      }}
      onSignedIn={() => {
        const shouldEnterOnline = accountRequiredForOnline;
        setAccountModalOpen(false);
        setAccountRequiredForOnline(false);
        if (shouldEnterOnline) {
          enterOnlineBrowser();
        }
      }}
    />
  );

  if (screen === 'TITLE') {
    return (
      <>
        <LandscapeGuard />
        <TitleScreen
          progress={progress}
          options={options}
          modifiers={modifiers}
          onChangeModifiers={setModifiers}
          onUpdateOptions={handleUpdateOptions}
          onNewGame={() => {
            setStartedFromFreedom(false);
            startNight(1);
          }}
          onContinue={() => {
            setStartedFromFreedom(false);
            startNight(Math.min(5, progress.highestNight));
          }}
          onStartCustomNight={(r, m) => {
            setStartedFromFreedom(false);
            startCustomNight(r, m);
          }}
          onStartFreeRoam={() => {
            setStartedFromFreedom(false);
            startFreeRoam();
          }}
          onStartFreedom={startFreedom}
          onOpenOnline={() => {
            if (!user) {
              setAccountRequiredForOnline(true);
              setAccountModalOpen(true);
              return;
            }
            enterOnlineBrowser();
          }}
          onOpenOwnerPanel={() => setOwnerOpen(true)}
          onOpenAccount={() => {
            setAccountRequiredForOnline(false);
            setAccountModalOpen(true);
          }}
          onOpenSkinPicker={() => {
            pendingAfterSkinRef.current = null;
            setAvatarPickerRequired(false);
            setAvatarPickerOpen(true);
          }}
          user={user}
          authReady={authReady}
          openExtrasNonce={openExtrasNonce}
          openOptionsNonce={openOptionsNonce}
        />
        {renderOwnerPanel()}
        {renderAccountModal()}
        {renderAvatarSkinModal()}
      </>
    );
  }

  if (screen === 'ONLINE_BROWSER' && user) {
    return (
      <>
        <LandscapeGuard />
        <OnlineBrowser
          user={user}
          lockedUsername={options.lockedUsername || ''}
          avatarSkin={options.avatarSkin || DEFAULT_AVATAR_SKIN_ID}
          onLockUsername={(nextName) => {
            const clean = nextName.trim().slice(0, 20);
            if (clean.length < 2 || options.lockedUsername) return;
            handleUpdateOptions({ ...options, lockedUsername: clean });
          }}
          onOpenSkinPicker={() => {
            pendingAfterSkinRef.current = null;
            setAvatarPickerRequired(false);
            setAvatarPickerOpen(true);
          }}
          onOpenSettings={() => setOverlayModal('options')}
          onBack={() => setScreen('TITLE')}
          onOpenAccount={() => {
            setAccountRequiredForOnline(false);
            setAccountModalOpen(true);
          }}
          onJoinServer={(cfg) => {
            requestLandscapeLock();
            audioEngine.unlock();
            setOnlineConfig(cfg);
            setPaused(false);
            setOverlayModal('none');
            setScreen('ONLINE_GAME');
          }}
        />
        {renderPauseMenu()}
        {renderOwnerPanel()}
        {renderAccountModal()}
        {renderAvatarSkinModal()}
      </>
    );
  }

  if (screen === 'ONLINE_GAME' && onlineConfig && user) {
    return (
      <>
        <LandscapeGuard />
        <OnlineMode
          user={user}
          joinConfig={onlineConfig}
          stats={freedomStats}
          onUpdateStats={setFreedomStats}
          shopGear={shopGear}
          onUpdateShopGear={setShopGear}
          scanlines={options.scanlines}
          lookSensitivity={options.lookSensitivity}
          lookClickButton={options.lookClickButton}
          graphicsQuality={options.graphicsQuality}
          joystickStyle={options.joystickStyle}
          paused={paused}
          onPause={() => {
            if (overlayModal !== 'none') return;
            setPaused(true);
          }}
          onWorkSolo3D={() => handleGoWorkFromOnline(onlineConfig)}
          onExit={() => {
            setOverlayModal('none');
            setPaused(false);
            setScreen('ONLINE_BROWSER');
          }}
        />
        {renderPauseMenu()}
        {renderOwnerPanel()}
        {renderAvatarSkinModal()}
      </>
    );
  }

  if (screen === 'LOADING_WORK') {
    return (
      <>
        <LandscapeGuard />
        <LoadingScreen
          mode="work"
          scanlines={options.scanlines}
          onComplete={enterFreeRoamNow}
        />
      </>
    );
  }

  if (screen === 'LOADING_FREEROAM') {
    return (
      <>
        <LandscapeGuard />
        <LoadingScreen
          mode="freeroam"
          scanlines={options.scanlines}
          onComplete={enterFreeRoamNow}
        />
      </>
    );
  }

  if (screen === 'LOADING_FREEDOM') {
    return (
      <>
        <LandscapeGuard />
        <LoadingScreen
          mode="freedom"
          scanlines={options.scanlines}
          onComplete={enterFreedomNow}
        />
      </>
    );
  }

  if (screen === 'FREEDOM') {
    return (
      <>
        <LandscapeGuard />
        <FreedomMode
          stats={freedomStats}
          onUpdateStats={setFreedomStats}
          shopGear={shopGear}
          onUpdateShopGear={setShopGear}
          scanlines={options.scanlines}
          lookSensitivity={options.lookSensitivity}
          lookClickButton={options.lookClickButton}
          graphicsQuality={options.graphicsQuality}
          joystickStyle={options.joystickStyle}
          paused={paused}
          onPause={() => {
            if (overlayModal !== 'none') return;
            setPaused(true);
          }}
          onGoWork={handleGoWorkFromFreedom}
          onExit={() => {
            setOverlayModal('none');
            setPaused(false);
            setScreen('TITLE');
          }}
        />
        {renderPauseMenu()}
        {renderOwnerPanel()}
        {renderAvatarSkinModal()}
      </>
    );
  }

  if (screen === 'FREE_ROAM') {
    return (
      <>
        <LandscapeGuard />
        <FreeRoamMode
          animatronics={animatronics}
          night={isCustomNight ? 6 : night}
          fasterNights={modifiers.fasterNights}
          infinitePower={modifiers.infinitePower}
          aggressiveFoxy={Boolean(modifiers.aggressiveFoxy)}
          blackoutShift={Boolean(modifiers.blackoutShift)}
          overclockedAi={Boolean(modifiers.overclockedAi)}
          scanlines={options.scanlines}
          freezeAi={freezeAi}
          shopGear={shopGear}
          onConsumeGear={handleConsumeShopGear}
          lookSensitivity={options.lookSensitivity}
          lookClickButton={options.lookClickButton}
          graphicsQuality={options.graphicsQuality}
          joystickStyle={options.joystickStyle}
          paused={paused}
          onPause={() => {
            if (overlayModal !== 'none') return;
            setPaused(true);
          }}
          onJumpscare={(attackerId) => triggerJumpscare(attackerId, { fromFreeRoam: true })}
          onSurvive={handleOwnerSkipToSixAm}
          onExit={() => {
            audioEngine.stopAmbience();
            setOverlayModal('none');
            setPaused(false);
            if (returnOnlineConfig && user) {
              setOnlineConfig(returnOnlineConfig);
              setReturnOnlineConfig(null);
              setScreen('ONLINE_GAME');
            } else {
              setScreen(startedFromFreedom ? 'FREEDOM' : 'TITLE');
            }
          }}
        />
        {renderPauseMenu()}
        {renderOwnerPanel()}
        {renderAvatarSkinModal()}
      </>
    );
  }

  if (screen === 'JUMPSCARE') {
    return (
      <>
        <LandscapeGuard />
        <JumpscareView
          attackerId={killer}
          onComplete={() => setScreen('GAME_OVER')}
        />
      </>
    );
  }

  if (screen === 'GAME_OVER') {
    return (
      <>
        <LandscapeGuard />
        <DeathScreen
          killer={killer}
          night={isCustomNight ? 6 : night}
          elapsedSeconds={elapsedSeconds}
          testMode={isTestJumpscare}
          rejoinServerLabel={returnOnlineConfig && user ? 'Same Server' : undefined}
          onRejoinServer={
            returnOnlineConfig && user
              ? () => {
                  audioEngine.stopAmbience();
                  setIsTestJumpscare(false);
                  setDiedInFreeRoam(false);
                  setOnlineConfig(returnOnlineConfig);
                  setReturnOnlineConfig(null);
                  setScreen('ONLINE_GAME');
                }
              : undefined
          }
          onRetry={() => {
            if (isCustomNight && customRosterRefData) {
              startCustomNight(customRosterRefData, diedInFreeRoam ? '3d' : customNightMode);
            } else if (diedInFreeRoam) {
              startFreeRoam();
            } else {
              startNight(night);
            }
          }}
          onMainMenu={() => {
            audioEngine.stopAmbience();
            setIsTestJumpscare(false);
            setDiedInFreeRoam(false);
            setReturnOnlineConfig(null);
            setScreen('TITLE');
          }}
          scanlines={options.scanlines}
        />
      </>
    );
  }

  if (screen === 'NIGHT_COMPLETE') {
    const justUnlockedFreeRoam = !isCustomNight && night === 4;
    const justUnlockedExtras = !isCustomNight && night === 5;
    return (
      <>
        <LandscapeGuard />
        <div className="relative flex h-dvh w-dvw flex-col items-center justify-center bg-black px-6 text-center text-stone-100">
          {options.scanlines && (
            <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-30" />
          )}
          <p className="mb-2 text-xs tracking-[0.28em] text-amber-400 uppercase">
            Shift Survived
          </p>
          <h1 className="font-display text-6xl font-bold tracking-wider text-stone-100 sm:text-8xl">
            8:00 AM
          </h1>
          <p className="mt-3 text-sm text-stone-400">
            {isCustomNight ? 'Custom Night Complete!' : `Night ${night} Complete`}
            {justUnlockedFreeRoam ? ' · 3D Free Roam Unlocked!' : ''}
            {justUnlockedExtras ? ' · Extra Characters Unlocked in Extras!' : ''}
          </p>
          {/* Buttons remain hidden until the victory WAV track finishes playing! */}
          {nightClearButtonsReady && (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {returnOnlineConfig && user && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlineConfig(returnOnlineConfig);
                    setReturnOnlineConfig(null);
                    setScreen('ONLINE_GAME');
                  }}
                  className="min-h-[46px] cursor-pointer border border-sky-300 bg-sky-500/25 px-7 font-display text-xl font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-500/40"
                >
                  Return to Online Server (+$50)
                </button>
              )}
              {startedFromFreedom && (
                <button
                  type="button"
                  onClick={() => {
                    setStartedFromFreedom(false);
                    setScreen('FREEDOM');
                  }}
                  className="min-h-[46px] cursor-pointer border border-sky-300 bg-sky-500/25 px-7 font-display text-xl font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-500/40"
                >
                  Back to Freedom (+$50)
                </button>
              )}
              {!isCustomNight && night < 5 && !startedFromFreedom && !returnOnlineConfig && (
                <button
                  type="button"
                  onClick={() => startNight(night + 1)}
                  className="min-h-[46px] cursor-pointer border border-amber-400 bg-amber-500/20 px-7 font-display text-xl font-bold tracking-wider text-amber-100 uppercase transition-colors hover:bg-amber-500/35"
                >
                  Start Night {night + 1}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setStartedFromFreedom(false);
                  setReturnOnlineConfig(null);
                  setScreen('TITLE');
                }}
                className="min-h-[46px] cursor-pointer border border-stone-600 bg-stone-950 px-7 font-display text-xl font-bold tracking-wider text-stone-200 uppercase transition-colors hover:border-stone-300"
              >
                Main Menu
              </button>
            </div>
          )}
        </div>
      </>
    );
  }

  const currentDoorLoc = view === 'FRONT' ? 'OFFICE_FRONT' : 'OFFICE_RIGHT';
  const doorBots = animatronics.filter((a) => a.location === currentDoorLoc && !a.passingBy);
  const passingBots = animatronics.filter((a) => a.passingBy);
  const frontCount = animatronics.filter((a) => a.location === 'OFFICE_FRONT' && !a.passingBy).length;
  const rightCount = animatronics.filter((a) => a.location === 'OFFICE_RIGHT' && !a.passingBy).length;
  const ventThreatCount = animatronics.filter(
    (a) => a.location === 'VENT_WEST' || a.location === 'VENT_CENTER' || a.location === 'VENT_EAST'
  ).length;

  return (
    <div
      className="relative h-dvh w-dvw overflow-hidden bg-black"
      onMouseMove={handleMouseMove}
    >
      <LandscapeGuard />
      {/* OFFICE WORLD */}
      <div
        className="absolute inset-0 overflow-hidden transition-transform duration-300 ease-out"
        style={{
          transform: `translateX(${hiding ? 0 : panX}px) scale(${hiding ? 1.03 : 1.06})`,
        }}
      >
        <img
          src={view === 'FRONT' ? ASSETS.officeFront : ASSETS.officeRight}
          alt={view === 'FRONT' ? 'Security office front view' : 'Security office rear doorway'}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover object-center transition-all duration-150 ${
            flashlightOn
              ? 'brightness-145 contrast-110'
              : !modifiers.infinitePower && battery <= 20
              ? 'brightness-65 contrast-115'
              : 'brightness-80'
          }`}
        />

        {flashlightOn && !hiding && !maskOn && (
          <>
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: millenniumSt.equippedLensColor
                  ? `radial-gradient(ellipse 36% 48% at 50% 42%, ${millenniumSt.equippedLensColor}55 0%, ${millenniumSt.equippedLensColor}1f 46%, rgba(0, 0, 0, 0.7) 86%)`
                  : 'radial-gradient(ellipse 36% 48% at 50% 42%, rgba(255, 248, 210, 0.44) 0%, rgba(245, 232, 180, 0.15) 46%, rgba(0, 0, 0, 0.68) 86%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 mix-blend-screen"
              style={{
                background:
                  'conic-gradient(from 165deg at 50% 108%, transparent 0deg, rgba(255, 250, 220, 0.14) 15deg, rgba(255, 250, 220, 0.05) 30deg, transparent 42deg)',
              }}
            />
          </>
        )}

        {!modifiers.infinitePower && battery <= 20 && !hiding && (
          <div
            className="emergency-vignette-pulse pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, transparent 56%, rgba(185, 28, 28, 0.28) 88%, rgba(127, 29, 29, 0.45) 100%)',
            }}
          />
        )}

        {/* Animatronics at current office doorway */}
        {!hiding &&
          doorBots.map((bot, idx) => {
            const isStunned = bot.stunTimer > 0;
            const useFlashRow = bot.flashAnimTimer > 0 || (flashlightOn && !maskOn);
            const src = getSpriteFrame(bot.id, useFlashRow ? 'flash' : 'walk', spriteTick + idx);
            const visibility =
              flashlightOn || maskOn ? 'opacity-100 brightness-125' : 'opacity-45 brightness-60';

            return (
              <div
                key={bot.id}
                onMouseDown={pulseFlashlight}
                onMouseUp={releaseFlashlight}
                className={`absolute bottom-[18%] left-1/2 flex h-[62%] -translate-x-1/2 cursor-pointer flex-col items-center justify-end transition-opacity duration-150 ${visibility} ${
                  isStunned ? 'animate-stun-jitter' : ''
                }`}
                style={{
                  marginLeft: doorBots.length > 1 ? `${(idx - 0.5) * 140}px` : 0,
                }}
              >
                <img
                  src={src}
                  alt={bot.name}
                  referrerPolicy="no-referrer"
                  className="sprite-blend max-h-full w-auto object-contain drop-shadow-[0_0_24px_rgba(0,0,0,0.95)]"
                />
                {isStunned && (
                  <span className="mt-1 bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                    Stunned {Math.ceil(bot.stunTimer)}s
                  </span>
                )}
              </div>
            );
          })}

        {/* Tiny Nightmare Bonnie desk minis (up to 4; flash to remove!) */}
        {!hiding && view === 'FRONT' && deskMinis > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[16%] z-10 flex items-end justify-center gap-4 px-8">
            {Array.from({ length: deskMinis }).map((_, idx) => (
              <img
                key={idx}
                src={getSpriteFrame('n_bonnie', flashlightOn ? 'flash' : 'walk', spriteTick + idx)}
                alt="Tiny Nightmare Bonnie"
                referrerPolicy="no-referrer"
                className="sprite-blend animate-breath h-20 w-auto object-contain sm:h-24"
              />
            ))}
          </div>
        )}

        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.68) 100%)',
          }}
        />
      </div>

      {/* UNDER-DESK HIDING SPOT */}
      {hiding && (
        <div className="absolute inset-0 z-20 overflow-hidden bg-black/55">
          {passingBots.map((bot) => (
            <div
              key={bot.id}
              className="pointer-events-none absolute bottom-[6%] z-10 h-[78%]"
              style={{ left: `${-15 + bot.passProgress * 115}%` }}
            >
              <img
                src={getSpriteFrame(bot.id, 'walk', spriteTick)}
                alt={bot.name}
                referrerPolicy="no-referrer"
                className="sprite-blend h-full w-auto object-contain brightness-90"
              />
            </div>
          ))}

          {foxyGrateActive && (
            <div
              className={`absolute inset-0 z-10 flex items-center justify-center transition-colors duration-75 ${
                foxyBurstPulse ? 'bg-amber-100/45' : 'bg-red-950/35'
              }`}
            >
              <img
                src={getSpriteFrame('foxy', foxyBurstPulse ? 'flash' : 'jump', spriteTick)}
                alt="Withered Foxy at the desk grate"
                referrerPolicy="no-referrer"
                className="animate-grate-rattle sprite-blend h-[92%] w-auto object-contain brightness-125"
              />
            </div>
          )}

          {foxyGrateActive && (
            <>
              <img
                src={ASSETS.hidingGrate}
                alt="Under-desk metal grate"
                referrerPolicy="no-referrer"
                className="animate-grate-rattle pointer-events-none relative z-20 h-full w-full object-cover opacity-95"
              />
              <div className="fixed inset-x-0 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-3 px-4">
                <div className="border border-red-500/80 bg-black/90 px-5 py-3 text-center shadow-2xl">
                  <div className="font-display text-3xl font-bold tracking-wider text-red-400 tabular-nums sm:text-4xl">
                    {Math.max(0, foxyGrateTimer).toFixed(1)}s
                  </div>
                  <div className="mt-0.5 text-xs tracking-wider text-stone-200 uppercase">
                    Foxy pried the grate · Spam Flash ({foxyFlashHits}/{FOXY_FLASHES_NEEDED})
                  </div>
                  <div className="mt-2 h-2 w-56 overflow-hidden bg-stone-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-75"
                      style={{ width: `${(foxyFlashHits / FOXY_FLASHES_NEEDED) * 100}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={pulseFlashlight}
                  className="min-h-[58px] min-w-[210px] cursor-pointer border-2 border-amber-300 bg-amber-500/30 px-8 font-display text-2xl font-bold tracking-wider text-amber-100 uppercase shadow-[0_0_30px_rgba(245,158,11,0.45)] active:scale-95"
                >
                  Flash Foxy!
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Office Stealth Grate Slats + Breath Gauge + Motion/Saw-Hide/Low-Power Alerts */}
      {!foxyGrateActive && (
        <LockerStealthHud
          isHiding={hiding}
          lockerLabel="Security Desk Grate"
          holdingBreath={officeHoldBreath}
          breathLevel={officeBreathLevel}
          rehideCooldown={officeRehideCooldown}
          spottedAlert={officeSawHideMsg}
          bangingAlert={null}
          motionAlert={officeMotionAlert}
          blackoutActive={!modifiers.infinitePower && battery <= 1}
          onHoldBreathStart={() => {
            if (officeBreathRef.current > 2) {
              officeHoldRef.current = true;
              setOfficeHoldBreath(true);
            }
          }}
          onHoldBreathEnd={() => {
            officeHoldRef.current = false;
            setOfficeHoldBreath(false);
          }}
          compactOfficeMode
        />
      )}

      {/* FREDDY MASK (with optional AR Mask visor) */}
      <MaskOverlay active={maskOn} scanlines={options.scanlines} arMask={modifiers.arMask} />

      {/* YELLOW HANDUNIT CAMERAS */}
      <CameraMonitor
        open={camerasOpen}
        activeCam={activeCam}
        onSelectCam={handleSelectCam}
        onClose={toggleCameras}
        onFlashCam={handleFlashCam}
        camFlashActive={camFlashActive}
        animatronics={animatronics}
        timeLabel={formatNightTime(elapsedSeconds)}
        night={isCustomNight ? 6 : night}
        scanlines={options.scanlines}
        battery={battery}
        infinitePower={modifiers.infinitePower}
      />

      {/* BLUE HANDUNIT VENT CAMERAS */}
      <VentMonitor
        open={ventsOpen}
        activeVent={activeVent}
        onSelectVent={(v) => {
          audioEngine.playCameraStatic();
          setActiveVent(v);
        }}
        onClose={toggleVents}
        onZapVent={handleZapVent}
        zapActive={zapActive}
        ventDoorsClosed={ventDoorsClosed}
        ventDoorClosedTime={ventDoorClosedTime}
        onToggleVentDoor={handleToggleVentDoor}
        animatronics={animatronics}
        timeLabel={formatNightTime(elapsedSeconds)}
        night={isCustomNight ? 6 : night}
        scanlines={options.scanlines}
        battery={battery}
        infinitePower={modifiers.infinitePower}
      />

      {/* RED HANDUNIT POWER & FLASHLIGHT REBOOT PANEL (rear office) */}
      <PowerMonitor
        open={powerOpen}
        page={powerPage}
        onChangePage={(p) => {
          setGeneratingPower(false);
          setRebootingLight(false);
          audioEngine.stopWindUpLoop();
          setPowerPage(p);
          audioEngine.playClick(420, 0.04, 0.07);
        }}
        onClose={togglePowerPanel}
        battery={battery}
        generatingPower={generatingPower}
        onToggleGeneratePower={handleToggleGeneratePower}
        lightFailed={lightFailed}
        rebootingLight={rebootingLight}
        rebootProgress={rebootProgress}
        onStartRebootLight={handleStartRebootLight}
        scanlines={options.scanlines}
        infinitePower={modifiers.infinitePower}
      />

      {options.scanlines && !camerasOpen && !ventsOpen && !powerOpen && (
        <div className="crt-scanlines pointer-events-none fixed inset-0 z-25 opacity-22" />
      )}

      {/* Minimal Top Corner HUD */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-45 flex items-start justify-between bg-gradient-to-b from-black/75 to-transparent text-xs"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
          paddingBottom: '0.5rem',
        }}
      >
        <div className="flex flex-col gap-0.5">
          <div className="font-display text-xl leading-none font-bold tracking-wider text-stone-100 tabular-nums sm:text-3xl">
            {formatHourHeader(elapsedSeconds)}
          </div>
          <div className="text-[10px] text-stone-400 sm:text-[11px]">
            {isCustomNight ? 'Custom Night' : `Night ${night}`} · {formatNightTime(elapsedSeconds)} · {view === 'FRONT' ? 'Front Hall' : 'Rear Door'}
            {millenniumSt.equippedTitle ? ` · ${millenniumSt.equippedTitle}` : ''}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 sm:gap-4">
          <div className="text-right text-[10px] tabular-nums sm:text-[11px]">
            <div className={battery <= 20 && !modifiers.infinitePower ? 'font-bold text-red-400' : 'text-stone-300'}>
              Power {modifiers.infinitePower ? '∞' : `${Math.round(battery)}%`}
            </div>
            {(frontCount > 0 || rightCount > 0 || ventThreatCount > 0 || deskMinis > 0) && (
              <div className="text-amber-400">
                {frontCount > 0 ? 'Front ' : ''}
                {rightCount > 0 ? 'Rear ' : ''}
                {ventThreatCount > 0 ? 'Vents ' : ''}
                {deskMinis > 0 ? `Desk ${deskMinis}/4` : ''}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOwnerOpen(true)}
            aria-label="Open Owner Panel"
            title="Owner Panel"
            className="flex h-8 w-8 touch-manipulation select-none cursor-pointer items-center justify-center text-amber-300/85 transition-colors hover:text-amber-200 sm:h-9 sm:w-9"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, muted: !o.muted }))}
            aria-label={options.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 touch-manipulation select-none cursor-pointer items-center justify-center text-stone-300 transition-colors hover:text-amber-300 sm:h-9 sm:w-9"
          >
            {options.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setPaused(true)}
            aria-label="Pause game"
            title="Pause (P)"
            className="flex h-8 w-8 touch-manipulation select-none cursor-pointer items-center justify-center border border-stone-600/80 bg-black/60 text-stone-200 transition-colors hover:border-amber-300 hover:text-amber-200 sm:h-9 sm:w-9"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {briefNotice && !foxyGrateActive && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-45 max-w-[90vw] -translate-x-1/2 truncate bg-black/85 px-3 py-1 text-[11px] font-medium tracking-wide text-amber-200 sm:top-16 sm:px-4 sm:py-1.5 sm:text-xs">
          {briefNotice}
        </div>
      )}

      {/* Bottom Control Bar: Rear view shows ONLY Front Office, Power, Mask, and Flash! */}
      {!camerasOpen && !ventsOpen && !powerOpen && !foxyGrateActive && (
        <div
          className="fixed inset-x-0 bottom-0 z-45 flex items-center justify-center bg-gradient-to-t from-black/95 via-black/75 to-transparent pt-3"
          style={{
            paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
            paddingBottom: 'max(2.6rem, calc(env(safe-area-inset-bottom) + 2rem))',
          }}
        >
          <div className="flex w-full max-w-4xl flex-nowrap items-center justify-center gap-1.5 overflow-x-auto sm:gap-2">
            <button
              type="button"
              onClick={() => turnView(view === 'FRONT' ? 'RIGHT' : 'FRONT')}
              disabled={hiding}
              className="flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border border-stone-600/80 bg-black/80 px-2 text-[10px] font-semibold tracking-wider text-stone-100 uppercase transition-colors hover:border-amber-400 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs"
            >
              {view === 'FRONT' ? (
                <>
                  <span>Flick Right</span>
                  <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </>
              ) : (
                <>
                  <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>Front Office</span>
                </>
              )}
            </button>

            <button
              type="button"
              onMouseDown={pulseFlashlight}
              onMouseUp={releaseFlashlight}
              onMouseLeave={releaseFlashlight}
              onTouchStart={(e) => {
                e.preventDefault();
                pulseFlashlight();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                releaseFlashlight();
              }}
              disabled={hiding || maskOn || (!modifiers.infinitePower && battery <= 0.4) || lightFailed}
              className={`flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs ${
                lightFailed
                  ? 'border-red-500/80 bg-red-950/60 text-red-200'
                  : flashlightOn
                  ? 'border-amber-300 bg-amber-400/30 text-amber-100'
                  : 'border-amber-500/70 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
              }`}
            >
              <Flashlight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{lightFailed ? 'Light Fail' : 'Flash'}</span>
            </button>

            <button
              type="button"
              onClick={toggleMask}
              disabled={hiding}
              className={`flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs ${
                maskOn
                  ? 'border-emerald-300 bg-emerald-600/30 text-emerald-100'
                  : 'border-stone-600/80 bg-black/80 text-stone-100 hover:border-emerald-400 hover:text-emerald-200'
              }`}
            >
              <Shield className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{maskOn ? 'Mask Off' : 'Mask'}</span>
            </button>

            {view === 'RIGHT' ? (
              <button
                type="button"
                onClick={togglePowerPanel}
                className={`flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs ${
                  lightFailed
                    ? 'animate-pulse border-red-300 bg-red-700/80 text-white'
                    : 'border-red-500/80 bg-[#2b0709]/90 text-red-200 hover:border-red-300 hover:bg-red-900/70'
                }`}
              >
                <BatteryCharging className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>Power</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleHiding}
                  className={`flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border px-2 text-[10px] font-semibold tracking-wider uppercase transition-colors whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs ${
                    hiding
                      ? 'border-sky-300 bg-sky-600/30 text-sky-100'
                      : 'border-stone-600/80 bg-black/80 text-stone-100 hover:border-sky-400 hover:text-sky-200'
                  }`}
                >
                  <EyeOff className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{hiding ? 'Exit Desk' : 'Hide'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleCameras}
                  disabled={hiding}
                  className="flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border border-amber-500/70 bg-black/80 px-2 text-[10px] font-semibold tracking-wider text-amber-200 uppercase transition-colors hover:border-amber-300 hover:bg-amber-950/50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <Camera className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>Cameras</span>
                </button>

                <button
                  type="button"
                  onClick={toggleVents}
                  disabled={hiding}
                  className="flex min-h-[38px] flex-1 touch-manipulation select-none cursor-pointer items-center justify-center gap-1 border border-sky-400/80 bg-[#061838]/90 px-2 text-[10px] font-semibold tracking-wider text-sky-200 uppercase transition-colors hover:border-cyan-200 hover:bg-sky-900/60 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap sm:min-h-[44px] sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <Fan className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>Vents</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2D Nightshift Faz-Gear Quick-Use Strip (only shown when player bought shop consumables) */}
      {!camerasOpen &&
        !ventsOpen &&
        !powerOpen &&
        !foxyGrateActive &&
        (shopGear.batteryPacks > 0 || shopGear.spareFuses > 0 || shopGear.fizzyPacks > 0) && (
          <div className="fixed bottom-24 left-3 z-45 flex flex-wrap items-center gap-1.5 sm:left-4">
            {shopGear.batteryPacks > 0 && (
              <button
                type="button"
                onClick={() => {
                  markPlayerAction();
                  handleConsumeShopGear('battery_pack');
                  setBattery((b) => Math.min(100, b + 30));
                  audioEngine.playClick(740, 0.08, 0.12);
                  showNotice('Battery Pack used (+30% Power)!', 1600);
                }}
                className="cursor-pointer border border-emerald-400/80 bg-[#052915]/90 px-2.5 py-1 text-[10px] font-bold text-emerald-100 uppercase hover:bg-emerald-900/90"
              >
                Battery ({shopGear.batteryPacks}) +30%
              </button>
            )}
            {shopGear.spareFuses > 0 && (
              <button
                type="button"
                onClick={() => {
                  markPlayerAction();
                  handleConsumeShopGear('spare_fuse');
                  setLightFailed(false);
                  setLightUseCount(0);
                  setRebootingLight(false);
                  setRebootProgress(0);
                  audioEngine.stopWindUpLoop();
                  setBattery((b) => Math.min(100, b + 15));
                  audioEngine.playClick(780, 0.08, 0.12);
                  showNotice('Spare Fuse used: Light restored +15% Power!', 1700);
                }}
                className="cursor-pointer border border-red-400/80 bg-[#2b080a]/90 px-2.5 py-1 text-[10px] font-bold text-red-100 uppercase hover:bg-red-900/90"
              >
                Fuse ({shopGear.spareFuses}) Fix
              </button>
            )}
            {shopGear.fizzyPacks > 0 && (
              <button
                type="button"
                onClick={() => {
                  markPlayerAction();
                  handleConsumeShopGear('fizzy_pack');
                  if (deskMinis > 0) setDeskMinis((m) => Math.max(0, m - 1));
                  setAnimatronics((prev) =>
                    prev.map((bot) =>
                      bot.location === 'OFFICE_FRONT' || bot.location === 'OFFICE_RIGHT'
                        ? { ...bot, stunTimer: Math.max(bot.stunTimer, 3.0), attackTimer: 0 }
                        : bot
                    )
                  );
                  audioEngine.playFlashStun();
                  showNotice('Fizzy Faz Overdrive: Door bots stunned +3s!', 1800);
                }}
                className="cursor-pointer border border-sky-400/80 bg-[#061c36]/90 px-2.5 py-1 text-[10px] font-bold text-sky-100 uppercase hover:bg-sky-900/90"
              >
                Fizzy ({shopGear.fizzyPacks}) Stun
              </button>
            )}
          </div>
        )}

      {/* Active stun readout */}
      {!camerasOpen && !ventsOpen && !hiding && !maskOn && animatronics.some((a) => a.stunTimer > 0) && (
        <div className="pointer-events-none fixed bottom-34 left-4 z-40 hidden flex-col gap-0.5 text-[11px] text-amber-300/90 sm:flex">
          {animatronics
            .filter((a) => a.stunTimer > 0)
            .map((a) => (
              <div key={a.id} className="tabular-nums">
                {ANIMATRONIC_NAMES[a.id]} stunned · {Math.ceil(a.stunTimer)}s
              </div>
            ))}
        </div>
      )}
      {renderPauseMenu()}
      {renderOwnerPanel()}
    </div>
  );
}
