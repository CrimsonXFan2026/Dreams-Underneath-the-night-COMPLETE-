import { getSpriteFrame, AnimatronicId } from './types';

export interface FishDef {
  id: string;
  name: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Secret';
  value: number;
  color: string;
}

export const FISH_CATALOG: FishDef[] = [
  { id: 'fish_boot', name: 'Old Guard Boot', rarity: 'Common', value: 8, color: '#a8a29e' },
  { id: 'fish_bass', name: 'Lake Bass', rarity: 'Common', value: 18, color: '#38bdf8' },
  { id: 'fish_trout', name: 'Rainbow Trout', rarity: 'Uncommon', value: 30, color: '#34d399' },
  { id: 'fish_glow_eel', name: 'Neon Eel', rarity: 'Rare', value: 55, color: '#a855f7' },
  { id: 'fish_gold_carp', name: 'Golden Carp', rarity: 'Rare', value: 75, color: '#fbbf24' },
  { id: 'fish_faz_token', name: 'Lost Faz-Token', rarity: 'Secret', value: 110, color: '#f97316' },
  { id: 'fish_phantom_koi', name: 'Midnight Koi', rarity: 'Secret', value: 140, color: '#ec4899' },
];

export interface PlushieDef {
  id: string;
  name: string;
  rarity: 'Common' | 'Rare' | 'Legendary';
  color: string;
  accent: string;
}

export const PLUSHIE_CATALOG: PlushieDef[] = [
  { id: 'plush_freddy', name: 'Freddy Plush', rarity: 'Common', color: '#92400e', accent: '#111827' },
  { id: 'plush_bonnie', name: 'Bonnie Plush', rarity: 'Common', color: '#6d28d9', accent: '#dc2626' },
  { id: 'plush_chica', name: 'Chica Plush', rarity: 'Common', color: '#facc15', accent: '#f97316' },
  { id: 'plush_foxy', name: 'Foxy Plush', rarity: 'Rare', color: '#b91c1c', accent: '#fbbf24' },
  { id: 'plush_fredbear', name: 'Fredbear Plush', rarity: 'Rare', color: '#fbbf24', accent: '#7e22ce' },
  { id: 'plush_golden', name: 'Golden Prize Bear', rarity: 'Legendary', color: '#fde047', accent: '#ffffff' },
];

export interface TrophyDef {
  id: AnimatronicId;
  name: string;
  role: string;
  lore: string;
  toneHz: number;
}

export const TROPHY_GALLERY: TrophyDef[] = [
  { id: 'freddy', name: 'Freddy Fazbear', role: 'Stage Captain', lore: 'Leads the band by day and drifts through the dark halls after midnight.', toneHz: 185 },
  { id: 'bonnie', name: 'Bonnie', role: 'Lead Guitarist', lore: 'Always first off the show stage. Listen for footsteps near the west wing.', toneHz: 220 },
  { id: 'chica', name: 'Chica', role: 'Kitchen Backup', lore: 'Drawn to the smell of late-night pizza coming from the diner and kitchen.', toneHz: 262 },
  { id: 'foxy', name: 'Foxy', role: 'Pirate Cove Sprinter', lore: 'Fastest hunter in town. Keep your flashlight ready when you hear running.', toneHz: 311 },
  { id: 'fredbear', name: 'Fredbear', role: 'Golden Classic', lore: 'The original golden mascot remembered only in hidden tapes and backrooms.', toneHz: 165 },
  { id: 'springtrap', name: 'Springtrap', role: 'Hidden Stalker', lore: 'Sealed away for years behind locked walls — somehow still ticking.', toneHz: 146 },
  { id: 'n_freddy', name: 'Nightmare Freddy', role: 'Dream Hunter', lore: 'Echoes of a guard’s worst dreams prowling beneath the midnight fog.', toneHz: 130 },
  { id: 'n_bonnie', name: 'Nightmare Bonnie', role: 'Hallway Shadow', lore: 'Emerges when power drops low and lightning flashes over the plaza.', toneHz: 155 },
  { id: 'w_golden_freddy', name: 'Golden Freddy', role: 'Town Boss Anomaly', lore: 'Appears unpredictably during live events. Stare too long and things flicker.', toneHz: 110 },
];

export function getTrophySprite(id: AnimatronicId): string {
  return getSpriteFrame(id, 'walk', 0);
}

export interface FastTravelSpot {
  id: string;
  label: string;
  short: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
}

export const FAST_TRAVEL_SPOTS: FastTravelSpot[] = [
  { id: 'pizzeria', label: "Freddy's Pizzeria", short: 'Work', x: -56, z: -61, yaw: 0, color: '#f59e0b' },
  { id: 'diner', label: "Joe's 24/7 Diner", short: 'Diner', x: 58, z: -59, yaw: 0, color: '#38bdf8' },
  { id: 'sega', label: 'SEGA Arcades', short: 'SEGA', x: 27, z: -50, yaw: 0, color: '#60a5fa' },
  { id: 'shop', label: 'Faz-Gear Shop', short: 'Shop', x: 162, z: -54, yaw: 0, color: '#10b981' },
  { id: 'house', label: 'Dream House Estate', short: 'House', x: -162, z: 54, yaw: Math.PI, color: '#a78bfa' },
  { id: 'hotel', label: 'Fazbear Grand Hotel', short: 'Hotel', x: 162, z: 54, yaw: Math.PI, color: '#fbbf24' },
  { id: 'apt', label: 'Guard Apartment', short: 'Apt', x: 56, z: 60, yaw: Math.PI, color: '#34d399' },
  { id: 'mart', label: 'Midnight Mart (ATM)', short: 'Mart', x: -58, z: 58, yaw: Math.PI, color: '#c084fc' },
  { id: 'lake', label: 'Whispering Lake Dock', short: 'Lake', x: -162, z: 136, yaw: Math.PI, color: '#38bdf8' },
];

export const DELIVERY_SPOTS: { name: string; x: number; z: number }[] = [
  { name: 'Guard Apartment', x: 56, z: 59 },
  { name: 'Midnight Mart', x: -58, z: 57 },
  { name: 'Dream House Estate', x: -162, z: 53 },
  { name: 'Fazbear Grand Hotel', x: 162, z: 53 },
  { name: 'Whispering Lake Cabin', x: -162, z: 135 },
  { name: 'Route 87 Cafe', x: -175, z: -57 },
];

export const RACE_CHECKPOINTS: { x: number; z: number }[] = [
  { x: 0, z: 0 },
  { x: 96, z: 0 },
  { x: 96, z: -96 },
  { x: 0, z: -96 },
  { x: -96, z: -96 },
  { x: -96, z: 0 },
  { x: -96, z: 96 },
  { x: 0, z: 96 },
];

export const TREASURE_CHESTS: { id: number; name: string; x: number; z: number; reward: number }[] = [
  { id: 0, name: 'Whispering Cove Chest', x: -148, z: 148, reward: 65 },
  { id: 1, name: 'Pine Trail Stash', x: -178, z: 122, reward: 70 },
  { id: 2, name: 'Central Park Buried Box', x: 24, z: -22, reward: 55 },
  { id: 3, name: 'Radio Hill Cache', x: 165, z: 162, reward: 90 },
  { id: 4, name: 'Highway Ditch Strongbox', x: -125, z: -85, reward: 75 },
  { id: 5, name: 'Back Alley Secret Safe', x: -48, z: -92, reward: 110 },
];

// Deterministic 50 shiny floating rings spread cleanly across roads, plaza, parks & landmarks
export const TOWN_RINGS: { id: number; x: number; z: number }[] = (() => {
  const rings: { id: number; x: number; z: number }[] = [];
  // 16 rings along main E-W and N-S boulevards
  for (let i = 0; i < 8; i++) {
    const v = -140 + i * 40;
    rings.push({ id: rings.length, x: v, z: 0 });
    rings.push({ id: rings.length, x: 0, z: v });
  }
  // 16 rings around the inner highway loop
  for (let i = 0; i < 4; i++) {
    const t = -75 + i * 50;
    rings.push({ id: rings.length, x: t, z: -96 });
    rings.push({ id: rings.length, x: t, z: 96 });
    rings.push({ id: rings.length, x: -96, z: t });
    rings.push({ id: rings.length, x: 96, z: t });
  }
  // 18 rings near parks, buildings, lake & corners
  const extras: [number, number][] = [
    [16, 16], [-16, 16], [16, -16], [-16, -16],
    [27, -45], [56, -45], [-56, -45], [56, 45], [-56, 45],
    [-162, 42], [162, 42], [162, -42], [-175, -42],
    [-162, 128], [-152, 138], [-172, 138], [175, 145], [145, 165],
  ];
  extras.forEach(([x, z]) => {
    if (rings.length < 50) rings.push({ id: rings.length, x, z });
  });
  return rings.slice(0, 50);
})();

export const HOVERBOARD_PRICE = 140;
export const DETECTOR_PRICE = 80;
export const CLAW_PULL_PRICE = 15;
export const BOWLING_COST = 10;

export interface SecurityCamDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  note: string;
}

export const SECURITY_CAMS: SecurityCamDef[] = [
  { id: 'CAM 01', label: 'Central Plaza', x: 18, y: 12, z: 18, lookX: 0, lookY: 1, lookZ: 0, note: 'Town hub & meteor zone' },
  { id: 'CAM 02', label: "Freddy's Stage", x: -56, y: 5, z: -68, lookX: -56, lookY: 2, lookZ: -78, note: 'Pizzeria main hall' },
  { id: 'CAM 03', label: 'SEGA Arcades', x: 27, y: 4.5, z: -46, lookX: 27, lookY: 1.5, lookZ: -58, note: 'Sonic cabinet row' },
  { id: 'CAM 04', label: "Joe's Diner", x: 58, y: 5, z: -54, lookX: 58, lookY: 1.5, lookZ: -70, note: 'Counter & bowling side' },
  { id: 'CAM 05', label: 'Whispering Lake', x: -162, y: 9, z: 124, lookX: -162, lookY: 1, lookZ: 148, note: 'Fishing dock perimeter' },
];

export interface UltimatePackState {
  caughtFish: string[];
  totalFishCaught: number;
  plushies: string[];
  clawPulls: number;
  collectedRings: number[];
  ringBonusClaimed: boolean;
  dugTreasures: number[];
  detectorOwned: boolean;
  detectorOn: boolean;
  hoverboardOwned: boolean;
  hoverboardOn: boolean;
  partyModeOn: boolean;
  bankBalance: number;
  bestRaceMs: number | null;
  deliveriesDone: number;
  bowlingHighScore: number;
  seenTrophies: string[];
}

function defaultUltimate(): UltimatePackState {
  return {
    caughtFish: [],
    totalFishCaught: 0,
    plushies: [],
    clawPulls: 0,
    collectedRings: [],
    ringBonusClaimed: false,
    dugTreasures: [],
    detectorOwned: false,
    detectorOn: false,
    hoverboardOwned: false,
    hoverboardOn: false,
    partyModeOn: false,
    bankBalance: 0,
    bestRaceMs: null,
    deliveriesDone: 0,
    bowlingHighScore: 0,
    seenTrophies: ['freddy', 'bonnie', 'chica'],
  };
}

const STORAGE_KEY = 'dutn_ultimate_pack_v1';
let cached: UltimatePackState | null = null;
const listeners = new Set<(next: UltimatePackState) => void>();

export function loadUltimatePack(): UltimatePackState {
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cached = defaultUltimate();
      return cached;
    }
    const p = JSON.parse(raw) as Partial<UltimatePackState>;
    const def = defaultUltimate();
    cached = {
      caughtFish: Array.isArray(p.caughtFish) ? p.caughtFish : def.caughtFish,
      totalFishCaught: typeof p.totalFishCaught === 'number' ? p.totalFishCaught : 0,
      plushies: Array.isArray(p.plushies) ? p.plushies : [],
      clawPulls: typeof p.clawPulls === 'number' ? p.clawPulls : 0,
      collectedRings: Array.isArray(p.collectedRings) ? p.collectedRings : [],
      ringBonusClaimed: Boolean(p.ringBonusClaimed),
      dugTreasures: Array.isArray(p.dugTreasures) ? p.dugTreasures : [],
      detectorOwned: Boolean(p.detectorOwned),
      detectorOn: Boolean(p.detectorOn),
      hoverboardOwned: Boolean(p.hoverboardOwned),
      hoverboardOn: Boolean(p.hoverboardOn),
      partyModeOn: Boolean(p.partyModeOn),
      bankBalance: typeof p.bankBalance === 'number' ? Math.max(0, Math.round(p.bankBalance)) : 0,
      bestRaceMs: typeof p.bestRaceMs === 'number' ? p.bestRaceMs : null,
      deliveriesDone: typeof p.deliveriesDone === 'number' ? p.deliveriesDone : 0,
      bowlingHighScore: typeof p.bowlingHighScore === 'number' ? p.bowlingHighScore : 0,
      seenTrophies: Array.isArray(p.seenTrophies) && p.seenTrophies.length ? p.seenTrophies : def.seenTrophies,
    };
  } catch {
    cached = defaultUltimate();
  }
  return cached;
}

export function saveUltimatePack(next: UltimatePackState): UltimatePackState {
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((cb) => cb(next));
  return next;
}

export function subscribeUltimatePack(cb: (next: UltimatePackState) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function recordFishCatch(fishId: string): void {
  const s = loadUltimatePack();
  saveUltimatePack({
    ...s,
    caughtFish: s.caughtFish.includes(fishId) ? s.caughtFish : [...s.caughtFish, fishId],
    totalFishCaught: s.totalFishCaught + 1,
  });
}

export function recordPlushieWin(plushieId: string | null): void {
  const s = loadUltimatePack();
  saveUltimatePack({
    ...s,
    clawPulls: s.clawPulls + 1,
    plushies: plushieId && !s.plushies.includes(plushieId) ? [...s.plushies, plushieId] : s.plushies,
  });
}

export function collectTownRing(ringId: number): { isNew: boolean; allDone: boolean; count: number } {
  const s = loadUltimatePack();
  if (s.collectedRings.includes(ringId)) {
    return { isNew: false, allDone: s.collectedRings.length >= TOWN_RINGS.length, count: s.collectedRings.length };
  }
  const next = [...s.collectedRings, ringId];
  const allDone = next.length >= TOWN_RINGS.length;
  saveUltimatePack({
    ...s,
    collectedRings: next,
    ringBonusClaimed: allDone ? true : s.ringBonusClaimed,
  });
  return { isNew: true, allDone, count: next.length };
}

export function unlockOrToggleDetector(): UltimatePackState {
  const s = loadUltimatePack();
  if (!s.detectorOwned) return saveUltimatePack({ ...s, detectorOwned: true, detectorOn: true });
  return saveUltimatePack({ ...s, detectorOn: !s.detectorOn });
}

export function digTreasureChest(id: number): boolean {
  const s = loadUltimatePack();
  if (s.dugTreasures.includes(id)) return false;
  saveUltimatePack({ ...s, dugTreasures: [...s.dugTreasures, id] });
  return true;
}

export function unlockOrToggleHoverboard(): UltimatePackState {
  const s = loadUltimatePack();
  if (!s.hoverboardOwned) return saveUltimatePack({ ...s, hoverboardOwned: true, hoverboardOn: true });
  return saveUltimatePack({ ...s, hoverboardOn: !s.hoverboardOn });
}

export function togglePartyMode(): UltimatePackState {
  const s = loadUltimatePack();
  return saveUltimatePack({ ...s, partyModeOn: !s.partyModeOn });
}

export function depositToBank(amount: number): UltimatePackState {
  const s = loadUltimatePack();
  return saveUltimatePack({ ...s, bankBalance: Math.max(0, Math.round(s.bankBalance + amount)) });
}

export function withdrawFromBank(amount: number): number {
  const s = loadUltimatePack();
  const actual = Math.min(s.bankBalance, Math.max(0, Math.round(amount)));
  saveUltimatePack({ ...s, bankBalance: s.bankBalance - actual });
  return actual;
}

export function applyBankInterest(): number {
  const s = loadUltimatePack();
  if (s.bankBalance < 20) return 0;
  const interest = Math.min(40, Math.max(1, Math.round(s.bankBalance * 0.02)));
  saveUltimatePack({ ...s, bankBalance: s.bankBalance + interest });
  return interest;
}

export function recordRaceFinish(ms: number): boolean {
  const s = loadUltimatePack();
  const isNewBest = s.bestRaceMs === null || ms < s.bestRaceMs;
  if (isNewBest) saveUltimatePack({ ...s, bestRaceMs: Math.round(ms) });
  return isNewBest;
}

export function recordDeliveryDone(): void {
  const s = loadUltimatePack();
  saveUltimatePack({ ...s, deliveriesDone: s.deliveriesDone + 1 });
}

export function recordBowlingScore(score: number): boolean {
  const s = loadUltimatePack();
  if (score > s.bowlingHighScore) {
    saveUltimatePack({ ...s, bowlingHighScore: score });
    return true;
  }
  return false;
}

export function unlockTrophy(id: string): void {
  const s = loadUltimatePack();
  if (!s.seenTrophies.includes(id)) {
    saveUltimatePack({ ...s, seenTrophies: [...s.seenTrophies, id] });
  }
}
