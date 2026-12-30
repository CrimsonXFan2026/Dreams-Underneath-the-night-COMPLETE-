export type PetId = 'none' | 'helpy' | 'bonnie' | 'foxy' | 'fredbear';
export type PetHatId = 'none' | 'tophat' | 'crown' | 'shades';
export type Weather3DPreset = 'clear' | 'rain' | 'snow' | 'storm' | 'fog';
export type DayTimeMode = 'auto' | 'day' | 'sunset' | 'night';

export interface GpsWaypoint {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export type FurnitureKind =
  | 'arcade'
  | 'sofa'
  | 'tv'
  | 'disco'
  | 'rug'
  | 'lamp'
  | 'bunkbed'
  | 'fridge';

export interface PlacedFurnitureItem {
  id: string;
  kind: FurnitureKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SuperWorld3DState {
  petId: PetId;
  petHat: PetHatId;
  weather: Weather3DPreset;
  dayTimeMode: DayTimeMode;
  gpsWaypoint: GpsWaypoint | null;
  guardDuty: boolean;
  placedFurniture: PlacedFurnitureItem[];
  trickScore: number;
  bounties: number;
  showsWatched: number;
  heistsCompleted: number;
  lakeChests: number;
  powerOutage: boolean;
}

export const PET_CATALOG: { id: PetId; label: string; color: string }[] = [
  { id: 'helpy', label: 'Mini Helpy', color: '#f8fafc' },
  { id: 'bonnie', label: 'Plush Bonnie', color: '#8b5cf6' },
  { id: 'foxy', label: 'Foxy Cub', color: '#ef4444' },
  { id: 'fredbear', label: 'Gold Bear', color: '#fbbf24' },
  { id: 'none', label: 'No Pet', color: '#64748b' },
];

export const PET_HAT_CATALOG: { id: PetHatId; label: string }[] = [
  { id: 'none', label: 'No Hat' },
  { id: 'tophat', label: 'Top Hat' },
  { id: 'crown', label: 'Gold Crown' },
  { id: 'shades', label: 'Cool Shades' },
];

export const WEATHER_3D_LIST: { id: Weather3DPreset; label: string }[] = [
  { id: 'clear', label: 'Clear Sky' },
  { id: 'rain', label: 'Neon Rain' },
  { id: 'snow', label: 'Snowfall' },
  { id: 'storm', label: 'Thunderstorm' },
  { id: 'fog', label: 'Heavy Fog' },
];

export const DAY_TIME_LIST: { id: DayTimeMode; label: string }[] = [
  { id: 'auto', label: 'Auto Cycle' },
  { id: 'day', label: 'Daytime' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Midnight' },
];

export const FURNITURE_CATALOG: {
  kind: FurnitureKind;
  label: string;
  cost: number;
  accent: string;
}[] = [
  { kind: 'sofa', label: 'Velvet Sofa', cost: 25, accent: '#ef4444' },
  { kind: 'tv', label: 'Flatscreen TV', cost: 35, accent: '#38bdf8' },
  { kind: 'arcade', label: 'Arcade Unit', cost: 45, accent: '#a855f7' },
  { kind: 'disco', label: 'Disco Floor', cost: 40, accent: '#ec4899' },
  { kind: 'rug', label: 'Plush Rug', cost: 15, accent: '#f59e0b' },
  { kind: 'lamp', label: 'Neon Lamp', cost: 15, accent: '#22d3ee' },
  { kind: 'bunkbed', label: 'Bunk Bed', cost: 50, accent: '#34d399' },
  { kind: 'fridge', label: 'Mini Fridge', cost: 20, accent: '#e2e8f0' },
];

const STORAGE_KEY = 'dutn_super3d_v1';

const DEFAULT_STATE: SuperWorld3DState = {
  petId: 'helpy',
  petHat: 'tophat',
  weather: 'clear',
  dayTimeMode: 'auto',
  gpsWaypoint: null,
  guardDuty: false,
  placedFurniture: [],
  trickScore: 0,
  bounties: 0,
  showsWatched: 0,
  heistsCompleted: 0,
  lakeChests: 0,
  powerOutage: false,
};

const listeners = new Set<(st: SuperWorld3DState) => void>();

export function loadSuperWorld3DState(): SuperWorld3DState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, placedFurniture: [] };
    const parsed = JSON.parse(raw) as Partial<SuperWorld3DState>;
    return {
      petId: parsed.petId || 'helpy',
      petHat: parsed.petHat || 'tophat',
      weather: parsed.weather || 'clear',
      dayTimeMode: parsed.dayTimeMode || 'auto',
      gpsWaypoint: parsed.gpsWaypoint || null,
      guardDuty: Boolean(parsed.guardDuty),
      placedFurniture: Array.isArray(parsed.placedFurniture)
        ? parsed.placedFurniture.slice(0, 48)
        : [],
      trickScore: Number(parsed.trickScore) || 0,
      bounties: Number(parsed.bounties) || 0,
      showsWatched: Number(parsed.showsWatched) || 0,
      heistsCompleted: Number(parsed.heistsCompleted) || 0,
      lakeChests: Number(parsed.lakeChests) || 0,
      powerOutage: Boolean(parsed.powerOutage),
    };
  } catch {
    return { ...DEFAULT_STATE, placedFurniture: [] };
  }
}

export function saveSuperWorld3DState(next: SuperWorld3DState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn(next));
}

export function patchSuperWorld3DState(
  patch: Partial<SuperWorld3DState>
): SuperWorld3DState {
  const cur = loadSuperWorld3DState();
  const next: SuperWorld3DState = { ...cur, ...patch };
  saveSuperWorld3DState(next);
  return next;
}

export function addPlacedFurniture(
  kind: FurnitureKind,
  x: number,
  y: number,
  z: number,
  yaw: number
): SuperWorld3DState {
  const cur = loadSuperWorld3DState();
  const item: PlacedFurnitureItem = {
    id: `furn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    z: Math.round(z * 100) / 100,
    yaw,
  };
  const nextList = [...cur.placedFurniture.slice(-47), item];
  const next = { ...cur, placedFurniture: nextList };
  saveSuperWorld3DState(next);
  return next;
}

export function removeLastFurniture(): SuperWorld3DState {
  const cur = loadSuperWorld3DState();
  const next = {
    ...cur,
    placedFurniture: cur.placedFurniture.slice(0, -1),
  };
  saveSuperWorld3DState(next);
  return next;
}

export function clearAllFurniture(): SuperWorld3DState {
  const cur = loadSuperWorld3DState();
  const next = { ...cur, placedFurniture: [] };
  saveSuperWorld3DState(next);
  return next;
}

export function subscribeSuperWorld3D(
  fn: (st: SuperWorld3DState) => void
): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// =========================================================================
// Procedural Web Audio Synthesizers (Zero External Files)
// =========================================================================
let _ctx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!_ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AC) _ctx = new AC();
  }
  if (_ctx && _ctx.state === 'suspended') {
    void _ctx.resume().catch(() => undefined);
  }
  return _ctx;
}

function playTone(
  freq: number,
  dur: number,
  type: OscillatorType = 'sine',
  vol = 0.08,
  slideTo?: number
) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function playBounceSound() {
  playTone(170, 0.28, 'sine', 0.11, 560);
}

export function playTrickComboSound() {
  playTone(440, 0.1, 'triangle', 0.08);
  setTimeout(() => playTone(660, 0.12, 'triangle', 0.08), 70);
  setTimeout(() => playTone(880, 0.18, 'sine', 0.09), 140);
}

export function playFireworkSound() {
  playTone(280, 0.22, 'sawtooth', 0.06, 980);
  setTimeout(() => {
    playTone(110, 0.35, 'triangle', 0.12, 42);
    playTone(620, 0.18, 'sine', 0.06, 220);
  }, 240);
}

export function playVentClankSound() {
  playTone(150, 0.09, 'square', 0.07, 90);
}

export function playStunZapSound() {
  playTone(540, 0.16, 'sawtooth', 0.09, 130);
}

export function playThunderSound() {
  playTone(85, 0.85, 'sawtooth', 0.11, 34);
}

export function playBandShowNote(step: number) {
  const melody = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.7, 349.2];
  const f = melody[step % melody.length];
  playTone(f, 0.22, 'triangle', 0.07);
  if (step % 2 === 0) playTone(f * 0.5, 0.18, 'sine', 0.06);
}

export function playParachuteOpenSound() {
  playTone(190, 0.32, 'triangle', 0.12, 85);
  setTimeout(() => playTone(320, 0.22, 'sine', 0.05, 160), 60);
}

export function playZiplineWhooshSound() {
  playTone(520, 0.45, 'sawtooth', 0.04, 190);
}

export function playSirenPulseSound() {
  playTone(680, 0.24, 'square', 0.06, 980);
  setTimeout(() => playTone(980, 0.24, 'square', 0.06, 620), 250);
}

export function playHeistWinSound() {
  playTone(523.2, 0.14, 'triangle', 0.11);
  setTimeout(() => playTone(659.2, 0.14, 'triangle', 0.11), 90);
  setTimeout(() => playTone(784.0, 0.14, 'triangle', 0.11), 180);
  setTimeout(() => playTone(1046.5, 0.32, 'sine', 0.12), 270);
}

export function playChestSplashSound() {
  playTone(440, 0.14, 'sine', 0.09, 780);
  setTimeout(() => playTone(740, 0.2, 'triangle', 0.08, 1080), 80);
}
