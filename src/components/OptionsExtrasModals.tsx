import { useEffect, useRef, useState } from 'react';
import { Check, Compass, Lock, Sliders, UserCog, X } from 'lucide-react';
import { hasBlockedTerms } from '../game/chatFilter';
import { DEFAULT_AVATAR_SKIN_ID, getAvatarSkin } from '../game/avatarSkins';
import HudLayoutEditor from './HudLayoutEditor';
import {
  ANIMATRONIC_NAMES,
  AnimatronicId,
  EXTRA_CHARACTERS,
  ExtraModifiers,
  FREE_ROAM_UNLOCK_NIGHTS,
  GameOptions,
  SavedProgress,
  getSpriteFrame,
} from '../game/types';

export type SharedModalKind = 'none' | 'options' | 'extras';

interface OptionsExtrasModalsProps {
  modal: SharedModalKind;
  initialExtrasTab?: 'roster' | 'modes' | 'archive';
  onClose: () => void;
  progress: SavedProgress;
  options: GameOptions;
  modifiers: ExtraModifiers;
  onUpdateOptions: (next: GameOptions) => void;
  onChangeModifiers: (next: ExtraModifiers) => void;
  onStartCustomNight: (roster: Partial<Record<AnimatronicId, number>>, mode: '2d' | '3d') => void;
  onStartFreeRoam: () => void;
  onOpenSkinPicker?: () => void;
  /** When true, modal is open over a live paused game/free-roam shift and closing returns straight back without resetting. */
  returnToActiveShift?: boolean;
}

const DEFAULT_ROSTER: Record<AnimatronicId, number> = {
  freddy: 0,
  bonnie: 0,
  chica: 0,
  foxy: 0,
  cupcake: 8,
  fredbear: 8,
  n_freddy: 7,
  n_bonnie: 8,
  spring_bonnie: 7,
  springtrap: 9,
  w_foxy_alt: 8,
  w_chica_alt: 8,
  n_chica: 9,
  w_golden_freddy: 7,
};

export default function OptionsExtrasModals({
  modal,
  initialExtrasTab = 'roster',
  onClose,
  progress,
  options,
  modifiers,
  onUpdateOptions,
  onChangeModifiers,
  onStartCustomNight,
  onStartFreeRoam,
  onOpenSkinPicker,
  returnToActiveShift = false,
}: OptionsExtrasModalsProps) {
  const [extrasTab, setExtrasTab] = useState<'roster' | 'modes' | 'archive'>(initialExtrasTab);
  const [selectedBot, setSelectedBot] = useState<AnimatronicId>('freddy');
  const [previewRow, setPreviewRow] = useState<'flash' | 'walk'>('walk');
  const [frameTick, setFrameTick] = useState(0);
  const [customRoster, setCustomRoster] = useState<Record<AnimatronicId, number>>(DEFAULT_ROSTER);
  const [customMode, setCustomMode] = useState<'2d' | '3d'>('2d');
  const [usernameDraft, setUsernameDraft] = useState(options.lockedUsername || '');
  const [usernameFeedback, setUsernameFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [layoutEditorOpen, setLayoutEditorOpen] = useState(false);

  useEffect(() => {
    if (modal === 'options') {
      setUsernameDraft(options.lockedUsername || '');
      setUsernameFeedback(null);
    } else if (modal === 'extras') {
      setExtrasTab(initialExtrasTab);
    }
  }, [modal, initialExtrasTab, options.lockedUsername]);

  useEffect(() => {
    if (modal !== 'extras') return;
    const id = window.setInterval(() => setFrameTick((t) => t + 1), 165);
    return () => window.clearInterval(id);
  }, [modal]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (modal === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [modal]);

  if (modal === 'none') return null;

  const freeRoamUnlocked =
    progress.nightsCleared >= FREE_ROAM_UNLOCK_NIGHTS || Boolean(progress.fiveNightsBeaten);
  const allFiveBeaten = Boolean(progress.fiveNightsBeaten) || progress.nightsCleared >= 5;
  const activeCustomCount = Object.values(customRoster).filter((v) => v > 0).length;

  const adjustAi = (id: AnimatronicId, delta: number) => {
    setCustomRoster((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(20, (prev[id] ?? 0) + delta)),
    }));
  };

  if (modal === 'options') {
    return (
        <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/88 px-[max(0.75rem,env(safe-area-inset-left))] py-[max(0.75rem,env(safe-area-inset-top))]"
      >
        <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-lg overflow-y-auto border border-stone-700/80 bg-[#0d0c0e] p-4 text-stone-100 shadow-2xl sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-2.5 sm:mb-5 sm:pb-3">
            <h2 className="font-display text-xl font-bold tracking-wide uppercase sm:text-2xl">Options</h2>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 touch-manipulation select-none cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              aria-label="Close options"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span>Audio</span>
              <button
                type="button"
                onClick={() => onUpdateOptions({ ...options, muted: !options.muted })}
                className="min-w-[96px] cursor-pointer border border-stone-600 px-3 py-1.5 text-xs font-semibold uppercase hover:border-amber-400 hover:text-amber-300"
              >
                {options.muted ? 'Muted' : 'Enabled'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span>CRT Scanlines</span>
              <button
                type="button"
                onClick={() => onUpdateOptions({ ...options, scanlines: !options.scanlines })}
                className="min-w-[96px] cursor-pointer border border-stone-600 px-3 py-1.5 text-xs font-semibold uppercase hover:border-amber-400 hover:text-amber-300"
              >
                {options.scanlines ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span>Difficulty</span>
              <div className="flex border border-stone-700">
                {(['normal', 'hard'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => onUpdateOptions({ ...options, difficulty: diff })}
                    className={`cursor-pointer px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                      options.difficulty === diff
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-stone-800/80 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span>Look Sensitivity (Phone / Tablet / PC)</span>
                <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                  {(options.lookSensitivity ?? 1).toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.1}
                value={options.lookSensitivity ?? 1}
                onChange={(e) =>
                  onUpdateOptions({
                    ...options,
                    lookSensitivity: Math.max(0.3, Math.min(2.5, parseFloat(e.target.value) || 1)),
                  })
                }
                aria-label="Device look sensitivity"
                className="h-2 w-full cursor-pointer accent-amber-400"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                {[
                  { label: 'Low', val: 0.6 },
                  { label: 'Default', val: 1.0 },
                  { label: 'High', val: 1.6 },
                  { label: 'Ultra', val: 2.2 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdateOptions({ ...options, lookSensitivity: preset.val })}
                    className={`flex-1 cursor-pointer border py-1 text-[11px] font-semibold uppercase transition-colors ${
                      Math.abs((options.lookSensitivity ?? 1) - preset.val) < 0.06
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-700 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-stone-800/80 pt-3">
              <span>Joystick Style</span>
              <div className="flex border border-stone-700">
                {(
                  [
                    { id: 'original', label: 'Original' },
                    { id: 'roblox', label: 'Roblox' },
                  ] as const
                ).map((js) => (
                  <button
                    key={js.id}
                    type="button"
                    onClick={() => onUpdateOptions({ ...options, joystickStyle: js.id })}
                    className={`cursor-pointer px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                      (options.joystickStyle ?? 'original') === js.id
                        ? 'bg-sky-500/30 text-sky-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {js.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-stone-800/80 pt-3">
              <div>
                <div>PC Look Drag</div>
                <div className="text-[10px] text-amber-300/90">App Favorite: Left Click</div>
              </div>
              <div className="flex border border-stone-700">
                {(
                  [
                    { id: 'left', label: 'Left Click ★' },
                    { id: 'right', label: 'Right Click' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onUpdateOptions({ ...options, lookClickButton: btn.id })}
                    className={`cursor-pointer px-2.5 py-1.5 text-xs font-semibold uppercase transition-colors ${
                      (options.lookClickButton ?? 'left') === btn.id
                        ? 'bg-amber-500/25 text-amber-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-stone-800/80 pt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span>Graphics Quality (PC / Light Mode)</span>
                <span className="text-[10px] font-bold text-emerald-300 uppercase">
                  {options.graphicsQuality ?? 'high'}
                </span>
              </div>
              <div className="flex border border-stone-700">
                {(
                  [
                    { id: 'low', label: 'Low (Light)' },
                    { id: 'medium', label: 'Medium' },
                    { id: 'high', label: 'High' },
                  ] as const
                ).map((gq) => (
                  <button
                    key={gq.id}
                    type="button"
                    onClick={() => onUpdateOptions({ ...options, graphicsQuality: gq.id })}
                    className={`flex-1 cursor-pointer px-2 py-1.5 text-xs font-semibold uppercase transition-colors ${
                      (options.graphicsQuality ?? 'high') === gq.id
                        ? 'bg-emerald-500/25 text-emerald-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {gq.label}
                  </button>
                ))}
              </div>
            </div>

            {onOpenSkinPicker && (
              <div className="flex items-center justify-between gap-2 border-t border-stone-800/80 pt-3">
                <div>
                  <div>Avatar Skin (25 Characters)</div>
                  <div className="text-[10px] text-sky-300">
                    Current: {getAvatarSkin(options.avatarSkin || DEFAULT_AVATAR_SKIN_ID).name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenSkinPicker}
                  className="cursor-pointer border border-sky-400/75 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-100 uppercase hover:bg-sky-500/35"
                >
                  Change Skin
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-stone-800/80 pt-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-amber-300" />
                  <span>Button Remapping &amp; HUD Layout</span>
                </div>
                <div className="text-[10px] text-stone-400">
                  Drag any button anywhere on screen &amp; remap keyboard keys
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLayoutEditorOpen(true)}
                className="shrink-0 cursor-pointer border border-amber-400/75 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-100 uppercase hover:bg-amber-500/35"
              >
                Remap
              </button>
            </div>

            <div className="border-t border-stone-800/80 pt-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <UserCog className="h-3.5 w-3.5 text-sky-300" />
                  <span>Online Username</span>
                </span>
                {options.lockedUsername ? (
                  <span className="text-[10px] font-bold text-amber-300 uppercase">
                    Locked: {options.lockedUsername}
                  </span>
                ) : (
                  <span className="text-[10px] text-stone-400">Not set yet</span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={usernameDraft}
                  onChange={(e) => {
                    setUsernameDraft(e.target.value.slice(0, 20));
                    setUsernameFeedback(null);
                  }}
                  maxLength={20}
                  placeholder="2–20 chars (letters/numbers)"
                  className="h-9 min-w-0 flex-1 border border-stone-700 bg-black px-2.5 text-xs text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none select-text"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = usernameDraft.trim().slice(0, 20);
                    if (clean.length < 2) {
                      setUsernameFeedback({ ok: false, msg: 'Use at least 2 characters.' });
                      return;
                    }
                    if (hasBlockedTerms(clean, true)) {
                      setUsernameFeedback({ ok: false, msg: 'Username blocked by safety filter.' });
                      return;
                    }
                    onUpdateOptions({ ...options, lockedUsername: clean });
                    setUsernameFeedback({ ok: true, msg: `Saved as ${clean}!` });
                  }}
                  className="flex h-9 shrink-0 cursor-pointer items-center gap-1 border border-sky-400/70 bg-sky-500/20 px-3 text-xs font-bold text-sky-100 uppercase hover:bg-sky-500/35"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
              {usernameFeedback && (
                <p
                  className={`mt-1 text-[11px] font-semibold ${
                    usernameFeedback.ok ? 'text-emerald-300' : 'text-red-400'
                  }`}
                >
                  {usernameFeedback.msg}
                </p>
              )}
              <p className="mt-1 text-[10px] text-stone-500">
                Once set on a server, your Online Username stays locked unless changed here in Settings.
              </p>
            </div>
          </div>

          {returnToActiveShift && (
            <div className="mt-5 border-t border-stone-800 pt-3 sm:mt-6 sm:pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] w-full touch-manipulation select-none cursor-pointer border border-amber-400 bg-amber-500/20 font-display text-base font-bold tracking-wider text-amber-100 uppercase transition-colors hover:bg-amber-500/35"
              >
                Back to Game
              </button>
            </div>
          )}
        </div>
        <HudLayoutEditor open={layoutEditorOpen} onClose={() => setLayoutEditorOpen(false)} />
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 px-[max(0.5rem,env(safe-area-inset-left))] py-[max(0.5rem,env(safe-area-inset-top))] sm:p-4"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-4xl flex-col overflow-y-auto border border-stone-700/80 bg-[#0b0a0d] p-3 text-stone-100 shadow-2xl sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2.5 sm:mb-4 sm:pb-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <h2 className="font-display text-xl font-bold tracking-wide uppercase sm:text-2xl">Extras</h2>
            <div className="flex flex-wrap border border-stone-700">
              <button
                type="button"
                onClick={() => setExtrasTab('roster')}
                className={`cursor-pointer px-3 py-1 text-xs font-semibold uppercase transition-colors ${
                  extrasTab === 'roster'
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Extra Characters
              </button>
              <button
                type="button"
                onClick={() => setExtrasTab('modes')}
                className={`cursor-pointer px-3 py-1 text-xs font-semibold uppercase transition-colors ${
                  extrasTab === 'modes'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Modes{[modifiers.arMask, modifiers.fasterNights, modifiers.infinitePower, modifiers.aggressiveFoxy, modifiers.blackoutShift, modifiers.overclockedAi].filter(Boolean).length > 0 ? ` (${[modifiers.arMask, modifiers.fasterNights, modifiers.infinitePower, modifiers.aggressiveFoxy, modifiers.blackoutShift, modifiers.overclockedAi].filter(Boolean).length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setExtrasTab('archive')}
                className={`cursor-pointer px-3 py-1 text-xs font-semibold uppercase transition-colors ${
                  extrasTab === 'archive'
                    ? 'bg-amber-500/25 text-amber-200'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Sprite Archive
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {returnToActiveShift && (
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer border border-amber-400/80 bg-amber-500/20 px-3 py-1 text-xs font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/35"
              >
                Back to Game
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              aria-label="Close extras"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {extrasTab === 'roster' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            {!allFiveBeaten ? (
              <div className="mb-4 flex items-center gap-3 border border-amber-500/40 bg-amber-950/25 px-4 py-3 text-xs text-amber-200">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Beat all 5 nights to unlock character selection ({Math.min(5, progress.nightsCleared)}/5 nights cleared). Preview the roster below.
                </span>
              </div>
            ) : (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
                <span>Select which animatronics appear and tune AI levels (0–20).</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allOff: Record<AnimatronicId, number> = { ...DEFAULT_ROSTER };
                      (Object.keys(allOff) as AnimatronicId[]).forEach((k) => {
                        allOff[k] = 0;
                      });
                      setCustomRoster(allOff);
                    }}
                    className="cursor-pointer border border-stone-700 px-2.5 py-1 text-[11px] uppercase hover:border-stone-400"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const allOn: Record<AnimatronicId, number> = { ...DEFAULT_ROSTER };
                      (Object.keys(allOn) as AnimatronicId[]).forEach((k) => {
                        allOn[k] = 10;
                      });
                      setCustomRoster(allOn);
                    }}
                    className="cursor-pointer border border-stone-700 px-2.5 py-1 text-[11px] uppercase hover:border-stone-400"
                  >
                    All 10
                  </button>
                </div>
              </div>
            )}

            <div className="grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-1 lg:grid-cols-3">
              {EXTRA_CHARACTERS.map((char) => {
                const ai = customRoster[char.id] ?? 0;
                const enabled = ai > 0;
                return (
                  <div
                    key={char.id}
                    className={`flex gap-3 border p-2.5 transition-colors ${
                      enabled && allFiveBeaten
                        ? 'border-sky-400/70 bg-sky-950/20'
                        : 'border-stone-800 bg-black/60'
                    }`}
                  >
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden bg-black">
                      <img
                        src={getSpriteFrame(char.id, 'walk', frameTick)}
                        alt={char.name}
                        referrerPolicy="no-referrer"
                        className={`sprite-blend max-h-full w-auto object-contain ${
                          !allFiveBeaten ? 'opacity-65 grayscale-[30%]' : ''
                        }`}
                      />
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-display text-sm font-bold tracking-wide text-stone-100 uppercase">
                            {char.name}
                          </span>
                          <span className="shrink-0 text-[10px] font-semibold text-sky-300">
                            {char.tag}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-stone-400">
                          {char.rule}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={!allFiveBeaten}
                          onClick={() => adjustAi(char.id, -2)}
                          className="flex h-6 w-7 cursor-pointer items-center justify-center border border-stone-700 text-xs font-bold hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          −
                        </button>
                        <span className="text-[11px] font-semibold tabular-nums text-stone-200">
                          AI {ai}
                        </span>
                        <button
                          type="button"
                          disabled={!allFiveBeaten}
                          onClick={() => adjustAi(char.id, 2)}
                          className="flex h-6 w-7 cursor-pointer items-center justify-center border border-stone-700 text-xs font-bold hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {allFiveBeaten && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-800 pt-3">
                <span className="text-[11px] text-stone-400 uppercase">Classic 4:</span>
                {(['freddy', 'bonnie', 'chica', 'foxy'] as AnimatronicId[]).map((cid) => {
                  const val = customRoster[cid] ?? 0;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() =>
                        setCustomRoster((prev) => ({ ...prev, [cid]: val > 0 ? 0 : 8 }))
                      }
                      className={`cursor-pointer border px-2.5 py-1 text-[11px] font-semibold uppercase ${
                        val > 0
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-stone-700 text-stone-400'
                      }`}
                    >
                      {cid} ({val})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 pt-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                  Mode:
                </span>
                <div className="flex border border-stone-700">
                  <button
                    type="button"
                    disabled={!allFiveBeaten}
                    onClick={() => setCustomMode('2d')}
                    className={`min-h-[36px] cursor-pointer px-3 text-xs font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      customMode === '2d'
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    2D Office
                  </button>
                  <button
                    type="button"
                    disabled={!allFiveBeaten}
                    onClick={() => setCustomMode('3d')}
                    className={`min-h-[36px] cursor-pointer px-3 text-xs font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      customMode === '3d'
                        ? 'bg-sky-500/30 text-sky-100'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    3D Free Roam
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!allFiveBeaten || activeCustomCount === 0}
                onClick={() => {
                  onClose();
                  onStartCustomNight(customRoster, customMode);
                }}
                className={`min-h-[42px] cursor-pointer border px-6 font-display text-lg font-bold tracking-wider uppercase transition-colors disabled:cursor-not-allowed disabled:border-stone-700 disabled:bg-stone-900 disabled:text-stone-500 ${
                  customMode === '3d'
                    ? 'border-sky-300 bg-sky-500/30 text-sky-50 hover:bg-sky-500/45'
                    : 'border-amber-400 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35'
                }`}
              >
                {allFiveBeaten
                  ? `Start ${customMode === '3d' ? '3D' : '2D'} Custom Night (${activeCustomCount})`
                  : 'Locked · Beat All 5 Nights'}
              </button>
            </div>
          </div>
        ) : extrasTab === 'modes' ? (
          <div className="grid grid-cols-2 gap-3 overflow-y-auto">
            <div className="flex flex-col justify-between border border-stone-800 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-cyan-200 uppercase">
                    AR Mask
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({ ...modifiers, arMask: !modifiers.arMask })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.arMask
                        ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.arMask ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  Upgrades the mask with an AR visor grid, but not all animatronics ignore you—some can see right through it.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-stone-800 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-amber-200 uppercase">
                    Faster Nights
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({
                        ...modifiers,
                        fasterNights: !modifiers.fasterNights,
                      })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.fasterNights
                        ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.fasterNights ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  The clock gradually accelerates as the shift goes on, pushing you toward 8:00 AM faster each hour.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-stone-800 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-emerald-200 uppercase">
                    Infinite Power
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({
                        ...modifiers,
                        infinitePower: !modifiers.infinitePower,
                      })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.infinitePower
                        ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.infinitePower ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  Locks power at 100% and removes the Power Generator screen, while keeping Flashlight Reboot active.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-red-900/60 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-red-200 uppercase">
                    Aggressive Foxy
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({
                        ...modifiers,
                        aggressiveFoxy: !modifiers.aggressiveFoxy,
                      })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.aggressiveFoxy
                        ? 'border-red-300 bg-red-500/25 text-red-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.aggressiveFoxy ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  Foxy sweeps hiding lockers much faster in 3D Free Roam and slashes your reaction window on the desk grate in 2D shifts.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-amber-900/60 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-orange-200 uppercase">
                    Blackout Shift
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({
                        ...modifiers,
                        blackoutShift: !modifiers.blackoutShift,
                      })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.blackoutShift
                        ? 'border-orange-300 bg-orange-500/25 text-orange-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.blackoutShift ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  Failing building transformers draw 45% more power across doors, cameras, and flashlight use.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between border border-fuchsia-900/60 bg-black/65 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-fuchsia-200 uppercase">
                    Overclocked AI
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeModifiers({
                        ...modifiers,
                        overclockedAi: !modifiers.overclockedAi,
                      })
                    }
                    className={`min-w-[68px] cursor-pointer border px-3 py-1 text-xs font-bold uppercase ${
                      modifiers.overclockedAi
                        ? 'border-fuchsia-300 bg-fuchsia-500/25 text-fuchsia-100'
                        : 'border-stone-700 text-stone-400 hover:border-stone-400'
                    }`}
                  >
                    {modifiers.overclockedAi ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-400">
                  Overdrives every animatronic servo by 25%, speeding up hallway patrols and office pressure across 2D and 3D modes.
                </p>
              </div>
            </div>

            <div className="col-span-2 flex flex-col justify-between border border-sky-500/50 bg-sky-950/20 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Compass className="h-5 w-5 text-sky-300" />
                  <h3 className="font-display text-lg font-bold tracking-wide text-sky-100 uppercase">
                    3D Free Roam
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Unlocks after clearing 4 nights. Start inside the office, check cameras, hide inside the big steel lockers, and escape through the Exit doors at 8:00 AM.
                </p>
              </div>
              <button
                type="button"
                disabled={!freeRoamUnlocked}
                onClick={() => {
                  onClose();
                  onStartFreeRoam();
                }}
                className="mt-4 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 border border-sky-300 bg-sky-500/30 font-display text-base font-bold tracking-wider text-sky-50 uppercase transition-colors hover:bg-sky-500/45 disabled:cursor-not-allowed disabled:border-stone-700 disabled:bg-stone-900 disabled:text-stone-500"
              >
                {freeRoamUnlocked ? <Compass className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                <span>
                  {freeRoamUnlocked
                    ? 'Launch 3D Free Roam'
                    : `Locked · Clear 4 Nights (${progress.nightsCleared}/4)`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(Object.keys(ANIMATRONIC_NAMES) as AnimatronicId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedBot(id)}
                  className={`cursor-pointer border px-2.5 py-1 text-[11px] font-semibold uppercase transition-colors ${
                    selectedBot === id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-stone-700 text-stone-400 hover:text-stone-100'
                  }`}
                >
                  {ANIMATRONIC_NAMES[id]}
                </button>
              ))}
              <div className="ml-auto flex border border-stone-700">
                {(['walk', 'flash'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPreviewRow(r)}
                    className={`cursor-pointer px-3 py-1 text-[11px] font-semibold uppercase ${
                      previewRow === r
                        ? 'bg-stone-700 text-white'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex h-[260px] items-center justify-center overflow-hidden border border-stone-800 bg-black p-4">
              <img
                src={getSpriteFrame(selectedBot, previewRow, frameTick)}
                alt={ANIMATRONIC_NAMES[selectedBot]}
                referrerPolicy="no-referrer"
                className="sprite-blend max-h-full w-auto object-contain"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
