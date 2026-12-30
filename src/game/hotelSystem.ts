export type ElevatorStatus = 'normal' | 'moving' | 'stuck' | 'freefall' | 'broken';
export type HotelRole = 'guest' | 'owner' | 'mechanic';
export type RoomVibe = 'warm' | 'neon' | 'haunted' | 'gold';

export const HOTEL_MIN_FLOOR = 1;
export const HOTEL_MAX_FLOOR = 33;
export const HOTEL_ROOMS_PER_FLOOR = 5;

export interface FloorTheme {
  label: string;
  wallFrom: string;
  wallTo: string;
  carpet: string;
  accent: string;
  defaultVibe: RoomVibe;
  desc: string;
}

export function getFloorTheme(floor: number): FloorTheme {
  if (floor <= 1) {
    return {
      label: 'Grand Marble Lobby',
      wallFrom: '#2b1e0b',
      wallTo: '#140f08',
      carpet: '#7c2d12',
      accent: '#fbbf24',
      defaultVibe: 'warm',
      desc: 'Main reception, brass elevator lobby & mechanic access.',
    };
  }
  if (floor <= 10) {
    return {
      label: 'Classic Guest Suites',
      wallFrom: '#1f2937',
      wallTo: '#0f172a',
      carpet: '#1e3a8a',
      accent: '#38bdf8',
      defaultVibe: 'warm',
      desc: 'Cozy midnight suites overlooking the plaza roads.',
    };
  }
  if (floor <= 18) {
    return {
      label: 'Neon Arcade Floors',
      wallFrom: '#1e1b4b',
      wallTo: '#0c0a24',
      carpet: '#581c87',
      accent: '#e879f9',
      defaultVibe: 'neon',
      desc: 'Retro glow carpets, synth tunes & electric hallways.',
    };
  }
  if (floor <= 27) {
    return {
      label: 'Haunted Mystery Suites',
      wallFrom: '#271019',
      wallTo: '#12080d',
      carpet: '#450a0a',
      accent: '#f87171',
      defaultVibe: 'haunted',
      desc: 'Flickering sconces & whispers behind locked suite doors.',
    };
  }
  if (floor <= 32) {
    return {
      label: 'Golden VIP Penthouses',
      wallFrom: '#362608',
      wallTo: '#140e04',
      carpet: '#78350f',
      accent: '#fde047',
      defaultVibe: 'gold',
      desc: 'Luxury executive suites high above the city fog.',
    };
  }
  return {
    label: 'Skyline Master Penthouse',
    wallFrom: '#2e1065',
    wallTo: '#09091a',
    carpet: '#92400e',
    accent: '#fef08a',
    defaultVibe: 'gold',
    desc: 'Top 33rd-story panoramic crown suite & rooftop lounge!',
  };
}

export function getRoomNumber(floor: number, roomIndex: number): number {
  return floor * 100 + roomIndex;
}

export function getRoomLabel(floor: number, roomIndex: number): string {
  const num = getRoomNumber(floor, roomIndex);
  if (floor === 33 && roomIndex === 3) return `Room ${num} · Royal Crown`;
  if (floor === 1 && roomIndex === 1) return `Room ${num} · Bellhop Suite`;
  if (floor >= 19 && floor <= 27 && roomIndex === 5) return `Room ${num} · Mystery Suite`;
  const styles = ['Deluxe', 'Corner', 'Grand', 'Balcony', 'VIP'];
  return `Room ${num} · ${styles[(roomIndex - 1) % styles.length]}`;
}

export function getRoomSafeReward(floor: number, roomIndex: number): number {
  const seed = (floor * 31 + roomIndex * 17) % 100;
  if (floor === 33 && roomIndex === 3) return 100;
  if (seed > 55) return 0; // Some rooms have empty safes for surprise
  return 20 + Math.floor(seed * 0.9);
}

export interface HotelState {
  currentFloor: number;
  targetFloor: number;
  elevatorStatus: ElevatorStatus;
  doorsOpen: boolean;
  shaftLightsOn: boolean;
  alarmOn: boolean;
  repairProgress: number; // 0 to 100
  role: HotelRole;
  claimedRooms: number[];
  lockedRooms: number[];
  lootedSafes: number[];
  roomVibes: Record<string, RoomVibe>;
  lastEvent: string;
}

const STORAGE_KEY = 'dutn_hotel_33f_v1';
let cached: HotelState | null = null;
const listeners = new Set<(next: HotelState) => void>();

function defaultHotelState(): HotelState {
  return {
    currentFloor: 1,
    targetFloor: 1,
    elevatorStatus: 'normal',
    doorsOpen: true,
    shaftLightsOn: true,
    alarmOn: false,
    repairProgress: 100,
    role: 'guest',
    claimedRooms: [],
    lockedRooms: [],
    lootedSafes: [],
    roomVibes: {},
    lastEvent: 'Elevator standing by on Floor 1.',
  };
}

export function loadHotelState(): HotelState {
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cached = defaultHotelState();
      return cached;
    }
    const p = JSON.parse(raw) as Partial<HotelState>;
    const def = defaultHotelState();
    const curFloor = Math.min(HOTEL_MAX_FLOOR, Math.max(HOTEL_MIN_FLOOR, Math.round(Number(p.currentFloor) || 1)));
    const status: ElevatorStatus =
      p.elevatorStatus === 'stuck' || p.elevatorStatus === 'broken'
        ? p.elevatorStatus
        : 'normal';
    const role: HotelRole =
      p.role === 'mechanic' || p.role === 'owner' ? p.role : 'guest';
    cached = {
      currentFloor: curFloor,
      targetFloor: curFloor,
      elevatorStatus: status,
      doorsOpen: status === 'normal',
      shaftLightsOn: p.shaftLightsOn !== false,
      alarmOn: status === 'stuck' || status === 'broken' ? Boolean(p.alarmOn) : false,
      repairProgress: status === 'broken' || status === 'stuck' ? Math.max(0, Math.min(99, Number(p.repairProgress) || 0)) : 100,
      role,
      claimedRooms: Array.isArray(p.claimedRooms) ? p.claimedRooms.slice(0, 60) : [],
      lockedRooms: Array.isArray(p.lockedRooms) ? p.lockedRooms.slice(0, 60) : [],
      lootedSafes: Array.isArray(p.lootedSafes) ? p.lootedSafes.slice(0, 165) : [],
      roomVibes: p.roomVibes && typeof p.roomVibes === 'object' ? p.roomVibes : def.roomVibes,
      lastEvent: typeof p.lastEvent === 'string' ? p.lastEvent : def.lastEvent,
    };
  } catch {
    cached = defaultHotelState();
  }
  return cached;
}

export function saveHotelState(next: HotelState): HotelState {
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((cb) => cb(next));
  return next;
}

export function subscribeHotelState(cb: (next: HotelState) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function patchHotelState(patch: Partial<HotelState>): HotelState {
  return saveHotelState({ ...loadHotelState(), ...patch });
}

export function setHotelRole(role: HotelRole): HotelState {
  const s = loadHotelState();
  return saveHotelState({
    ...s,
    role,
    lastEvent:
      role === 'mechanic'
        ? 'Mechanic badge equipped! Control Room unlocked.'
        : role === 'owner'
        ? 'Hotel Owner VIP Master Key equipped!'
        : 'Switched to Hotel Guest.',
  });
}

export function toggleClaimRoom(roomNum: number): { state: HotelState; claimed: boolean } {
  const s = loadHotelState();
  const exists = s.claimedRooms.includes(roomNum);
  const nextRooms = exists
    ? s.claimedRooms.filter((r) => r !== roomNum)
    : [...s.claimedRooms, roomNum];
  const state = saveHotelState({
    ...s,
    claimedRooms: nextRooms,
    lastEvent: exists ? `Released Room ${roomNum}.` : `Claimed Room ${roomNum}!`,
  });
  return { state, claimed: !exists };
}

export function toggleLockRoom(roomNum: number): { state: HotelState; locked: boolean } {
  const s = loadHotelState();
  const exists = s.lockedRooms.includes(roomNum);
  const nextRooms = exists
    ? s.lockedRooms.filter((r) => r !== roomNum)
    : [...s.lockedRooms, roomNum];
  const state = saveHotelState({
    ...s,
    lockedRooms: nextRooms,
    lastEvent: exists ? `Unlocked Room ${roomNum}.` : `Locked Room ${roomNum} for privacy.`,
  });
  return { state, locked: !exists };
}

export function markSafeLooted(roomNum: number): boolean {
  const s = loadHotelState();
  if (s.lootedSafes.includes(roomNum)) return false;
  saveHotelState({
    ...s,
    lootedSafes: [...s.lootedSafes, roomNum],
  });
  return true;
}

export function setRoomVibe(roomNum: number, vibe: RoomVibe): HotelState {
  const s = loadHotelState();
  return saveHotelState({
    ...s,
    roomVibes: { ...s.roomVibes, [String(roomNum)]: vibe },
  });
}

export function playHotelTone(freq: number, duration = 0.22, type: OscillatorType = 'sine', gainVal = 0.08): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch {
    // ignore audio block
  }
}

export function playElevatorDing(): void {
  playHotelTone(880, 0.28, 'sine', 0.09);
  window.setTimeout(() => playHotelTone(659, 0.42, 'sine', 0.08), 160);
}

export function playElevatorAlarm(): void {
  playHotelTone(420, 0.22, 'sawtooth', 0.07);
  window.setTimeout(() => playHotelTone(300, 0.25, 'sawtooth', 0.07), 180);
}

export function playKnockSound(): void {
  playHotelTone(140, 0.08, 'triangle', 0.14);
  window.setTimeout(() => playHotelTone(135, 0.08, 'triangle', 0.14), 140);
  window.setTimeout(() => playHotelTone(130, 0.09, 'triangle', 0.14), 280);
}
