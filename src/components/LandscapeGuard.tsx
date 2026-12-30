import { useEffect } from 'react';
import {
  applyOrientationClasses,
  getViewportMetrics,
  isCssForcedLandscape,
  isDesktopOrChromebook,
  isIosDevice,
} from '../game/orientation';

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
};

type FullscreenEl = HTMLElement & {
  requestFullscreen?: (opts?: FullscreenOptions) => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type WebkitStyle = CSSStyleDeclaration & {
  webkitTransform?: string;
  webkitTransformOrigin?: string;
};

let lastLockAttemptAt = 0;
let lastAppliedKey = '';
let lastWasRotated: boolean | null = null;
let dispatchResizeQueued = false;

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

function isHardwareLandscapeActive(): boolean {
  if (typeof window === 'undefined') return true;
  if (isCssForcedLandscape()) return false;
  return window.innerWidth >= window.innerHeight;
}

function isTypingElementActive(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement as HTMLElement | null;
  return Boolean(
    el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  );
}

/**
 * Applies pixel-exact horizontal landscape rotation directly onto `#root` when the
 * mobile/iOS viewport is portrait (zero reliance on dvh/dvw or translateY percentage
 * quirks in old, newer, or future iOS WebKit).
 */
function applyRootLandscapeBox(
  rotated: boolean,
  rawW: number,
  rawH: number,
  offsetLeft: number,
  offsetTop: number
): void {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  const style = rootEl.style as WebkitStyle;
  const safeW = Math.max(1, Math.round(rotated ? rawH : rawW));
  const safeH = Math.max(1, Math.round(rotated ? rawW : rawH));
  const leftPx = Math.round(offsetLeft + rawW);
  const topPx = Math.round(offsetTop);
  const key = `${rotated ? 1 : 0}:${safeW}x${safeH}@${leftPx},${topPx}`;
  if (key === lastAppliedKey) return;
  lastAppliedKey = key;

  if (rotated) {
    style.position = 'fixed';
    style.top = `${topPx}px`;
    style.left = `${leftPx}px`;
    style.right = 'auto';
    style.bottom = 'auto';
    style.width = `${safeW}px`;
    style.height = `${safeH}px`;
    style.webkitTransformOrigin = '0 0';
    style.transformOrigin = '0 0';
    style.webkitTransform = 'rotate(90deg)';
    style.transform = 'rotate(90deg)';
    style.overflow = 'hidden';
    style.backgroundColor = '#030304';
  } else {
    style.position = '';
    style.top = '';
    style.left = '';
    style.right = '';
    style.bottom = '';
    style.width = '';
    style.height = '';
    style.webkitTransformOrigin = '';
    style.transformOrigin = '';
    style.webkitTransform = '';
    style.transform = '';
    style.overflow = '';
    style.backgroundColor = '';
  }

  // Notify Three.js renderers once when orientation or rotated size changes
  if (lastWasRotated !== rotated && !dispatchResizeQueued) {
    lastWasRotated = rotated;
    dispatchResizeQueued = true;
    window.requestAnimationFrame(() => {
      dispatchResizeQueued = false;
      window.dispatchEvent(new Event('resize'));
    });
  } else {
    lastWasRotated = rotated;
  }
}

/**
 * Syncs root orientation classes, exact pixel rotation on `#root`, and `--app-w` / `--app-h`
 * CSS variables with the live visualViewport (or window.innerWidth/innerHeight on old iOS 9-12).
 */
export function syncVisualViewportVars(): void {
  if (typeof window === 'undefined') return;
  const desktop = isDesktopOrChromebook();
  const rotated = applyOrientationClasses();
  const { rawW, rawH, offsetLeft, offsetTop } = getViewportMetrics();
  const safeW = Math.max(1, Math.round(rotated ? rawH : rawW));
  const safeH = Math.max(1, Math.round(rotated ? rawW : rawH));
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--app-w', `${safeW}px`);
  rootStyle.setProperty('--app-h', `${safeH}px`);

  if (!desktop) {
    applyRootLandscapeBox(rotated, rawW, rawH, offsetLeft, offsetTop);
  } else if (lastAppliedKey !== 'desktop') {
    lastAppliedKey = 'desktop';
    applyRootLandscapeBox(false, rawW, rawH, offsetLeft, offsetTop);
  }

  // Collapse Safari's address-bar offset after rotation or wake when not actively typing
  if (isIosDevice() && !isTypingElementActive()) {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }
}

async function lockScreenOrientationToLandscape(): Promise<void> {
  if (isDesktopOrChromebook()) return;
  try {
    const orientation = window.screen?.orientation as ScreenOrientation & {
      lock?: (type: string) => Promise<void>;
    };
    if (!orientation || typeof orientation.lock !== 'function') return;
    await Promise.resolve(orientation.lock('landscape'))
      .catch(() => Promise.resolve(orientation.lock?.('landscape-primary')))
      .catch(() => Promise.resolve(orientation.lock?.('landscape-secondary')))
      .catch(() => {});
  } catch {
    // ignore; forced inline CSS rotation handles horizontal display automatically on all iOS
  }
}

async function safeRequestFullscreen(el: FullscreenEl): Promise<void> {
  if (typeof el.requestFullscreen === 'function') {
    try {
      await Promise.resolve(el.requestFullscreen({ navigationUI: 'hide' })).catch(() =>
        Promise.resolve(el.requestFullscreen?.())
      );
      return;
    } catch {
      // fall through
    }
  }
  if (typeof el.webkitRequestFullscreen === 'function') {
    try {
      await Promise.resolve(el.webkitRequestFullscreen());
    } catch {
      // ignore (e.g. iPhone Safari where WebKit omits fullscreen API)
    }
  }
}

/**
 * Attempts to enforce fullscreen + horizontal landscape orientation on mobile devices
 * (including old iOS 9-15.3, newer iOS 15.4-18+, iPadOS, and future iOS releases).
 * On Chromebooks (CrOS) and desktop browsers, skips auto-fullscreen/lock so keyboard
 * gameplay (WASD, Escape, Space, Arrow keys) stays uninterrupted.
 */
export async function requestLandscapeLock(allowFullscreen = false, force = false): Promise<void> {
  syncVisualViewportVars();
  if (isDesktopOrChromebook()) return;

  const now = Date.now();
  const alreadyLocked = Boolean(getFullscreenElement()) && isHardwareLandscapeActive();
  if (!force && alreadyLocked && now - lastLockAttemptAt < 400) return;
  lastLockAttemptAt = now;

  void lockScreenOrientationToLandscape();

  try {
    if (allowFullscreen && !getFullscreenElement()) {
      const root = document.documentElement as FullscreenEl;
      const body = document.body as FullscreenEl;
      await safeRequestFullscreen(root);
      if (!getFullscreenElement()) {
        await safeRequestFullscreen(body);
      }
      await lockScreenOrientationToLandscape();
    }
  } catch {
    // ignore if unsupported or blocked; forced horizontal rotation stays active
  }

  syncVisualViewportVars();
}

/**
 * Continuously keeps viewport sizing, orientation classes, and pixel-exact `#root`
 * horizontal rotation in sync on all platforms.
 */
export default function LandscapeGuard() {
  useEffect(() => {
    syncVisualViewportVars();
    if (isDesktopOrChromebook()) {
      window.addEventListener('resize', syncVisualViewportVars);
      window.visualViewport?.addEventListener('resize', syncVisualViewportVars);
      document.addEventListener('fullscreenchange', syncVisualViewportVars);
      return () => {
        window.removeEventListener('resize', syncVisualViewportVars);
        window.visualViewport?.removeEventListener('resize', syncVisualViewportVars);
        document.removeEventListener('fullscreenchange', syncVisualViewportVars);
      };
    }

    let timerIds: number[] = [];
    const clearTimers = () => {
      timerIds.forEach((id) => window.clearTimeout(id));
      timerIds = [];
    };
    const scheduleSync = () => {
      clearTimers();
      syncVisualViewportVars();
      void lockScreenOrientationToLandscape();
      timerIds.push(window.setTimeout(syncVisualViewportVars, 80));
      timerIds.push(window.setTimeout(syncVisualViewportVars, 220));
      timerIds.push(window.setTimeout(syncVisualViewportVars, 450));
    };

    void lockScreenOrientationToLandscape();
    scheduleSync();

    const onTrustedActivation = () => {
      void requestLandscapeLock(true, false);
    };
    const onInputFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        void requestLandscapeLock(true, true);
      }
    };
    const onRecover = () => {
      scheduleSync();
    };

    window.addEventListener('click', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('touchend', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('pointerup', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('keydown', onTrustedActivation, { capture: true, passive: true });
    document.addEventListener('focusin', onInputFocus);
    window.addEventListener('focus', onRecover);
    window.addEventListener('pageshow', onRecover);
    window.addEventListener('resize', onRecover);
    window.addEventListener('orientationchange', onRecover);
    window.visualViewport?.addEventListener('resize', syncVisualViewportVars);
    window.visualViewport?.addEventListener('scroll', syncVisualViewportVars);
    document.addEventListener('fullscreenchange', onRecover);
    document.addEventListener('webkitfullscreenchange', onRecover);
    document.addEventListener('visibilitychange', onRecover);

    return () => {
      clearTimers();
      window.removeEventListener('click', onTrustedActivation, { capture: true });
      window.removeEventListener('touchend', onTrustedActivation, { capture: true });
      window.removeEventListener('pointerup', onTrustedActivation, { capture: true });
      window.removeEventListener('keydown', onTrustedActivation, { capture: true });
      document.removeEventListener('focusin', onInputFocus);
      window.removeEventListener('focus', onRecover);
      window.removeEventListener('pageshow', onRecover);
      window.removeEventListener('resize', onRecover);
      window.removeEventListener('orientationchange', onRecover);
      window.visualViewport?.removeEventListener('resize', syncVisualViewportVars);
      window.visualViewport?.removeEventListener('scroll', syncVisualViewportVars);
      document.removeEventListener('fullscreenchange', onRecover);
      document.removeEventListener('webkitfullscreenchange', onRecover);
      document.removeEventListener('visibilitychange', onRecover);
    };
  }, []);

  return null;
}
