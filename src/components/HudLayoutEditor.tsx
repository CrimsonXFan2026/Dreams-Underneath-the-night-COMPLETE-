import { useEffect, useRef, useState } from 'react';
import { Keyboard, Maximize2, Move, RotateCcw, Sliders, X } from 'lucide-react';
import {
  ControlsConfig,
  HUD_SCALE_MAX,
  HUD_SCALE_MIN,
  HUD_WIDGET_META,
  HudWidgetId,
  KEY_ACTION_LABELS,
  KeyActionId,
  clampHudScale,
  formatKeyLabel,
  loadControlsConfig,
  resetControlsConfig,
  saveControlsConfig,
} from '../game/controlsConfig';
import { toLandscapePoint } from '../game/orientation';

interface HudLayoutEditorProps {
  open: boolean;
  onClose: () => void;
}

const KEY_ORDER: KeyActionId[] = [
  'forward',
  'backward',
  'left',
  'right',
  'jump',
  'sprint',
  'interact',
  'sit',
  'sleep',
  'action',
  'mask',
  'horn',
];

const WIDGET_ORDER: HudWidgetId[] = [
  'topbar',
  'minimap',
  'chat',
  'rounds',
  'phone',
  'joystick',
  'hotbar',
  'interact',
  'jump',
  'run',
  'sit',
  'sleep',
  'flash',
  'mask',
  'attack',
  'gas',
  'brake',
  'horn',
  'extras',
  'studio',
  'elevator',
  'codex',
];

const SIZE_PRESETS = [0.75, 1, 1.25, 1.5] as const;

export default function HudLayoutEditor({ open, onClose }: HudLayoutEditorProps) {
  const [cfg, setCfg] = useState<ControlsConfig>(() => loadControlsConfig());
  const [tab, setTab] = useState<'drag' | 'keys'>('drag');
  const [selectedWidget, setSelectedWidget] = useState<HudWidgetId>('hotbar');
  const [filterGroup, setFilterGroup] = useState<'all' | 'core' | 'hud' | 'rp' | 'drive'>('all');
  const [listeningAction, setListeningAction] = useState<KeyActionId | null>(null);
  const [globalScale, setGlobalScale] = useState<number>(1);

  const dragRef = useRef<{
    widget: HudWidgetId;
    pointerId: number;
  } | null>(null);
  const resizeRef = useRef<{
    widget: HudWidgetId;
    pointerId: number;
    startX: number;
    startY: number;
    startScale: number;
  } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cfgRef = useRef<ControlsConfig>(cfg);

  const commitCfg = (updater: (prev: ControlsConfig) => ControlsConfig) => {
    const next = updater(cfgRef.current);
    cfgRef.current = next;
    setCfg(next);
    saveControlsConfig(next);
  };

  useEffect(() => {
    if (open) {
      const fresh = loadControlsConfig();
      cfgRef.current = fresh;
      setCfg(fresh);
      setListeningAction(null);
      const vals = (Object.keys(fresh.layout) as HudWidgetId[]).map((id) => fresh.layout[id].scale);
      const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
      setGlobalScale(clampHudScale(avg));
    }
  }, [open]);

  useEffect(() => {
    if (!open || !listeningAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningAction(null);
        return;
      }
      const nextKey = e.code === 'Space' ? ' ' : e.key.toLowerCase();
      commitCfg((prev) => ({
        ...prev,
        keys: {
          ...prev.keys,
          [listeningAction]: nextKey,
        },
      }));
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listeningAction, open]);

  if (!open) return null;

  const updateWidgetPos = (id: HudWidgetId, clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const pt = toLandscapePoint(clientX, clientY);
    const leftTop = toLandscapePoint(rect.left, rect.top);
    const rightBot = toLandscapePoint(rect.right, rect.bottom);
    const w = Math.max(120, Math.abs(rightBot.x - leftTop.x));
    const h = Math.max(120, Math.abs(rightBot.y - leftTop.y));
    const minX = Math.min(leftTop.x, rightBot.x);
    const minY = Math.min(leftTop.y, rightBot.y);
    const xPct = Math.max(5, Math.min(95, ((pt.x - minX) / w) * 100));
    const yPct = Math.max(7, Math.min(94, ((pt.y - minY) / h) * 100));

    commitCfg((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        [id]: {
          ...prev.layout[id],
          xPct: Math.round(xPct * 10) / 10,
          yPct: Math.round(yPct * 10) / 10,
          customized: true,
        },
      },
    }));
  };

  // Resizing alone keeps customized flag as-is so untouched widgets scale smoothly in-place at their anchor.
  const setWidgetScale = (id: HudWidgetId, scale: number) => {
    const nextScale = clampHudScale(scale);
    commitCfg((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        [id]: {
          ...prev.layout[id],
          scale: nextScale,
        },
      },
    }));
  };

  const setAllScale = (scale: number) => {
    const nextScale = clampHudScale(scale);
    setGlobalScale(nextScale);
    commitCfg((prev) => {
      const nextLayout = { ...prev.layout };
      (Object.keys(nextLayout) as HudWidgetId[]).forEach((id) => {
        nextLayout[id] = {
          ...nextLayout[id],
          scale: nextScale,
        };
      });
      return { ...prev, layout: nextLayout };
    });
  };

  const swapHandsPreset = () => {
    commitCfg((prev) => {
      const nextLayout = { ...prev.layout };
      (Object.keys(nextLayout) as HudWidgetId[]).forEach((id) => {
        nextLayout[id] = {
          ...nextLayout[id],
          xPct: Math.round((100 - nextLayout[id].xPct) * 10) / 10,
          customized: true,
        };
      });
      return { ...prev, layout: nextLayout };
    });
  };

  const visibleWidgets = WIDGET_ORDER.filter(
    (id) => filterGroup === 'all' || HUD_WIDGET_META[id].group === filterGroup
  );
  const selLayout = cfg.layout[selectedWidget];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3D World Button Remapping and Resize Editor"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[80] flex flex-col bg-black/90 text-stone-100"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700 bg-[#0b0d13] px-3 py-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-sky-300" />
          <h2 className="font-display text-sm font-bold tracking-wider uppercase sm:text-base">
            3D World Layout &amp; Resize
          </h2>
          <div className="ml-2 flex border border-stone-700">
            <button
              type="button"
              onClick={() => setTab('drag')}
              className={`flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase ${
                tab === 'drag' ? 'bg-sky-500/30 text-sky-100' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Move className="h-3 w-3" />
              <span>Move &amp; Resize</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('keys')}
              className={`flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase ${
                tab === 'keys' ? 'bg-amber-500/30 text-amber-100' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Keyboard className="h-3 w-3" />
              <span>Keybinds</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {tab === 'drag' && (
            <button
              type="button"
              onClick={swapHandsPreset}
              className="cursor-pointer border border-violet-400/70 bg-violet-950/50 px-2.5 py-1 text-[10px] font-bold text-violet-100 uppercase hover:bg-violet-900/70"
            >
              Flip L/R
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const fresh = resetControlsConfig();
              cfgRef.current = fresh;
              setCfg(fresh);
              setGlobalScale(1);
            }}
            className="flex cursor-pointer items-center gap-1 border border-stone-600 bg-stone-900 px-2.5 py-1 text-[10px] font-bold text-stone-200 uppercase hover:border-amber-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex cursor-pointer items-center gap-1 border border-emerald-400 bg-emerald-600/35 px-3 py-1 text-[11px] font-bold text-emerald-100 uppercase hover:bg-emerald-500/50"
          >
            <X className="h-3.5 w-3.5" />
            <span>Done</span>
          </button>
        </div>
      </div>

      {tab === 'drag' ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Selected Widget Controls, Presets, Scale All & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-[#0d1017] px-3 py-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'core', 'hud', 'rp', 'drive'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFilterGroup(g)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    filterGroup === g
                      ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                      : 'border-stone-700 text-stone-400 hover:text-white'
                  }`}
                >
                  {g === 'all'
                    ? 'All'
                    : g === 'core'
                    ? 'Walk / Bed'
                    : g === 'hud'
                    ? 'Panels / HUD'
                    : g === 'rp'
                    ? 'Pizzeria / PvP'
                    : 'Car'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-200">
                {HUD_WIDGET_META[selectedWidget].label}
              </span>
              <div className="flex items-center gap-1">
                {SIZE_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setWidgetScale(selectedWidget, p)}
                    className={`cursor-pointer border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      Math.abs(selLayout.scale - p) < 0.03
                        ? 'border-amber-300 bg-amber-500/30 text-amber-100'
                        : 'border-stone-700 bg-black text-stone-400 hover:text-white'
                    }`}
                  >
                    {p}x
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={HUD_SCALE_MIN}
                max={HUD_SCALE_MAX}
                step={0.05}
                value={selLayout.scale}
                onChange={(e) => setWidgetScale(selectedWidget, parseFloat(e.target.value) || 1)}
                className="w-24 cursor-pointer accent-sky-400"
              />
              <span className="w-10 font-mono text-[10px] text-sky-200 tabular-nums">
                {selLayout.scale.toFixed(2)}x
              </span>

              <span className="hidden h-4 w-px bg-stone-700 sm:inline-block" />

              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-300 uppercase">
                <Maximize2 className="h-3 w-3" />
                Scale All
              </span>
              <input
                type="range"
                min={HUD_SCALE_MIN}
                max={HUD_SCALE_MAX}
                step={0.05}
                value={globalScale}
                onChange={(e) => setAllScale(parseFloat(e.target.value) || 1)}
                className="w-20 cursor-pointer accent-emerald-400"
              />
              <span className="w-10 font-mono text-[10px] text-emerald-200 tabular-nums">
                {globalScale.toFixed(2)}x
              </span>
            </div>
          </div>

          {/* Fullscreen Draggable & Corner-Resizeable Stage */}
          <div
            ref={stageRef}
            className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.08),rgba(0,0,0,0.65))]"
          >
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:10%_10%]" />
            <div className="pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 border border-stone-700 bg-black/80 px-3 py-1 text-[10px] font-semibold tracking-wider text-stone-300 uppercase">
              Drag any item to move · Drag its bottom-right corner to resize · 3D worlds only
            </div>

            {visibleWidgets.map((id) => {
              const meta = HUD_WIDGET_META[id];
              const pos = cfg.layout[id];
              const isSel = selectedWidget === id;
              const isWide = id === 'hotbar' || id === 'interact' || id === 'topbar' || id === 'rounds';
              const isRound = id === 'joystick';

              return (
                <div
                  key={id}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedWidget(id);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragRef.current = { widget: id, pointerId: e.pointerId };
                    updateWidgetPos(id, e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (resizeRef.current && resizeRef.current.pointerId === e.pointerId) {
                      e.stopPropagation();
                      const pt = toLandscapePoint(e.clientX, e.clientY);
                      const dx = pt.x - resizeRef.current.startX;
                      const dy = pt.y - resizeRef.current.startY;
                      const delta = (dx + dy) * 0.008;
                      setWidgetScale(resizeRef.current.widget, resizeRef.current.startScale + delta);
                      return;
                    }
                    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
                    e.stopPropagation();
                    updateWidgetPos(dragRef.current.widget, e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    if (resizeRef.current?.pointerId === e.pointerId) {
                      resizeRef.current = null;
                    }
                    if (dragRef.current?.pointerId === e.pointerId) {
                      dragRef.current = null;
                    }
                  }}
                  onPointerCancel={() => {
                    resizeRef.current = null;
                    dragRef.current = null;
                  }}
                  style={{
                    left: `${pos.xPct}%`,
                    top: `${pos.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${pos.scale})`,
                    borderColor: isSel ? '#ffffff' : meta.color,
                    backgroundColor: isSel ? 'rgba(30, 41, 59, 0.94)' : 'rgba(9, 12, 18, 0.88)',
                    zIndex: isSel ? 20 : 10,
                  }}
                  className={`absolute flex cursor-grab touch-none select-none items-center justify-center border-2 px-3 py-2 text-center shadow-lg active:cursor-grabbing ${
                    isRound
                      ? 'h-20 w-20 rounded-full'
                      : isWide
                      ? 'min-w-[140px] px-4 py-2'
                      : 'min-w-[78px] py-2'
                  }`}
                >
                  <div className="pointer-events-none leading-tight">
                    <div
                      className="text-[10px] font-bold tracking-wider uppercase"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </div>
                    <div className="mt-0.5 font-mono text-[8px] text-stone-300 tabular-nums">
                      {pos.scale.toFixed(2)}x{pos.customized ? ` · ${Math.round(pos.xPct)}%,${Math.round(pos.yPct)}%` : ' · auto'}
                    </div>
                  </div>

                  {/* Direct corner resize drag handle */}
                  <button
                    type="button"
                    aria-label={`Resize ${meta.label}`}
                    title={`Drag corner to resize ${meta.label}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedWidget(id);
                      const parent = e.currentTarget.parentElement;
                      parent?.setPointerCapture(e.pointerId);
                      const pt = toLandscapePoint(e.clientX, e.clientY);
                      resizeRef.current = {
                        widget: id,
                        pointerId: e.pointerId,
                        startX: pt.x,
                        startY: pt.y,
                        startScale: pos.scale,
                      };
                    }}
                    className={`absolute flex h-5 w-5 cursor-nwse-resize touch-none items-end justify-end border border-white/80 bg-sky-500/90 text-white shadow ${
                      isRound ? 'right-0 bottom-0 rounded-full' : '-right-2.5 -bottom-2.5'
                    }`}
                  >
                    <Maximize2 className="h-3 w-3 -rotate-90" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-2 overflow-y-auto p-4">
          <p className="text-xs text-stone-400">
            Click any control below and press a new keyboard key to remap it. Press Esc to cancel listening.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {KEY_ORDER.map((action) => {
              const listening = listeningAction === action;
              return (
                <div
                  key={action}
                  className={`flex items-center justify-between border px-3 py-2 ${
                    listening
                      ? 'border-amber-300 bg-amber-950/35'
                      : 'border-stone-800 bg-[#0d1017]'
                  }`}
                >
                  <span className="text-xs font-semibold text-stone-100">
                    {KEY_ACTION_LABELS[action]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setListeningAction(listening ? null : action)}
                    className={`min-w-[92px] cursor-pointer border px-2.5 py-1 font-mono text-xs font-bold uppercase ${
                      listening
                        ? 'border-amber-300 bg-amber-500/35 text-white'
                        : 'border-stone-600 bg-black text-sky-200 hover:border-sky-300'
                    }`}
                  >
                    {listening ? 'Press Key...' : formatKeyLabel(cfg.keys[action])}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
