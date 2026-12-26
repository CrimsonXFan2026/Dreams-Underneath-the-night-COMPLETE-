import {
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
  Zap,
} from 'lucide-react';
import { InventoryItem, InventoryItemId } from '../game/inventory';

interface InventoryHotbarProps {
  slots: (InventoryItem | null)[];
  maxSlots: 5 | 10;
  slotLabels: readonly string[];
  selectedIndex: number;
  hidden?: boolean;
  accent?: 'amber' | 'sky';
  onSelectSlot: (index: number) => void;
  onUseSelected: (index: number) => void;
  onDropSelected?: (index: number) => void;
  showHeldViewmodel?: boolean;
  walkingBob?: boolean;
}

export function renderItemIcon(id: InventoryItemId, className = 'h-4 w-4') {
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
  }
}

const ACCENT_STYLES: Record<InventoryItem['accent'], string> = {
  amber: 'text-amber-200',
  sky: 'text-sky-200',
  emerald: 'text-emerald-200',
  red: 'text-red-200',
  stone: 'text-stone-200',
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
}: InventoryHotbarProps) {
  if (hidden) return null;

  const heldItem = slots[selectedIndex] ?? null;
  const activeRing =
    accent === 'sky'
      ? 'border-sky-300 bg-sky-500/22 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
      : 'border-amber-300 bg-amber-500/22 shadow-[0_0_12px_rgba(251,191,36,0.28)]';

  return (
    <>
      {/* Subtle 1st-Person Held Item Viewmodel tucked cleanly above bottom-right of hotbar on desktop/laptop */}
      {showHeldViewmodel && heldItem && (
        <div
          className={`pointer-events-none fixed right-[18%] bottom-24 z-30 hidden items-center gap-2 border border-white/15 bg-black/55 px-2.5 py-1.5 backdrop-blur-xs md:flex ${
            walkingBob ? 'animate-breath' : ''
          }`}
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <span className={ACCENT_STYLES[heldItem.accent]}>
            {renderItemIcon(heldItem.id, 'h-5 w-5')}
          </span>
          <div className="leading-tight">
            <div className="text-[10px] font-bold tracking-wide text-stone-100 uppercase">
              {heldItem.name}
            </div>
            <div className="text-[9px] text-stone-400">{heldItem.description}</div>
          </div>
        </div>
      )}

      {/* Centered Screen-Fitted Hotbar (5 slots on Phone, 10 slots 1..0 on PC) */}
      <div
        data-hotbar="true"
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-none absolute inset-x-0 z-40 flex flex-col items-center gap-1 pl-[6.3rem] pr-[6.0rem] sm:pl-[7.5rem] sm:pr-[7.2rem] lg:pl-[8.4rem] lg:pr-[7.8rem]"
        style={{
          bottom: 'max(1.85rem, calc(env(safe-area-inset-bottom) + 1.25rem))',
        }}
      >
        {/* Compact Held Item Header + Use / Drop Action */}
        <div className="pointer-events-auto flex max-w-full items-center gap-1.5 bg-black/78 px-2 py-0.5 text-[10px] backdrop-blur-xs border border-stone-700/75">
          {heldItem ? (
            <>
              <span className="truncate font-semibold text-stone-100">
                {heldItem.name}
                {heldItem.count > 1 ? ` ×${heldItem.count}` : ''}
              </span>
              <button
                type="button"
                onClick={() => onUseSelected(selectedIndex)}
                className="shrink-0 cursor-pointer touch-manipulation bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-200 uppercase hover:bg-amber-400/35"
              >
                Use
              </button>
              {onDropSelected && heldItem.consumable && (
                <button
                  type="button"
                  onClick={() => onDropSelected(selectedIndex)}
                  title="Drop item"
                  aria-label="Drop held item"
                  className="shrink-0 cursor-pointer touch-manipulation p-0.5 text-stone-400 hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </>
          ) : (
            <span className="flex items-center gap-1 text-stone-400">
              <Hand className="h-3 w-3" />
              <span>Empty Hand ({maxSlots === 5 ? '5-Slot Mobile' : 'Keys 1-0'})</span>
            </span>
          )}
        </div>

        {/* Slot Grid — automatically scales to ALWAYS stay inside viewport bounds */}
        <div
          className={`pointer-events-auto grid w-full border border-stone-600/85 bg-[#090b10]/88 p-1 shadow-xl backdrop-blur-sm ${
            maxSlots === 5
              ? 'max-w-[236px] grid-cols-5 gap-1 sm:max-w-[260px]'
              : 'max-w-[490px] grid-cols-10 gap-0.5 sm:gap-1'
          }`}
        >
          {slotLabels.map((label, idx) => {
            const item = slots[idx] ?? null;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (isSelected && item) {
                    onUseSelected(idx);
                  } else {
                    onSelectSlot(idx);
                  }
                }}
                title={item ? `${item.name} (${label})` : `Slot ${label}`}
                aria-label={item ? `Slot ${label}: ${item.name}` : `Empty slot ${label}`}
                aria-pressed={isSelected}
                className={`relative flex aspect-square min-w-0 w-full cursor-pointer touch-manipulation select-none items-center justify-center border transition-colors duration-100 ${
                  isSelected
                    ? activeRing
                    : item
                    ? 'border-stone-600/80 bg-stone-900/85 hover:border-stone-400'
                    : 'border-stone-800/90 bg-black/55 hover:border-stone-600'
                }`}
              >
                {/* Slot Key Number (1..5 on Phone, 1..9,0 on PC) */}
                <span
                  className={`pointer-events-none absolute top-0.5 left-1 text-[8px] leading-none font-bold tabular-nums sm:text-[9px] ${
                    isSelected ? 'text-white' : 'text-stone-400'
                  }`}
                >
                  {label}
                </span>

                {/* Item Icon */}
                {item && (
                  <span className={`pointer-events-none ${ACCENT_STYLES[item.accent]}`}>
                    {renderItemIcon(item.id, 'h-3.5 w-3.5 sm:h-4 sm:w-4')}
                  </span>
                )}

                {/* Stack Count */}
                {item && item.count > 1 && (
                  <span className="pointer-events-none absolute right-0.5 bottom-0.5 text-[8px] leading-none font-bold text-stone-100 tabular-nums sm:text-[9px]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
