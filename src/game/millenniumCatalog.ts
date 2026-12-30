import { MILLENNIUM_TOKENS } from './millenniumWorld3D';

export type MillenniumCategory =
  | 'achievements'
  | 'perks'
  | 'titles'
  | 'emotes'
  | 'collectibles'
  | 'challenges'
  | 'lore'
  | 'filters'
  | 'decor'
  | 'trivia';

export interface MillenniumItem {
  id: string;
  index: number; // 1..1000
  category: MillenniumCategory;
  name: string;
  description: string;
  rewardCash?: number;
  price?: number;
  statKey?: keyof MillenniumStats;
  statGoal?: number;
  colorHex?: string;
  choices?: string[];
  correctChoice?: number;
}

export interface MillenniumStats {
  steps: number;
  lockersHidden: number;
  breathSeconds: number;
  botsFlashed: number;
  tokensCollected: number;
  cratesOpened: number;
  jumps: number;
  fallsSurvived: number;
  triviaAnswered: number;
  emotesPlayed: number;
}

export interface MillenniumState {
  claimedIds: string[]; // Achievements, Challenges, Trivia solved, Collectibles claimed
  ownedIds: string[]; // Purchased Perks, Titles, Filters, Decor
  collectedTokenIds: string[];
  openedCrateIds: string[];
  equippedTitle: string | null;
  equippedLensColor: string | null; // CSS hex for flashlight tint / HUD visor tint
  equippedTrailColor: string | null;
  activeSpeedPerkUntil: number;
  activeStealthPerkUntil: number;
  stats: MillenniumStats;
}

export const MILLENNIUM_CATEGORY_META: {
  id: MillenniumCategory;
  label: string;
  count: number;
}[] = [
  { id: 'achievements', label: 'Achievements', count: 100 },
  { id: 'perks', label: 'Perks & Gear', count: 100 },
  { id: 'titles', label: 'Titles & Trails', count: 100 },
  { id: 'emotes', label: 'Emotes & SFX', count: 100 },
  { id: 'collectibles', label: 'Collectibles', count: 100 },
  { id: 'challenges', label: 'Challenges', count: 100 },
  { id: 'lore', label: 'Lore Files', count: 100 },
  { id: 'filters', label: 'Lenses & FX', count: 100 },
  { id: 'decor', label: 'Base Decor', count: 100 },
  { id: 'trivia', label: 'Night Trivia', count: 100 },
];

const CURATED_TRIVIA: { q: string; choices: string[]; ans: number }[] = [
  { q: 'Who always charges straight to your locker if he sees you climb inside?', choices: ['Withered Foxy', 'Toy Chica', 'Helpy', 'Balloon Boy'], ans: 0 },
  { q: 'Which key holds your breath inside a hiding locker?', choices: ['B or Shift', 'Backspace', 'Alt', 'CapsLock'], ans: 0 },
  { q: 'What happens if you sprint while entering a hiding locker?', choices: ['Loud door slam alerts bots', 'Instantly heals 100 HP', 'Unlocks infinite power', 'Spawns a car'], ans: 0 },
  { q: 'Where are 3D hiding lockers located across town?', choices: ['Pizzeria, Hotel Lobby, Bank & Precinct', 'Only inside the lake', 'Only on the Ferris Wheel', 'Under the road'], ans: 0 },
  { q: 'Which animatronic cannot be fooled by the Freddy mask in RP halls?', choices: ['Foxy', 'Freddy', 'Chica', 'Bonnie'], ans: 0 },
  { q: 'What tool temporarily stuns hunting animatronics for 5 seconds?', choices: ['Flashlight Stun Flash', 'Pizza Slice', 'Coffee Cup', 'Car Horn'], ans: 0 },
  { q: 'How many floors can the Fazbear Grand Hotel elevator climb?', choices: ['Up to 33 Floors', 'Only 2 Floors', '5 Floors', '100 Floors'], ans: 0 },
  { q: 'What is the payout for cracking & escaping with the Faz-National Bank gold bag?', choices: ['$150', '$10', '$5', '$2'], ans: 0 },
  { q: 'What opens automatically at high altitude or with Jump mid-air?', choices: ['Skydiver Parachute', 'Umbrella Hat', 'Jet Ski', 'Elevator Door'], ans: 0 },
  { q: 'What happens if breath runs empty while hiding inside a locker?', choices: ['Loud gasp alerts nearby bots', 'Locker teleports away', 'You fly upward', 'Nothing happens'], ans: 0 },
];

const LENS_PALETTE = [
  '#38bdf8', '#f59e0b', '#ef4444', '#22c55e', '#a855f7',
  '#ec4899', '#14b8a6', '#facc15', '#fb923c', '#818cf8',
];

const LOCATIONS_POOL = [
  'Pizzeria West Hall', 'Stage Alcove', 'Backroom Vault', 'Hotel Lobby',
  '33rd Floor Sky Lounge', 'Faz-National Bank', 'Whispering Lake Lighthouse',
  'Starlight Drive-In', 'Neon Skate Bowl', 'Faz-Space Observatory',
];

const BOT_POOL = [
  'Freddy Fazbear', 'Bonnie', 'Chica', 'Foxy', 'Springtrap',
  'Golden Freddy', 'Nightmare Freddy', 'Nightmare Bonnie', 'Spring Bonnie', 'Puppet',
];

// Build exact 1,000 distinct items (10 categories × 100 items each = 1,000 items!)
export const MILLENNIUM_CATALOG: MillenniumItem[] = (() => {
  const list: MillenniumItem[] = [];
  let idx = 1;

  // 1. 100 Achievements (indices 1..100)
  for (let i = 0; i < 100; i++) {
    const type = i % 5;
    const statKeys: (keyof MillenniumStats)[] = [
      'lockersHidden',
      'breathSeconds',
      'tokensCollected',
      'cratesOpened',
      'botsFlashed',
    ];
    const labels = [
      'Shadow Diver',
      'Iron Lungs',
      'Golden Token Hunter',
      'Supply Raider',
      'Flash Stun Master',
    ];
    const tier = Math.floor(i / 5) + 1;
    const goal = type === 1 ? tier * 6 : tier * 2;
    list.push({
      id: `ach_${i + 1}`,
      index: idx++,
      category: 'achievements',
      name: `${labels[type]} Tier ${tier}`,
      description:
        type === 0
          ? `Hide inside lockers ${goal} times without getting yanked out.`
          : type === 1
          ? `Hold your breath silently for ${goal} total seconds.`
          : type === 2
          ? `Collect ${goal} Golden Faz-Tokens across town.`
          : type === 3
          ? `Open ${goal} 3D Supply Crates or Terminals.`
          : `Stun animatronics ${goal} times with your flashlight.`,
      rewardCash: 15 + tier * 3,
      statKey: statKeys[type],
      statGoal: goal,
    });
  }

  // 2. 100 Perks & Gear (indices 101..200)
  const perkPrefixes = [
    'Turbo Espresso Shot', 'Silent Rubber Soles', 'Titanium Locker Latch', 'Lung Capacity Booster',
    'Overclocked Flash Cell', 'Night Vision Visor', 'Kinetic Spring Boots', 'Faz-Magnet Coil',
    'Stealth Fiber Cloak', 'Adrenaline Surge Pack',
  ];
  for (let i = 0; i < 100; i++) {
    const pName = perkPrefixes[i % perkPrefixes.length];
    const mk = Math.floor(i / 10) + 1;
    list.push({
      id: `perk_${i + 1}`,
      index: idx++,
      category: 'perks',
      name: `${pName} Mk.${mk}`,
      description:
        i % 2 === 0
          ? `Activates a ${(20 + mk * 4)}s sprint & agility boost across town.`
          : `Activates a ${(25 + mk * 5)}s silent locker & breath stealth boost.`,
      price: 15 + (i % 10) * 5,
    });
  }

  // 3. 100 Titles & Trails (indices 201..300)
  const titleWords = [
    'Nightwatch', 'Phantom', 'Vaultbreaker', 'Lockerguard', 'Starseeker',
    'Neonrunner', 'Shadowstep', 'Faz-Legend', 'Overlord', 'Specter',
  ];
  for (let i = 0; i < 100; i++) {
    const tWord = titleWords[i % titleWords.length];
    const rank = Math.floor(i / 10) + 1;
    list.push({
      id: `title_${i + 1}`,
      index: idx++,
      category: 'titles',
      name: `${tWord} Division ${rank}`,
      description: `Equippable player title badge & glowing aura color swatch.`,
      price: 10 + (i % 8) * 5,
      colorHex: LENS_PALETTE[i % LENS_PALETTE.length],
    });
  }

  // 4. 100 Emotes & SFX Quips (indices 301..400)
  const emoteRoots = [
    'Salute', 'Victory Chime', 'Spooky Laugh', 'Airhorn Blast', 'Laser Ping',
    'Radar Sweep', 'Stage Applause', 'Disco Groove', 'Sneak Tip-Toe', 'Fazbear Fanfare',
  ];
  for (let i = 0; i < 100; i++) {
    const er = emoteRoots[i % emoteRoots.length];
    const pitchVar = Math.floor(i / 10) + 1;
    list.push({
      id: `emote_${i + 1}`,
      index: idx++,
      category: 'emotes',
      name: `${er} #${pitchVar}`,
      description: `Plays synthesized Web Audio FX & broadcasts a live chat/world quip.`,
      colorHex: LENS_PALETTE[i % LENS_PALETTE.length],
    });
  }

  // 5. 100 Collectibles (50 3D Faz-Tokens + 50 Crate Relics) (indices 401..500)
  for (let i = 0; i < 100; i++) {
    if (i < MILLENNIUM_TOKENS.length) {
      const tok = MILLENNIUM_TOKENS[i];
      list.push({
        id: `col_${tok.id}`,
        index: idx++,
        category: 'collectibles',
        name: tok.label,
        description: `Physical 3D Golden Token located near (${tok.x}, ${tok.z}). Worth $${tok.rewardCash}!`,
        rewardCash: tok.rewardCash,
      });
    } else {
      const n = i - MILLENNIUM_TOKENS.length + 1;
      list.push({
        id: `col_relic_${n}`,
        index: idx++,
        category: 'collectibles',
        name: `Prototype Blueprint #${n}`,
        description: `Recovered schematic from ${LOCATIONS_POOL[n % LOCATIONS_POOL.length]} for ${BOT_POOL[n % BOT_POOL.length]}.`,
        rewardCash: 20,
        statKey: 'cratesOpened',
        statGoal: Math.ceil(n / 2),
      });
    }
  }

  // 6. 100 Challenges & Bounties (indices 501..600)
  for (let i = 0; i < 100; i++) {
    const loc = LOCATIONS_POOL[i % LOCATIONS_POOL.length];
    const bot = BOT_POOL[i % BOT_POOL.length];
    const round = Math.floor(i / 10) + 1;
    const keys: (keyof MillenniumStats)[] = ['jumps', 'steps', 'fallsSurvived', 'emotesPlayed', 'triviaAnswered'];
    const k = keys[i % keys.length];
    const goal = k === 'steps' ? round * 30 : round * 2;
    list.push({
      id: `chal_${i + 1}`,
      index: idx++,
      category: 'challenges',
      name: `Bounty #${i + 1}: ${loc}`,
      description: `Outsmart ${bot} at ${loc} — reach ${goal} ${k} to claim payout.`,
      rewardCash: 20 + round * 4,
      statKey: k,
      statGoal: goal,
    });
  }

  // 7. 100 Deep Lore Files (indices 601..700)
  for (let i = 0; i < 100; i++) {
    const bot = BOT_POOL[i % BOT_POOL.length];
    const loc = LOCATIONS_POOL[(i * 3) % LOCATIONS_POOL.length];
    const year = 1983 + (i % 15);
    list.push({
      id: `lore_${i + 1}`,
      index: idx++,
      category: 'lore',
      name: `Incident Log ${year}-${String(i + 1).padStart(3, '0')}`,
      description: `Encrypted tape from ${loc}: "${bot} optic sensors tracked movement toward emergency lockers at 0${(i % 5) + 1}:42 AM."`,
    });
  }

  // 8. 100 Atmospheric Lighting Lenses & Filters (indices 701..800)
  const filterModes = [
    'Cyan Tactical', 'Amber Old-School', 'Crimson Alert', 'Emerald Night-Ops', 'Ultraviolet Glow',
    'Hot Neon', 'Frostbyte', 'Solar Flare', 'Copper Sunset', 'Indigo Midnight',
  ];
  for (let i = 0; i < 100; i++) {
    const fName = filterModes[i % filterModes.length];
    const intensity = ((Math.floor(i / 10) + 1) * 10);
    list.push({
      id: `filter_${i + 1}`,
      index: idx++,
      category: 'filters',
      name: `${fName} Lens ${intensity}%`,
      description: `Tints your 3D flashlight beam & stealth HUD visor with custom color grading.`,
      price: 10 + (i % 5) * 5,
      colorHex: LENS_PALETTE[i % LENS_PALETTE.length],
    });
  }

  // 9. 100 Base Decor & Town Props (indices 801..900)
  const decorNames = [
    'Arcade Cabinet', 'Velvet Lounge Sofa', 'Neon Palm Lamp', 'Security Desk Monitor', 'Plush Toy Shelf',
    'Gold Trophy Case', 'Disco Ball Rig', 'Checkered Diner Booth', 'Vault Safe Replica', 'Stage Spotlight',
  ];
  for (let i = 0; i < 100; i++) {
    const dName = decorNames[i % decorNames.length];
    const ed = Math.floor(i / 10) + 1;
    list.push({
      id: `dec_${i + 1}`,
      index: idx++,
      category: 'decor',
      name: `${dName} Series ${ed}`,
      description: `Spawn a 3D prop directly at your current town coordinates.`,
      price: 15 + (i % 6) * 5,
      colorHex: LENS_PALETTE[i % LENS_PALETTE.length],
    });
  }

  // 10. 100 Night Trivia Challenges (indices 901..1000)
  for (let i = 0; i < 100; i++) {
    if (i < CURATED_TRIVIA.length) {
      const t = CURATED_TRIVIA[i];
      list.push({
        id: `triv_${i + 1}`,
        index: idx++,
        category: 'trivia',
        name: `Trivia Question #${i + 1}`,
        description: t.q,
        choices: t.choices,
        correctChoice: t.ans,
        rewardCash: 15,
      });
    } else {
      const n = i + 1;
      const loc = LOCATIONS_POOL[i % LOCATIONS_POOL.length];
      const bot = BOT_POOL[i % BOT_POOL.length];
      const tokReward = n % 5 === 0 ? 25 : 15;
      const variant = i % 3;
      const q =
        variant === 0
          ? `Which patrol sector corresponds to Security Log #${n - 10} (${loc})?`
          : variant === 1
          ? `Who is featured in Security File #${n} alongside ${loc}?`
          : `What cash reward drops from Milestone Faz-Token #${((i % 50) + 1)}?`;
      const choices =
        variant === 0
          ? [loc, LOCATIONS_POOL[(i + 1) % LOCATIONS_POOL.length], LOCATIONS_POOL[(i + 2) % LOCATIONS_POOL.length]]
          : variant === 1
          ? [bot, BOT_POOL[(i + 2) % BOT_POOL.length], BOT_POOL[(i + 4) % BOT_POOL.length]]
          : [`$${tokReward}`, '$3', '$999'];
      list.push({
        id: `triv_${n}`,
        index: idx++,
        category: 'trivia',
        name: `Trivia Question #${n}`,
        description: q,
        choices,
        correctChoice: 0,
        rewardCash: 15,
      });
    }
  }

  return list;
})();

const STORAGE_KEY = 'dutn_millennium_v1';

const DEFAULT_STATS: MillenniumStats = {
  steps: 0,
  lockersHidden: 0,
  breathSeconds: 0,
  botsFlashed: 0,
  tokensCollected: 0,
  cratesOpened: 0,
  jumps: 0,
  fallsSurvived: 0,
  triviaAnswered: 0,
  emotesPlayed: 0,
};

const DEFAULT_STATE: MillenniumState = {
  claimedIds: [],
  ownedIds: [],
  collectedTokenIds: [],
  openedCrateIds: [],
  equippedTitle: null,
  equippedLensColor: null,
  equippedTrailColor: null,
  activeSpeedPerkUntil: 0,
  activeStealthPerkUntil: 0,
  stats: { ...DEFAULT_STATS },
};

const listeners = new Set<(st: MillenniumState) => void>();

export function loadMillenniumState(): MillenniumState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, stats: { ...DEFAULT_STATS } };
    const p = JSON.parse(raw) as Partial<MillenniumState>;
    return {
      claimedIds: Array.isArray(p.claimedIds) ? p.claimedIds : [],
      ownedIds: Array.isArray(p.ownedIds) ? p.ownedIds : [],
      collectedTokenIds: Array.isArray(p.collectedTokenIds) ? p.collectedTokenIds : [],
      openedCrateIds: Array.isArray(p.openedCrateIds) ? p.openedCrateIds : [],
      equippedTitle: p.equippedTitle ?? null,
      equippedLensColor: p.equippedLensColor ?? null,
      equippedTrailColor: p.equippedTrailColor ?? null,
      activeSpeedPerkUntil: Number(p.activeSpeedPerkUntil) || 0,
      activeStealthPerkUntil: Number(p.activeStealthPerkUntil) || 0,
      stats: { ...DEFAULT_STATS, ...(p.stats || {}) },
    };
  } catch {
    return { ...DEFAULT_STATE, stats: { ...DEFAULT_STATS } };
  }
}

export function saveMillenniumState(st: MillenniumState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore storage quota errors
  }
  listeners.forEach((fn) => fn(st));
}

export function subscribeMillenniumState(fn: (st: MillenniumState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function recordMillenniumStat(
  key: keyof MillenniumStats,
  delta = 1
): MillenniumState {
  const cur = loadMillenniumState();
  const next: MillenniumState = {
    ...cur,
    stats: {
      ...cur.stats,
      [key]: Math.round(((cur.stats[key] || 0) + delta) * 10) / 10,
    },
  };
  saveMillenniumState(next);
  return next;
}

export function markTokenCollected(tokenId: string): boolean {
  const cur = loadMillenniumState();
  if (cur.collectedTokenIds.includes(tokenId)) return false;
  const colId = `col_${tokenId}`;
  const next: MillenniumState = {
    ...cur,
    collectedTokenIds: [...cur.collectedTokenIds, tokenId],
    claimedIds: cur.claimedIds.includes(colId) ? cur.claimedIds : [...cur.claimedIds, colId],
    stats: {
      ...cur.stats,
      tokensCollected: cur.stats.tokensCollected + 1,
    },
  };
  saveMillenniumState(next);
  return true;
}

export function markCrateOpened(crateId: string): boolean {
  const cur = loadMillenniumState();
  if (cur.openedCrateIds.includes(crateId)) return false;
  const next: MillenniumState = {
    ...cur,
    openedCrateIds: [...cur.openedCrateIds, crateId],
    stats: {
      ...cur.stats,
      cratesOpened: cur.stats.cratesOpened + 1,
    },
  };
  saveMillenniumState(next);
  return true;
}

export function claimMillenniumReward(itemId: string): number {
  const cur = loadMillenniumState();
  if (cur.claimedIds.includes(itemId)) return 0;
  const item = MILLENNIUM_CATALOG.find((x) => x.id === itemId);
  if (!item) return 0;
  if (item.statKey && item.statGoal && (cur.stats[item.statKey] || 0) < item.statGoal) {
    return 0;
  }
  const reward = item.rewardCash ?? 15;
  saveMillenniumState({
    ...cur,
    claimedIds: [...cur.claimedIds, itemId],
  });
  return reward;
}

export function unlockOrActivateItem(item: MillenniumItem): MillenniumState {
  const cur = loadMillenniumState();
  const owned = cur.ownedIds.includes(item.id)
    ? cur.ownedIds
    : [...cur.ownedIds, item.id];

  const now = Date.now();
  const next: MillenniumState = {
    ...cur,
    ownedIds: owned,
  };
  if (item.category === 'titles') {
    next.equippedTitle = item.name;
    next.equippedTrailColor = item.colorHex ?? null;
  } else if (item.category === 'filters') {
    next.equippedLensColor = item.colorHex ?? null;
  } else if (item.category === 'perks') {
    if (item.index % 2 === 1) {
      next.activeSpeedPerkUntil = Math.max(cur.activeSpeedPerkUntil, now + 30_000);
    } else {
      next.activeStealthPerkUntil = Math.max(cur.activeStealthPerkUntil, now + 35_000);
    }
  }
  saveMillenniumState(next);
  return next;
}

export function solveMillenniumTrivia(itemId: string, chosenIdx: number): {
  correct: boolean;
  reward: number;
} {
  const cur = loadMillenniumState();
  if (cur.claimedIds.includes(itemId)) return { correct: false, reward: 0 };
  const item = MILLENNIUM_CATALOG.find((x) => x.id === itemId);
  if (!item || item.category !== 'trivia') return { correct: false, reward: 0 };
  if (chosenIdx !== (item.correctChoice ?? 0)) return { correct: false, reward: 0 };
  const reward = item.rewardCash ?? 15;
  saveMillenniumState({
    ...cur,
    claimedIds: [...cur.claimedIds, itemId],
    stats: {
      ...cur.stats,
      triviaAnswered: cur.stats.triviaAnswered + 1,
    },
  });
  return { correct: true, reward };
}
