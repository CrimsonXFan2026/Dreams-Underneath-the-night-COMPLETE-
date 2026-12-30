import { Wind, ShieldAlert, Radio, ZapOff } from 'lucide-react';

export interface LockerStealthHudProps {
  isHiding: boolean;
  lockerLabel?: string;
  holdingBreath: boolean;
  breathLevel: number; // 0..100
  rehideCooldown: number; // seconds remaining
  spottedAlert: string | null; // e.g. "Foxy saw you hide! He's coming!"
  bangingAlert: string | null; // e.g. "FOXY IS BANGING ON THE LOCKER!"
  motionAlert: string | null; // e.g. "CAM MOTION: Foxy near Pizzeria West Hall"
  blackoutActive: boolean;
  onHoldBreathStart: () => void;
  onHoldBreathEnd: () => void;
  onExitLocker?: () => void;
  /** Compact mode skips the full-viewport exit button (used in Night Office where exit button already exists) */
  compactOfficeMode?: boolean;
}

/**
 * Renders:
 *  - Narrow metallic vent-slat peek overlay when inside a locker (transparent openings keep WebGL crisp!)
 *  - Hold-Your-Breath control & gauge
 *  - Spotted / Banging danger alerts
 *  - Security Camera Motion Alert strip
 *  - Night Power Outage subtle emergency vignette
 */
export function LockerStealthHud({
  isHiding,
  lockerLabel,
  holdingBreath,
  breathLevel,
  rehideCooldown,
  spottedAlert,
  bangingAlert,
  motionAlert,
  blackoutActive,
  onHoldBreathStart,
  onHoldBreathEnd,
  onExitLocker,
  compactOfficeMode = false,
}: LockerStealthHudProps) {
  const breathColor =
    breathLevel > 50
      ? 'bg-cyan-400'
      : breathLevel > 25
      ? 'bg-amber-400'
      : 'bg-red-500';

  const slatIndices = [0, 1, 2, 3, 4];

  return (
    <>
      {/* Night Power Outage edge vignette — never blurs or blocks WebGL flashlight */}
      {blackoutActive && (
        <div
          className="pointer-events-none fixed inset-0 z-20"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 32%, rgba(2,6,23,0.72) 78%, rgba(0,0,0,0.92) 100%)',
          }}
        >
          <div
            className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-red-500/40 bg-zinc-950/90 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-red-300 shadow-lg"
            style={{ top: 'max(0.55rem, env(safe-area-inset-top))' }}
          >
            <ZapOff className="h-3 w-3 text-red-400" />
            <span>Power Outage</span>
          </div>
        </div>
      )}

      {/* Security Camera Motion Alert Strip */}
      {motionAlert && !bangingAlert && !spottedAlert && (
        <div
          className="pointer-events-none fixed left-1/2 z-40 -translate-x-1/2 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-zinc-950/90 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-amber-200 shadow-xl"
          style={{ top: blackoutActive ? 'max(2.6rem, calc(env(safe-area-inset-top) + 2.1rem))' : 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <Radio className="h-3.5 w-3.5 text-amber-400" />
          <span>{motionAlert}</span>
        </div>
      )}

      {/* Foxy / Animatronic Saw-You-Hide or Banging Alert */}
      {(bangingAlert || spottedAlert) && (
        <div
          className="pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-red-500/80 bg-red-950/95 px-4 py-2 text-xs font-black uppercase tracking-wider text-red-100 shadow-2xl"
          style={{ top: 'max(3.1rem, calc(env(safe-area-inset-top) + 2.5rem))' }}
        >
          <ShieldAlert className="h-4 w-4 text-red-300" />
          <span>{bangingAlert || spottedAlert}</span>
        </div>
      )}

      {/* Re-hide Cooldown indicator outside locker */}
      {!isHiding && rehideCooldown > 0.05 && (
        <div
          className="pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 rounded-full border border-zinc-600/70 bg-zinc-950/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300"
          style={{ bottom: 'max(5.8rem, calc(env(safe-area-inset-bottom) + 5rem))' }}
        >
          Locker Latch Cooling ({rehideCooldown.toFixed(1)}s)
        </div>
      )}

      {/* Peeking Through Locker Metal Slats Overlay */}
      {isHiding && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col">
          {/* Dark brushed-metal vertical frame sides */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-[13%] bg-gradient-to-r from-black via-zinc-950 to-zinc-900/95 border-r-2 border-zinc-800/90" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[13%] bg-gradient-to-l from-black via-zinc-950 to-zinc-900/95 border-l-2 border-zinc-800/90" />

          {/* Top dark steel header */}
          <div className="w-full h-[14%] bg-gradient-to-b from-black via-zinc-950 to-zinc-900/95 border-b border-zinc-700/60" />

          {/* Louvered horizontal peek slats — transparent bands let the 3D scene show straight through */}
          <div className="flex-1 flex flex-col justify-between">
            {slatIndices.map((idx) => (
              <div key={idx} className="w-full flex-1 flex flex-col">
                {/* Solid dark steel louver bar */}
                <div
                  className="w-full bg-gradient-to-b from-zinc-900 via-black to-zinc-950 border-t border-zinc-700/40 border-b border-zinc-800/80 shadow-md"
                  style={{ height: idx === 2 ? '24%' : '32%' }}
                />
                {/* Clear open slit window */}
                <div className="w-full flex-1 bg-transparent" />
              </div>
            ))}
          </div>

          {/* Bottom dark steel base */}
          <div className="w-full h-[16%] bg-gradient-to-t from-black via-zinc-950 to-zinc-900/95 border-t border-zinc-700/60" />

          {/* Red edge pulse tint when someone is banging right outside */}
          {bangingAlert && (
            <div
              className="pointer-events-none absolute inset-0 border-[6px] border-red-600/80"
              style={{
                background: 'radial-gradient(ellipse at center, transparent 48%, rgba(185,28,28,0.35) 100%)',
              }}
            />
          )}
        </div>
      )}

      {/* Interactive Hold-Breath & Locker Exit Dock */}
      {isHiding && (
        <div
          className="fixed left-1/2 z-40 -translate-x-1/2 flex flex-col items-center gap-2"
          style={{ bottom: 'max(0.85rem, calc(env(safe-area-inset-bottom) + 0.45rem))' }}
        >
          {lockerLabel && !compactOfficeMode && (
            <div className="rounded-md border border-zinc-700/80 bg-zinc-950/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Peeking · {lockerLabel}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onHoldBreathStart();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onHoldBreathEnd();
              }}
              onPointerLeave={() => onHoldBreathEnd()}
              onPointerCancel={() => onHoldBreathEnd()}
              className={`flex select-none items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider shadow-xl transition-transform active:scale-95 ${
                holdingBreath
                  ? 'border-cyan-300 bg-cyan-600 text-white shadow-cyan-500/30'
                  : 'border-zinc-500/80 bg-zinc-900/95 text-zinc-100 hover:bg-zinc-800'
              }`}
              style={{ touchAction: 'none' }}
            >
              <Wind className="h-4 w-4" />
              <span>{holdingBreath ? 'Holding Breath...' : 'Hold Breath (B / Shift)'}</span>
            </button>

            {!compactOfficeMode && onExitLocker && (
              <button
                type="button"
                onClick={onExitLocker}
                className="rounded-xl border border-amber-400/70 bg-amber-950/90 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-100 shadow-xl hover:bg-amber-900"
              >
                Exit Locker (E)
              </button>
            )}
          </div>

          {/* Breath Gauge Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">Breath</span>
            <div className="h-2 w-40 overflow-hidden rounded-full border border-zinc-700 bg-black/80">
              <div
                className={`h-full transition-[width] duration-75 ${breathColor}`}
                style={{ width: `${Math.max(0, Math.min(100, breathLevel))}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
