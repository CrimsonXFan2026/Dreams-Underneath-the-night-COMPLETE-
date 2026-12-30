import { Home, KeyRound, Play, Settings, Sparkles } from 'lucide-react';

interface PauseMenuProps {
  open: boolean;
  onResume: () => void;
  onOpenOptions: () => void;
  onOpenExtras: () => void;
  onOpenCodes?: () => void;
  onMainMenu: () => void;
}

export default function PauseMenu({
  open,
  onResume,
  onOpenOptions,
  onOpenExtras,
  onOpenCodes,
  onMainMenu,
}: PauseMenuProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 px-[max(0.75rem,env(safe-area-inset-left))] py-[max(0.75rem,env(safe-area-inset-top))]"
      role="dialog"
      aria-label="Pause Menu"
    >
      <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-sm overflow-y-auto border border-stone-600/90 bg-[#0b0a0d] p-4 text-center text-stone-100 shadow-2xl sm:p-6">
        <p className="text-[10px] font-bold tracking-[0.28em] text-amber-400 uppercase">
          Paused
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-wider text-stone-100 uppercase sm:text-3xl">
          Game Menu
        </h2>

        <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[42px] w-full touch-manipulation select-none cursor-pointer items-center justify-center gap-2 border border-amber-400 bg-amber-500/20 px-4 font-display text-base font-bold tracking-wider text-amber-100 uppercase transition-colors hover:bg-amber-500/35 sm:min-h-[44px] sm:px-5 sm:text-lg"
          >
            <Play className="h-4 w-4" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            className="flex min-h-[40px] w-full touch-manipulation select-none cursor-pointer items-center justify-center gap-2 border border-stone-600 bg-stone-950 px-4 font-display text-sm font-bold tracking-wider text-stone-100 uppercase transition-colors hover:border-amber-300 hover:text-amber-200 sm:min-h-[42px] sm:px-5 sm:text-base"
          >
            <Settings className="h-4 w-4" />
            <span>Settings / Options</span>
          </button>

          <button
            type="button"
            onClick={onOpenExtras}
            className="flex min-h-[40px] w-full touch-manipulation select-none cursor-pointer items-center justify-center gap-2 border border-sky-500/70 bg-sky-950/35 px-4 font-display text-sm font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-900/50 sm:min-h-[42px] sm:px-5 sm:text-base"
          >
            <Sparkles className="h-4 w-4" />
            <span>Extras</span>
          </button>

          {onOpenCodes && (
            <button
              type="button"
              onClick={onOpenCodes}
              className="flex min-h-[40px] w-full touch-manipulation select-none cursor-pointer items-center justify-center gap-2 border border-amber-400/70 bg-amber-950/35 px-4 font-display text-sm font-bold tracking-wider text-amber-100 uppercase transition-colors hover:bg-amber-900/50 sm:min-h-[42px] sm:px-5 sm:text-base"
            >
              <KeyRound className="h-4 w-4" />
              <span>Codes</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[40px] w-full touch-manipulation select-none cursor-pointer items-center justify-center gap-2 border border-red-500/60 bg-red-950/30 px-4 font-display text-sm font-bold tracking-wider text-red-100 uppercase transition-colors hover:bg-red-900/50 sm:min-h-[42px] sm:px-5 sm:text-base"
          >
            <Home className="h-4 w-4" />
            <span>Back to Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
