import { useEffect } from 'react';
import { isCssForcedLandscape } from '../game/orientation';

let lastLockAttemptAt = 0;

function isHardwareLandscapeActive(): boolean {
  if (typeof window === 'undefined') return true;
  if (isCssForcedLandscape()) return false;
  try {
    const type = screen.orientation?.type || '';
    if (type) return type.startsWith('landscape');
  } catch {
    // ignore
  }
  return window.innerWidth >= window.innerHeight;
}

/**
 * Syncs `--app-w` and `--app-h` CSS variables with the live visualViewport
 * so landscape layouts & chat bars never slide underneath mobile OS keyboards.
 */
export function syncVisualViewportVars(): void {
  if (typeof window === 'undefined') return;
  const vv = window.visualViewport;
  const rawW = vv ? vv.width : window.innerWidth;
  const rawH = vv ? vv.height : window.innerHeight;
  const rotated = isCssForcedLandscape();
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--app-w', `${Math.round(rotated ? rawH : rawW)}px`);
  rootStyle.setProperty('--app-h', `${Math.round(rotated ? rawW : rawH)}px`);
}

async function lockScreenOrientationToLandscape(): Promise<void> {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (type: string) => Promise<void>;
    };
    if (!orientation || typeof orientation.lock !== 'function') return;
    await orientation
      .lock('landscape')
      .catch(() => orientation.lock?.('landscape-primary'))
      .catch(() => orientation.lock?.('landscape-secondary'))
      .catch(() => {});
  } catch {
    // ignore; CSS portrait fallback & LandscapeKeyboard force horizontal display automatically
  }
}

/**
 * Attempts to enforce fullscreen + horizontal landscape orientation.
 * Only throttles redundant locks when already fullscreen AND in landscape;
 * otherwise immediately attempts on any user click/touchend/pointerup/keydown.
 */
export async function requestLandscapeLock(allowFullscreen = false, force = false): Promise<void> {
  const now = Date.now();
  const alreadyLocked = Boolean(document.fullscreenElement) && isHardwareLandscapeActive();
  if (!force && alreadyLocked && now - lastLockAttemptAt < 400) return;
  lastLockAttemptAt = now;

  syncVisualViewportVars();

  // Attempt orientation lock right away inside the user gesture, then again after fullscreen enters
  void lockScreenOrientationToLandscape();

  try {
    if (allowFullscreen && !document.fullscreenElement) {
      const root = document.documentElement as HTMLElement & {
        requestFullscreen?: (opts?: FullscreenOptions) => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void>;
      };
      const body = document.body as HTMLElement & {
        requestFullscreen?: (opts?: FullscreenOptions) => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void>;
      };

      if (root.requestFullscreen) {
        await root
          .requestFullscreen({ navigationUI: 'hide' })
          .catch(() => root.requestFullscreen?.())
          .catch(() => {});
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen().catch(() => {});
      } else if (body.requestFullscreen) {
        await body.requestFullscreen().catch(() => {});
      } else if (body.webkitRequestFullscreen) {
        await body.webkitRequestFullscreen().catch(() => {});
      }

      await lockScreenOrientationToLandscape();
    }
  } catch {
    // ignore if unsupported or blocked
  }

  syncVisualViewportVars();
}

/**
 * Continuously enforces horizontal landscape orientation across trusted activation events
 * (`click`, `touchend`, `pointerup`, `keydown`), input focus (OS keyboard), OS file pickers,
 * fullscreen changes, and viewport resizes.
 */
export default function LandscapeGuard() {
  useEffect(() => {
    syncVisualViewportVars();
    void lockScreenOrientationToLandscape();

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
    const onFullscreenChange = () => {
      syncVisualViewportVars();
      void lockScreenOrientationToLandscape();
    };
    const onRecoverFocusOrOrientation = () => {
      syncVisualViewportVars();
      void lockScreenOrientationToLandscape();
    };

    // Listen to true user-activation events (`click`, `touchend`, `pointerup`, `keydown`)
    // because Chrome Android ignores `touchstart`/`pointerdown` for `requestFullscreen()`!
    window.addEventListener('click', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('touchend', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('pointerup', onTrustedActivation, { capture: true, passive: true });
    window.addEventListener('keydown', onTrustedActivation, { capture: true, passive: true });
    document.addEventListener('focusin', onInputFocus);
    window.addEventListener('focus', onRecoverFocusOrOrientation);
    window.addEventListener('pageshow', onRecoverFocusOrOrientation);
    window.addEventListener('resize', onRecoverFocusOrOrientation);
    window.addEventListener('orientationchange', onRecoverFocusOrOrientation);
    window.visualViewport?.addEventListener('resize', syncVisualViewportVars);
    window.visualViewport?.addEventListener('scroll', syncVisualViewportVars);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onRecoverFocusOrOrientation);

    return () => {
      window.removeEventListener('click', onTrustedActivation, { capture: true });
      window.removeEventListener('touchend', onTrustedActivation, { capture: true });
      window.removeEventListener('pointerup', onTrustedActivation, { capture: true });
      window.removeEventListener('keydown', onTrustedActivation, { capture: true });
      document.removeEventListener('focusin', onInputFocus);
      window.removeEventListener('focus', onRecoverFocusOrOrientation);
      window.removeEventListener('pageshow', onRecoverFocusOrOrientation);
      window.removeEventListener('resize', onRecoverFocusOrOrientation);
      window.removeEventListener('orientationchange', onRecoverFocusOrOrientation);
      window.visualViewport?.removeEventListener('resize', syncVisualViewportVars);
      window.visualViewport?.removeEventListener('scroll', syncVisualViewportVars);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onRecoverFocusOrOrientation);
    };
  }, []);

  return null;
}
