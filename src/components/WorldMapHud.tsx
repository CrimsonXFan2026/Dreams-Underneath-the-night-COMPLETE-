import { useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import { FREEDOM_BOUNDS, WORLD_MAP_MARKERS, WORLD_ROAD_SEGMENTS } from '../game/freedom3D';

export interface MapPlayerDot {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  isSelf?: boolean;
}

interface WorldMapHudProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX?: number;
  carZ?: number;
  otherDots?: MapPlayerDot[];
}

const MAP_SPAN = FREEDOM_BOUNDS.maxX - FREEDOM_BOUNDS.minX;

function toMapPct(val: number): number {
  return Math.max(2, Math.min(98, ((val - FREEDOM_BOUNDS.minX) / MAP_SPAN) * 100));
}

export default function WorldMapHud({
  playerX,
  playerZ,
  playerYaw,
  carX,
  carZ,
  otherDots = [],
}: WorldMapHudProps) {
  const [expanded, setExpanded] = useState(false);

  const renderMapCanvas = (sizeClass: string, showLabels: boolean) => (
    <div className={`relative overflow-hidden border border-stone-600/80 bg-[#0b1016]/92 ${sizeClass}`}>
      {/* Roads */}
      {WORLD_ROAD_SEGMENTS.map((seg, i) => (
        <div
          key={i}
          className="absolute bg-stone-600/55"
          style={{
            left: `${((seg.x - FREEDOM_BOUNDS.minX) / MAP_SPAN) * 100}%`,
            top: `${((seg.z - FREEDOM_BOUNDS.minZ) / MAP_SPAN) * 100}%`,
            width: `${(seg.w / MAP_SPAN) * 100}%`,
            height: `${(seg.h / MAP_SPAN) * 100}%`,
          }}
        />
      ))}

      {/* District Buildings */}
      {WORLD_MAP_MARKERS.map((m) => (
        <div
          key={m.id}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${toMapPct(m.x)}%`, top: `${toMapPct(m.z)}%` }}
        >
          <div
            className="h-2.5 w-2.5 border border-black/80"
            style={{ backgroundColor: m.color }}
          />
          {showLabels ? (
            <span className="mt-0.5 whitespace-nowrap bg-black/85 px-1 text-[9px] font-bold text-stone-100">
              {m.label}
            </span>
          ) : (
            <span className="mt-0.5 text-[7px] font-bold text-stone-300">{m.shortLabel}</span>
          )}
        </div>
      ))}

      {/* Parked Car Marker */}
      {carX !== undefined && carZ !== undefined && (
        <div
          className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-red-400 ring-1 ring-white/70"
          style={{ left: `${toMapPct(carX)}%`, top: `${toMapPct(carZ)}%` }}
          title="Your Car"
        />
      )}

      {/* Remote Online Players */}
      {otherDots.map((dot) => (
        <div
          key={dot.id}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${toMapPct(dot.x)}%`, top: `${toMapPct(dot.z)}%` }}
        >
          <div
            className="h-2.5 w-2.5 rounded-full ring-1 ring-white"
            style={{ backgroundColor: dot.color }}
          />
          {showLabels && (
            <span className="mt-0.5 whitespace-nowrap bg-black/80 px-1 text-[8px] font-semibold text-white">
              {dot.label}
            </span>
          )}
        </div>
      ))}

      {/* Local Player Arrow */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${toMapPct(playerX)}%`,
          top: `${toMapPct(playerZ)}%`,
          transform: `translate(-50%, -50%) rotate(${-playerYaw}rad)`,
        }}
      >
        <div className="h-0 w-0 border-x-[4px] border-b-[9px] border-x-transparent border-b-white drop-shadow-[0_0_4px_#38bdf8]" />
      </div>
    </div>
  );

  return (
    <>
      {/* Corner Minimap Radar (clickable to expand full city map) */}
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label="Open World Map"
        title="Open World Map"
        className="fixed top-14 left-3 z-35 cursor-pointer touch-manipulation select-none text-left transition-transform hover:scale-[1.03] sm:top-16 sm:left-4"
        style={{ left: 'max(0.75rem, env(safe-area-inset-left))' }}
      >
        {renderMapCanvas('h-24 w-24 sm:h-28 sm:w-28', false)}
        <div className="mt-0.5 flex items-center justify-center gap-1 bg-black/75 px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-stone-300 uppercase">
          <MapIcon className="h-2.5 w-2.5 text-sky-300" />
          <span>Map</span>
        </div>
      </button>

      {/* Full Expanded World Map Dialog */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-lg flex-col overflow-y-auto border border-sky-500/60 bg-[#090c12] p-3.5 text-stone-100 shadow-2xl sm:p-4">
            <div className="mb-2.5 flex items-center justify-between border-b border-stone-800 pb-2">
              <div className="flex items-center gap-2">
                <MapIcon className="h-4 w-4 text-sky-300" />
                <h2 className="font-display text-lg font-bold tracking-wider uppercase">
                  World Map · Town &amp; Beyond
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {renderMapCanvas('mx-auto aspect-square w-full max-w-[min(calc(var(--app-h)*0.66),340px)]', true)}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-400">
              <span>White Arrow: You · Red Square: Car</span>
              <span>Go beyond town for Gear Shop, Truck Stop, Lake &amp; Overlook</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
