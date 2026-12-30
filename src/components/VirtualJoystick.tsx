import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { HudWidgetLayout } from '../game/controlsConfig';
import { toLandscapePoint } from '../game/orientation';

interface VirtualJoystickProps {
  styleMode: 'original' | 'roblox';
  paused?: boolean;
  hidden?: boolean;
  accent?: 'amber' | 'sky';
  customLayout?: HudWidgetLayout;
  vecRef: MutableRefObject<{ x: number; y: number }>;
}

export default function VirtualJoystick({
  styleMode,
  paused = false,
  hidden = false,
  accent = 'amber',
  customLayout,
  vecRef,
}: VirtualJoystickProps) {
  const knobRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{
    active: boolean;
    pointerId: number;
    cx: number;
    cy: number;
    maxR: number;
  }>({ active: false, pointerId: -1, cx: 0, cy: 0, maxR: 40 });
  const [active, setActive] = useState(false);

  const reset = (pointerId?: number) => {
    const jp = pointerRef.current;
    if (pointerId !== undefined && jp.active && pointerId !== jp.pointerId) return;
    jp.active = false;
    jp.pointerId = -1;
    setActive(false);
    vecRef.current = { x: 0, y: 0 };
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    if (ringRef.current && styleMode === 'roblox') {
      ringRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  };

  useEffect(() => {
    if (paused || hidden) {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, hidden, styleMode]);

  const applyClient = (clientX: number, clientY: number) => {
    const jp = pointerRef.current;
    if (!jp.active || jp.maxR <= 0) return;
    const pt = toLandscapePoint(clientX, clientY);
    let dx = pt.x - jp.cx;
    let dy = pt.y - jp.cy;
    const rawDist = Math.hypot(dx, dy);
    const clampedDist = Math.min(rawDist, jp.maxR);
    if (rawDist > 0.001) {
      dx = (dx / rawDist) * clampedDist;
      dy = (dy / rawDist) * clampedDist;
    } else {
      dx = 0;
      dy = 0;
    }

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
    }

    const rawNorm = clampedDist / jp.maxR;
    const deadzone = styleMode === 'roblox' ? 0.1 : 0.14;
    if (rawNorm <= deadzone) {
      vecRef.current = { x: 0, y: 0 };
      return;
    }
    const scaled = Math.pow((rawNorm - deadzone) / (1 - deadzone), styleMode === 'roblox' ? 1.05 : 1.15);
    vecRef.current = {
      x: (dx / clampedDist) * scaled,
      y: (dy / clampedDist) * scaled,
    };
  };

  if (hidden) return null;

  if (styleMode === 'roblox') {
    return (
      <div
        data-joy="true"
        onPointerDown={(e) => {
          if (paused || pointerRef.current.active) return;
          e.stopPropagation();
          const el = e.currentTarget as HTMLDivElement;
          const rect = el.getBoundingClientRect();
          el.setPointerCapture(e.pointerId);
          const touchPt = toLandscapePoint(e.clientX, e.clientY);
          const rectCenter = toLandscapePoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          const maxShift = 28;
          const offX = Math.max(-maxShift, Math.min(maxShift, touchPt.x - rectCenter.x));
          const offY = Math.max(-maxShift, Math.min(maxShift, touchPt.y - rectCenter.y));
          if (ringRef.current) {
            ringRef.current.style.transform = `translate3d(${offX.toFixed(1)}px, ${offY.toFixed(1)}px, 0px)`;
          }
          pointerRef.current = {
            active: true,
            pointerId: e.pointerId,
            cx: rectCenter.x + offX,
            cy: rectCenter.y + offY,
            maxR: Math.max(36, rect.width * 0.34),
          };
          setActive(true);
          applyClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!pointerRef.current.active || e.pointerId !== pointerRef.current.pointerId) return;
          e.stopPropagation();
          applyClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          reset(e.pointerId);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          reset(e.pointerId);
        }}
        onLostPointerCapture={(e) => reset(e.pointerId)}
        className="fixed z-40 flex h-28 w-28 cursor-pointer touch-none select-none items-center justify-center sm:h-32 sm:w-32"
        style={
          customLayout?.customized
            ? {
                left: `${customLayout.xPct}%`,
                top: `${customLayout.yPct}%`,
                transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
              }
            : {
                bottom: 'max(2.4rem, calc(env(safe-area-inset-bottom) + 1.85rem))',
                left: 'max(0.65rem, env(safe-area-inset-left))',
                ...(customLayout && customLayout.scale !== 1
                  ? {
                      transform: `scale(${customLayout.scale})`,
                      transformOrigin: 'bottom left',
                    }
                  : {}),
              }
        }
      >
        {/* Roblox Dynamic Outer Ring + Crisp Frosted Thumb Pad */}
        <div
          ref={ringRef}
          className={`pointer-events-none flex h-22 w-22 items-center justify-center rounded-full border-2 transition-opacity sm:h-24 sm:w-24 ${
            active
              ? 'border-white/55 bg-slate-900/55 opacity-100'
              : 'border-white/30 bg-slate-900/35 opacity-75'
          }`}
        >
          <div className="pointer-events-none absolute inset-3 rounded-full border border-white/15" />
          <div
            ref={knobRef}
            className={`pointer-events-none h-10 w-10 rounded-full border border-white/80 bg-stone-200/80 shadow-[0_0_14px_rgba(255,255,255,0.28)] will-change-transform sm:h-11 sm:w-11 ${
              active ? '' : 'transition-transform duration-100 ease-out'
            }`}
          />
        </div>
      </div>
    );
  }

  const ringBorder =
    accent === 'sky'
      ? active
        ? 'border-sky-300/90'
        : 'border-stone-500/75'
      : active
      ? 'border-amber-300/90'
      : 'border-stone-500/75';
  const knobClass =
    accent === 'sky'
      ? 'border-sky-300 bg-sky-400/45'
      : 'border-amber-300 bg-amber-400/45';

  return (
    <div
      data-joy="true"
      onPointerDown={(e) => {
        if (paused || pointerRef.current.active) return;
        e.stopPropagation();
        const el = e.currentTarget as HTMLDivElement;
        const rect = el.getBoundingClientRect();
        el.setPointerCapture(e.pointerId);
        const center = toLandscapePoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        pointerRef.current = {
          active: true,
          pointerId: e.pointerId,
          cx: center.x,
          cy: center.y,
          maxR: rect.width * 0.36,
        };
        setActive(true);
        applyClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!pointerRef.current.active || e.pointerId !== pointerRef.current.pointerId) return;
        e.stopPropagation();
        applyClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        reset(e.pointerId);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        reset(e.pointerId);
      }}
      onLostPointerCapture={(e) => reset(e.pointerId)}
      className={`fixed z-40 flex h-20 w-20 cursor-pointer touch-none select-none items-center justify-center rounded-full border-2 bg-black/55 sm:h-24 sm:w-24 lg:h-28 lg:w-28 ${ringBorder}`}
      style={
        customLayout?.customized
          ? {
              left: `${customLayout.xPct}%`,
              top: `${customLayout.yPct}%`,
              transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
            }
          : {
              bottom: 'max(2.6rem, calc(env(safe-area-inset-bottom) + 2rem))',
              left: 'max(0.85rem, env(safe-area-inset-left))',
              ...(customLayout && customLayout.scale !== 1
                ? {
                    transform: `scale(${customLayout.scale})`,
                    transformOrigin: 'bottom left',
                  }
                : {}),
            }
      }
    >
      <div className="pointer-events-none absolute inset-2.5 rounded-full border border-stone-400/25 sm:inset-3" />
      <div
        ref={knobRef}
        className={`pointer-events-none h-9 w-9 rounded-full border will-change-transform sm:h-11 sm:w-11 lg:h-12 lg:w-12 ${knobClass} ${
          active ? '' : 'transition-transform duration-100 ease-out'
        }`}
      />
    </div>
  );
}
