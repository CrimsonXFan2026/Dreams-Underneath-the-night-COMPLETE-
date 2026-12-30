import { useEffect, useState } from 'react';
import { BookOpen, Car, CheckCircle2, Compass, Globe, KeyRound, UserCheck, Volume2, VolumeX, X } from 'lucide-react';
import OptionsExtrasModals from './OptionsExtrasModals';
import PWAInstallButton from './PWAInstallButton';
import { User } from '../firebase';
import {
  MillenniumState,
  loadMillenniumState,
  subscribeMillenniumState,
} from '../game/millenniumCatalog';
import { isOwnerAccount } from '../game/moderationSync';
import {
  ASSETS,
  AnimatronicId,
  ExtraModifiers,
  GameOptions,
  SavedProgress,
} from '../game/types';

interface TitleScreenProps {
  progress: SavedProgress;
  options: GameOptions;
  modifiers: ExtraModifiers;
  onChangeModifiers: (next: ExtraModifiers) => void;
  onUpdateOptions: (next: GameOptions) => void;
  onNewGame: () => void;
  onContinue: () => void;
  onStartCustomNight: (roster: Partial<Record<AnimatronicId, number>>, mode: '2d' | '3d') => void;
  onStartFreeRoam: () => void;
  onStartFreedom: () => void;
  onOpenOnline: () => void;
  onOpenOwnerPanel: () => void;
  onOpenAccount: () => void;
  onOpenSkinPicker?: () => void;
  user: User | null;
  authReady: boolean;
  openExtrasNonce?: number;
  openOptionsNonce?: number;
}

export default function TitleScreen({
  progress,
  options,
  modifiers,
  onChangeModifiers,
  onUpdateOptions,
  onNewGame,
  onContinue,
  onStartCustomNight,
  onStartFreeRoam,
  onStartFreedom,
  onOpenOnline,
  onOpenOwnerPanel,
  onOpenAccount,
  onOpenSkinPicker,
  user,
  authReady,
  openExtrasNonce = 0,
  openOptionsNonce = 0,
}: TitleScreenProps) {
  const [modal, setModal] = useState<'none' | 'options' | 'extras' | 'controls' | 'freeroam'>('none');
  const [millenniumSt, setMillenniumSt] = useState<MillenniumState>(() => loadMillenniumState());

  useEffect(() => {
    setMillenniumSt(loadMillenniumState());
    return subscribeMillenniumState(setMillenniumSt);
  }, []);

  useEffect(() => {
    if (openExtrasNonce > 0) {
      setModal('extras');
    }
  }, [openExtrasNonce]);

  useEffect(() => {
    if (openOptionsNonce > 0) {
      setModal('options');
    }
  }, [openOptionsNonce]);

  const canContinue = progress.highestNight > 1;
  const activeModifierLabels = [
    modifiers.arMask ? 'AR Mask' : null,
    modifiers.fasterNights ? 'Faster Nights' : null,
    modifiers.infinitePower ? 'Infinite Power' : null,
    modifiers.aggressiveFoxy ? 'Aggressive Foxy' : null,
    modifiers.blackoutShift ? 'Blackout Shift' : null,
    modifiers.overclockedAi ? 'Overclocked AI' : null,
  ].filter((x): x is string => Boolean(x));
  const codexUnlocked = millenniumSt.claimedIds.length + millenniumSt.ownedIds.length;

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-black">
      {/* Start Screen Artwork */}
      <img
        src={ASSETS.startScreen}
        alt="Dreams: Underneath the night |COMPLETE| start screen"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center"
      />

      {options.scanlines && (
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-35" />
      )}
      <div className="vhs-static pointer-events-none absolute inset-0 opacity-20" />

      {/* Top-Right Install / Add to Home Screen & Account Controls */}
      <div
        className="absolute top-3 right-3 z-30 flex items-center gap-2 sm:top-4 sm:right-5"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <PWAInstallButton />
        <button
          type="button"
          onClick={onOpenAccount}
          className={`flex min-h-[40px] cursor-pointer items-center gap-2 border px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase shadow-lg transition-colors ${
            user
              ? 'border-emerald-400/75 bg-[#061812]/88 text-emerald-100 hover:bg-emerald-950/80'
              : 'border-sky-400/75 bg-black/82 text-sky-100 hover:bg-sky-950/75'
          }`}
        >
          {user ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span className="max-w-[140px] truncate">{user.displayName || user.email || 'Signed In'}</span>
            </>
          ) : (
            <>
              <UserCheck className="h-4 w-4 text-sky-300" />
              <span>{authReady ? 'Sign In / Save' : 'Account...'}</span>
            </>
          )}
        </button>
      </div>

      {/* Left-side Interactive Menu (lifted safely above bottom screen blind spot) */}
      <div
        className="absolute inset-y-0 left-0 flex w-[min(calc(var(--app-w)*0.38),380px)] min-w-[230px] flex-col justify-between bg-gradient-to-r from-black/85 via-black/45 to-transparent px-6 sm:px-10"
        style={{
          paddingTop: 'min(calc(var(--app-h) * 0.14), 108px)',
          paddingBottom: 'max(2.25rem, calc(env(safe-area-inset-bottom) + 1.5rem))',
        }}
      >
        <div className="flex flex-col gap-0.5 sm:gap-1.5">
          <button
            type="button"
            onClick={onNewGame}
            className="group flex min-h-[42px] cursor-pointer items-center gap-3 text-left font-display text-2xl font-bold tracking-wider text-stone-100 uppercase transition-all hover:translate-x-1.5 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-3xl"
          >
            <span className="inline-block w-3 text-amber-400 opacity-0 transition-opacity group-hover:opacity-100">
              ▸
            </span>
            <span className="whitespace-nowrap">New Game</span>
          </button>

          <button
            type="button"
            onClick={canContinue ? onContinue : onNewGame}
            className={`group flex min-h-[42px] cursor-pointer items-center gap-3 text-left font-display text-2xl font-bold tracking-wider uppercase transition-all hover:translate-x-1.5 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-3xl ${
              canContinue
                ? 'text-stone-200 hover:text-amber-300'
                : 'text-stone-500 hover:text-stone-300'
            }`}
          >
            <span className="inline-block w-3 text-amber-400 opacity-0 transition-opacity group-hover:opacity-100">
              ▸
            </span>
            <span className="whitespace-nowrap">
              Continue{canContinue ? ` · Night ${Math.min(5, progress.highestNight)}` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModal('options')}
            className="group flex min-h-[42px] cursor-pointer items-center gap-3 text-left font-display text-2xl font-bold tracking-wider text-stone-200 uppercase transition-all hover:translate-x-1.5 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-3xl"
          >
            <span className="inline-block w-3 text-amber-400 opacity-0 transition-opacity group-hover:opacity-100">
              ▸
            </span>
            <span className="whitespace-nowrap">Options</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('extras')}
            className="group flex min-h-[42px] cursor-pointer items-center gap-3 text-left font-display text-2xl font-bold tracking-wider text-stone-200 uppercase transition-all hover:translate-x-1.5 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-3xl"
          >
            <span className="inline-block w-3 text-amber-400 opacity-0 transition-opacity group-hover:opacity-100">
              ▸
            </span>
            <span className="whitespace-nowrap">Extras</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('controls')}
            className="group flex min-h-[42px] cursor-pointer items-center gap-3 text-left font-display text-xl font-semibold tracking-wider text-stone-300 uppercase transition-all hover:translate-x-1.5 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-2xl"
          >
            <span className="inline-block w-3 text-amber-400 opacity-0 transition-opacity group-hover:opacity-100">
              ▸
            </span>
            <span className="whitespace-nowrap">How To Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenOwnerPanel}
            className="group mt-0.5 flex min-h-[34px] cursor-pointer items-center gap-2.5 text-left font-display text-base font-semibold tracking-wider text-amber-300/90 uppercase transition-all hover:translate-x-1.5 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-lg"
          >
            {isOwnerAccount(user) ? (
              <>
                <BookOpen className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Owner Panel</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Codes</span>
              </>
            )}
          </button>
        </div>

        {/* Free Roam Mode List Picker */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setModal('freeroam')}
            className="flex min-h-[40px] w-full max-w-[230px] cursor-pointer items-center justify-center gap-2 border border-sky-300 bg-sky-600/35 px-3 font-display text-sm font-bold tracking-wider text-sky-100 uppercase transition-colors hover:bg-sky-500/50"
          >
            <Compass className="h-4 w-4" />
            <span className="whitespace-nowrap">Free Roam</span>
          </button>

          <div className="flex flex-col gap-0.5 text-xs text-stone-400">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onUpdateOptions({ ...options, muted: !options.muted })}
                className="flex min-h-[34px] cursor-pointer items-center gap-1.5 text-stone-300 transition-colors hover:text-amber-300"
                aria-label={options.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {options.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{options.muted ? 'Sound Off' : 'Sound On'}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Nights {progress.nightsCleared}/5</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-stone-400 tabular-nums">
              <span className="text-sky-300">Codex {codexUnlocked}/1,000</span>
              {millenniumSt.equippedTitle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{millenniumSt.equippedTitle}</span>
                </>
              )}
              {activeModifierLabels.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">{activeModifierLabels.length} Mod(s)</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <OptionsExtrasModals
        modal={modal === 'options' || modal === 'extras' ? modal : 'none'}
        onClose={() => setModal('none')}
        progress={progress}
        options={options}
        modifiers={modifiers}
        onUpdateOptions={onUpdateOptions}
        onChangeModifiers={onChangeModifiers}
        onStartCustomNight={onStartCustomNight}
        onStartFreeRoam={onStartFreeRoam}
        onOpenSkinPicker={onOpenSkinPicker}
      />

      {/* How To Play Modal */}
      {modal === 'controls' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3">
          <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-lg overflow-y-auto border border-stone-700/80 bg-[#0c0b0d] p-5 text-stone-100 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-3">
              <h2 className="font-display text-2xl font-bold tracking-wide uppercase">
                How To Survive
              </h2>
              <button
                type="button"
                onClick={() => setModal('none')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
                aria-label="Close instructions"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-stone-300">
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-amber-300">Turn Front / Rear</span>
                <span>Buttons or A / D (Arrow Keys)</span>
              </div>
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-amber-300">Flashlight (12s Stun)</span>
                <span>Flash Button, Space, or F</span>
              </div>
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-amber-300">Freddy Mask</span>
                <span>Mask Button or M / Shift</span>
              </div>
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-amber-300">Under-Desk Hiding</span>
                <span>Hide Button or H / E</span>
              </div>
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-amber-300">Cameras (Yellow Tablet)</span>
                <span>Cameras Button or C / Tab</span>
              </div>
              <div className="flex justify-between border-b border-stone-800/80 pb-2">
                <span className="font-semibold text-sky-300">Vent Cameras (Blue Tablet)</span>
                <span>Vents Button or V</span>
              </div>
              <p className="pt-1 text-stone-400">
                Power does NOT recharge when unused—conserve your battery wisely. Clear all 5 nights
                to unlock the 10 extra characters inside Extras, including vent threats (Cupcake,
                Fredbear, Springtrap), hiding-only stalkers, and tiny desk minis you must flash away.
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Free Roam Mode List Modal */}
      {modal === 'freeroam' && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 px-[max(0.75rem,env(safe-area-inset-left))] py-[max(0.75rem,env(safe-area-inset-top))]"
        >
          <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-md overflow-y-auto border border-sky-500/60 bg-[#0b0c10] p-5 text-stone-100 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-sky-300" />
                <h2 className="font-display text-2xl font-bold tracking-wide text-sky-100 uppercase">
                  Free Roam
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModal('none')}
                className="flex h-9 w-9 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
                aria-label="Close Free Roam menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeModifierLabels.length > 0 && (
              <div className="mb-3 border border-amber-500/40 bg-amber-950/25 px-3 py-1.5 text-[11px] text-amber-200">
                Active Shift Modifiers: {activeModifierLabels.join(' · ')}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setModal('none');
                  onStartFreeRoam();
                }}
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-between border border-amber-400/80 bg-amber-950/30 px-4 py-3 text-left transition-colors hover:bg-amber-900/45"
              >
                <div>
                  <div className="font-display text-lg font-bold tracking-wider text-amber-100 uppercase">
                    The Real 3D Mode
                  </div>
                  <div className="text-[11px] text-stone-300">
                    3D Pizzeria Nightshift · Survive until 8:00 AM
                  </div>
                </div>
                <Compass className="h-5 w-5 shrink-0 text-amber-300" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setModal('none');
                  onStartFreedom();
                }}
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-between border border-sky-400/80 bg-sky-950/35 px-4 py-3 text-left transition-colors hover:bg-sky-900/50"
              >
                <div>
                  <div className="font-display text-lg font-bold tracking-wider text-sky-100 uppercase">
                    Freedom Mode
                  </div>
                  <div className="text-[11px] text-stone-300">
                    Outside 3D World · Drive, Eat, Sleep &amp; Work
                  </div>
                </div>
                <Car className="h-5 w-5 shrink-0 text-sky-300" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setModal('none');
                  onOpenOnline();
                }}
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-between border border-purple-400/80 bg-purple-950/35 px-4 py-3 text-left transition-colors hover:bg-purple-900/50"
              >
                <div>
                  <div className="font-display text-lg font-bold tracking-wider text-purple-100 uppercase">
                    Online
                  </div>
                  <div className="text-[11px] text-stone-300">
                    RP &amp; Infection Servers · Live Chat
                  </div>
                </div>
                <Globe className="h-5 w-5 shrink-0 text-purple-300" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
