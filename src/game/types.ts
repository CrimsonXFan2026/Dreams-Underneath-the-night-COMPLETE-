import spriteManifest from '../spriteManifest.json';

export type GameScreen =
  | 'TITLE'
  | 'PLAYING'
  | 'FREE_ROAM'
  | 'FREEDOM'
  | 'LOADING_WORK'
  | 'LOADING_FREEDOM'
  | 'LOADING_FREEROAM'
  | 'ONLINE_BROWSER'
  | 'ONLINE_GAME'
  | 'JUMPSCARE'
  | 'GAME_OVER'
  | 'NIGHT_COMPLETE';
export type OfficeView = 'FRONT' | 'RIGHT';

export type ClassicAnimatronicId = 'freddy' | 'bonnie' | 'chica' | 'foxy';
export type ExtraAnimatronicId =
  | 'cupcake'
  | 'fredbear'
  | 'n_freddy'
  | 'n_bonnie'
  | 'spring_bonnie'
  | 'springtrap'
  | 'w_foxy_alt'
  | 'w_chica_alt'
  | 'n_chica'
  | 'w_golden_freddy';

export type AnimatronicId = ClassicAnimatronicId | ExtraAnimatronicId;

export type VentId = 'VENT_WEST' | 'VENT_CENTER' | 'VENT_EAST';
export type VentDoorId = 'west' | 'east';

export type LocationId =
  | 'CAM_1A'
  | 'CAM_1B'
  | 'CAM_2A'
  | 'CAM_2B'
  | 'CAM_3'
  | VentId
  | 'OFFICE_FRONT'
  | 'OFFICE_RIGHT'
  | 'GONE_NIGHT';

export interface CameraDef {
  id: 'CAM_1A' | 'CAM_1B' | 'CAM_2A' | 'CAM_2B' | 'CAM_3';
  code: string;
  label: string;
  mapX: number;
  mapY: number;
  desc: string;
}

export interface VentDef {
  id: VentId;
  code: string;
  label: string;
  door: VentDoorId | null;
}

export interface AnimatronicState {
  id: AnimatronicId;
  name: string;
  location: LocationId;
  path: LocationId[];
  pathIndex: number;
  aiLevel: number; // 1-20
  moveCooldown: number;
  attackTimer: number;
  stunTimer: number;
  maskLeaveTimer: number;
  flashAnimTimer: number;
  passingBy: boolean;
  passProgress: number;
  color: string;
  usesMaskToLeave: boolean;
  routeType: 'door' | 'vent';
  hidingStops: boolean;
  hidingOnly: boolean;
  flashOnly: boolean;
  flashSendsBack: boolean;
  leaveAfterStun?: boolean;
}

export interface ExtraModifiers {
  arMask: boolean;
  fasterNights: boolean;
  infinitePower: boolean;
  aggressiveFoxy?: boolean;
  blackoutShift?: boolean;
  overclockedAi?: boolean;
}

export interface FreedomStats {
  hunger: number; // 0..100 (100 = full)
  energy: number; // 0..100 (100 = well rested)
  cash: number;
  ownedHouse?: boolean;
  ownedHotel?: boolean;
}

export interface GameOptions {
  muted: boolean;
  scanlines: boolean;
  difficulty: 'normal' | 'hard';
  lookSensitivity: number;
  joystickStyle: 'original' | 'roblox';
  lookClickButton: 'left' | 'right';
  graphicsQuality: 'low' | 'medium' | 'high';
  lockedUsername?: string;
  avatarSkin?: string;
}

export interface SavedProgress {
  highestNight: number;
  nightsCleared: number;
  bestTimeLabel: string;
  fiveNightsBeaten?: boolean;
}

export interface ExtraCharMeta {
  id: ExtraAnimatronicId;
  name: string;
  tag: string;
  rule: string;
  color: string;
  defaultAi: number;
}

export const EXTRA_CHARACTERS: ExtraCharMeta[] = [
  {
    id: 'cupcake',
    name: 'Nightmare Cupcake',
    tag: 'Vents',
    rule: 'Zap in vent or close vent door (max 2 closed; closed too long = bursts out!). Hiding stops him only before he enters the office.',
    color: '#d946ef',
    defaultAi: 8,
  },
  {
    id: 'fredbear',
    name: 'Fredbear',
    tag: 'Vents',
    rule: 'Uses the vents. Close the vent door or zap him. Hiding does NOT stop him.',
    color: '#eab308',
    defaultAi: 8,
  },
  {
    id: 'n_freddy',
    name: 'Nightmare Freddy',
    tag: 'Door',
    rule: 'Walks into your room through the door. ONLY hiding stops him.',
    color: '#b45309',
    defaultAi: 7,
  },
  {
    id: 'n_bonnie',
    name: 'Nightmare Bonnie',
    tag: 'Door + Desk',
    rule: 'ONLY hiding stops him. Up to 4 tiny versions appear on your desk—if all 4 appear you die. Keep flashing to clear them.',
    color: '#7c3aed',
    defaultAi: 8,
  },
  {
    id: 'spring_bonnie',
    name: 'Spring Bonnie',
    tag: 'Door',
    rule: 'Enters through the door. ONLY hiding stops him.',
    color: '#ca8a04',
    defaultAi: 7,
  },
  {
    id: 'springtrap',
    name: 'Springtrap',
    tag: 'Vents',
    rule: 'Uses the vents. Zap him or close the vent door (don’t keep it closed too long!).',
    color: '#84cc16',
    defaultAi: 9,
  },
  {
    id: 'w_foxy_alt',
    name: 'Withered Foxy (Pixel)',
    tag: 'Door',
    rule: 'Hiding works OR wear the Freddy mask to make him leave.',
    color: '#dc2626',
    defaultAi: 8,
  },
  {
    id: 'w_chica_alt',
    name: 'Withered Chica (Pixel)',
    tag: 'Door',
    rule: 'Flash her when she reaches the door to drive her back.',
    color: '#facc15',
    defaultAi: 8,
  },
  {
    id: 'n_chica',
    name: 'Nightmare Chica',
    tag: 'Door',
    rule: 'ONLY flashing works. Mask and hiding will NOT stop her.',
    color: '#f59e0b',
    defaultAi: 9,
  },
  {
    id: 'w_golden_freddy',
    name: 'Golden Freddy',
    tag: 'Door',
    rule: 'Bonus roster animatronic. Flash him or put on the mask to send him away.',
    color: '#fbbf24',
    defaultAi: 7,
  },
];

export const ASSETS = {
  jumpscareSfx: './assets/aistudio/fnaf-plus-v5-jumpscare-sound-effect_3cc35fc7.mp3',
  lockerSfx: './assets/aistudio/baldi-locker-made-with-Voicemod_849378d0.mp3',
  windUpSfx: './assets/aistudio/fnaf-2-music-box-wind-up-made-with-Voicemod_40cd606a.mp3',
  nightClearSfx: './assets/aistudio/4-sonic-the-hedgehog-stage-act-clear-theme_2026-12-25_14_02_0a48999a.wav',
  powerdownSfx: './assets/aistudio/powerdown_12945f4e.mp3',
  freddyMusicBoxSfx: './assets/aistudio/fnaf-freddys-music-box_69dc7653.mp3',
  startScreen: './assets/aistudio/file_000000002ff881f5a9c9826b84f8ce30_27117c8b.png',
  deathScreen: './assets/aistudio/file_00000000a60c81f586ec9f2b2ce4b397_4b4bb35f.png',
  officeFront: './assets/aistudio/images__5__e476b45f.jpeg',
  officeRight: './assets/aistudio/file_000000002dfc81f9ad8bdea803563c14_da640be2.png',

  cameraTablet: './assets/processed/camera_tablet.png',
  cameraTabletBlue: './assets/processed/camera_tablet_blue.png',
  cameraTabletRed: './assets/processed/camera_tablet_red.png',
  ownerBook: './assets/processed/owner_book.png',
  hidingGrate: './assets/processed/hiding_grate.png',
  maskFrames: [
    './assets/processed/mask_0.png',
    './assets/processed/mask_1.png',
    './assets/processed/mask_2.png',
    './assets/processed/mask_3.png',
  ],
} as const;

export const SPRITE_COUNTS = spriteManifest as Record<
  AnimatronicId,
  { flash: number; walk: number; jump: number; rtwalk?: number }
>;

export function getSpriteFrame(
  id: AnimatronicId,
  row: 'flash' | 'walk' | 'jump' | 'rtwalk',
  frame: number
): string {
  const counts = SPRITE_COUNTS[id];
  const actualRow = row === 'rtwalk' && !counts.rtwalk ? 'walk' : row;
  const max = counts[actualRow] ?? 1;
  const idx = ((Math.floor(frame) % max) + max) % max;
  return `./assets/processed/sprites/${id}/${actualRow}/${idx}.png`;
}

export const CAMERAS: CameraDef[] = [
  { id: 'CAM_1A', code: '1A', label: 'Show Stage', mapX: 50, mapY: 16, desc: 'Main stage overlooking dining floor.' },
  { id: 'CAM_1B', code: '1B', label: 'Dining Area', mapX: 50, mapY: 42, desc: 'Abandoned tables and party banners.' },
  { id: 'CAM_2A', code: '2A', label: 'Left Hall', mapX: 22, mapY: 64, desc: 'Direct corridor to front office door.' },
  { id: 'CAM_2B', code: '2B', label: 'Right Hall', mapX: 78, mapY: 64, desc: 'Back hallway leading to rear door.' },
  { id: 'CAM_3', code: '3', label: 'Pirate Cove', mapX: 16, mapY: 32, desc: 'Curved alcove. Watch for Foxy.' },
];

export const VENTS: VentDef[] = [
  { id: 'VENT_WEST', code: 'V1', label: 'West Duct', door: 'west' },
  { id: 'VENT_CENTER', code: 'V2', label: 'Center Duct', door: null },
  { id: 'VENT_EAST', code: 'V3', label: 'East Duct', door: 'east' },
];

export const ANIMATRONIC_NAMES: Record<AnimatronicId, string> = {
  freddy: 'Withered Freddy',
  bonnie: 'Withered Bonnie',
  chica: 'Withered Chica',
  foxy: 'Withered Foxy',
  cupcake: 'Nightmare Cupcake',
  fredbear: 'Fredbear',
  n_freddy: 'Nightmare Freddy',
  n_bonnie: 'Nightmare Bonnie',
  spring_bonnie: 'Spring Bonnie',
  springtrap: 'Springtrap',
  w_foxy_alt: 'Withered Foxy (Pixel)',
  w_chica_alt: 'Withered Chica (Pixel)',
  n_chica: 'Nightmare Chica',
  w_golden_freddy: 'Golden Freddy',
};

export const ANIMATRONIC_COLORS: Record<AnimatronicId, string> = {
  freddy: '#c27b3a',
  bonnie: '#8868d6',
  chica: '#d8b434',
  foxy: '#d94848',
  cupcake: '#d946ef',
  fredbear: '#eab308',
  n_freddy: '#b45309',
  n_bonnie: '#7c3aed',
  spring_bonnie: '#ca8a04',
  springtrap: '#84cc16',
  w_foxy_alt: '#dc2626',
  w_chica_alt: '#facc15',
  n_chica: '#f59e0b',
  w_golden_freddy: '#fbbf24',
};

export const NIGHT_DURATION_SECONDS = 180;
export const NIGHT_END_HOUR = 8; // 12:00 AM -> 8:00 AM
export const FREE_ROAM_UNLOCK_NIGHTS = 4;
export const OFFICE_INACTIVITY_JUMPSCARE_SECONDS = 15;
export const STUN_DURATION_SECONDS = 12;
export const FLASH_LEAVE_DELAY_SECONDS = 10;
export const FOXY_GRATE_TIME_SECONDS = 10;
export const FOXY_FLASHES_NEEDED = 12;
export const VENT_DOOR_OVERLOAD_SECONDS = 14; // Closing a vent door too long causes a vent breach!

export function createInitialAnimatronics(
  night: number,
  difficulty: 'normal' | 'hard'
): AnimatronicState[] {
  const mult = difficulty === 'hard' ? 1.35 : 1;
  const lvl = (base: number) => Math.min(20, Math.round((base + (night - 1) * 2.5) * mult));

  return [
    {
      id: 'freddy',
      name: ANIMATRONIC_NAMES.freddy,
      location: 'CAM_1A',
      path: ['CAM_1A', 'CAM_1B', 'CAM_2A', 'OFFICE_FRONT'],
      pathIndex: 0,
      aiLevel: lvl(3),
      moveCooldown: Math.max(9, 18 - night * 1.4),
      attackTimer: 0,
      stunTimer: 0,
      maskLeaveTimer: 0,
      flashAnimTimer: 0,
      passingBy: false,
      passProgress: 0,
      color: ANIMATRONIC_COLORS.freddy,
      usesMaskToLeave: true,
      routeType: 'door',
      hidingStops: true,
      hidingOnly: false,
      flashOnly: false,
      flashSendsBack: false,
    },
    {
      id: 'bonnie',
      name: ANIMATRONIC_NAMES.bonnie,
      location: 'CAM_1A',
      path: ['CAM_1A', 'CAM_1B', 'CAM_2A', 'OFFICE_FRONT'],
      pathIndex: 0,
      aiLevel: lvl(5),
      moveCooldown: Math.max(7, 13 - night * 1.1),
      attackTimer: 0,
      stunTimer: 0,
      maskLeaveTimer: 0,
      flashAnimTimer: 0,
      passingBy: false,
      passProgress: 0,
      color: ANIMATRONIC_COLORS.bonnie,
      usesMaskToLeave: true,
      routeType: 'door',
      hidingStops: true,
      hidingOnly: false,
      flashOnly: false,
      flashSendsBack: false,
    },
    {
      id: 'chica',
      name: ANIMATRONIC_NAMES.chica,
      location: 'CAM_1A',
      path: ['CAM_1A', 'CAM_1B', 'CAM_2B', 'OFFICE_RIGHT'],
      pathIndex: 0,
      aiLevel: lvl(4),
      moveCooldown: Math.max(8, 15 - night * 1.2),
      attackTimer: 0,
      stunTimer: 0,
      maskLeaveTimer: 0,
      flashAnimTimer: 0,
      passingBy: false,
      passProgress: 0,
      color: ANIMATRONIC_COLORS.chica,
      usesMaskToLeave: true,
      routeType: 'door',
      hidingStops: true,
      hidingOnly: false,
      flashOnly: false,
      flashSendsBack: false,
    },
    {
      id: 'foxy',
      name: ANIMATRONIC_NAMES.foxy,
      location: 'CAM_3',
      path: ['CAM_3', 'CAM_2A', 'OFFICE_FRONT'],
      pathIndex: 0,
      aiLevel: lvl(5),
      moveCooldown: Math.max(10, 17 - night * 1.2),
      attackTimer: 0,
      stunTimer: 0,
      maskLeaveTimer: 0,
      flashAnimTimer: 0,
      passingBy: false,
      passProgress: 0,
      color: ANIMATRONIC_COLORS.foxy,
      usesMaskToLeave: false,
      routeType: 'door',
      hidingStops: false,
      hidingOnly: false,
      flashOnly: false,
      flashSendsBack: true,
    },
  ];
}

export function createCustomAnimatronics(
  roster: Partial<Record<AnimatronicId, number>>
): AnimatronicState[] {
  const list: AnimatronicState[] = [];
  const baseDefaults = createInitialAnimatronics(5, 'normal');

  for (const b of baseDefaults) {
    const ai = roster[b.id] ?? 0;
    if (ai > 0) {
      list.push({ ...b, aiLevel: ai, moveCooldown: Math.max(5.5, 16 - ai * 0.45) });
    }
  }

  const pushExtra = (
    id: ExtraAnimatronicId,
    path: LocationId[],
    cfg: {
      routeType: 'door' | 'vent';
      usesMaskToLeave: boolean;
      hidingStops: boolean;
      hidingOnly: boolean;
      flashOnly: boolean;
      flashSendsBack: boolean;
    }
  ) => {
    const ai = roster[id] ?? 0;
    if (ai <= 0) return;
    list.push({
      id,
      name: ANIMATRONIC_NAMES[id],
      location: path[0],
      path,
      pathIndex: 0,
      aiLevel: ai,
      moveCooldown: Math.max(5, 16 - ai * 0.45) + Math.random() * 2.5,
      attackTimer: 0,
      stunTimer: 0,
      maskLeaveTimer: 0,
      flashAnimTimer: 0,
      passingBy: false,
      passProgress: 0,
      color: ANIMATRONIC_COLORS[id],
      ...cfg,
    });
  };

  pushExtra('cupcake', ['VENT_CENTER', 'VENT_WEST', 'OFFICE_FRONT'], {
    routeType: 'vent',
    usesMaskToLeave: false,
    hidingStops: true, // stops him ONLY if not already in the office (enforced in loop)
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('fredbear', ['VENT_CENTER', 'VENT_EAST', 'OFFICE_RIGHT'], {
    routeType: 'vent',
    usesMaskToLeave: false,
    hidingStops: false, // hiding does NOT stop Fredbear!
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('n_freddy', ['CAM_1A', 'CAM_1B', 'CAM_2A', 'OFFICE_FRONT'], {
    routeType: 'door',
    usesMaskToLeave: false,
    hidingStops: true,
    hidingOnly: true, // ONLY hiding stops him
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('n_bonnie', ['CAM_1A', 'CAM_2A', 'OFFICE_FRONT'], {
    routeType: 'door',
    usesMaskToLeave: false,
    hidingStops: true,
    hidingOnly: true, // ONLY hiding stops him + spawns 4 tiny desk minis
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('spring_bonnie', ['CAM_1A', 'CAM_2B', 'OFFICE_RIGHT'], {
    routeType: 'door',
    usesMaskToLeave: false,
    hidingStops: true,
    hidingOnly: true, // ONLY hiding stops him
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('springtrap', ['VENT_CENTER', 'VENT_WEST', 'OFFICE_FRONT'], {
    routeType: 'vent',
    usesMaskToLeave: false,
    hidingStops: false, // vents only
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('w_foxy_alt', ['CAM_3', 'CAM_2A', 'OFFICE_FRONT'], {
    routeType: 'door',
    usesMaskToLeave: true, // hiding OR mask works!
    hidingStops: true,
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: false,
  });

  pushExtra('w_chica_alt', ['CAM_1A', 'CAM_1B', 'CAM_2B', 'OFFICE_RIGHT'], {
    routeType: 'door',
    usesMaskToLeave: false,
    hidingStops: false,
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: true, // flash her!
  });

  pushExtra('n_chica', ['CAM_1B', 'CAM_2B', 'OFFICE_RIGHT'], {
    routeType: 'door',
    usesMaskToLeave: false,
    hidingStops: false,
    hidingOnly: false,
    flashOnly: true, // ONLY flashing works!
    flashSendsBack: true,
  });

  pushExtra('w_golden_freddy', ['CAM_1A', 'CAM_2A', 'OFFICE_FRONT'], {
    routeType: 'door',
    usesMaskToLeave: true,
    hidingStops: false,
    hidingOnly: false,
    flashOnly: false,
    flashSendsBack: true,
  });

  return list;
}

export function formatNightTime(elapsedSeconds: number): string {
  const clamped = Math.max(0, Math.min(NIGHT_DURATION_SECONDS, elapsedSeconds));
  const totalHours = (clamped / NIGHT_DURATION_SECONDS) * NIGHT_END_HOUR;
  const hourInt = Math.floor(totalHours);
  const minute = Math.floor((totalHours - hourInt) * 60);
  if (hourInt >= NIGHT_END_HOUR) return '8:00 AM';
  const displayHour = hourInt === 0 ? 12 : hourInt;
  return `${displayHour}:${minute.toString().padStart(2, '0')} AM`;
}

export function formatHourHeader(elapsedSeconds: number): string {
  const clamped = Math.max(0, Math.min(NIGHT_DURATION_SECONDS, elapsedSeconds));
  const hourInt = Math.floor((clamped / NIGHT_DURATION_SECONDS) * NIGHT_END_HOUR);
  if (hourInt >= NIGHT_END_HOUR) return '8 AM';
  return `${hourInt === 0 ? 12 : hourInt} AM`;
}
