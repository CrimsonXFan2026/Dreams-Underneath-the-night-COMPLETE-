import { useEffect, useState } from 'react';

/**
 * Returns true on Chromebooks (ChromeOS) and desktop/laptop OSes
 * (Windows, macOS, Linux desktop) where a physical keyboard and normal
 * window resizing should NEVER be forced into rotated mobile portrait mode.
 */
export function isDesktopOrChromebook(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent || '';
  if (/CrOS/i.test(ua)) return true;
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isIpadDesktopUa = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return !isMobileUa && !isIpadDesktopUa;
}

export function isCssForcedLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  if (isDesktopOrChromebook()) return false;
  return window.innerHeight > window.innerWidth;
}

/**
 * React hook that stays live-synced with whether CSS portrait->landscape 90deg
 * rotation is currently active (mobile only; always false on Chromebooks/PCs).
 */
export function useIsCssPortrait(): boolean {
  const [portrait, setPortrait] = useState<boolean>(() => isCssForcedLandscape());

  useEffect(() => {
    const sync = () => setPortrait(isCssForcedLandscape());
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);
    window.visualViewport?.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  return portrait;
}

/**
 * Converts viewport pointer coordinates into landscape-aligned coordinates
 * (accounting for 90deg clockwise rotation when OS holds device in portrait).
 */
export function toLandscapePoint(clientX: number, clientY: number): { x: number; y: number } {
  if (!isCssForcedLandscape()) {
    return { x: clientX, y: clientY };
  }
  return {
    x: clientY,
    y: window.innerWidth - clientX,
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
