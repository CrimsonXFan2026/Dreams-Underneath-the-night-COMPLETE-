import { useEffect, useState } from 'react';
import { Briefcase } from 'lucide-react';

interface LoadingScreenProps {
  title?: string;
  subtitle?: string;
  scanlines: boolean;
  onComplete: () => void;
}

export default function LoadingScreen({
  title = 'Clocking Into Night Shift',
  subtitle = "Entering Freddy's Pizzeria · 3D Free Roam Mode",
  scanlines,
  onComplete,
}: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const durationMs = 2200;
    const start = performance.now();
    let rafId = 0;
    let done = false;

    const tick = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (!done) {
          done = true;
          window.setTimeout(onComplete, 180);
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onComplete]);

  return (
    <div className="relative flex h-dvh w-dvw flex-col items-center justify-center overflow-hidden bg-[#050507] px-6 text-center text-stone-100">
      {scanlines && <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-30" />}

      <div className="w-full max-w-md border border-stone-700/80 bg-[#0b0a0d]/95 p-6 shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border border-amber-400/60 bg-amber-500/15 text-amber-300">
          <Briefcase className="h-6 w-6" />
        </div>

        <h1 className="font-display text-2xl font-bold tracking-wider text-stone-100 uppercase sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 text-xs tracking-wide text-amber-300/90 uppercase">{subtitle}</p>

        <div className="mt-6 h-3 w-full overflow-hidden border border-stone-700 bg-black">
          <div
            className="h-full bg-amber-400 transition-[width] duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-stone-400 tabular-nums">
          <span>Preparing Pizzeria &amp; Cameras...</span>
          <span className="font-bold text-amber-200">{Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  );
}
