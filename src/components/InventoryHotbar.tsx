import { useEffect, useState } from 'react';
import {
  Backpack,
  BatteryCharging,
  Camera,
  Coffee,
  Cookie,
  Cross,
  Fan,
  Flashlight,
  Hand,
  KeyRound,
  Megaphone,
  Pizza,
  Radio,
  Swords,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { HudWidgetLayout } from '../game/controlsConfig';
import { InventoryItem, InventoryItemId } from '../game/inventory';

interface InventoryHotbarProps {
  slots: (InventoryItem | null)[];
  maxSlots: 6 | 11;
  slotLabels: readonly string[];
  selectedIndex: number;
  hidden?: boolean;
  accent?: 'amber' | 'sky';
  onSelectSlot: (index: number) => void;
  onUseSelected: (index: number) => void;
  onDropSelected?: (index: number) => void;
  showHeldViewmodel?: boolean;
  walkingBob?: boolean;
  customLayout?: HudWidgetLayout;
}

function KnifeIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19.5 4.5 9.5 14.5l-2-2 10-10c1.4-1.4 3.4.6 2 2Z" />
      <path d="m7.5 12.5-3.5 3.5 4 4 3.5-3.5" />
      <path d="M6 15 4 17" />
    </svg>
  );
}

export function renderItemIcon(id: InventoryItemId, className = 'h-5 w-5') {
  switch (id) {
    case 'flashlight':
      return <Flashlight className={className} />;
    case 'cam_tablet':
      return <Camera className={className} />;
    case 'battery_cell':
      return <BatteryCharging className={className} />;
    case 'energy_soda':
      return <Zap className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'vent_remote':
      return <Fan className={className} />;
    case 'spare_fuse':
      return <BatteryCharging className={className} />;
    case 'car_key':
      return <KeyRound className={className} />;
    case 'pizza_slice':
      return <Pizza className={className} />;
    case 'coffee_cup':
      return <Coffee className={className} />;
    case 'donut':
      return <Cookie className={className} />;
    case 'first_aid':
      return <Cross className={className} />;
    case 'walkie':
      return <Radio className={className} />;
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'stun_baton':
      return <Swords className={className} />;
    case 'knife':
      return <KnifeIcon className={className} />;
  }
}

const ACCENT_STYLES: Record<InventoryItem['accent'], string> = {
  amber: 'text-amber-200',
  sky: 'text-sky-200',
  emerald: 'text-emerald-200',
  red: 'text-red-200',
  stone: 'text-stone-200',
};

const ACCENT_BORDERS: Record<InventoryItem['accent'], string> = {
  amber: 'border-amber-400/50 bg-amber-500/10',
  sky: 'border-sky-400/50 bg-sky-500/10',
  emerald: 'border-emerald-400/50 bg-emerald-500/10',
  red: 'border-red-400/50 bg-red-500/10',
  stone: 'border-stone-500/50 bg-stone-500/10',
};

export default function InventoryHotbar({
  slots,
  maxSlots,
  slotLabels,
  selectedIndex,
  hidden = false,
  accent = 'amber',
  onSelectSlot,
  onUseSelected,
  onDropSelected,
  showHeldViewmodel = true,
  walkingBob = false,
  customLayout,
}: InventoryHotbarProps) {
  const [bagOpen, setBagOpen] = useState(false);

  // Toggle full Backpack Drawer with "I" (or close with Escape)
  useEffect(() => {
    if (hidden) {
      setBagOpen(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key.toLowerCase() === 'i' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setBagOpen((cur) => !cur);
      } else if (e.key === 'Escape' && bagOpen) {
        setBagOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bagOpen, hidden]);

  if (hidden) return null;

  const heldItem = slots[selectedIndex] ?? null;
  const filledCount = slots.filter(Boolean).length;
  const activeRing =
    accent === 'sky'
      ? 'border-sky-300 bg-sky-900/65 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
      : 'border-amber-300 bg-amber-900/60 shadow-[0_0_16px_rgba(251,191,36,0.4)]';
  const accentBtn =
    accent === 'sky'
      ? 'border-sky-400/75 bg-sky-500/25 text-sky-100 hover:bg-sky-500/40'
      : 'border-amber-400/75 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40';

  return (
    <>
      {/* First-Person Held Item Card above Hotbar on Desktop */}
      {showHeldViewmodel && heldItem && !bagOpen && (
        <div
          className={`pointer-events-none fixed right-[14%] bottom-28 z-30 hidden items-center gap-3 border border-white/20 bg-[#070b12]/90 px-3.5 py-2 shadow-xl md:flex ${
            walkingBob ? 'animate-breath' : ''
          }`}
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <span className={ACCENT_STYLES[heldItem.accent]}>
            {renderItemIcon(heldItem.id, 'h-7 w-7')}
          </span>
          <div className="leading-snug">
            <div className="text-xs font-bold tracking-wide text-stone-100 uppercase">
              {heldItem.name}
              {heldItem.count > 1 ? ` ×${heldItem.count}` : ''}
            </div>
            <div className="text-[11px] text-stone-300">{heldItem.description}</div>
          </div>
        </div>
      )}

      {/* Spacious Centered Hotbar (large, easy-to-tap slots across Phone & PC) */}
      <div
        data-hotbar="true"
        onPointerDown={(e) => e.stopPropagation()}
        className={
          customLayout?.customized
            ? 'pointer-events-none fixed z-40 flex flex-col items-center gap-1.5'
            : 'pointer-events-none absolute inset-x-0 z-40 flex flex-col items-center gap-1.5 px-2 sm:px-4'
        }
        style={
          customLayout?.customized
            ? {
                left: `${customLayout.xPct}%`,
                top: `${customLayout.yPct}%`,
                transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
              }
            : {
                bottom: 'max(0.85rem, env(safe-area-inset-bottom))',
                ...(customLayout && customLayout.scale !== 1
                  ? {
                      transform: `scale(${customLayout.scale})`,
                      transformOrigin: 'bottom center',
                    }
                  : {}),
              }
        }
      >
        {/* Crisp Held Item Header Bar + Use / Drop / Full Bag Toggle */}
        <div className="pointer-events-auto flex max-w-full items-center gap-2 border border-stone-600/85 bg-[#070a10]/94 px-3 py-1.5 text-xs shadow-lg">
          {heldItem ? (
            <>
              <span className={`shrink-0 ${ACCENT_STYLES[heldItem.accent]}`}>
                {renderItemIcon(heldItem.id, 'h-4 w-4')}
              </span>
              <span className="truncate font-bold text-stone-100">
                {heldItem.name}
                {heldItem.count > 1 ? ` ×${heldItem.count}` : ''}
              </span>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUseSelected(selectedIndex);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onUseSelected(selectedIndex);
                  }
                }}
                className={`shrink-0 cursor-pointer touch-manipulation border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${accentBtn}`}
              >
                Use
              </button>
              {onDropSelected && heldItem.consumable && (
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onDropSelected(selectedIndex);
                  }}
                  title="Drop item"
                  aria-label="Drop held item"
                  className="shrink-0 cursor-pointer touch-manipulation border border-red-400/50 bg-red-950/60 p-1 text-red-200 hover:bg-red-900/80"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          ) : (
            <span className="flex items-center gap-1.5 font-medium text-stone-300">
              <Hand className="h-4 w-4" />
              <span>Empty Hand ({maxSlots === 6 ? 'Tap slot or Bag' : 'Keys 1–0, -'})</span>
            </span>
          )}

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setBagOpen((cur) => !cur);
            }}
            title="Open Full Backpack Inventory (I)"
            aria-label="Open backpack inventory"
            className="ml-1 flex shrink-0 cursor-pointer touch-manipulation items-center gap-1 border border-stone-500/80 bg-stone-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-stone-100 uppercase hover:border-stone-300 hover:bg-stone-800"
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>
              Bag {filledCount}/{maxSlots}
            </span>
          </button>
        </div>

        {/* Large Slot Grid — sized generously across Phone & PC/Tablet */}
        <div
          className={`pointer-events-auto grid border border-stone-500/85 bg-[#070a10]/94 p-1.5 shadow-2xl ${
            maxSlots === 6
              ? 'w-[clamp(304px,72vw,428px)] max-w-[96vw] grid-cols-6 gap-1.5'
              : 'w-[clamp(620px,78vw,860px)] max-w-[96vw] grid-cols-11 gap-1.5'
          }`}
        >
          {slotLabels.map((label, idx) => {
            const item = slots[idx] ?? null;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={label}
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isSelected && item) {
                    onUseSelected(idx);
                  } else {
                    onSelectSlot(idx);
                  }
                }}
                title={item ? `${item.name} (${label}) — Click again to Use` : `Empty Slot ${label}`}
                aria-label={item ? `Slot ${label}: ${item.name}` : `Empty slot ${label}`}
                aria-pressed={isSelected}
                className={`relative flex min-w-0 w-full cursor-pointer touch-manipulation select-none flex-col items-center justify-center border transition-colors duration-100 ${
                  maxSlots === 6
                    ? 'h-[58px] sm:h-[64px]'
                    : 'h-[56px] sm:h-[68px]'
                } ${
                  isSelected
                    ? activeRing
                    : item
                    ? 'border-stone-500/85 bg-stone-900/92 hover:border-stone-300 hover:bg-stone-800/95'
                    : 'border-stone-800/90 bg-black/70 hover:border-stone-600'
                }`}
              >
                {/* Slot Key Number */}
                <span
                  className={`pointer-events-none absolute top-1 left-1.5 text-[10px] leading-none font-bold tabular-nums sm:text-[11px] ${
                    isSelected ? 'text-white' : 'text-stone-400'
                  }`}
                >
                  {label}
                </span>

                {/* Large Crisp Item Icon */}
                {item && (
                  <span className={`pointer-events-none ${ACCENT_STYLES[item.accent]}`}>
                    {renderItemIcon(item.id, 'h-5 w-5 sm:h-6 sm:w-6')}
                  </span>
                )}

                {/* Readable Short Item Name under icon */}
                {item && (
                  <span className="pointer-events-none mt-0.5 max-w-[92%] truncate text-[9px] leading-none font-semibold text-stone-200 sm:text-[10px]">
                    {item.shortName}
                  </span>
                )}

                {/* Clear Stack Count Badge */}
                {item && item.count > 1 && (
                  <span className="pointer-events-none absolute top-0.5 right-1 rounded bg-black/80 px-1 text-[10px] leading-tight font-extrabold text-amber-200 tabular-nums sm:text-[11px]">
                    ×{item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Spacious Backpack Inventory Modal (I key or Bag button) */}
      {bagOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Backpack Inventory"
          data-hotbar="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setBagOpen(false);
          }}
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/82 p-3 sm:p-6"
        >
          <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col border border-stone-500/80 bg-[#090d16] p-4 text-stone-100 shadow-2xl sm:p-5">
            <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Backpack className="h-5 w-5 text-amber-300" />
                <div>
                  <h2 className="font-display text-xl font-bold tracking-wider uppercase sm:text-2xl">
                    Backpack Inventory
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    {filledCount} / {maxSlots} slots filled · Tap an item to equip or use · Press I to close
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Close backpack"
                className="cursor-pointer border border-stone-700 bg-stone-900 p-2 text-stone-300 hover:border-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3">
              {slotLabels.map((label, idx) => {
                const item = slots[idx] ?? null;
                const isSelected = idx === selectedIndex;

                return (
                  <div
                    key={label}
                    className={`flex flex-col justify-between gap-2 border p-3 ${
                      isSelected
                        ? activeRing
                        : item
                        ? ACCENT_BORDERS[item.accent]
                        : 'border-stone-800 bg-black/45'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-white/10 bg-black/60">
                        {item ? (
                          <span className={ACCENT_STYLES[item.accent]}>
                            {renderItemIcon(item.id, 'h-7 w-7')}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-stone-600">{label}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-sm font-bold text-stone-100">
                            {item ? item.name : `Empty Slot ${label}`}
                          </span>
                          <span className="shrink-0 bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-stone-300">
                            {label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-stone-300">
                          {item
                            ? `${item.description}${item.maxStack > 1 ? ` · Stack ${item.count}/${item.maxStack}` : ''}`
                            : 'Open slot for snacks, tools, or gear.'}
                        </p>
                      </div>
                    </div>

                    {item && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSlot(idx);
                          }}
                          className={`flex-1 cursor-pointer border px-2 py-1 text-[11px] font-bold tracking-wider uppercase ${
                            isSelected
                              ? 'border-white/50 bg-white/15 text-white'
                              : 'border-stone-600 bg-stone-900 text-stone-200 hover:border-stone-400'
                          }`}
                        >
                          {isSelected ? 'Equipped' : 'Equip'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSlot(idx);
                            onUseSelected(idx);
                          }}
                          className={`flex-1 cursor-pointer border px-2 py-1 text-[11px] font-bold tracking-wider uppercase ${accentBtn}`}
                        >
                          Use
                        </button>
                        {onDropSelected && item.consumable && (
                          <button
                            type="button"
                            onClick={() => onDropSelected(idx)}
                            title="Drop 1"
                            aria-label={`Drop ${item.name}`}
                            className="cursor-pointer border border-red-400/50 bg-red-950/70 p-1.5 text-red-200 hover:bg-red-900"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
