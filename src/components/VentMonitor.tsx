import { useEffect, useState } from 'react';
import { DoorClosed, DoorOpen, X, Zap } from 'lucide-react';
import {
  ASSETS,
  AnimatronicState,
  VENT_DOOR_OVERLOAD_SECONDS,
  VENTS,
  VentDoorId,
  VentId,
  getSpriteFrame,
} from '../game/types';

interface VentMonitorProps {
  open: boolean;
  activeVent: VentId;
  onSelectVent: (v: VentId) => void;
  onClose: () => void;
  onZapVent: () => void;
  zapActive: boolean;
  ventDoorsClosed: Record<VentDoorId, boolean>;
  ventDoorClosedTime: Record<VentDoorId, number>;
  onToggleVentDoor: (door: VentDoorId) => void;
  animatronics: AnimatronicState[];
  timeLabel: string;
  night: number;
  scanlines: boolean;
  battery: number;
  infinitePower?: boolean;
}

export default function VentMonitor({
  open,
  activeVent,
  onSelectVent,
  onClose,
  onZapVent,
  zapActive,
  ventDoorsClosed,
  ventDoorClosedTime,
  onToggleVentDoor,
  animatronics,
  timeLabel,
  night,
  scanlines,
  battery,
  infinitePower = false,
}: VentMonitorProps) {
  const [frameTick, setFrameTick] = useState(0);
  const [switchBlip, setSwitchBlip] = useState(false);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setFrameTick((t) => t + 1), 160);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setSwitchBlip(true);
    const t = window.setTimeout(() => setSwitchBlip(false), 120);
    return () => window.clearTimeout(t);
  }, [activeVent, open]);

  if (!open) return null;

  const ventDef = VENTS.find((v) => v.id === activeVent) ?? VENTS[0];
  const present = animatronics.filter((a) => a.location === activeVent);
  const westPct = Math.min(100, Math.round((ventDoorClosedTime.west / VENT_DOOR_OVERLOAD_SECONDS) * 100));
  const eastPct = Math.min(100, Math.round((ventDoorClosedTime.east / VENT_DOOR_OVERLOAD_SECONDS) * 100));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#02060f]/86 p-2 sm:p-3"
      role="dialog"
      aria-label="Blue Vent Camera Monitor"
    >
      <button
        type="button"
        aria-label="Close Vent Cameras"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer"
      />

      {/* Blue HandUnit "MIKE" Frame (zero background, all yellow & shadows converted to crisp blue) */}
      <div className="relative z-10 aspect-square w-[min(92dvw,88dvh)] max-w-[680px]">
        <img
          src={ASSETS.cameraTabletBlue}
          alt="Blue vent camera monitor bezel"
          referrerPolicy="no-referrer"
          className="pointer-events-none relative z-20 h-full w-full object-contain drop-shadow-[0_24px_55px_rgba(2,18,52,0.95)]"
        />

        {/* Ultra-Clear Blue Vent Feed inside bezel (136..393, 122..380 of 447x447) */}
        <div
          className="absolute z-30 flex flex-col overflow-hidden bg-[#030b1c]"
          style={{
            left: '30.4%',
            top: '27.3%',
            width: '57.5%',
            height: '57.7%',
            boxShadow: 'inset 0 0 22px rgba(0, 10, 35, 0.95)',
          }}
        >
          {/* Duct Perspective Viewport */}
          <div className="relative flex-1 overflow-hidden">
            {/* High-contrast blue metallic air duct backdrop */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 48%, #0e3a7a 0%, #071f47 58%, #030b1c 100%)',
              }}
            />

            <svg
              viewBox="0 0 320 220"
              className="absolute inset-0 h-full w-full opacity-75"
              preserveAspectRatio="none"
            >
              {/* Outer duct frame */}
              <polygon points="0,0 92,58 92,162 0,220" fill="#09214a" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.45" />
              <polygon points="320,0 228,58 228,162 320,220" fill="#09214a" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.45" />
              <polygon points="0,0 320,0 228,58 92,58" fill="#0c2b5c" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.35" />
              <polygon points="0,220 320,220 228,162 92,162" fill="#061734" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.35" />
              {/* Inner ribbed duct depth */}
              <rect x="92" y="58" width="136" height="104" fill="#041026" stroke="#60a5fa" strokeWidth="1.4" strokeOpacity="0.55" />
              <rect x="116" y="74" width="88" height="72" fill="#020816" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.4" />
              {/* Ribbed floor slats */}
              <line x1="36" y1="196" x2="284" y2="196" stroke="#60a5fa" strokeWidth="1" strokeOpacity="0.3" />
              <line x1="66" y1="178" x2="254" y2="178" stroke="#60a5fa" strokeWidth="1" strokeOpacity="0.3" />
            </svg>

            {/* Closed metal vent door shutter visual if viewing that door duct */}
            {ventDef.door && ventDoorsClosed[ventDef.door] && (
              <div
                className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center border-b-4 border-sky-400/80 bg-[#071630]/88"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(56,189,248,0.14) 0px, rgba(56,189,248,0.14) 8px, rgba(3,11,28,0.92) 8px, rgba(3,11,28,0.92) 18px)',
                }}
              >
                <span className="border border-sky-300 bg-[#04122a]/95 px-2.5 py-1 text-[10px] font-bold tracking-widest text-sky-200 uppercase">
                  Door Sealed
                </span>
              </div>
            )}

            {/* Vent Animatronics inside this duct */}
            <div className="relative z-10 flex h-full w-full items-end justify-center gap-1 pb-2">
              {present.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[10px] font-semibold tracking-widest text-sky-200/75 uppercase">
                  Duct Clear
                </div>
              ) : (
                present.map((bot, idx) => (
                  <div
                    key={bot.id}
                    className={`relative flex h-[86%] flex-col items-center justify-end ${
                      zapActive || bot.stunTimer > 0 ? 'animate-stun-jitter' : ''
                    }`}
                    style={{
                      maxWidth: present.length === 1 ? '72%' : `${Math.floor(92 / present.length)}%`,
                    }}
                  >
                    <img
                      src={getSpriteFrame(
                        bot.id,
                        zapActive || bot.stunTimer > 0 ? 'flash' : 'walk',
                        frameTick + idx
                      )}
                      alt={bot.name}
                      referrerPolicy="no-referrer"
                      className={`sprite-blend max-h-full w-auto object-contain transition-all duration-100 ${
                        zapActive ? 'brightness-175 contrast-150' : 'brightness-115 contrast-110'
                      }`}
                    />
                  </div>
                ))
              )}
            </div>

            {/* Electric Zap flash overlay */}
            {zapActive && (
              <div className="pointer-events-none absolute inset-0 z-20 bg-cyan-200/45" />
            )}

            {/* Crisp light blue VHS noise, CRT glass highlight & scanlines */}
            <div
              className={`vhs-static pointer-events-none absolute inset-0 z-20 ${
                switchBlip ? 'bg-sky-300/35 opacity-100' : 'opacity-20'
              }`}
            />
            <div className="crt-tracking-bar pointer-events-none absolute inset-x-0 top-0 z-20 h-7 opacity-65" />
            <div
              className="pointer-events-none absolute inset-0 z-20"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 48%, rgba(56,189,248,0.03) 48%, rgba(1,8,24,0.46) 100%), linear-gradient(135deg, rgba(255,255,255,0.05) 0%, transparent 28%)',
              }}
            />
            {scanlines && (
              <div className="crt-scanlines pointer-events-none absolute inset-0 z-20 opacity-30" />
            )}

            {/* Ultra-Clear Blue Top Header */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between bg-[#020a1c]/90 px-2 py-1 text-[10px] font-bold tracking-wider text-sky-200">
              <span>
                REC · {ventDef.code} · {ventDef.label}
              </span>
              <span className="tabular-nums text-cyan-100">
                N{night} · {timeLabel}
              </span>
            </div>
          </div>

          {/* Crisp Blue Controls Panel inside Tablet */}
          <div className="relative z-30 flex flex-col gap-1 border-t border-sky-400/60 bg-[#04122d] p-1.5">
            {/* Vent Selector Tabs */}
            <div className="grid grid-cols-3 gap-1">
              {VENTS.map((v) => {
                const count = animatronics.filter((a) => a.location === v.id).length;
                const isActive = v.id === activeVent;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVent(v.id)}
                    className={`flex min-h-[28px] cursor-pointer items-center justify-center gap-1 rounded border text-[9px] font-bold tracking-wide uppercase transition-colors ${
                      isActive
                        ? 'border-cyan-200 bg-sky-500/45 text-white'
                        : 'border-sky-500/60 bg-[#061a3f] text-sky-200 hover:border-cyan-300 hover:bg-sky-600/30'
                    }`}
                  >
                    <span>{v.code}</span>
                    {count > 0 && (
                      <span className="rounded bg-amber-400 px-1 text-[8px] font-bold text-black">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* 2 Vent Door Toggles with Over-Closed Pressure Bars */}
            <div className="grid grid-cols-2 gap-1">
              {(['west', 'east'] as VentDoorId[]).map((door) => {
                const closed = ventDoorsClosed[door];
                const pct = door === 'west' ? westPct : eastPct;
                const danger = pct >= 70;
                return (
                  <button
                    key={door}
                    type="button"
                    onClick={() => onToggleVentDoor(door)}
                    className={`flex min-h-[30px] cursor-pointer flex-col justify-center rounded border px-1.5 py-0.5 text-[8px] font-bold tracking-wider uppercase transition-colors ${
                      closed
                        ? danger
                          ? 'border-red-300 bg-red-900/75 text-red-100'
                          : 'border-cyan-200 bg-sky-600/55 text-white'
                        : 'border-sky-500/60 bg-[#061a3f] text-sky-200 hover:border-cyan-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-0.5">
                        {closed ? (
                          <DoorClosed className="h-2.5 w-2.5" />
                        ) : (
                          <DoorOpen className="h-2.5 w-2.5" />
                        )}
                        {door === 'west' ? 'West' : 'East'}
                      </span>
                      <span className="tabular-nums">{closed ? `${pct}%` : 'Open'}</span>
                    </div>
                    {closed && (
                      <div className="mt-0.5 h-1 w-full overflow-hidden rounded bg-[#020816]">
                        <div
                          className={`h-full transition-all duration-100 ${
                            danger ? 'bg-red-400' : 'bg-cyan-300'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Zap + Close */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onZapVent}
                disabled={!infinitePower && battery <= 1}
                className="flex min-h-[28px] flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-cyan-300 bg-sky-500/35 px-2 text-[9px] font-bold tracking-wider text-white uppercase transition-colors hover:bg-sky-400/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Zap className="h-3 w-3" />
                <span>Zap Vent</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[28px] cursor-pointer items-center justify-center gap-1 rounded border border-sky-400/70 bg-[#071a40] px-2.5 text-[9px] font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-900"
              >
                <X className="h-3 w-3" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
