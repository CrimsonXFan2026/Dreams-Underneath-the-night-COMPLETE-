import { useEffect } from 'react';
import {
  ASSETS,
  ANIMATRONIC_NAMES,
  AnimatronicId,
  formatNightTime,
} from '../game/types';

interface DeathScreenProps {
  killer: AnimatronicId;
  night: number;
  elapsedSeconds: number;
  onRetry: () => void;
  onMainMenu: () => void;
  scanlines: boolean;
  testMode?: boolean;
  rejoinServerLabel?: string;
  onRejoinServer?: () => void;
}

export default function DeathScreen({
  killer,
  night,
  elapsedSeconds,
  onRetry,
  onMainMenu,
  scanlines,
  testMode = false,
  rejoinServerLabel,
  onRejoinServer,
}: DeathScreenProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!testMode && (e.key === 'Enter' || e.key.toLowerCase() === 'y')) {
        onRetry();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'n') {
        onMainMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRetry, onMainMenu, testMode]);

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-black">
      {/* Death Screen Artwork */}
      <img
        src={ASSETS.deathScreen}
        alt="Game Over screen"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center"
      />

      {scanlines && (
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-35" />
      )}

      {/* Info + buttons pinned in lower right */}
      <div className="absolute right-6 bottom-6 z-20 flex flex-col items-end gap-3 bg-gradient-to-l from-black/85 via-black/60 to-transparent p-5 sm:right-12 sm:bottom-10">
        <div className="text-right text-xs text-stone-300">
          {testMode ? (
            <span className="text-amber-300">
              Test Jumpscare · {ANIMATRONIC_NAMES[killer]}
            </span>
          ) : (
            <>
              <span>Night {night}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{formatNightTime(elapsedSeconds)}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="text-red-300">Caught by {ANIMATRONIC_NAMES[killer]}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {testMode ? (
            <button
              type="button"
              onClick={onMainMenu}
              className="min-h-[44px] cursor-pointer border border-amber-400/80 bg-black/85 px-7 font-display text-xl font-bold tracking-wider text-amber-100 uppercase transition-colors hover:bg-amber-950/65 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              Exit to Menu
            </button>
          ) : (
            <>
              {onRejoinServer && (
                <button
                  type="button"
                  onClick={onRejoinServer}
                  className="min-h-[44px] cursor-pointer border border-sky-400/85 bg-sky-950/80 px-5 font-display text-lg font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-800/80 focus-visible:outline-2 focus-visible:outline-sky-400 sm:text-xl"
                >
                  {rejoinServerLabel ? `Rejoin ${rejoinServerLabel}` : 'Rejoin Online Server'}
                </button>
              )}
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] cursor-pointer border border-red-400/80 bg-red-950/75 px-6 font-display text-xl font-bold tracking-wider text-stone-100 uppercase transition-colors hover:bg-red-800/80 focus-visible:outline-2 focus-visible:outline-red-400"
              >
                Yes · Retry
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="min-h-[44px] cursor-pointer border border-stone-500/80 bg-black/80 px-6 font-display text-xl font-bold tracking-wider text-stone-200 uppercase transition-colors hover:border-stone-200 hover:bg-stone-900 focus-visible:outline-2 focus-visible:outline-stone-300"
              >
                No · Menu
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
