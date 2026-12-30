import { useEffect, useState } from 'react';
import { Flashlight, X } from 'lucide-react';
import {
  ASSETS,
  AnimatronicState,
  CAMERAS,
  CameraDef,
  getSpriteFrame,
} from '../game/types';

interface CameraMonitorProps {
  open: boolean;
  activeCam: CameraDef['id'];
  onSelectCam: (cam: CameraDef['id']) => void;
  onClose: () => void;
  onFlashCam: () => void;
  camFlashActive: boolean;
  animatronics: AnimatronicState[];
  timeLabel: string;
  night: number;
  scanlines: boolean;
  battery: number;
  infinitePower?: boolean;
}

function RoomBackdrop({ camId, lit }: { camId: CameraDef['id']; lit: boolean }) {
  const brightness = lit ? 'opacity-100' : 'opacity-60';
  return (
    <div className={`absolute inset-0 transition-opacity duration-150 ${brightness}`}>
      {/* Base dark surveillance room gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            camId === 'CAM_1A'
              ? 'radial-gradient(ellipse at 50% 42%, #24221d 0%, #0d0d0f 65%, #050506 100%)'
              : camId === 'CAM_1B'
              ? 'radial-gradient(ellipse at 50% 55%, #1d2024 0%, #0b0c0e 65%, #040405 100%)'
              : camId === 'CAM_2A'
              ? 'linear-gradient(180deg, #07080a 0%, #191d22 50%, #090a0c 100%)'
              : camId === 'CAM_2B'
              ? 'linear-gradient(180deg, #060708 0%, #1c1a1d 52%, #070709 100%)'
              : 'radial-gradient(ellipse at 40% 45%, #261618 0%, #0c090a 68%, #040304 100%)',
        }}
      />

      {/* Architectural room silhouettes */}
      <svg viewBox="0 0 320 240" className="absolute inset-0 h-full w-full opacity-45" preserveAspectRatio="none">
        {camId === 'CAM_1A' && (
          <>
            {/* Stage curtains + wooden platform */}
            <path d="M0 0 H320 V240 H0 Z" fill="none" />
            <path d="M0 0 L48 0 L34 175 L0 190 Z" fill="#1b1414" />
            <path d="M320 0 L272 0 L286 175 L320 190 Z" fill="#1b1414" />
            <rect x="20" y="168" width="280" height="16" fill="#252019" />
            <polygon points="0,240 20,184 300,184 320,240" fill="#141416" />
            {/* Overhead spotlight cones */}
            <polygon points="90,0 130,0 175,180 45,180" fill="rgba(210,235,190,0.06)" />
            <polygon points="190,0 230,0 275,180 145,180" fill="rgba(210,235,190,0.06)" />
          </>
        )}
        {camId === 'CAM_1B' && (
          <>
            {/* Checkered floor + banquet tables */}
            <polygon points="0,240 50,120 270,120 320,240" fill="#15171a" />
            <line x1="50" y1="120" x2="270" y2="120" stroke="#2d3238" strokeWidth="2" />
            <rect x="42" y="152" width="84" height="10" fill="#2a2f36" />
            <rect x="52" y="162" width="8" height="32" fill="#1e2126" />
            <rect x="108" y="162" width="8" height="32" fill="#1e2126" />
            <rect x="194" y="152" width="84" height="10" fill="#2a2f36" />
            <rect x="204" y="162" width="8" height="32" fill="#1e2126" />
            <rect x="260" y="162" width="8" height="32" fill="#1e2126" />
            <rect x="128" y="54" width="64" height="44" fill="#121417" stroke="#2a2e33" />
          </>
        )}
        {(camId === 'CAM_2A' || camId === 'CAM_2B') && (
          <>
            {/* Perspective hallway */}
            <polygon points="0,0 105,65 105,170 0,240" fill="#111316" stroke="#24292e" />
            <polygon points="320,0 215,65 215,170 320,240" fill="#111316" stroke="#24292e" />
            <rect x="105" y="65" width="110" height="105" fill="#090a0c" stroke="#202428" />
            <polygon points="0,240 105,170 215,170 320,240" fill="#181b1f" />
            <line x1="52" y1="205" x2="268" y2="205" stroke="#2b3036" strokeWidth="1.5" strokeDasharray="10 8" />
            {/* Wall cables / hanging light */}
            <rect x="148" y="0" width="24" height="12" fill="#24282b" />
            <polygon points="148,12 172,12 220,175 100,175" fill="rgba(195,245,205,0.05)" />
          </>
        )}
        {camId === 'CAM_3' && (
          <>
            {/* Pirate cove curved curtain slats */}
            <path d="M0 0 H320 V190 H0 Z" fill="#150d10" />
            <path d="M0 0 Q55 95 25 210 L0 210 Z" fill="#2b141a" />
            <path d="M320 0 Q265 95 295 210 L320 210 Z" fill="#2b141a" />
            <path d="M55 0 Q85 90 65 205" stroke="#3b1b24" strokeWidth="12" fill="none" />
            <path d="M265 0 Q235 90 255 205" stroke="#3b1b24" strokeWidth="12" fill="none" />
            <rect x="18" y="182" width="284" height="14" fill="#221915" />
            <polygon points="0,240 18,196 302,196 320,240" fill="#100e10" />
            <rect x="218" y="128" width="54" height="46" fill="#231c18" stroke="#45332a" />
          </>
        )}
      </svg>

      {lit && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(220, 255, 220, 0.24) 0%, rgba(180, 230, 185, 0.08) 55%, transparent 80%)',
          }}
        />
      )}
    </div>
  );
}

export default function CameraMonitor({
  open,
  activeCam,
  onSelectCam,
  onClose,
  onFlashCam,
  camFlashActive,
  animatronics,
  timeLabel,
  night,
  scanlines,
  battery,
  infinitePower = false,
}: CameraMonitorProps) {
  const [frameTick, setFrameTick] = useState(0);
  const [camSwitchBlip, setCamSwitchBlip] = useState(false);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setFrameTick((t) => t + 1), 170);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setCamSwitchBlip(true);
    const t = window.setTimeout(() => setCamSwitchBlip(false), 140);
    return () => window.clearTimeout(t);
  }, [activeCam, open]);

  if (!open) return null;

  const camDef = CAMERAS.find((c) => c.id === activeCam) ?? CAMERAS[0];
  const present = animatronics.filter((a) => a.location === activeCam);
  const frontAlert = animatronics.some((a) => a.location === 'OFFICE_FRONT');
  const rightAlert = animatronics.some((a) => a.location === 'OFFICE_RIGHT');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2 sm:p-3"
      role="dialog"
      aria-label="Security Camera Monitor"
    >
      {/* Close backdrop click zone on sides */}
      <button
        type="button"
        aria-label="Close Cameras"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer"
      />

      {/* Yellow HandUnit "MIKE" Camera Frame (white background removed) */}
      <div className="relative z-10 aspect-square w-[min(92dvw,88dvh)] max-w-[680px]">
        <img
          src={ASSETS.cameraTablet}
          alt="Yellow camera monitor bezel"
          referrerPolicy="no-referrer"
          className="pointer-events-none relative z-20 h-full w-full object-contain drop-shadow-[0_24px_55px_rgba(0,0,0,0.95)]"
        />

        {/* Live Camera Feed positioned EXACTLY inside the HandUnit screen opening (136..393, 122..380 of 447x447) */}
        <div
          className="absolute z-30 flex flex-col overflow-hidden bg-[#060907]"
          style={{
            left: '30.4%',
            top: '27.3%',
            width: '57.5%',
            height: '57.7%',
            boxShadow: 'inset 0 0 18px rgba(0, 0, 0, 0.95)',
          }}
        >
          {/* Surveillance Room Background */}
          <RoomBackdrop camId={activeCam} lit={camFlashActive} />

          {/* Animatronics present in this camera feed */}
          <div className="relative flex-1 overflow-hidden">
            {present.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[11px] tracking-widest text-emerald-300/40 uppercase">
                No movement detected
              </div>
            ) : (
              <div className="flex h-full w-full items-end justify-center gap-1 pb-2">
                {present.map((bot, idx) => {
                  const spriteRow = camFlashActive || bot.stunTimer > 0 ? 'flash' : 'walk';
                  const src = getSpriteFrame(bot.id, spriteRow, frameTick + idx * 2);
                  return (
                    <div
                      key={bot.id}
                      className={`relative flex h-[86%] flex-col items-center justify-end transition-transform duration-200 ${
                        bot.stunTimer > 0 ? 'animate-stun-jitter' : ''
                      }`}
                      style={{
                        maxWidth: present.length === 1 ? '72%' : `${Math.floor(92 / present.length)}%`,
                      }}
                    >
                      <img
                        src={src}
                        alt={bot.name}
                        referrerPolicy="no-referrer"
                        className={`sprite-blend max-h-full w-auto object-contain transition-all duration-150 ${
                          camFlashActive
                            ? 'brightness-160 contrast-125'
                            : 'brightness-115 contrast-115'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Static noise, CRT tracking bar & glass curvature sheen */}
            <div
              className={`vhs-static pointer-events-none absolute inset-0 transition-opacity duration-100 ${
                camSwitchBlip ? 'bg-emerald-200/35 opacity-100' : 'opacity-45'
              }`}
            />
            <div className="crt-tracking-bar pointer-events-none absolute inset-x-0 top-0 h-8" />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 48%, rgba(255,255,255,0.03) 45%, rgba(0,0,0,0.48) 100%), linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 28%)',
              }}
            />
            {camFlashActive && (
              <div className="pointer-events-none absolute inset-0 bg-emerald-100/20" />
            )}
            {scanlines && <div className="crt-scanlines pointer-events-none absolute inset-0" />}

            {/* Minimal CRT Header Overlay */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/85 to-transparent px-2.5 py-1.5 text-[10px] font-semibold tracking-wider text-emerald-300">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-500" />
                <span>REC · CAM {camDef.code} · {camDef.label}</span>
              </span>
              <span className="tabular-nums text-emerald-200/90">
                N{night} · {timeLabel}
              </span>
            </div>

            {/* Office Perimeter Warning */}
            {(frontAlert || rightAlert) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-red-950/85 px-2 py-0.5 text-center text-[9px] font-bold tracking-wider text-red-200 uppercase">
                Alert: Movement at {frontAlert ? 'Front' : ''}{frontAlert && rightAlert ? ' & ' : ''}{rightAlert ? 'Rear' : ''} Door
              </div>
            )}
          </div>

          {/* Interactive Camera Controls Bar inside tablet */}
          <div className="relative z-10 flex flex-col gap-1 border-t border-emerald-500/30 bg-[#050806]/95 p-1.5">
            <div className="grid grid-cols-5 gap-1">
              {CAMERAS.map((cam) => {
                const count = animatronics.filter((a) => a.location === cam.id).length;
                const isActive = cam.id === activeCam;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onSelectCam(cam.id)}
                    className={`relative flex min-h-[30px] cursor-pointer flex-col items-center justify-center rounded border text-[9px] font-bold leading-tight transition-colors ${
                      isActive
                        ? 'border-emerald-300 bg-emerald-500/30 text-emerald-100'
                        : 'border-emerald-700/60 bg-black/70 text-emerald-400/80 hover:border-emerald-400 hover:text-emerald-200'
                    }`}
                  >
                    <span>{cam.code}</span>
                    {count > 0 && (
                      <span className="text-[7px] font-normal text-amber-300">
                        {count}·
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={onFlashCam}
                disabled={!infinitePower && battery <= 1}
                className="flex min-h-[28px] flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-emerald-500/60 bg-emerald-950/60 px-2 text-[9px] font-semibold tracking-wider text-emerald-200 uppercase transition-colors hover:bg-emerald-800/50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Flashlight className="h-3 w-3" />
                <span>Flash</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[28px] cursor-pointer items-center justify-center gap-1 rounded border border-stone-500/70 bg-stone-900/90 px-2.5 text-[9px] font-semibold tracking-wider text-stone-200 uppercase transition-colors hover:bg-stone-800"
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
