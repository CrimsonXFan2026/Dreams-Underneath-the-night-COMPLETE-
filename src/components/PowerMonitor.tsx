import { BatteryCharging, ChevronLeft, ChevronRight, Flashlight, RotateCcw, X } from 'lucide-react';
import { ASSETS } from '../game/types';

interface PowerMonitorProps {
  open: boolean;
  page: 'power' | 'reboot';
  onChangePage: (page: 'power' | 'reboot') => void;
  onClose: () => void;
  battery: number;
  generatingPower: boolean;
  onToggleGeneratePower: () => void;
  lightFailed: boolean;
  rebootingLight: boolean;
  rebootProgress: number; // 0..100
  onStartRebootLight: () => void;
  scanlines: boolean;
  infinitePower?: boolean;
}

export default function PowerMonitor({
  open,
  page,
  onChangePage,
  onClose,
  battery,
  generatingPower,
  onToggleGeneratePower,
  lightFailed,
  rebootingLight,
  rebootProgress,
  onStartRebootLight,
  scanlines,
  infinitePower = false,
}: PowerMonitorProps) {
  if (!open) return null;

  // When Infinite Power is enabled, remove the Power Generator screen completely while keeping Flashlight Reboot!
  const effectivePage: 'power' | 'reboot' = infinitePower ? 'reboot' : page;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-2 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-label="Power and Flashlight Reboot Monitor"
    >
      <button
        type="button"
        aria-label="Close Power Panel"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer"
      />

      {/* Red HandUnit "MIKE" Frame (zero background, all yellow & shadows turned crimson red) */}
      <div className="relative z-10 aspect-square w-[min(92vw,84vh)] max-w-[680px]">
        <img
          src={ASSETS.cameraTabletRed}
          alt="Red power control monitor bezel"
          referrerPolicy="no-referrer"
          className="pointer-events-none relative z-20 h-full w-full object-contain drop-shadow-[0_24px_55px_rgba(65,6,10,0.95)]"
        />

        {/* Dark Readable Red Screen inside bezel (136..393, 122..380 of 447x447) */}
        <div
          className="absolute z-30 flex flex-col overflow-hidden bg-[#1e0507]"
          style={{
            left: '30.4%',
            top: '27.3%',
            width: '57.5%',
            height: '57.7%',
            boxShadow: 'inset 0 0 24px rgba(0, 0, 0, 0.92)',
            backgroundImage:
              'radial-gradient(ellipse at 50% 45%, rgba(165, 22, 30, 0.34) 0%, rgba(42, 6, 9, 0.92) 70%, rgba(18, 2, 4, 0.98) 100%)',
          }}
        >
          {/* Top Navigation Bar with < and > buttons */}
          <div className="relative z-20 flex items-center justify-between border-b border-red-400/50 bg-[#170305]/95 px-2 py-1.5">
            {effectivePage === 'reboot' && !infinitePower ? (
              <button
                type="button"
                onClick={() => onChangePage('power')}
                aria-label="Back to Power screen"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-red-300/75 bg-red-950/80 text-red-100 transition-colors hover:bg-red-800/80"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="text-[10px] font-bold tracking-widest text-red-200 uppercase">
                {infinitePower ? '∞ Power' : 'Power'}
              </span>
            )}

            <span className="text-[9px] font-bold tracking-widest text-red-200/90 uppercase">
              {effectivePage === 'power'
                ? lightFailed
                  ? 'Light Fail!'
                  : 'Generator'
                : 'Flashlight Reboot'}
            </span>

            <div className="flex items-center gap-1">
              {effectivePage === 'power' && !infinitePower && (
                <button
                  type="button"
                  onClick={() => onChangePage('reboot')}
                  aria-label="Open Flashlight Reboot screen"
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded border text-red-100 transition-colors ${
                    lightFailed
                      ? 'animate-pulse border-amber-300 bg-red-700 text-white'
                      : 'border-red-300/75 bg-red-950/80 hover:bg-red-800/80'
                  }`}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-red-400/60 bg-black/60 text-red-200 transition-colors hover:bg-red-900/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Screen Body */}
          {effectivePage === 'power' ? (
            <div className="relative z-20 flex flex-1 flex-col items-center justify-center gap-3 px-4 py-3 text-center">
              <div className="font-display text-4xl font-bold tracking-wider text-red-100 tabular-nums sm:text-5xl">
                {Math.round(battery)}%
              </div>

              <div className="h-3 w-full max-w-[200px] overflow-hidden rounded border border-red-400/60 bg-black/70">
                <div
                  className={`h-full transition-all duration-100 ${
                    battery <= 20 ? 'bg-red-500' : 'bg-red-300'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, battery))}%` }}
                />
              </div>

              <button
                type="button"
                onClick={onToggleGeneratePower}
                disabled={battery >= 100 && !generatingPower}
                className={`mt-1 flex min-h-[44px] w-full max-w-[210px] cursor-pointer items-center justify-center gap-2 rounded border-2 px-4 text-xs font-bold tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  generatingPower
                    ? 'border-red-100 bg-red-600/80 text-white shadow-[0_0_20px_rgba(239,68,68,0.55)]'
                    : 'border-red-300 bg-red-950/80 text-red-100 hover:bg-red-800/80'
                }`}
              >
                <BatteryCharging className="h-4 w-4 shrink-0" />
                <span>{generatingPower ? 'Stop Generating' : 'Generate Power'}</span>
              </button>

              {lightFailed && (
                <div className="text-[9px] font-semibold tracking-wider text-amber-200 uppercase">
                  Light failure — press &gt; at top
                </div>
              )}
            </div>
          ) : (
            /* Page 2: Shows ONLY Flashlight Reboot */
            <div className="relative z-20 flex flex-1 flex-col items-center justify-center gap-3 px-4 py-3 text-center">
              <Flashlight
                className={`h-8 w-8 ${
                  lightFailed ? 'text-red-400 animate-pulse' : 'text-red-200'
                }`}
              />

              <button
                type="button"
                onClick={onStartRebootLight}
                disabled={rebootingLight || (!lightFailed && rebootProgress === 0)}
                className={`flex min-h-[46px] w-full max-w-[210px] cursor-pointer items-center justify-center gap-2 rounded border-2 px-4 text-xs font-bold tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  rebootingLight
                    ? 'border-red-100 bg-red-600/85 text-white shadow-[0_0_22px_rgba(239,68,68,0.6)]'
                    : lightFailed
                    ? 'border-red-200 bg-red-900/85 text-white hover:bg-red-700'
                    : 'border-red-400/70 bg-red-950/75 text-red-100'
                }`}
              >
                <RotateCcw className={`h-4 w-4 shrink-0 ${rebootingLight ? 'animate-spin' : ''}`} />
                <span>
                  {rebootingLight
                    ? `Rebooting ${Math.round(rebootProgress)}%`
                    : 'Flashlight Reboot'}
                </span>
              </button>

              {rebootingLight && (
                <div className="h-2.5 w-full max-w-[200px] overflow-hidden rounded border border-red-300/70 bg-black/75">
                  <div
                    className="h-full bg-red-300 transition-all duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, rebootProgress))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Subtle red CRT scanlines */}
          {scanlines && (
            <div className="crt-scanlines pointer-events-none absolute inset-0 z-10 opacity-30" />
          )}
        </div>
      </div>
    </div>
  );
}
