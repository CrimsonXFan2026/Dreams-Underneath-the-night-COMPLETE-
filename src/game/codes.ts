import { loadProgression, saveProgression, unlockBadge } from './progression';

export type SegaGameId = 'sonic1' | 'sonic2' | 'sonic3' | 'sonic_heroes';

export interface SegaGameDef {
  id: SegaGameId;
  title: string;
  shortTitle: string;
  requiredCode: '1991' | '1992' | '1994';
  url: string;
  accentHex: string;
  cabinetX: number;
  cabinetZ: number;
  ringZ: number;
}

export const CHAOS_EMERALD_SOUND_URL = '/assets/aistudio/chaos-emerald_8b2d4d78.mp3';

export const SEGA_GAMES: SegaGameDef[] = [
  {
    id: 'sonic1',
    title: 'Sonic the Hedgehog',
    shortTitle: 'Sonic 1',
    requiredCode: '1991',
    url: 'https://www.allsonicgames.net/sonic-the-hedgehog.php',
    accentHex: '#2563eb',
    cabinetX: 21.6,
    cabinetZ: -65.2,
    ringZ: -62.8,
  },
  {
    id: 'sonic2',
    title: 'Sonic the Hedgehog 2',
    shortTitle: 'Sonic 2',
    requiredCode: '1992',
    url: 'https://www.allsonicgames.net/sonic-the-hedgehog-2.php',
    accentHex: '#f59e0b',
    cabinetX: 25.2,
    cabinetZ: -65.2,
    ringZ: -62.8,
  },
  {
    id: 'sonic3',
    title: 'Sonic the Hedgehog 3',
    shortTitle: 'Sonic 3',
    requiredCode: '1994',
    url: 'https://www.allsonicgames.net/sonic-the-hedgehog-3.php',
    accentHex: '#dc2626',
    cabinetX: 28.8,
    cabinetZ: -65.2,
    ringZ: -62.8,
  },
  {
    id: 'sonic_heroes',
    title: 'Sonic Classic Heroes',
    shortTitle: 'Classic Heroes',
    requiredCode: '1994',
    url: 'https://www.allsonicgames.net/sonic-2-heroes.php',
    accentHex: '#059669',
    cabinetX: 32.4,
    cabinetZ: -65.2,
    ringZ: -62.8,
  },
];

export const SEGA_GAME_BY_ID: Record<SegaGameId, SegaGameDef> = SEGA_GAMES.reduce(
  (acc, g) => {
    acc[g.id] = g;
    return acc;
  },
  {} as Record<SegaGameId, SegaGameDef>
);

export const CODE_REWARDS: Record<
  '1991' | '1992' | '1994',
  { pitchRate: number; pitchLabel: string; unlocks: SegaGameId[]; message: string }
> = {
  '1991': {
    pitchRate: 1.0,
    pitchLabel: 'Original pitch',
    unlocks: ['sonic1'],
    message: 'Code 1991 accepted! Sonic 1 is unlocked in SEGA Arcades.',
  },
  '1992': {
    pitchRate: Math.pow(2, 2 / 12), // +1 step higher than 1991
    pitchLabel: '+1 pitch higher',
    unlocks: ['sonic2'],
    message: 'Code 1992 accepted! Sonic 2 is unlocked in SEGA Arcades.',
  },
  '1994': {
    pitchRate: Math.pow(2, 4 / 12), // +1 step higher than 1992
    pitchLabel: '+2 pitches higher',
    unlocks: ['sonic3', 'sonic_heroes'],
    message: 'Code 1994 accepted! Sonic 3 & Sonic Classic Heroes are unlocked in SEGA Arcades.',
  },
};

export interface SegaSaveState {
  unlockedCodes: string[];
  unlockedGames: SegaGameId[];
  lastPlayedGame: SegaGameId | null;
  playCounts: Partial<Record<SegaGameId, number>>;
  totalSecondsPlayed: number;
  lastSavedAt: number;
}

const SEGA_SAVE_KEY = 'dreams_sega_codes_save_v1';

function createEmptySave(): SegaSaveState {
  return {
    unlockedCodes: [],
    unlockedGames: [],
    lastPlayedGame: null,
    playCounts: {},
    totalSecondsPlayed: 0,
    lastSavedAt: Date.now(),
  };
}

let cachedSave: SegaSaveState | null = null;
const saveListeners = new Set<(state: SegaSaveState) => void>();

export function loadSegaSave(): SegaSaveState {
  if (cachedSave) return cachedSave;
  try {
    const raw = window.localStorage.getItem(SEGA_SAVE_KEY);
    if (!raw) {
      cachedSave = createEmptySave();
      return cachedSave;
    }
    const parsed = JSON.parse(raw) as Partial<SegaSaveState>;
    cachedSave = {
      unlockedCodes: Array.isArray(parsed.unlockedCodes)
        ? parsed.unlockedCodes.filter((c): c is string => typeof c === 'string')
        : [],
      unlockedGames: Array.isArray(parsed.unlockedGames)
        ? parsed.unlockedGames.filter(
            (id): id is SegaGameId =>
              id === 'sonic1' || id === 'sonic2' || id === 'sonic3' || id === 'sonic_heroes'
          )
        : [],
      lastPlayedGame:
        parsed.lastPlayedGame === 'sonic1' ||
        parsed.lastPlayedGame === 'sonic2' ||
        parsed.lastPlayedGame === 'sonic3' ||
        parsed.lastPlayedGame === 'sonic_heroes'
          ? parsed.lastPlayedGame
          : null,
      playCounts: parsed.playCounts && typeof parsed.playCounts === 'object' ? parsed.playCounts : {},
      totalSecondsPlayed:
        typeof parsed.totalSecondsPlayed === 'number' && Number.isFinite(parsed.totalSecondsPlayed)
          ? Math.max(0, parsed.totalSecondsPlayed)
          : 0,
      lastSavedAt:
        typeof parsed.lastSavedAt === 'number' && Number.isFinite(parsed.lastSavedAt)
          ? parsed.lastSavedAt
          : Date.now(),
    };
    return cachedSave;
  } catch {
    cachedSave = createEmptySave();
    return cachedSave;
  }
}

export function saveSegaSave(next: SegaSaveState): SegaSaveState {
  const stamped: SegaSaveState = { ...next, lastSavedAt: Date.now() };
  cachedSave = stamped;
  try {
    window.localStorage.setItem(SEGA_SAVE_KEY, JSON.stringify(stamped));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  saveListeners.forEach((cb) => cb(stamped));
  return stamped;
}

export function subscribeSegaSave(cb: (state: SegaSaveState) => void): () => void {
  saveListeners.add(cb);
  return () => {
    saveListeners.delete(cb);
  };
}

export function isSegaGameUnlocked(gameId: SegaGameId, state?: SegaSaveState): boolean {
  const s = state ?? loadSegaSave();
  return s.unlockedGames.includes(gameId);
}

export function recordSegaGameSession(gameId: SegaGameId, secondsElapsed: number): SegaSaveState {
  const s = loadSegaSave();
  const prevCount = s.playCounts[gameId] ?? 0;
  return saveSegaSave({
    ...s,
    lastPlayedGame: gameId,
    playCounts: { ...s.playCounts, [gameId]: prevCount + 1 },
    totalSecondsPlayed: s.totalSecondsPlayed + Math.max(0, Math.round(secondsElapsed)),
  });
}

// Keep data saved whenever the user leaves the app or tab
let persistenceHooked = false;
export function ensureSegaPersistenceHooks(): void {
  if (persistenceHooked || typeof window === 'undefined') return;
  persistenceHooked = true;
  const flush = () => {
    if (cachedSave) {
      const stamped: SegaSaveState = { ...cachedSave, lastSavedAt: Date.now() };
      cachedSave = stamped;
      try {
        window.localStorage.setItem(SEGA_SAVE_KEY, JSON.stringify(stamped));
      } catch {
        // Ignore storage errors (private mode / quota)
      }
    }
  };
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

// Web Audio pitch-shifted Chaos Emerald player
let soundCtx: AudioContext | null = null;
let emeraldBuffer: AudioBuffer | null = null;
let emeraldLoadPromise: Promise<AudioBuffer | null> | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!soundCtx) soundCtx = new Ctx();
    if (soundCtx.state === 'suspended') {
      soundCtx.resume().catch(() => {});
    }
    return soundCtx;
  } catch {
    return null;
  }
}

function loadEmeraldBuffer(): Promise<AudioBuffer | null> {
  if (emeraldBuffer) return Promise.resolve(emeraldBuffer);
  if (emeraldLoadPromise) return emeraldLoadPromise;
  const ctx = getAudioContext();
  if (!ctx) return Promise.resolve(null);
  emeraldLoadPromise = fetch(CHAOS_EMERALD_SOUND_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((arr) => ctx.decodeAudioData(arr))
    .then((buf) => {
      emeraldBuffer = buf;
      return buf;
    })
    .catch(() => null);
  return emeraldLoadPromise;
}

export async function playChaosEmeraldSound(pitchRate: number): Promise<void> {
  const ctx = getAudioContext();
  if (ctx) {
    const buf = await loadEmeraldBuffer();
    if (buf) {
      try {
        if (ctx.state === 'suspended') await ctx.resume();
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = pitchRate;
        const gain = ctx.createGain();
        gain.gain.value = 0.8;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        return;
      } catch {
        // Fall through to HTMLAudio fallback
      }
    }
  }
  try {
    const el = new Audio(CHAOS_EMERALD_SOUND_URL) as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    el.preservesPitch = false;
    el.mozPreservesPitch = false;
    el.webkitPreservesPitch = false;
    el.playbackRate = pitchRate;
    el.volume = 0.8;
    await el.play();
  } catch {
    // Ignore autoplay restrictions
  }
}

export interface BonusCodeReward {
  label: string;
  pitchRate: number;
  cashBonus: number;
  badgeId?: string;
  unlocksGoldenFlashlight?: boolean;
  unlocksSecretRoom?: boolean;
  message: string;
}

export const BONUS_CODE_REWARDS: Record<string, BonusCodeReward> = {
  '1987': {
    label: 'Golden Flashlight',
    pitchRate: 1.08,
    cashBonus: 75,
    badgeId: 'golden_beam',
    unlocksGoldenFlashlight: true,
    message: 'Code 1987 redeemed! Golden Flashlight & +$75 cash unlocked!',
  },
  '1983': {
    label: 'Fredbear Bonus',
    pitchRate: 0.94,
    cashBonus: 150,
    badgeId: 'code_breaker',
    message: 'Code 1983 redeemed! +$150 Fredbear Tribute bonus cash!',
  },
  '2014': {
    label: 'Faz-Anniversary',
    pitchRate: 1.18,
    cashBonus: 200,
    badgeId: 'anniversary',
    message: 'Code 2014 redeemed! Faz-Veteran Badge & +$200 bonus cash!',
  },
  '7777': {
    label: 'Lucky Seven',
    pitchRate: 1.32,
    cashBonus: 100,
    badgeId: 'lucky_night',
    message: 'Code 7777 redeemed! Lucky Seven Badge & +$100 cash!',
  },
  '4040': {
    label: 'Secret Backroom',
    pitchRate: 0.86,
    cashBonus: 0,
    badgeId: 'secret_finder',
    unlocksSecretRoom: true,
    message: 'Code 4040 redeemed! The Secret Backroom behind Freddy\'s Pizzeria is now OPEN!',
  },
};

export interface RedeemResult {
  ok: boolean;
  code: string;
  alreadyUnlocked?: boolean;
  unlockedGames: SegaGameId[];
  cashAwarded?: number;
  message: string;
  pitchRate?: number;
}

export function redeemCode(rawInput: string): RedeemResult {
  ensureSegaPersistenceHooks();
  const clean = rawInput.replace(/\D/g, '').trim();
  if (!clean) {
    return {
      ok: false,
      code: '',
      unlockedGames: loadSegaSave().unlockedGames,
      message: 'Enter a numeric code first.',
    };
  }

  // Handle new bonus secret codes
  const bonus = BONUS_CODE_REWARDS[clean];
  if (bonus) {
    const prog = loadProgression();
    const already = prog.redeemedBonusCodes.includes(clean);
    const nextBadges = new Set(prog.unlockedBadges);
    nextBadges.add('code_breaker');
    if (bonus.badgeId) nextBadges.add(bonus.badgeId);
    saveProgression({
      ...prog,
      redeemedBonusCodes: already ? prog.redeemedBonusCodes : [...prog.redeemedBonusCodes, clean],
      unlockedBadges: Array.from(nextBadges),
      goldenFlashlight: prog.goldenFlashlight || Boolean(bonus.unlocksGoldenFlashlight),
      secretRoomUnlockedByCode: prog.secretRoomUnlockedByCode || Boolean(bonus.unlocksSecretRoom),
    });
    void playChaosEmeraldSound(bonus.pitchRate);
    return {
      ok: true,
      code: clean,
      alreadyUnlocked: already,
      unlockedGames: loadSegaSave().unlockedGames,
      cashAwarded: already ? 0 : bonus.cashBonus,
      message: already
        ? `${bonus.label} already claimed!`
        : bonus.message,
      pitchRate: bonus.pitchRate,
    };
  }

  if (clean !== '1991' && clean !== '1992' && clean !== '1994') {
    return {
      ok: false,
      code: clean,
      unlockedGames: loadSegaSave().unlockedGames,
      message: 'Unknown code. Try a valid numeric code.',
    };
  }

  const reward = CODE_REWARDS[clean];
  const current = loadSegaSave();
  const already = current.unlockedCodes.includes(clean);
  const nextCodes = already ? current.unlockedCodes : [...current.unlockedCodes, clean];
  const nextGamesSet = new Set<SegaGameId>([...current.unlockedGames, ...reward.unlocks]);
  const nextSave = saveSegaSave({
    ...current,
    unlockedCodes: nextCodes,
    unlockedGames: Array.from(nextGamesSet),
  });
  unlockBadge('code_breaker');

  // Play the uploaded sound at the exact rising pitch every time a valid code is entered
  void playChaosEmeraldSound(reward.pitchRate);

  return {
    ok: true,
    code: clean,
    alreadyUnlocked: already,
    unlockedGames: nextSave.unlockedGames,
    message: already
      ? `${reward.message} (Played at ${reward.pitchLabel})`
      : `${reward.message}`,
    pitchRate: reward.pitchRate,
  };
}
