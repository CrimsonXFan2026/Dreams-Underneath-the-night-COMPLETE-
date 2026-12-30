export type CarId = 'sedan' | 'sports' | 'van' | 'cruiser';
export type HornStyle = 'classic' | 'dual' | 'air' | 'siren';
export type BuddyId = 'none' | 'mini_freddy' | 'mini_bonnie' | 'mini_chica' | 'mini_foxy' | 'mini_fredbear';
export type TrailId = 'none' | 'neon' | 'gold' | 'crimson' | 'ice';
export type HatId = 'none' | 'cap' | 'tophat' | 'crown' | 'shades';
export type RadioStationId = 'off' | 'arcade' | 'lofi' | 'spooky' | 'synthwave';
export type TownEventId = 'meteor_drop' | 'double_pay' | 'golden_boss';

export interface CarDef {
  id: CarId;
  name: string;
  price: number;
  speedMult: number;
  horn: HornStyle;
  defaultColor: number;
  desc: string;
}

export const CAR_CATALOG: CarDef[] = [
  {
    id: 'sedan',
    name: 'Starter Sedan',
    price: 0,
    speedMult: 1.0,
    horn: 'classic',
    defaultColor: 0x3b82f6,
    desc: 'Reliable everyday nightshift car.',
  },
  {
    id: 'sports',
    name: 'Faz-Sports Coupe',
    price: 180,
    speedMult: 1.38,
    horn: 'dual',
    defaultColor: 0xef4444,
    desc: 'Fast twin-tone street racer.',
  },
  {
    id: 'van',
    name: 'Nightshift Van',
    price: 220,
    speedMult: 1.18,
    horn: 'air',
    defaultColor: 0xf59e0b,
    desc: 'Heavy van with a loud air horn.',
  },
  {
    id: 'cruiser',
    name: 'Midnight Cruiser',
    price: 320,
    speedMult: 1.52,
    horn: 'siren',
    defaultColor: 0x0f172a,
    desc: 'Top-speed cruiser with roof lightbar & neon glow.',
  },
];

export const CAR_PAINTS: { id: string; label: string; hex: number; css: string }[] = [
  { id: 'blue', label: 'Arcade Blue', hex: 0x2563eb, css: '#2563eb' },
  { id: 'red', label: 'Foxy Red', hex: 0xdc2626, css: '#dc2626' },
  { id: 'gold', label: 'Fredbear Gold', hex: 0xf59e0b, css: '#f59e0b' },
  { id: 'purple', label: 'Bonnie Violet', hex: 0x7c3aed, css: '#7c3aed' },
  { id: 'emerald', label: 'Neon Green', hex: 0x10b981, css: '#10b981' },
  { id: 'obsidian', label: 'Midnight Black', hex: 0x111827, css: '#111827' },
];

export const UNDERGLOW_PRICE = 40;

export interface BuddyDef {
  id: Exclude<BuddyId, 'none'>;
  name: string;
  price: number;
  bodyColor: number;
  accentColor: number;
  eyeColor: number;
  bonusText: string;
}

export const BUDDY_CATALOG: BuddyDef[] = [
  {
    id: 'mini_freddy',
    name: 'Mini Freddy',
    price: 60,
    bodyColor: 0x92400e,
    accentColor: 0x111827,
    eyeColor: 0x38bdf8,
    bonusText: 'Classic stage captain buddy',
  },
  {
    id: 'mini_bonnie',
    name: 'Mini Bonnie',
    price: 75,
    bodyColor: 0x6d28d9,
    accentColor: 0xdc2626,
    eyeColor: 0xf43f5e,
    bonusText: 'Rockstar purple bunny buddy',
  },
  {
    id: 'mini_chica',
    name: 'Mini Chica',
    price: 75,
    bodyColor: 0xfacc15,
    accentColor: 0xf97316,
    eyeColor: 0xd946ef,
    bonusText: 'Pizza-loving yellow chick buddy',
  },
  {
    id: 'mini_foxy',
    name: 'Mini Foxy',
    price: 95,
    bodyColor: 0xb91c1c,
    accentColor: 0x111827,
    eyeColor: 0xfbbf24,
    bonusText: 'Pirate Cove dash buddy',
  },
  {
    id: 'mini_fredbear',
    name: 'Mini Fredbear',
    price: 160,
    bodyColor: 0xfbbf24,
    accentColor: 0x7e22ce,
    eyeColor: 0xffffff,
    bonusText: 'Legendary golden trophy buddy',
  },
];

export interface WardrobeItemDef {
  id: string;
  slot: 'hat' | 'trail';
  value: HatId | TrailId;
  name: string;
  price: number;
  color: string;
  desc: string;
}

export const WARDROBE_CATALOG: WardrobeItemDef[] = [
  { id: 'hat_cap', slot: 'hat', value: 'cap', name: 'Security Cap', price: 0, color: '#38bdf8', desc: 'Nightguard starter cap.' },
  { id: 'hat_shades', slot: 'hat', value: 'shades', name: 'Cool Shades', price: 35, color: '#f43f5e', desc: 'Retro dark-tint sunglasses.' },
  { id: 'hat_tophat', slot: 'hat', value: 'tophat', name: 'Party Top Hat', price: 45, color: '#a855f7', desc: 'Freddy-style stage top hat.' },
  { id: 'hat_crown', slot: 'hat', value: 'crown', name: 'Golden Crown', price: 140, color: '#fbbf24', desc: 'VIP town owner golden crown.' },
  { id: 'trail_neon', slot: 'trail', value: 'neon', name: 'Neon Sky Trail', price: 65, color: '#38bdf8', desc: 'Glowing cyan spark trail.' },
  { id: 'trail_crimson', slot: 'trail', value: 'crimson', name: 'Crimson Spark Trail', price: 75, color: '#ef4444', desc: 'Fiery red sprint sparks.' },
  { id: 'trail_ice', slot: 'trail', value: 'ice', name: 'Frost Trail', price: 85, color: '#e0f2fe', desc: 'Icy starlight particles.' },
  { id: 'trail_gold', slot: 'trail', value: 'gold', name: 'Golden Aura Trail', price: 110, color: '#fbbf24', desc: 'Legendary floating gold dust.' },
];

export interface DailyQuestDef {
  id: 'drive_250' | 'play_arcade' | 'use_emote' | 'grab_event';
  title: string;
  goal: number;
  rewardCash: number;
}

export const DAILY_QUEST_DEFS: DailyQuestDef[] = [
  { id: 'drive_250', title: 'Drive 250m around town', goal: 250, rewardCash: 40 },
  { id: 'play_arcade', title: 'Play Pizza Rush or SEGA Arcade', goal: 1, rewardCash: 45 },
  { id: 'use_emote', title: 'Use any Emote in Extras', goal: 1, rewardCash: 35 },
  { id: 'grab_event', title: 'Join or claim a Live Town Event', goal: 1, rewardCash: 50 },
];

export const STREAK_REWARDS = [25, 35, 50, 65, 85, 110, 150];

export const TOWN_EVENTS: { id: TownEventId; name: string; durationSec: number; desc: string; color: string }[] = [
  {
    id: 'meteor_drop',
    name: 'Meteor Cash Drop',
    durationSec: 38,
    desc: 'Golden cash meteors landed in the Central Plaza! Collect each orb for +$25.',
    color: '#fbbf24',
  },
  {
    id: 'double_pay',
    name: 'Double-Pay Shift Hour',
    durationSec: 40,
    desc: 'Work RP shifts & Pizza Rush payouts earn 2x Cash!',
    color: '#10b981',
  },
  {
    id: 'golden_boss',
    name: 'Golden Freddy Boss',
    durationSec: 30,
    desc: 'Giant Golden Freddy circles the plaza! Survive until time runs out for +$75!',
    color: '#a855f7',
  },
];

export interface MegaPackState {
  ownedCars: CarId[];
  activeCar: CarId;
  carPaint: number;
  underglowOwned: boolean;
  underglowOn: boolean;
  underglowColor: number;
  ownedBuddies: Exclude<BuddyId, 'none'>[];
  activeBuddy: BuddyId;
  ownedWardrobe: string[];
  activeHat: HatId;
  activeTrail: TrailId;
  radioStation: RadioStationId;
  radioVolume: number;
  lastLoginDate: string;
  loginStreak: number;
  streakClaimedDate: string;
  questDate: string;
  questProgress: Record<string, number>;
  questClaimed: string[];
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultMegaPack(): MegaPackState {
  const today = todayKey();
  return {
    ownedCars: ['sedan'],
    activeCar: 'sedan',
    carPaint: 0x2563eb,
    underglowOwned: false,
    underglowOn: false,
    underglowColor: 0x38bdf8,
    ownedBuddies: [],
    activeBuddy: 'none',
    ownedWardrobe: ['hat_cap'],
    activeHat: 'cap',
    activeTrail: 'none',
    radioStation: 'off',
    radioVolume: 0.45,
    lastLoginDate: today,
    loginStreak: 1,
    streakClaimedDate: '',
    questDate: today,
    questProgress: {},
    questClaimed: [],
  };
}

const STORAGE_KEY = 'dutn_megapack_v1';
let cachedState: MegaPackState | null = null;
const listeners = new Set<(next: MegaPackState) => void>();

export function loadMegaPack(): MegaPackState {
  if (cachedState) return cachedState;
  const today = todayKey();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedState = defaultMegaPack();
      return cachedState;
    }
    const p = JSON.parse(raw) as Partial<MegaPackState>;
    let streak = typeof p.loginStreak === 'number' && p.loginStreak >= 1 ? Math.floor(p.loginStreak) : 1;
    let lastLogin = typeof p.lastLoginDate === 'string' ? p.lastLoginDate : today;
    if (lastLogin !== today) {
      const prev = new Date(lastLogin);
      const cur = new Date(today);
      const diffDays = Math.round((cur.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      streak = diffDays === 1 ? Math.min(7, streak + 1) : 1;
      lastLogin = today;
    }
    const resetQuests = p.questDate !== today;
    cachedState = {
      ownedCars: Array.isArray(p.ownedCars) && p.ownedCars.length ? p.ownedCars : ['sedan'],
      activeCar: p.activeCar || 'sedan',
      carPaint: typeof p.carPaint === 'number' ? p.carPaint : 0x2563eb,
      underglowOwned: Boolean(p.underglowOwned),
      underglowOn: Boolean(p.underglowOn),
      underglowColor: typeof p.underglowColor === 'number' ? p.underglowColor : 0x38bdf8,
      ownedBuddies: Array.isArray(p.ownedBuddies) ? p.ownedBuddies : [],
      activeBuddy: p.activeBuddy || 'none',
      ownedWardrobe: Array.isArray(p.ownedWardrobe) && p.ownedWardrobe.length ? p.ownedWardrobe : ['hat_cap'],
      activeHat: p.activeHat || 'cap',
      activeTrail: p.activeTrail || 'none',
      radioStation: p.radioStation || 'off',
      radioVolume: typeof p.radioVolume === 'number' ? Math.max(0, Math.min(1, p.radioVolume)) : 0.45,
      lastLoginDate: lastLogin,
      loginStreak: streak,
      streakClaimedDate: typeof p.streakClaimedDate === 'string' ? p.streakClaimedDate : '',
      questDate: today,
      questProgress: resetQuests ? {} : p.questProgress && typeof p.questProgress === 'object' ? p.questProgress : {},
      questClaimed: resetQuests ? [] : Array.isArray(p.questClaimed) ? p.questClaimed : [],
    };
  } catch {
    cachedState = defaultMegaPack();
  }
  return cachedState;
}

export function saveMegaPack(next: MegaPackState): MegaPackState {
  cachedState = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((cb) => cb(next));
  return next;
}

export function subscribeMegaPack(cb: (next: MegaPackState) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getActiveCarDef(state?: MegaPackState): CarDef {
  const s = state ?? loadMegaPack();
  return CAR_CATALOG.find((c) => c.id === s.activeCar) || CAR_CATALOG[0];
}

export function buyOrSelectCar(carId: CarId): MegaPackState {
  const s = loadMegaPack();
  const owned = s.ownedCars.includes(carId) ? s.ownedCars : [...s.ownedCars, carId];
  const def = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];
  return saveMegaPack({
    ...s,
    ownedCars: owned,
    activeCar: carId,
    carPaint: s.ownedCars.includes(carId) ? s.carPaint : def.defaultColor,
    underglowOwned: carId === 'cruiser' ? true : s.underglowOwned,
    underglowOn: carId === 'cruiser' ? true : s.underglowOn,
  });
}

export function setCarPaint(hex: number): MegaPackState {
  return saveMegaPack({ ...loadMegaPack(), carPaint: hex });
}

export function unlockOrToggleUnderglow(color?: number): MegaPackState {
  const s = loadMegaPack();
  if (!s.underglowOwned) {
    return saveMegaPack({
      ...s,
      underglowOwned: true,
      underglowOn: true,
      underglowColor: color ?? s.underglowColor,
    });
  }
  if (color !== undefined) {
    return saveMegaPack({ ...s, underglowOn: true, underglowColor: color });
  }
  return saveMegaPack({ ...s, underglowOn: !s.underglowOn });
}

export function buyOrSelectBuddy(buddyId: BuddyId): MegaPackState {
  const s = loadMegaPack();
  if (buddyId === 'none') {
    return saveMegaPack({ ...s, activeBuddy: 'none' });
  }
  const owned = s.ownedBuddies.includes(buddyId) ? s.ownedBuddies : [...s.ownedBuddies, buddyId];
  return saveMegaPack({ ...s, ownedBuddies: owned, activeBuddy: buddyId });
}

export function buyOrEquipWardrobe(item: WardrobeItemDef): MegaPackState {
  const s = loadMegaPack();
  const owned = s.ownedWardrobe.includes(item.id) ? s.ownedWardrobe : [...s.ownedWardrobe, item.id];
  if (item.slot === 'hat') {
    return saveMegaPack({ ...s, ownedWardrobe: owned, activeHat: item.value as HatId });
  }
  return saveMegaPack({ ...s, ownedWardrobe: owned, activeTrail: item.value as TrailId });
}

export function unequipWardrobeSlot(slot: 'hat' | 'trail'): MegaPackState {
  const s = loadMegaPack();
  if (slot === 'hat') return saveMegaPack({ ...s, activeHat: 'none' });
  return saveMegaPack({ ...s, activeTrail: 'none' });
}

export function incrementDailyQuest(questId: DailyQuestDef['id'], delta: number): void {
  if (delta <= 0) return;
  const s = loadMegaPack();
  const def = DAILY_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) return;
  const prev = s.questProgress[questId] || 0;
  if (prev >= def.goal) return;
  const nextVal = Math.min(def.goal, prev + delta);
  saveMegaPack({
    ...s,
    questProgress: { ...s.questProgress, [questId]: nextVal },
  });
}

export function claimDailyQuest(questId: DailyQuestDef['id']): number {
  const s = loadMegaPack();
  const def = DAILY_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) return 0;
  if (s.questClaimed.includes(questId)) return 0;
  if ((s.questProgress[questId] || 0) < def.goal) return 0;
  saveMegaPack({ ...s, questClaimed: [...s.questClaimed, questId] });
  return def.rewardCash;
}

export function claimLoginStreak(): number {
  const s = loadMegaPack();
  const today = todayKey();
  if (s.streakClaimedDate === today) return 0;
  const reward = STREAK_REWARDS[Math.min(STREAK_REWARDS.length - 1, Math.max(0, s.loginStreak - 1))];
  saveMegaPack({ ...s, streakClaimedDate: today });
  return reward;
}

export function isStreakClaimable(state?: MegaPackState): boolean {
  const s = state ?? loadMegaPack();
  return s.streakClaimedDate !== todayKey();
}

export function setRadioPreferences(station: RadioStationId, volume?: number): MegaPackState {
  const s = loadMegaPack();
  return saveMegaPack({
    ...s,
    radioStation: station,
    radioVolume: volume !== undefined ? Math.max(0, Math.min(1, volume)) : s.radioVolume,
  });
}

export function getTrailHex(trail: TrailId): number {
  if (trail === 'gold') return 0xfbbf24;
  if (trail === 'crimson') return 0xef4444;
  if (trail === 'ice') return 0xe0f2fe;
  return 0x38bdf8;
}
