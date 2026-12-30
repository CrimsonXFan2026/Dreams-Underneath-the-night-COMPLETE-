import { useEffect, useState } from 'react';
import { ASSETS } from '../game/types';

interface MaskOverlayProps {
  active: boolean;
  scanlines: boolean;
  arMask?: boolean;
}

/**
 * Plays the 4-frame Freddy mask GIF animation (mask_0 -> mask_1 -> mask_2 -> mask_3).
 * Stays locked on the final frame (mask_3.png) until taken off.
 * Frames 2 & 3 have transparent eye holes so the player can see through the mask eyes.
 * When AR Mask mode is enabled, overlays a translucent AR visor HUD.
 */
export default function MaskOverlay({ active, scanlines, arMask = false }: MaskOverlayProps) {
  const [frame, setFrame] = useState<number>(-1);

  useEffect(() => {
    let timers: number[] = [];

    if (active) {
      setFrame(0);
      timers = [
        window.setTimeout(() => setFrame(1), 70),
        window.setTimeout(() => setFrame(2), 140),
        window.setTimeout(() => setFrame(3), 210),
      ];
    } else if (frame >= 0) {
      setFrame(2);
      timers = [
        window.setTimeout(() => setFrame(1), 55),
        window.setTimeout(() => setFrame(0), 110),
        window.setTimeout(() => setFrame(-1), 170),
      ];
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (frame < 0) return null;

  const isLocked = frame === 3;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {/* Slight dark peripheral vignette around outer edges */}
      <div
        className="absolute inset-0 transition-opacity duration-150"
        style={{
          background:
            frame >= 2
              ? arMask
                ? 'radial-gradient(ellipse at 50% 48%, rgba(6, 78, 99, 0.14) 30%, rgba(4, 24, 34, 0.56) 78%, rgba(0,0,0,0.88) 100%)'
                : 'radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 32%, rgba(0,0,0,0.52) 78%, rgba(0,0,0,0.88) 100%)'
              : 'rgba(0,0,0,0.2)',
        }}
      />

      {/* Mask frame image — locked on last frame (mask_3.png) with subtle breathing */}
      <img
        src={ASSETS.maskFrames[frame]}
        alt=""
        referrerPolicy="no-referrer"
        className={`h-full w-full object-fill transition-opacity duration-75 ${
          isLocked ? 'animate-breath' : ''
        } ${arMask ? 'hue-rotate-[145deg] saturate-125' : ''}`}
        style={{ opacity: frame >= 2 ? (arMask ? 0.88 : 0.96) : 0.88 }}
      />

      {/* Subtle warm inner breath condensation & eye-slit shadow depth */}
      {isLocked && (
        <div
          className="animate-breath absolute inset-0"
          style={{
            background: arMask
              ? 'radial-gradient(ellipse at 50% 62%, rgba(34,211,238,0.09) 0%, transparent 48%)'
              : 'radial-gradient(ellipse at 50% 66%, rgba(255,236,210,0.07) 0%, transparent 46%)',
          }}
        />
      )}

      {/* Subtle AR visor grid + warning readout when AR Mask is enabled */}
      {arMask && frame >= 2 && (
        <>
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(34,211,238,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.4) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="absolute top-16 left-1/2 -translate-x-1/2 border border-cyan-400/60 bg-cyan-950/60 px-3 py-0.5 text-[10px] font-bold tracking-[0.2em] text-cyan-200 uppercase">
            AR Mask · Partial Camouflage
          </div>
        </>
      )}

      {scanlines && frame >= 2 && (
        <div className="crt-scanlines absolute inset-0 opacity-25" />
      )}
    </div>
  );
}
