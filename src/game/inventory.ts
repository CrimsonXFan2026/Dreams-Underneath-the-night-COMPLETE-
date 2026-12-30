import { useEffect, useState } from 'react';

export type InventoryItemId =
  | 'flashlight'
  | 'cam_tablet'
  | 'battery_cell'
  | 'energy_soda'
  | 'wrench'
  | 'vent_remote'
  | 'spare_fuse'
  | 'car_key'
  | 'pizza_slice'
  | 'coffee_cup'
  | 'donut'
  | 'first_aid'
  | 'walkie'
  | 'megaphone'
  | 'stun_baton'
  | 'knife';

export interface InventoryItem {
  id: InventoryItemId;
  name: string;
  shortName: string;
  description: string;
  count: number;
  maxStack: number;
  consumable: boolean;
  accent: 'amber' | 'sky' | 'emerald' | 'red' | 'stone';
}

export const PC_SLOT_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'] as const;
export const PHONE_SLOT_LABELS = ['1', '2', '3', '4', '5', '6'] as const;

export const ITEM_CATALOG: Record<InventoryItemId, Omit<InventoryItem, 'count'>> = {
  flashlight: {
    id: 'flashlight',
    name: 'Flashlight',
    shortName: 'Light',
    description: 'Press Use or F to shine / stun',
    maxStack: 1,
    consumable: false,
    accent: 'amber',
  },
  cam_tablet: {
    id: 'cam_tablet',
    name: 'Cam Monitor',
    shortName: 'Cams',
    description: 'Open portable camera feed',
    maxStack: 1,
    consumable: false,
    accent: 'amber',
  },
  battery_cell: {
    id: 'battery_cell',
    name: 'Battery Cell',
    shortName: 'Battery',
    description: 'Use to restore +25% Power',
    maxStack: 5,
    consumable: true,
    accent: 'emerald',
  },
  energy_soda: {
    id: 'energy_soda',
    name: 'Fizzy Faz',
    shortName: 'Soda',
    description: 'Restore Stamina / Energy & speed',
    maxStack: 5,
    consumable: true,
    accent: 'sky',
  },
  wrench: {
    id: 'wrench',
    name: 'Repair Wrench',
    shortName: 'Wrench',
    description: 'Hold for faster task repairs',
    maxStack: 1,
    consumable: false,
    accent: 'stone',
  },
  vent_remote: {
    id: 'vent_remote',
    name: 'Vent Scanner',
    shortName: 'Vents',
    description: 'Quick-check vent monitor',
    maxStack: 1,
    consumable: false,
    accent: 'sky',
  },
  spare_fuse: {
    id: 'spare_fuse',
    name: 'Spare Fuse',
    shortName: 'Fuse',
    description: 'Use for +15% emergency power',
    maxStack: 3,
    consumable: true,
    accent: 'red',
  },
  car_key: {
    id: 'car_key',
    name: 'Car Key',
    shortName: 'Key',
    description: 'Use near your car to drive',
    maxStack: 1,
    consumable: false,
    accent: 'red',
  },
  pizza_slice: {
    id: 'pizza_slice',
    name: 'Faz-Pizza',
    shortName: 'Pizza',
    description: 'Eat for +35% Hunger',
    maxStack: 5,
    consumable: true,
    accent: 'amber',
  },
  coffee_cup: {
    id: 'coffee_cup',
    name: 'Night Coffee',
    shortName: 'Coffee',
    description: 'Drink for +40% Energy',
    maxStack: 5,
    consumable: true,
    accent: 'emerald',
  },
  donut: {
    id: 'donut',
    name: 'Glazed Donut',
    shortName: 'Donut',
    description: 'Snack for +22% Hunger',
    maxStack: 5,
    consumable: true,
    accent: 'amber',
  },
  first_aid: {
    id: 'first_aid',
    name: 'Med Kit',
    shortName: 'MedKit',
    description: 'Boost Hunger & Energy (+25%)',
    maxStack: 3,
    consumable: true,
    accent: 'emerald',
  },
  walkie: {
    id: 'walkie',
    name: 'Car Tracker',
    shortName: 'Tracker',
    description: 'Ping distance to car & diner',
    maxStack: 1,
    consumable: false,
    accent: 'sky',
  },
  megaphone: {
    id: 'megaphone',
    name: 'Party Horn',
    shortName: 'Horn',
    description: 'Play sound & alert nearby players',
    maxStack: 1,
    consumable: false,
    accent: 'amber',
  },
  stun_baton: {
    id: 'stun_baton',
    name: 'Stun Baton',
    shortName: 'Strike',
    description: 'Stun rivals in Infection mode',
    maxStack: 1,
    consumable: false,
    accent: 'red',
  },
  knife: {
    id: 'knife',
    name: 'Knife',
    shortName: 'Knife',
    description: 'Required for animatronics to kill',
    maxStack: 1,
    consumable: false,
    accent: 'red',
  },
};

export function createItem(id: InventoryItemId, count = 1): InventoryItem {
  const meta = ITEM_CATALOG[id];
  return {
    ...meta,
    count: Math.max(1, Math.min(meta.maxStack, count)),
  };
}

/**
 * Detects whether the current device is a phone (limited to 5 slots)
 * vs PC / Chromebook / desktop (10 slots: 1,2,3,4,5,6,7,8,9,0).
 */
export function detectPhoneDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/CrOS/i.test(ua)) return false;
  const isPhoneUa = /iPhone|iPod|IEMobile|Opera Mini|Windows Phone|Android.*Mobile/i.test(ua);
  if (isPhoneUa) return true;

  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;

  // Phone-sized touch viewport without desktop mouse/trackpad
  if (coarse && !fine && shortSide < 640) return true;
  if (navigator.maxTouchPoints > 0 && !fine && shortSide <= 540) return true;
  return false;
}

export function useInventorySlotLimit(): { isPhone: boolean; maxSlots: 6 | 11; slotLabels: readonly string[] } {
  const [isPhone, setIsPhone] = useState<boolean>(() => detectPhoneDevice());

  useEffect(() => {
    const update = () => setIsPhone(detectPhoneDevice());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isPhone
    ? { isPhone: true, maxSlots: 6, slotLabels: PHONE_SLOT_LABELS }
    : { isPhone: false, maxSlots: 11, slotLabels: PC_SLOT_LABELS };
}

export function resizeSlotsForDevice(
  slots: (InventoryItem | null)[],
  maxSlots: 6 | 11
): (InventoryItem | null)[] {
  const next: (InventoryItem | null)[] = Array.from({ length: maxSlots }, (_, idx) => slots[idx] ?? null);
  return next;
}

export function addItemToSlots(
  slots: (InventoryItem | null)[],
  maxSlots: 6 | 11,
  id: InventoryItemId,
  amount = 1
): { nextSlots: (InventoryItem | null)[]; added: boolean; slotIndex: number; reason?: string } {
  const working = resizeSlotsForDevice(slots, maxSlots);
  const meta = ITEM_CATALOG[id];

  // Try stacking into an existing slot first
  for (let i = 0; i < maxSlots; i++) {
    const existing = working[i];
    if (existing && existing.id === id && existing.count < existing.maxStack) {
      const space = existing.maxStack - existing.count;
      const take = Math.min(space, amount);
      working[i] = { ...existing, count: existing.count + take };
      return { nextSlots: working, added: true, slotIndex: i };
    }
  }

  // Find first empty slot within device limit
  for (let i = 0; i < maxSlots; i++) {
    if (!working[i]) {
      working[i] = {
        ...meta,
        count: Math.min(meta.maxStack, Math.max(1, amount)),
      };
      return { nextSlots: working, added: true, slotIndex: i };
    }
  }

  return {
    nextSlots: working,
    added: false,
    slotIndex: -1,
    reason: maxSlots === 6 ? 'Phone inventory full (6/6 slots)!' : 'Inventory full (11/11 slots)!',
  };
}

export function consumeItemAtSlot(
  slots: (InventoryItem | null)[],
  slotIndex: number
): (InventoryItem | null)[] {
  return slots.map((item, idx) => {
    if (idx !== slotIndex || !item) return item;
    if (!item.consumable) return item;
    if (item.count <= 1) return null;
    return { ...item, count: item.count - 1 };
  });
}

/** Maps KeyboardEvent.key ('1'..'9','0','-') or e.code ('Digit1'..'Digit0','Minus') to slot index 0..10 */
export function keyEventToSlotIndex(e: KeyboardEvent, maxSlots: 6 | 11): number | null {
  let idx: number | null = null;
  if (e.key >= '1' && e.key <= '9') {
    idx = Number(e.key) - 1;
  } else if (e.key === '0') {
    idx = 9;
  } else if (e.key === '-' || e.key === '_' || e.code === 'Minus') {
    idx = 10;
  } else if (e.code?.startsWith('Digit')) {
    const d = Number(e.code.slice(5));
    if (d >= 1 && d <= 9) idx = d - 1;
    else if (d === 0) idx = 9;
  }
  if (idx === null || idx >= maxSlots) return null;
  return idx;
}
