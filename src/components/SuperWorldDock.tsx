import { useEffect, useState } from 'react';
import {
  Armchair,
  CloudRain,
  Compass,
  PawPrint,
  Plane,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  DAY_TIME_LIST,
  FURNITURE_CATALOG,
  FurnitureKind,
  PET_CATALOG,
  PET_HAT_CATALOG,
  SuperWorld3DState,
  WEATHER_3D_LIST,
  clearAllFurniture,
  loadSuperWorld3DState,
  patchSuperWorld3DState,
  removeLastFurniture,
  subscribeSuperWorld3D,
} from '../game/superWorld3DState';
import { HudWidgetLayout } from '../game/controlsConfig';

interface SuperWorldDockProps {
  cash: number;
  inHelicopter: boolean;
  onPlaceFurniture: (kind: FurnitureKind, cost: number, label: string) => void;
  onCallHelicopter: () => void;
  onLaunchFirework: () => void;
  onTeleportSpot: (x: number, y: number, z: number, label: string) => void;
  onNotify: (msg: string) => void;
  customLayout?: HudWidgetLayout;
}

type DockTab = 'places' | 'build' | 'pets' | 'weather';

export default function SuperWorldDock({
  cash,
  inHelicopter,
  onPlaceFurniture,
  onCallHelicopter,
  onLaunchFirework,
  onTeleportSpot,
  onNotify,
  customLayout,
}: SuperWorldDockProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DockTab>('places');
  const [st, setSt] = useState<SuperWorld3DState>(() => loadSuperWorld3DState());

  useEffect(() => {
    setSt(loadSuperWorld3DState());
    return subscribeSuperWorld3D(setSt);
  }, []);

  return (
    <>
      {/* Sleek Static Toggle Button next to Extras */}
      <div
        className={
          customLayout?.customized
            ? 'fixed z-40 flex items-center gap-1.5'
            : 'fixed bottom-20 left-[12.5rem] z-40 flex items-center gap-1.5 sm:left-[15rem]'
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
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`flex min-h-[34px] cursor-pointer items-center gap-1 border px-2.5 text-[10px] font-bold tracking-wider uppercase ${
            open
              ? 'border-cyan-300 bg-cyan-950/90 text-cyan-100'
              : 'border-cyan-500/65 bg-black/85 text-cyan-100 hover:border-cyan-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          <span>3D World+</span>
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Super 3D World Studio"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-32 left-1/2 z-50 w-[min(680px,94vw)] -translate-x-1/2 border border-cyan-400/75 bg-[#090d16]/95 p-3 text-stone-100 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <div className="flex items-center gap-1.5 overflow-x-auto text-[10px] font-bold uppercase">
              {(
                [
                  { id: 'places', label: '3D Attractions', icon: Compass },
                  { id: 'build', label: 'Furniture Build', icon: Armchair },
                  { id: 'pets', label: '3D Pets & Hats', icon: PawPrint },
                  { id: 'weather', label: 'Weather FX', icon: CloudRain },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex cursor-pointer items-center gap-1 border px-2.5 py-1 ${
                    tab === id
                      ? 'border-cyan-300 bg-cyan-600/30 text-cyan-100'
                      : 'border-stone-700 bg-black/60 text-stone-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pl-2">
              <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                ${Math.round(cash)}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close 3D World Studio"
                className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stone-700 text-stone-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 max-h-[42vh] overflow-y-auto">
            {tab === 'places' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      onCallHelicopter();
                      setOpen(false);
                    }}
                    className="flex cursor-pointer items-center gap-1.5 border border-red-400/75 bg-red-950/40 px-2.5 py-2 text-left text-[10px] font-bold text-red-100 uppercase hover:bg-red-900/60"
                  >
                    <Plane className="h-3.5 w-3.5 shrink-0 text-red-300" />
                    <span>{inHelicopter ? 'Land Chopper' : 'Summon Helicopter'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchFirework();
                      onNotify('3D Firework launched!');
                    }}
                    className="flex cursor-pointer items-center gap-1.5 border border-pink-400/75 bg-pink-950/40 px-2.5 py-2 text-left text-[10px] font-bold text-pink-100 uppercase hover:bg-pink-900/60"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-pink-300" />
                    <span>Launch Fireworks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !st.guardDuty;
                      patchSuperWorld3DState({ guardDuty: next });
                      onNotify(
                        next
                          ? 'Guard Duty ON! Arrest suspects at Precinct (-24, 54)!'
                          : 'Guard Duty OFF.'
                      );
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-2 text-left text-[10px] font-bold uppercase ${
                      st.guardDuty
                        ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                        : 'border-stone-700 bg-black/60 text-stone-300 hover:border-sky-400'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>Guard Duty: {st.guardDuty ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                <div className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                  Fast-Travel to New 3D Attractions
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {[
                    { label: 'Hotel Rooftop Pool (33F+)', x: 162.5, y: 147.8, z: 74 },
                    { label: 'Sky Zipline (Roof)', x: 135.5, y: 147.8, z: 45.0 },
                    { label: 'Plaza Zipline Tower', x: -24, y: 0, z: -24.5 },
                    { label: '3D Roller Coaster', x: 116, y: 0.6, z: 122.0 },
                    { label: 'Lake Jet Boat', x: -174, y: 0.2, z: 154.0 },
                    { label: 'Faz-National Bank', x: 24, y: 0, z: 54.0 },
                    { label: 'Pizzeria Show Stage', x: -64, y: 0, z: -69.5 },
                    { label: 'Pizzeria Air Vents', x: -53.2, y: 0, z: -70.5 },
                    { label: 'Skatepark & Rails', x: 34, y: 0, z: -26 },
                    { label: 'Lake Ferris Wheel', x: 112, y: 0, z: 82.5 },
                    { label: 'Trampoline Park', x: -11, y: 0, z: -13 },
                    { label: 'Jail Cell & Precinct', x: -24, y: 0, z: 48.5 },
                    { label: 'Drive-In Movie & Truck', x: -98, y: 0, z: -61 },
                    { label: 'Ground Helipad', x: 124, y: 0, z: 70 },
                  ].map((spot) => (
                    <button
                      key={spot.label}
                      type="button"
                      onClick={() => {
                        onTeleportSpot(spot.x, spot.y, spot.z, spot.label);
                        setOpen(false);
                      }}
                      className="cursor-pointer border border-stone-700 bg-black/70 px-2.5 py-1.5 text-left text-[10px] font-bold text-stone-200 uppercase hover:border-cyan-400 hover:text-cyan-100"
                    >
                      {spot.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'build' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-300">
                  <span>
                    Places 3D furniture right in front of you ({st.placedFurniture.length}/48 placed).
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => removeLastFurniture()}
                      className="flex cursor-pointer items-center gap-1 border border-stone-700 bg-black px-2 py-1 text-[10px] font-bold uppercase hover:border-amber-300"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Undo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => clearAllFurniture()}
                      className="flex cursor-pointer items-center gap-1 border border-red-500/60 bg-red-950/30 px-2 py-1 text-[10px] font-bold text-red-200 uppercase hover:bg-red-900/50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear All</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {FURNITURE_CATALOG.map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => onPlaceFurniture(item.kind, item.cost, item.label)}
                      className="flex cursor-pointer flex-col justify-between border border-stone-700 bg-black/70 p-2 text-left hover:border-emerald-300"
                    >
                      <span className="text-[11px] font-bold uppercase" style={{ color: item.accent }}>
                        {item.label}
                      </span>
                      <span className="mt-1 text-[10px] font-bold text-emerald-300">
                        Place ${item.cost}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'pets' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[10px] font-bold text-stone-400 uppercase">
                    3D Walking / Swimming Companion
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {PET_CATALOG.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          patchSuperWorld3DState({ petId: p.id });
                          onNotify(p.id === 'none' ? 'Pet tucked away.' : `${p.label} is following you!`);
                        }}
                        className={`cursor-pointer border px-2 py-2 text-[10px] font-bold uppercase ${
                          st.petId === p.id
                            ? 'border-amber-300 bg-amber-600/30 text-amber-100'
                            : 'border-stone-700 bg-black/65 text-stone-300 hover:border-amber-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[10px] font-bold text-stone-400 uppercase">
                    Pet Accessory Hat
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {PET_HAT_CATALOG.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => patchSuperWorld3DState({ petHat: h.id })}
                        className={`cursor-pointer border px-2 py-1.5 text-[10px] font-bold uppercase ${
                          st.petHat === h.id
                            ? 'border-cyan-300 bg-cyan-600/30 text-cyan-100'
                            : 'border-stone-700 bg-black/65 text-stone-300 hover:border-cyan-400'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'weather' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[10px] font-bold text-stone-400 uppercase">
                    Weather Atmosphere
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {WEATHER_3D_LIST.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          patchSuperWorld3DState({ weather: w.id });
                          onNotify(`3D Weather: ${w.label}`);
                        }}
                        className={`cursor-pointer border px-2 py-2 text-[10px] font-bold uppercase ${
                          st.weather === w.id
                            ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                            : 'border-stone-700 bg-black/65 text-stone-300 hover:border-sky-400'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[10px] font-bold text-stone-400 uppercase">
                    Time of Day (Day / Night Cycle)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {DAY_TIME_LIST.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          patchSuperWorld3DState({ dayTimeMode: d.id });
                          onNotify(`Time of Day: ${d.label}`);
                        }}
                        className={`cursor-pointer border px-2 py-2 text-[10px] font-bold uppercase ${
                          st.dayTimeMode === d.id
                            ? 'border-amber-300 bg-amber-600/35 text-amber-100'
                            : 'border-stone-700 bg-black/65 text-stone-300 hover:border-amber-400'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-1 border-t border-stone-800/80 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-red-300">
                      Night Power Outage Event
                    </div>
                    <div className="text-[10px] text-stone-400">
                      Cuts ambient light & speeds up hunters — rely on flashlight + lockers.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextOut = !st.powerOutage;
                      patchSuperWorld3DState({
                        powerOutage: nextOut,
                        ...(nextOut ? { dayTimeMode: 'night' } : {}),
                      });
                      onNotify(
                        nextOut
                          ? 'POWER OUTAGE! Use Flashlight & Hiding Lockers!'
                          : 'Power restored across town.'
                      );
                    }}
                    className={`shrink-0 cursor-pointer border px-3 py-2 text-[10px] font-black uppercase ${
                      st.powerOutage
                        ? 'border-red-400 bg-red-600/45 text-red-50'
                        : 'border-stone-600 bg-black/70 text-stone-200 hover:border-red-400'
                    }`}
                  >
                    {st.powerOutage ? 'Restore Power' : 'Trigger Blackout'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
