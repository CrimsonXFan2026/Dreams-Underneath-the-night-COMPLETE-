import { useEffect, useRef, useState } from 'react';
import { Briefcase, Compass, Flashlight } from 'lucide-react';

export type LoadingScreenMode = 'work' | 'freedom' | 'freeroam';

interface LoadingScreenProps {
  mode?: LoadingScreenMode;
  title?: string;
  subtitle?: string;
  scanlines: boolean;
  onComplete: () => void;
}

const MODE_PRESETS: Record<
  LoadingScreenMode,
  {
    title: string;
    subtitle: string;
    stages: [string, string, string, string];
    tip: string;
    accentBorder: string;
    accentBg: string;
    accentText: string;
    barColor: string;
    subText: string;
  }
> = {
  freedom: {
    title: 'Entering Freedom Mode',
    subtitle: 'Faz-Town Open World · Cars, Hotel, Lake & 1,000+ Codex',
    stages: [
      'Building 3D Town Streets & Landmarks...',
      'Placing 7 Hiding Lockers & Patrol Routes...',
      'Spawning Vehicles, Tokens & Arcade Cabinets...',
      'Ready to Explore!',
    ],
    tip: 'Press E near lockers to hide stealthily, and hold Breath (B / Shift) when bots walk past.',
    accentBorder: 'border-sky-400/65',
    accentBg: 'bg-sky-500/15',
    accentText: 'text-sky-300',
    barColor: 'bg-sky-400',
    subText: 'text-sky-300/90',
  },
  freeroam: {
    title: 'Entering Real 3D Nightshift',
    subtitle: "Freddy Fazbear's Pizzeria · Survive Until 8:00 AM",
    stages: [
      'Booting 3D Security Office & Flashlight...',
      'Calibrating Vent Ducts & Camera Feeds...',
      'Activating Animatronic Patrol AI...',
      'Shift Starting — 12:00 AM!',
    ],
    tip: 'Watch your power gauge, wear the Freddy mask for hallway threats, and zap vents early.',
    accentBorder: 'border-amber-400/65',
    accentBg: 'bg-amber-500/15',
    accentText: 'text-amber-300',
    barColor: 'bg-amber-400',
    subText: 'text-amber-300/90',
  },
  work: {
    title: 'Clocking Into Night Shift',
    subtitle: "Entering Freddy's Pizzeria · Solo 3D Shift",
    stages: [
      'Locking Pizzeria Entry Doors...',
      'Preparing Office Desk & Flashlight...',
      'Waking Stage & Vent Animatronics...',
      'Clocking In — Good Luck!',
    ],
    tip: 'Survive until 8:00 AM to claim a +$50 Shift Bonus and return right where you left off.',
    accentBorder: 'border-amber-400/65',
    accentBg: 'bg-amber-500/15',
    accentText: 'text-amber-300',
    barColor: 'bg-amber-400',
    subText: 'text-amber-300/90',
  },
};

export default function LoadingScreen({
  mode = 'work',
  title,
  subtitle,
  scanlines,
  onComplete,
}: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const preset = MODE_PRESETS[mode];
  const resolvedTitle = title ?? preset.title;
  const resolvedSubtitle = subtitle ?? preset.subtitle;

  useEffect(() => {
    const durationMs = 1750;
    const start = performance.now();
    let rafId = 0;
    let timeoutId = 0;
    let done = false;

    const tick = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (!done) {
          done = true;
          timeoutId = window.setTimeout(() => {
            onCompleteRef.current();
          }, 140);
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [mode]);

  const stageLabel =
    progress < 32
      ? preset.stages[0]
      : progress < 68
      ? preset.stages[1]
      : progress < 94
      ? preset.stages[2]
      : preset.stages[3];

  return (
    <div className="relative flex h-dvh w-dvw flex-col items-center justify-center overflow-hidden bg-[#050507] px-6 text-center text-stone-100">
      {scanlines && <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-30" />}

      <div className="w-full max-w-md border border-stone-700/80 bg-[#0b0a0d]/95 p-6 shadow-2xl">
        <div
          className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center border ${preset.accentBorder} ${preset.accentBg} ${preset.accentText}`}
        >
          {mode === 'freedom' ? (
            <Compass className="h-6 w-6" />
          ) : mode === 'freeroam' ? (
            <Flashlight className="h-6 w-6" />
          ) : (
            <Briefcase className="h-6 w-6" />
          )}
        </div>

        <h1 className="font-display text-2xl font-bold tracking-wider text-stone-100 uppercase sm:text-3xl">
          {resolvedTitle}
        </h1>
        <p className={`mt-1.5 text-xs tracking-wide uppercase ${preset.subText}`}>
          {resolvedSubtitle}
        </p>

        <div className="mt-6 h-3 w-full overflow-hidden border border-stone-700 bg-black">
          <div
            className={`h-full ${preset.barColor} transition-[width] duration-75`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px] text-stone-400 tabular-nums">
          <span className="truncate text-left">{stageLabel}</span>
          <span className={`shrink-0 font-bold ${preset.accentText}`}>
            {Math.round(progress)}%
          </span>
        </div>

        <p className="mt-4 border-t border-stone-800/80 pt-3 text-[11px] leading-relaxed text-stone-400">
          {preset.tip}
        </p>
      </div>
    </div>
  );
}
