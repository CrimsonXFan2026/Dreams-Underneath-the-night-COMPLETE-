export type KeyActionId =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'jump'
  | 'sprint'
  | 'interact'
  | 'action'
  | 'mask'
  | 'sit'
  | 'sleep'
  | 'horn';

export type HudWidgetId =
  | 'joystick'
  | 'hotbar'
  | 'interact'
  | 'jump'
  | 'run'
  | 'sit'
  | 'sleep'
  | 'flash'
  | 'mask'
  | 'attack'
  | 'gas'
  | 'brake'
  | 'horn'
  | 'minimap'
  | 'topbar'
  | 'chat'
  | 'rounds'
  | 'extras'
  | 'phone'
  | 'studio'
  | 'elevator'
  | 'codex';

export const HUD_SCALE_MIN = 0.5;
export const HUD_SCALE_MAX = 2.0;

export function clampHudScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.round(Math.max(HUD_SCALE_MIN, Math.min(HUD_SCALE_MAX, scale)) * 100) / 100;
}

export interface HudWidgetLayout {
  xPct: number; // 4..96 horizontal screen %
  yPct: number; // 6..94 vertical screen %
  scale: number; // 0.5..2.0
  customized?: boolean;
}

export interface ControlsConfig {
  keys: Record<KeyActionId, string>;
  layout: Record<HudWidgetId, HudWidgetLayout>;
}

const STORAGE_KEY = 'dutn_controls_cfg_v1';

export const KEY_ACTION_LABELS: Record<KeyActionId, string> = {
  forward: 'Move Forward',
  backward: 'Move Backward',
  left: 'Strafe / Steer Left',
  right: 'Strafe / Steer Right',
  jump: 'Jump / Stand Up',
  sprint: 'Run / Sprint',
  interact: 'Interact / Bed Sleep',
  action: 'Flashlight / Attack',
  mask: 'Toggle Freddy Mask',
  sit: 'Sit / Sit on Bed',
  sleep: 'Sleep Animation',
  horn: 'Car Horn',
};

export const HUD_WIDGET_META: Record<
  HudWidgetId,
  { label: string; color: string; group: 'core' | 'drive' | 'rp' | 'hud' }
> = {
  joystick: { label: 'Move Joystick', color: '#38bdf8', group: 'core' },
  hotbar: { label: 'Item Hotbar', color: '#a78bfa', group: 'core' },
  interact: { label: 'Interact [E]', color: '#fbbf24', group: 'core' },
  jump: { label: 'Jump', color: '#34d399', group: 'core' },
  run: { label: 'Run', color: '#f59e0b', group: 'core' },
  sit: { label: 'Sit / Bed', color: '#60a5fa', group: 'core' },
  sleep: { label: 'Sleep Zzz', color: '#818cf8', group: 'core' },
  flash: { label: 'Flash', color: '#facc15', group: 'rp' },
  mask: { label: 'Mask', color: '#2dd4bf', group: 'rp' },
  attack: { label: 'Attack', color: '#f87171', group: 'rp' },
  gas: { label: 'Car Gas', color: '#4ade80', group: 'drive' },
  brake: { label: 'Car Brake', color: '#ef4444', group: 'drive' },
  horn: { label: 'Car Horn', color: '#fbbf24', group: 'drive' },
  minimap: { label: 'Minimap', color: '#94a3b8', group: 'hud' },
  topbar: { label: 'Top Bar HUD', color: '#e2e8f0', group: 'hud' },
  chat: { label: 'Live Chat', color: '#38bdf8', group: 'hud' },
  rounds: { label: 'Rounds Bar', color: '#f472b6', group: 'hud' },
  extras: { label: 'Extras Bar', color: '#e879f9', group: 'hud' },
  phone: { label: 'Faz-Phone', color: '#7dd3fc', group: 'hud' },
  studio: { label: '3D World+', color: '#22d3ee', group: 'hud' },
  elevator: { label: 'Elevator HUD', color: '#fbbf24', group: 'hud' },
  codex: { label: 'Codex Book', color: '#67e8f9', group: 'hud' },
};

export const DEFAULT_CONTROLS_CONFIG: ControlsConfig = {
  keys: {
    forward: 'w',
    backward: 's',
    left: 'a',
    right: 'd',
    jump: ' ',
    sprint: 'shift',
    interact: 'e',
    action: 'f',
    mask: 'm',
    sit: 'c',
    sleep: 'z',
    horn: 'h',
  },
  layout: {
    joystick: { xPct: 10, yPct: 78, scale: 1, customized: false },
    hotbar: { xPct: 50, yPct: 90, scale: 1, customized: false },
    interact: { xPct: 50, yPct: 74, scale: 1, customized: false },
    jump: { xPct: 91, yPct: 74, scale: 1, customized: false },
    run: { xPct: 91, yPct: 86, scale: 1, customized: false },
    sit: { xPct: 80, yPct: 74, scale: 1, customized: false },
    sleep: { xPct: 80, yPct: 86, scale: 1, customized: false },
    flash: { xPct: 91, yPct: 52, scale: 1, customized: false },
    mask: { xPct: 91, yPct: 63, scale: 1, customized: false },
    attack: { xPct: 91, yPct: 62, scale: 1, customized: false },
    gas: { xPct: 91, yPct: 68, scale: 1, customized: false },
    brake: { xPct: 91, yPct: 80, scale: 1, customized: false },
    horn: { xPct: 91, yPct: 90, scale: 1, customized: false },
    minimap: { xPct: 8, yPct: 20, scale: 1, customized: false },
    topbar: { xPct: 50, yPct: 6, scale: 1, customized: false },
    chat: { xPct: 86, yPct: 22, scale: 1, customized: false },
    rounds: { xPct: 22, yPct: 14, scale: 1, customized: false },
    extras: { xPct: 14, yPct: 88, scale: 1, customized: false },
    phone: { xPct: 93, yPct: 12, scale: 1, customized: false },
    studio: { xPct: 26, yPct: 88, scale: 1, customized: false },
    elevator: { xPct: 16, yPct: 66, scale: 1, customized: false },
    codex: { xPct: 10, yPct: 64, scale: 1, customized: false },
  },
};

const listeners = new Set<(cfg: ControlsConfig) => void>();

function cloneDefault(): ControlsConfig {
  return {
    keys: { ...DEFAULT_CONTROLS_CONFIG.keys },
    layout: Object.fromEntries(
      Object.entries(DEFAULT_CONTROLS_CONFIG.layout).map(([k, v]) => [k, { ...v }])
    ) as Record<HudWidgetId, HudWidgetLayout>,
  };
}

export function loadControlsConfig(): ControlsConfig {
  const base = cloneDefault();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ControlsConfig>;
    if (parsed.keys) {
      (Object.keys(base.keys) as KeyActionId[]).forEach((k) => {
        const val = parsed.keys?.[k];
        if (typeof val === 'string' && val.length > 0 && val.length <= 16) {
          base.keys[k] = val.toLowerCase();
        }
      });
    }
    if (parsed.layout) {
      (Object.keys(base.layout) as HudWidgetId[]).forEach((w) => {
        const item = parsed.layout?.[w];
        if (item && typeof item.xPct === 'number' && typeof item.yPct === 'number') {
          base.layout[w] = {
            xPct: Math.max(4, Math.min(96, item.xPct)),
            yPct: Math.max(6, Math.min(95, item.yPct)),
            scale: typeof item.scale === 'number' ? clampHudScale(item.scale) : 1,
            customized: Boolean(item.customized),
          };
        }
      });
    }
  } catch {
    // ignore storage failures
  }
  return base;
}

export function saveControlsConfig(cfg: ControlsConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota failures
  }
  listeners.forEach((fn) => fn(cfg));
}

export function resetControlsConfig(): ControlsConfig {
  const fresh = cloneDefault();
  saveControlsConfig(fresh);
  return fresh;
}

export function subscribeControlsConfig(fn: (cfg: ControlsConfig) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function formatKeyLabel(rawKey: string): string {
  if (rawKey === ' ') return 'SPACE';
  if (rawKey === 'shift') return 'SHIFT';
  if (rawKey === 'control') return 'CTRL';
  if (rawKey === 'alt') return 'ALT';
  if (rawKey.startsWith('arrow')) return rawKey.slice(5).toUpperCase();
  return rawKey.toUpperCase();
}

export function matchesKeyBinding(e: KeyboardEvent, boundKey: string): boolean {
  const normalizedBound = boundKey.toLowerCase();
  const k = e.key.toLowerCase();
  if (normalizedBound === ' ' && (e.code === 'Space' || k === ' ')) return true;
  if (normalizedBound === 'shift' && (k === 'shift' || e.code.startsWith('Shift'))) return true;
  if (normalizedBound === 'control' && (k === 'control' || e.code.startsWith('Control'))) return true;
  if (k === normalizedBound) return true;
  if (e.code.toLowerCase() === `key${normalizedBound}`) return true;
  return false;
}
