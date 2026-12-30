import {
  FISH_CATALOG,
  PLUSHIE_CATALOG,
  recordFishCatch,
  recordPlushieWin,
} from './ultimatePack';

export type FlashlightColorId = 'white' | 'gold' | 'uv' | 'emerald' | 'crimson' | 'cyan';
export type FlashlightMode = 'off' | 'steady' | 'wide' | 'strobe';

export interface FlashlightColorDef {
  id: FlashlightColorId;
  label: string;
  hex: string;
  glow: string;
}

export const FLASHLIGHT_COLORS: FlashlightColorDef[] = [
  { id: 'white', label: 'Classic White', hex: '#f8fafc', glow: 'rgba(248,250,252,0.22)' },
  { id: 'gold', label: 'Golden 1987', hex: '#fbbf24', glow: 'rgba(251,191,36,0.24)' },
  { id: 'uv', label: 'UV Purple', hex: '#c084fc', glow: 'rgba(192,132,252,0.25)' },
  { id: 'emerald', label: 'Emerald', hex: '#34d399', glow: 'rgba(52,211,153,0.22)' },
  { id: 'crimson', label: 'Crimson', hex: '#f87171', glow: 'rgba(248,113,113,0.24)' },
  { id: 'cyan', label: 'Cyber Cyan', hex: '#22d3ee', glow: 'rgba(34,211,238,0.24)' },
];

export interface WheelSlice {
  id: string;
  label: string;
  color: string;
  type: 'cash' | 'fish' | 'plushie';
  amount?: number;
}

export const WHEEL_SLICES: WheelSlice[] = [
  { id: 'c25', label: '$25', color: '#0284c7', type: 'cash', amount: 25 },
  { id: 'fish', label: 'Rare Fish', color: '#0d9488', type: 'fish' },
  { id: 'c60', label: '$60', color: '#7c3aed', type: 'cash', amount: 60 },
  { id: 'c15', label: '$15', color: '#475569', type: 'cash', amount: 15 },
  { id: 'plush', label: 'Plushie!', color: '#db2777', type: 'plushie' },
  { id: 'c100', label: '$100', color: '#d97706', type: 'cash', amount: 100 },
  { id: 'c40', label: '$40', color: '#16a34a', type: 'cash', amount: 40 },
  { id: 'jackpot', label: '$200!', color: '#dc2626', type: 'cash', amount: 200 },
];

export const PAID_SPIN_COST = 20;

export interface BonusPackState {
  lastFreeSpinDate: string;
  totalSpins: number;
  jackpotsWon: number;
  flashlightColor: FlashlightColorId;
  flashlightMode: FlashlightMode;
}

const STORAGE_KEY = 'dutn_bonus_pack_v1';
let cached: BonusPackState | null = null;
const listeners = new Set<(next: BonusPackState) => void>();

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultState(): BonusPackState {
  return {
    lastFreeSpinDate: '',
    totalSpins: 0,
    jackpotsWon: 0,
    flashlightColor: 'white',
    flashlightMode: 'off',
  };
}

export function loadBonusPack(): BonusPackState {
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cached = defaultState();
      return cached;
    }
    const p = JSON.parse(raw) as Partial<BonusPackState>;
    const validColor = FLASHLIGHT_COLORS.some((c) => c.id === p.flashlightColor)
      ? (p.flashlightColor as FlashlightColorId)
      : 'white';
    const validMode: FlashlightMode =
      p.flashlightMode === 'steady' || p.flashlightMode === 'wide' || p.flashlightMode === 'strobe'
        ? p.flashlightMode
        : 'off';
    cached = {
      lastFreeSpinDate: typeof p.lastFreeSpinDate === 'string' ? p.lastFreeSpinDate : '',
      totalSpins: typeof p.totalSpins === 'number' ? Math.max(0, p.totalSpins) : 0,
      jackpotsWon: typeof p.jackpotsWon === 'number' ? Math.max(0, p.jackpotsWon) : 0,
      flashlightColor: validColor,
      flashlightMode: validMode,
    };
  } catch {
    cached = defaultState();
  }
  return cached;
}

export function saveBonusPack(next: BonusPackState): BonusPackState {
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  listeners.forEach((cb) => cb(next));
  return next;
}

export function subscribeBonusPack(cb: (next: BonusPackState) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function hasFreeSpinToday(state: BonusPackState): boolean {
  return state.lastFreeSpinDate !== todayKey();
}

export function setFlashlightConfig(
  color: FlashlightColorId,
  mode: FlashlightMode
): BonusPackState {
  const s = loadBonusPack();
  return saveBonusPack({ ...s, flashlightColor: color, flashlightMode: mode });
}

export function resolveWheelPrize(slice: WheelSlice, usedFreeSpin: boolean): {
  title: string;
  cashAward: number;
} {
  const s = loadBonusPack();
  saveBonusPack({
    ...s,
    lastFreeSpinDate: usedFreeSpin ? todayKey() : s.lastFreeSpinDate,
    totalSpins: s.totalSpins + 1,
    jackpotsWon: slice.id === 'jackpot' ? s.jackpotsWon + 1 : s.jackpotsWon,
  });

  if (slice.type === 'fish') {
    const rarePool = FISH_CATALOG.filter((f) => f.rarity === 'Rare' || f.rarity === 'Secret');
    const fish = rarePool[Math.floor(Math.random() * rarePool.length)] || FISH_CATALOG[3];
    recordFishCatch(fish.id);
    return { title: `Caught ${fish.name} (+$${fish.value})!`, cashAward: fish.value };
  }

  if (slice.type === 'plushie') {
    const plush = PLUSHIE_CATALOG[Math.floor(Math.random() * PLUSHIE_CATALOG.length)] || PLUSHIE_CATALOG[0];
    recordPlushieWin(plush.id);
    return { title: `Won ${plush.name} (+$35 bonus)!`, cashAward: 35 };
  }

  const amt = slice.amount ?? 25;
  return {
    title: slice.id === 'jackpot' ? `JACKPOT! +$${amt}!` : `Won +$${amt}!`,
    cashAward: amt,
  };
}

export function getPlayerRank(xp: number): { title: string; color: string; nextXp: number } {
  if (xp >= 2200) return { title: 'Nightshift Legend', color: '#fbbf24', nextXp: 2200 };
  if (xp >= 1400) return { title: 'Plaza Champion', color: '#c084fc', nextXp: 2200 };
  if (xp >= 800) return { title: 'Arcade Ace', color: '#38bdf8', nextXp: 1400 };
  if (xp >= 350) return { title: 'Night Patrol', color: '#34d399', nextXp: 800 };
  return { title: 'Rookie Guard', color: '#cbd5e1', nextXp: 350 };
}

export function playWheelTick(freq = 520): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.07);
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // ignore audio block
  }
}
