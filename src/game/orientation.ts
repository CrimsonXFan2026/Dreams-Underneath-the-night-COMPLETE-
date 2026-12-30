import { useEffect, useState } from 'react';

type LegacyWindow = Window & {
  orientation?: number;
  webkit?: unknown;
};

type IosNavigator = Navigator & {
  standalone?: boolean;
};

let lastForcedLandscape = false;

function isTypingElementActive(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement as HTMLElement | null;
  return Boolean(
    el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  );
}

export function getViewportMetrics(): {
  rawW: number;
  rawH: number;
  offsetLeft: number;
  offsetTop: number;
} {
  if (typeof window === 'undefined') {
    return { rawW: 1280, rawH: 720, offsetLeft: 0, offsetTop: 0 };
  }
  const vv = window.visualViewport;
  const rawW = Math.max(1, vv && vv.width > 0 ? vv.width : window.innerWidth || 1);
  const rawH = Math.max(1, vv && vv.height > 0 ? vv.height : window.innerHeight || 1);
  const offsetLeft = vv ? vv.offsetLeft || 0 : 0;
  const offsetTop = vv ? vv.offsetTop || 0 : 0;
  return { rawW, rawH, offsetLeft, offsetTop };
}

/**
 * Returns true on iPhone, iPad (including iPadOS 13+ desktop UA), iPod,
 * and third-party iOS browsers (CriOS, FxiOS, EdgiOS, OPiOS) across old,
 * newer, and future iOS versions.
 */
export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
  if (typeof window !== 'undefined') {
    const nav = navigator as IosNavigator;
    const w = window as LegacyWindow;
    if (typeof nav.standalone === 'boolean' && w.webkit && navigator.maxTouchPoints > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true when running as a fullscreen / Home Screen Web App on iOS/mobile.
 */
export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as IosNavigator;
  if (nav.standalone === true) return true;
  try {
    return (
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches
    );
  } catch {
    return false;
  }
}

/**
 * Returns true on Chromebooks (ChromeOS) and desktop/laptop OSes
 * (Windows, macOS, Linux desktop) where a physical keyboard and normal
 * window resizing should NEVER be forced into rotated mobile portrait mode.
 */
export function isDesktopOrChromebook(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent || '';
  if (/CrOS/i.test(ua)) return true;
  if (isIosDevice()) return false;
  const isMobileUa = /Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  return !isMobileUa;
}

/**
 * Determines whether the screen is currently portrait and must be rotated 90deg
 * clockwise into horizontal landscape.
 * Always trusts the live viewport aspect ratio (so stale screen.orientation values
 * on iOS Safari / iPad Split View / iframes can NEVER block horizontal rotation),
 * while holding the previous state during on-screen keyboard focus so typing in
 * hardware landscape never flips the game sideways.
 */
export function isCssForcedLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  if (isDesktopOrChromebook()) {
    lastForcedLandscape = false;
    return false;
  }
  if (isTypingElementActive()) {
    return lastForcedLandscape;
  }
  const { rawW, rawH } = getViewportMetrics();
  if (rawW !== rawH) {
    lastForcedLandscape = rawH > rawW;
    return lastForcedLandscape;
  }
  // Fallback only if viewport is an exact square
  try {
    const type = window.screen?.orientation?.type || '';
    if (type.startsWith('portrait')) {
      lastForcedLandscape = true;
      return true;
    }
    if (type.startsWith('landscape')) {
      lastForcedLandscape = false;
      return false;
    }
  } catch {
    // ignore
  }
  try {
    const legacy = (window as LegacyWindow).orientation;
    if (typeof legacy === 'number') {
      lastForcedLandscape = legacy === 0 || Math.abs(legacy) === 180;
      return lastForcedLandscape;
    }
  } catch {
    // ignore
  }
  lastForcedLandscape = false;
  return false;
}

/**
 * Applies root orientation classes so CSS fallback works accurately on
 * old iOS (<15.4), newer iOS (15.4-18+), and future iOS releases.
 */
export function applyOrientationClasses(): boolean {
  if (typeof document === 'undefined') return false;
  const desktop = isDesktopOrChromebook();
  const ios = isIosDevice();
  const forced = !desktop && isCssForcedLandscape();
  const root = document.documentElement;
  root.classList.toggle('desktop-os', desktop);
  root.classList.toggle('ios-device', ios);
  root.classList.toggle('ios-standalone', ios && isStandaloneDisplay());
  root.classList.toggle('forced-landscape', forced);
  root.classList.toggle('hardware-landscape', !desktop && !forced);
  return forced;
}

/**
 * React hook that stays live-synced with whether CSS portrait->landscape 90deg
 * rotation is currently active (mobile only; always false on Chromebooks/PCs).
 */
export function useIsCssPortrait(): boolean {
  const [portrait, setPortrait] = useState<boolean>(() => isCssForcedLandscape());

  useEffect(() => {
    const sync = () => setPortrait(isCssForcedLandscape());
    const syncDelayed = () => {
      sync();
      window.setTimeout(sync, 120);
      window.setTimeout(sync, 350);
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', syncDelayed);
    window.addEventListener('pageshow', syncDelayed);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    window.visualViewport?.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', syncDelayed);
      window.removeEventListener('pageshow', syncDelayed);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  return portrait;
}

/**
 * Converts viewport pointer coordinates into landscape-aligned coordinates
 * matching `#root` positioned at (offsetLeft + rawW, offsetTop) rotated +90deg
 * clockwise around transform-origin (0, 0).
 */
export function toLandscapePoint(clientX: number, clientY: number): { x: number; y: number } {
  if (!isCssForcedLandscape()) {
    return { x: clientX, y: clientY };
  }
  const { rawW, offsetLeft, offsetTop } = getViewportMetrics();
  return {
    x: clientY - offsetTop,
    y: offsetLeft + rawW - clientX,
  };
}

/**
 * Converts raw pointer movement deltas into landscape-aligned deltas.
 */
export function toLandscapeDelta(dx: number, dy: number): { dx: number; dy: number } {
  if (!isCssForcedLandscape()) {
    return { dx, dy };
  }
  return {
    dx: dy,
    dy: -dx,
  };
}
