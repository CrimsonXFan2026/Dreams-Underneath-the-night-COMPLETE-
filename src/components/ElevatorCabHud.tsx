import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Grid3X3 } from 'lucide-react';
import { ElevatorStatus, HOTEL_MAX_FLOOR, HOTEL_MIN_FLOOR } from '../game/hotelSystem';
import { HudWidgetLayout } from '../game/controlsConfig';

interface ElevatorCabHudProps {
  visible: boolean;
  currentFloor: number;
  status: ElevatorStatus;
  onGoFloor: (floor: number) => void;
  onExitHatch: () => void;
  customLayout?: HudWidgetLayout;
}

export default function ElevatorCabHud({
  visible,
  currentFloor,
  status,
  onGoFloor,
  onExitHatch,
  customLayout,
}: ElevatorCabHudProps) {
  const [keypadOpen, setKeypadOpen] = useState(false);

  if (!visible) return null;

  const canMove = status === 'normal';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={
        customLayout?.customized
          ? 'fixed z-45 flex flex-col gap-1.5'
          : 'fixed bottom-24 left-3 z-45 flex flex-col gap-1.5 sm:left-4'
      }
      style={
        customLayout?.customized
          ? {
              left: `${customLayout.xPct}%`,
              top: `${customLayout.yPct}%`,
              transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
            }
          : customLayout && customLayout.scale !== 1
          ? {
              transform: `scale(${customLayout.scale})`,
              transformOrigin: 'bottom left',
            }
          : undefined
      }
    >
      <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/75 bg-black/92 px-2.5 py-1.5 text-stone-100 shadow-xl">
        <div className="mr-1 text-left">
          <div className="text-[9px] font-bold tracking-wider text-amber-300 uppercase">
            3D Elevator
          </div>
          <div className="font-mono text-sm font-black text-white tabular-nums">
            {currentFloor}F / 33F
          </div>
        </div>

        <button
          type="button"
          disabled={!canMove || currentFloor >= HOTEL_MAX_FLOOR}
          onClick={() => onGoFloor(currentFloor + 1)}
          title="Go Up 1 Floor"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-sky-400/75 bg-sky-600/35 text-sky-100 hover:bg-sky-500/50 disabled:opacity-35"
        >
          <ArrowUp className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled={!canMove || currentFloor <= HOTEL_MIN_FLOOR}
          onClick={() => onGoFloor(currentFloor - 1)}
          title="Go Down 1 Floor"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-amber-400/75 bg-amber-600/35 text-amber-100 hover:bg-amber-500/50 disabled:opacity-35"
        >
          <ArrowDown className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setKeypadOpen((v) => !v)}
          title="Pick Any Floor (1-33)"
          className="flex h-9 cursor-pointer items-center gap-1 rounded border border-stone-600 bg-black/70 px-2 text-[10px] font-bold text-stone-200 uppercase hover:border-amber-300"
        >
          <Grid3X3 className="h-3.5 w-3.5 text-amber-300" />
          <span>1–33F</span>
        </button>

        {(status === 'stuck' || status === 'broken') && (
          <button
            type="button"
            onClick={onExitHatch}
            className="flex h-9 cursor-pointer items-center gap-1 rounded border border-red-400 bg-red-600/45 px-2 text-[10px] font-bold text-white uppercase hover:bg-red-500/60"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Hatch</span>
          </button>
        )}
      </div>

      {keypadOpen && (
        <div className="w-60 rounded-lg border border-amber-400/70 bg-black/95 p-2 shadow-2xl">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-amber-200 uppercase">
            <span>Select Floor (1–33)</span>
            <button
              type="button"
              onClick={() => setKeypadOpen(false)}
              className="cursor-pointer text-stone-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid max-h-40 grid-cols-6 gap-1 overflow-y-auto">
            {Array.from({ length: HOTEL_MAX_FLOOR }, (_, i) => HOTEL_MAX_FLOOR - i).map((f) => (
              <button
                key={f}
                type="button"
                disabled={!canMove}
                onClick={() => {
                  onGoFloor(f);
                  setKeypadOpen(false);
                }}
                className={`h-7 cursor-pointer rounded border font-mono text-[11px] font-bold disabled:opacity-35 ${
                  f === currentFloor
                    ? 'border-amber-300 bg-amber-500/45 text-white'
                    : 'border-stone-700 bg-stone-900 text-stone-200 hover:border-sky-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
