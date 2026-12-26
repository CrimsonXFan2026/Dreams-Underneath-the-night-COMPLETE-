export type ShopItemId =
  | 'battery_pack'
  | 'spare_fuse'
  | 'fizzy_pack'
  | 'flashlight_capacitor'
  | 'golden_wrench'
  | 'vent_cooler';

export interface ShopGearState {
  batteryPacks: number;
  spareFuses: number;
  fizzyPacks: number;
  flashlightCapacitor: boolean;
  goldenWrench: boolean;
  ventCooler: boolean;
}

export interface ShopCatalogItem {
  id: ShopItemId;
  name: string;
  price: number;
  kind: 'consumable' | 'upgrade';
  maxCount?: number;
  effect2D: string;
  effect3D: string;
}

export const DEFAULT_SHOP_GEAR: ShopGearState = {
  batteryPacks: 0,
  spareFuses: 0,
  fizzyPacks: 0,
  flashlightCapacitor: false,
  goldenWrench: false,
  ventCooler: false,
};

export const SHOP_CATALOG: ShopCatalogItem[] = [
  {
    id: 'battery_pack',
    name: 'Reserve Battery Pack',
    price: 20,
    kind: 'consumable',
    maxCount: 5,
    effect2D: '2D Nightshift: Use from quick bar for +30% Power',
    effect3D: '3D Nightshift: Spawns extra Battery Cell in hotbar',
  },
  {
    id: 'spare_fuse',
    name: 'Heavy-Duty Spare Fuse',
    price: 25,
    kind: 'consumable',
    maxCount: 5,
    effect2D: '2D Nightshift: Instant Light Fail reboot +15% Power',
    effect3D: '3D Nightshift: Spawns extra Spare Fuse in hotbar',
  },
  {
    id: 'fizzy_pack',
    name: 'Fizzy Faz Overdrive',
    price: 25,
    kind: 'consumable',
    maxCount: 5,
    effect2D: '2D Nightshift: Stuns door animatronics +3s & clears 1 Desk Mini',
    effect3D: '3D Nightshift: Spawns extra Energy Soda in hotbar',
  },
  {
    id: 'flashlight_capacitor',
    name: 'Flashlight Super-Capacitor',
    price: 60,
    kind: 'upgrade',
    effect2D: '2D Nightshift: 24 flashes before Light Fail & lower flash drain',
    effect3D: '3D Nightshift: Prevents Light Fail & reduces flash drain 40%',
  },
  {
    id: 'golden_wrench',
    name: 'Golden Faz-Wrench',
    price: 80,
    kind: 'upgrade',
    effect2D: '2D Nightshift: 2x Generator & Flashlight Reboot speed',
    effect3D: '3D Nightshift: +85% faster task completion on all rooms',
  },
  {
    id: 'vent_cooler',
    name: 'Cryo Vent Regulator',
    price: 75,
    kind: 'upgrade',
    effect2D: '2D Nightshift: 22s vent door limit & lower cam/vent power drain',
    effect3D: '3D Nightshift: Cuts door & camera tablet drain by 35%',
  },
];

const SHOP_GEAR_KEY = 'dutn_shop_gear_v1';

export function sanitizeShopGear(raw: unknown): ShopGearState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SHOP_GEAR };
  const r = raw as Record<string, unknown>;
  const clampInt = (v: unknown, max: number) => {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(max, n));
  };
  return {
    batteryPacks: clampInt(r.batteryPacks, 5),
    spareFuses: clampInt(r.spareFuses, 5),
    fizzyPacks: clampInt(r.fizzyPacks, 5),
    flashlightCapacitor: Boolean(r.flashlightCapacitor),
    goldenWrench: Boolean(r.goldenWrench),
    ventCooler: Boolean(r.ventCooler),
  };
}

export function loadShopGear(): ShopGearState {
  try {
    const raw = window.localStorage.getItem(SHOP_GEAR_KEY);
    if (raw) {
      return sanitizeShopGear(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SHOP_GEAR };
}

export function saveShopGear(gear: ShopGearState): void {
  try {
    window.localStorage.setItem(SHOP_GEAR_KEY, JSON.stringify(sanitizeShopGear(gear)));
  } catch {
    // ignore storage errors
  }
}

export function purchaseShopItem(
  gear: ShopGearState,
  cash: number,
  itemId: ShopItemId
): { ok: boolean; nextGear: ShopGearState; nextCash: number; message: string } {
  const item = SHOP_CATALOG.find((i) => i.id === itemId);
  if (!item) return { ok: false, nextGear: gear, nextCash: cash, message: 'Unknown item.' };
  if (cash < item.price) {
    return { ok: false, nextGear: gear, nextCash: cash, message: `Need $${item.price} to buy ${item.name}.` };
  }

  const next = { ...gear };
  if (itemId === 'battery_pack') {
    if (next.batteryPacks >= 5) return { ok: false, nextGear: gear, nextCash: cash, message: 'Battery Packs full (5/5).' };
    next.batteryPacks += 1;
  } else if (itemId === 'spare_fuse') {
    if (next.spareFuses >= 5) return { ok: false, nextGear: gear, nextCash: cash, message: 'Spare Fuses full (5/5).' };
    next.spareFuses += 1;
  } else if (itemId === 'fizzy_pack') {
    if (next.fizzyPacks >= 5) return { ok: false, nextGear: gear, nextCash: cash, message: 'Fizzy Faz Packs full (5/5).' };
    next.fizzyPacks += 1;
  } else if (itemId === 'flashlight_capacitor') {
    if (next.flashlightCapacitor) return { ok: false, nextGear: gear, nextCash: cash, message: 'Already owned!' };
    next.flashlightCapacitor = true;
  } else if (itemId === 'golden_wrench') {
    if (next.goldenWrench) return { ok: false, nextGear: gear, nextCash: cash, message: 'Already owned!' };
    next.goldenWrench = true;
  } else if (itemId === 'vent_cooler') {
    if (next.ventCooler) return { ok: false, nextGear: gear, nextCash: cash, message: 'Already owned!' };
    next.ventCooler = true;
  }

  return {
    ok: true,
    nextGear: next,
    nextCash: cash - item.price,
    message: `Bought ${item.name}! Ready for 2D & 3D Nightshifts.`,
  };
}
