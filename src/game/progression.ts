// Shared progression state for Lore Tapes, Badges, Secret Backroom,
// House/Hotel 3D Decorations, Weather/Time preferences, and Emotes.

export type WeatherMode = 'auto' | 'clear' | 'rain' | 'storm' | 'outage';
export type TimeCycleMode = 'auto' | 'day' | 'sunset' | 'midnight';
export type EmoteId = 'none' | 'wave' | 'dance' | 'sit' | 'guitar' | 'sleep';

export interface LoreTapeDef {
  id: string;
  title: string;
  location: string;
  x: number;
  z: number;
  text: string;
  accent: string;
}

export const LORE_TAPES: LoreTapeDef[] = [
  {
    id: 'tape_pizzeria',
    title: 'Tape #1 · Stage Note',
    location: "Freddy's Pizzeria",
    x: -51.5,
    z: -74.0,
    text: '11:42 PM — The stage lights hum louder when nobody is watching. Behind the north wall sits a bricked-up backroom.',
    accent: '#f59e0b',
  },
  {
    id: 'tape_diner',
    title: 'Tape #2 · Coffee Stain',
    location: "Joe's 24/7 Diner",
    x: 61.5,
    z: -69.5,
    text: 'Joe kept a spare arcade coin under the counter. High scorers say Pizza Rush pays out real shift cash.',
    accent: '#38bdf8',
  },
  {
    id: 'tape_sega',
    title: 'Tape #3 · Blue Blur',
    location: 'SEGA Arcades',
    x: 27.0,
    z: -59.5,
    text: 'Three years carved into the cabinet trim: 1991, 1992, 1994. Type them into the Codes book to wake the monitors.',
    accent: '#60a5fa',
  },
  {
    id: 'tape_shop',
    title: 'Tape #4 · Inventory Log',
    location: 'Faz-Gear Supply',
    x: 166.5,
    z: -65.5,
    text: 'Warning: Animatronics were locked out of lethal protocols unless holding a shop blade. Keep your eyes open anyway.',
    accent: '#34d399',
  },
  {
    id: 'tape_cabin',
    title: 'Tape #5 · Lake Whisper',
    location: 'Whispering Lake Cabin',
    x: -165.5,
    z: 143.5,
    text: 'During storms the power grid across town flickers out for seconds at a time. Code 4040 opens the secret backroom.',
    accent: '#a78bfa',
  },
  {
    id: 'tape_hotel',
    title: 'Tape #6 · Penthouse Key',
    location: 'Fazbear Grand Hotel',
    x: 158.0,
    z: 63.0,
    text: 'All six tapes recorded. The Golden Backroom behind the Pizzeria holds a hidden tribute and a bonus payout.',
    accent: '#fbbf24',
  },
];

export const SECRET_BACKROOM_SPOT = {
  x: -56,
  z: -86.5,
  doorZ: -81.5,
  label: 'Secret Golden Backroom',
};

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  accent: string;
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: 'code_breaker', name: 'Code Breaker', desc: 'Redeem a secret numeric code.', accent: '#38bdf8' },
  { id: 'golden_beam', name: 'Golden Beam', desc: 'Unlock code 1987 Golden Flashlight.', accent: '#facc15' },
  { id: 'anniversary', name: 'Faz-Veteran', desc: 'Redeem code 2014 Anniversary.', accent: '#fb923c' },
  { id: 'lucky_night', name: 'Lucky Seven', desc: 'Redeem code 7777 Lucky Night.', accent: '#4ade80' },
  { id: 'secret_finder', name: 'Secret Finder', desc: 'Open the hidden backroom behind the Pizzeria.', accent: '#f59e0b' },
  { id: 'lore_hunter', name: 'Lore Hunter', desc: 'Collect all 6 hidden Lore Tapes.', accent: '#a78bfa' },
  { id: 'arcade_rookie', name: 'Arcade Rookie', desc: 'Score 50+ points in Pizza Rush.', accent: '#60a5fa' },
  { id: 'arcade_pro', name: 'Arcade Pro', desc: 'Score 200+ points in Pizza Rush.', accent: '#f43f5e' },
  { id: 'decorator', name: 'Interior Designer', desc: 'Buy a decoration for your House or Hotel.', accent: '#2dd4bf' },
  { id: 'party_animal', name: 'Showtime', desc: 'Use an Emote to wave, dance, or play guitar.', accent: '#e879f9' },
];

export interface DecorItemDef {
  id: string;
  name: string;
  price: number;
  property: 'house' | 'hotel';
  offsetX: number;
  offsetZ: number;
  color: number;
  kind: 'neon_sign' | 'mini_arcade' | 'jukebox' | 'sofa' | 'palm' | 'chandelier' | 'pizza_table' | 'gold_statue';
  desc: string;
}

export const DECOR_CATALOG: DecorItemDef[] = [
  {
    id: 'house_sofa',
    name: 'Velvet Lounge Sofa',
    price: 45,
    property: 'house',
    offsetX: -3.2,
    offsetZ: -1.6,
    color: 0x7c2d12,
    kind: 'sofa',
    desc: 'Cozy living room sofa inside Dream House.',
  },
  {
    id: 'house_arcade',
    name: 'Home Mini Arcade',
    price: 85,
    property: 'house',
    offsetX: 3.4,
    offsetZ: -2.0,
    color: 0x2563eb,
    kind: 'mini_arcade',
    desc: 'Glowing retro cabinet for your house.',
  },
  {
    id: 'house_neon',
    name: 'Purple Neon Sign',
    price: 55,
    property: 'house',
    offsetX: 0,
    offsetZ: -4.2,
    color: 0xc084fc,
    kind: 'neon_sign',
    desc: 'Electric wall sign above your sofa.',
  },
  {
    id: 'house_palm',
    name: 'Tropical Palm Lamp',
    price: 35,
    property: 'house',
    offsetX: 3.4,
    offsetZ: 2.2,
    color: 0x16a34a,
    kind: 'palm',
    desc: 'Bright leafy corner plant with warm pot.',
  },
  {
    id: 'hotel_jukebox',
    name: 'Lobby Jukebox',
    price: 90,
    property: 'hotel',
    offsetX: -4.2,
    offsetZ: -1.5,
    color: 0xe11d48,
    kind: 'jukebox',
    desc: 'Classic neon jukebox inside Grand Hotel.',
  },
  {
    id: 'hotel_pizza_table',
    name: 'VIP Pizza Buffet',
    price: 65,
    property: 'hotel',
    offsetX: 0,
    offsetZ: -2.2,
    color: 0xf59e0b,
    kind: 'pizza_table',
    desc: 'Golden buffet table with stacked pizzas.',
  },
  {
    id: 'hotel_chandelier',
    name: 'Grand Chandelier',
    price: 120,
    property: 'hotel',
    offsetX: 0,
    offsetZ: 0,
    color: 0xfef08a,
    kind: 'chandelier',
    desc: 'Floating crystal lobby light fixture.',
  },
  {
    id: 'hotel_gold_statue',
    name: 'Golden Trophy Statue',
    price: 150,
    property: 'hotel',
    offsetX: 4.2,
    offsetZ: -1.8,
    color: 0xfbbf24,
    kind: 'gold_statue',
    desc: 'Shining statue showing off your hotel.',
  },
];

export interface ProgressionState {
  collectedTapes: string[];
  unlockedBadges: string[];
  redeemedBonusCodes: string[];
  goldenFlashlight: boolean;
  secretRoomUnlockedByCode: boolean;
  secretChestClaimed: boolean;
  ownedDecor: string[];
  weatherMode: WeatherMode;
  timeMode: TimeCycleMode;
}

const PROG_STORAGE_KEY = 'dutn_progression_v1';

function emptyProgression(): ProgressionState {
  return {
    collectedTapes: [],
    unlockedBadges: [],
    redeemedBonusCodes: [],
    goldenFlashlight: false,
    secretRoomUnlockedByCode: false,
    secretChestClaimed: false,
    ownedDecor: [],
    weatherMode: 'auto',
    timeMode: 'auto',
  };
}

let cachedProg: ProgressionState | null = null;
const progListeners = new Set<(state: ProgressionState) => void>();

export function loadProgression(): ProgressionState {
  if (cachedProg) return cachedProg;
  try {
    const raw = window.localStorage.getItem(PROG_STORAGE_KEY);
    if (!raw) {
      cachedProg = emptyProgression();
      return cachedProg;
    }
    const p = JSON.parse(raw) as Partial<ProgressionState>;
    const weather: WeatherMode =
      p.weatherMode === 'clear' ||
      p.weatherMode === 'rain' ||
      p.weatherMode === 'storm' ||
      p.weatherMode === 'outage' ||
      p.weatherMode === 'auto'
        ? p.weatherMode
        : 'auto';
    const timeMode: TimeCycleMode =
      p.timeMode === 'day' ||
      p.timeMode === 'sunset' ||
      p.timeMode === 'midnight' ||
      p.timeMode === 'auto'
        ? p.timeMode
        : 'auto';
    cachedProg = {
      collectedTapes: Array.isArray(p.collectedTapes)
        ? p.collectedTapes.filter((x): x is string => typeof x === 'string')
        : [],
      unlockedBadges: Array.isArray(p.unlockedBadges)
        ? p.unlockedBadges.filter((x): x is string => typeof x === 'string')
        : [],
      redeemedBonusCodes: Array.isArray(p.redeemedBonusCodes)
        ? p.redeemedBonusCodes.filter((x): x is string => typeof x === 'string')
        : [],
      goldenFlashlight: Boolean(p.goldenFlashlight),
      secretRoomUnlockedByCode: Boolean(p.secretRoomUnlockedByCode),
      secretChestClaimed: Boolean(p.secretChestClaimed),
      ownedDecor: Array.isArray(p.ownedDecor)
        ? p.ownedDecor.filter((x): x is string => typeof x === 'string')
        : [],
      weatherMode: weather,
      timeMode,
    };
    return cachedProg;
  } catch {
    cachedProg = emptyProgression();
    return cachedProg;
  }
}

export function saveProgression(next: ProgressionState): ProgressionState {
  cachedProg = next;
  try {
    window.localStorage.setItem(PROG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  progListeners.forEach((cb) => cb(next));
  return next;
}

export function subscribeProgression(cb: (state: ProgressionState) => void): () => void {
  progListeners.add(cb);
  return () => {
    progListeners.delete(cb);
  };
}

export function isSecretBackroomOpen(state?: ProgressionState): boolean {
  const s = state ?? loadProgression();
  return s.secretRoomUnlockedByCode || s.collectedTapes.length >= LORE_TAPES.length;
}

export function unlockBadge(badgeId: string): boolean {
  const s = loadProgression();
  if (s.unlockedBadges.includes(badgeId)) return false;
  saveProgression({ ...s, unlockedBadges: [...s.unlockedBadges, badgeId] });
  return true;
}

export function collectLoreTape(tapeId: string): { isNew: boolean; allCollected: boolean } {
  const s = loadProgression();
  if (s.collectedTapes.includes(tapeId)) {
    return { isNew: false, allCollected: s.collectedTapes.length >= LORE_TAPES.length };
  }
  const nextTapes = [...s.collectedTapes, tapeId];
  const allCollected = nextTapes.length >= LORE_TAPES.length;
  const nextBadges = new Set(s.unlockedBadges);
  if (allCollected) {
    nextBadges.add('lore_hunter');
    nextBadges.add('secret_finder');
  }
  saveProgression({
    ...s,
    collectedTapes: nextTapes,
    unlockedBadges: Array.from(nextBadges),
  });
  return { isNew: true, allCollected };
}

export function claimSecretBackroomChest(): boolean {
  const s = loadProgression();
  if (!isSecretBackroomOpen(s) || s.secretChestClaimed) return false;
  const nextBadges = new Set(s.unlockedBadges);
  nextBadges.add('secret_finder');
  saveProgression({
    ...s,
    secretChestClaimed: true,
    unlockedBadges: Array.from(nextBadges),
  });
  return true;
}

export function purchaseDecorItem(itemId: string): ProgressionState {
  const s = loadProgression();
  if (s.ownedDecor.includes(itemId)) return s;
  const nextBadges = new Set(s.unlockedBadges);
  nextBadges.add('decorator');
  return saveProgression({
    ...s,
    ownedDecor: [...s.ownedDecor, itemId],
    unlockedBadges: Array.from(nextBadges),
  });
}

export function setWeatherMode(mode: WeatherMode): ProgressionState {
  return saveProgression({ ...loadProgression(), weatherMode: mode });
}

export function setTimeCycleMode(mode: TimeCycleMode): ProgressionState {
  return saveProgression({ ...loadProgression(), timeMode: mode });
}
