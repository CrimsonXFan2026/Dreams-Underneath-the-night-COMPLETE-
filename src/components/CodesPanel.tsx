import { useEffect, useState } from 'react';
import { Check, Gamepad2, KeyRound, Lock, Volume2 } from 'lucide-react';
import {
  BONUS_CODE_REWARDS,
  SEGA_GAMES,
  SegaSaveState,
  ensureSegaPersistenceHooks,
  loadSegaSave,
  redeemCode,
  subscribeSegaSave,
} from '../game/codes';
import {
  ProgressionState,
  loadProgression,
  subscribeProgression,
} from '../game/progression';

interface CodesPanelProps {
  variant?: 'parchment' | 'dark';
  initialCode?: string;
  onAwardCash?: (amount: number, reason: string) => void;
}

export default function CodesPanel({
  variant = 'parchment',
  initialCode = '',
  onAwardCash,
}: CodesPanelProps) {
  const [input, setInput] = useState(initialCode);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [save, setSave] = useState<SegaSaveState>(() => loadSegaSave());
  const [prog, setProg] = useState<ProgressionState>(() => loadProgression());

  useEffect(() => {
    ensureSegaPersistenceHooks();
    setSave(loadSegaSave());
    setProg(loadProgression());
    const u1 = subscribeSegaSave(setSave);
    const u2 = subscribeProgression(setProg);
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    if (initialCode) setInput(initialCode.replace(/\D/g, ''));
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemCode(input);
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      if (res.cashAwarded && res.cashAwarded > 0) {
        onAwardCash?.(res.cashAwarded, `Code ${res.code}`);
      }
      setInput('');
    }
  };

  const isDark = variant === 'dark';

  return (
    <div className={`flex h-full min-h-0 flex-col gap-3 ${isDark ? 'text-stone-100' : 'text-[#2a190c]'}`}>
      <div>
        <div
          className={`flex items-center gap-2 border-b pb-1.5 ${
            isDark ? 'border-stone-700' : 'border-[#5b3a1f]/45'
          }`}
        >
          <KeyRound className={`h-4 w-4 ${isDark ? 'text-sky-300' : 'text-[#4d2c15]'}`} />
          <h2
            className={`font-display text-lg font-bold tracking-wider uppercase sm:text-xl ${
              isDark ? 'text-white' : 'text-[#261509]'
            }`}
          >
            Codes
          </h2>
        </div>
        <p className={`mt-1.5 text-[11px] leading-relaxed ${isDark ? 'text-stone-300' : 'text-[#4a2e1a]'}`}>
          Enter a numeric code to unlock the cabinets inside <strong>SEGA Arcades</strong>. Your unlocks and playtime save automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <label
          htmlFor="sega-numeric-code"
          className={`text-[10px] font-bold tracking-wider uppercase ${
            isDark ? 'text-stone-400' : 'text-[#5b3a1f]'
          }`}
        >
          Enter Number Code
        </label>
        <div className="flex items-center gap-2">
          <input
            id="sega-numeric-code"
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            enterKeyHint="go"
            maxLength={8}
            value={input}
            onChange={(e) => {
              setInput(e.target.value.replace(/\D/g, ''));
              setFeedback(null);
            }}
            placeholder="0000"
            className={`min-h-[44px] w-full flex-1 px-3 text-center font-mono text-lg font-bold tracking-[0.28em] tabular-nums focus:outline-2 ${
              isDark
                ? 'border border-sky-400/70 bg-black text-sky-100 placeholder:text-stone-600 focus:outline-sky-300'
                : 'rounded border border-[#5a381d]/75 bg-[#f6e8cb]/95 text-[#2b190d] placeholder:text-[#8b6b4b] focus:outline-[#4a2c16]'
            }`}
          />
          <button
            type="submit"
            className={`flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 px-4 font-display text-sm font-bold tracking-wider uppercase whitespace-nowrap ${
              isDark
                ? 'border border-sky-300 bg-sky-600/35 text-sky-100 hover:bg-sky-500/50'
                : 'rounded border border-[#3d2310] bg-[#4a2c16] text-amber-100 hover:bg-[#61391c]'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>Redeem</span>
          </button>
        </div>
        {feedback && (
          <div
            role="status"
            className={`px-2.5 py-1.5 text-[11px] font-bold ${
              feedback.ok
                ? isDark
                  ? 'border border-emerald-400/60 bg-emerald-950/50 text-emerald-200'
                  : 'rounded border border-emerald-800/40 bg-emerald-100/80 text-emerald-900'
                : isDark
                ? 'border border-red-400/60 bg-red-950/50 text-red-200'
                : 'rounded border border-red-800/40 bg-red-100/80 text-red-900'
            }`}
          >
            {feedback.msg}
          </div>
        )}
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto pt-1">
        <div
          className={`mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase ${
            isDark ? 'text-stone-400' : 'text-[#5b3a1f]'
          }`}
        >
          <span>SEGA Arcades Cabinets</span>
          <span className="tabular-nums">{save.unlockedGames.length}/4 Unlocked</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {SEGA_GAMES.map((game) => {
            const unlocked = save.unlockedGames.includes(game.id);
            return (
              <div
                key={game.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] ${
                  isDark
                    ? unlocked
                      ? 'border border-emerald-500/60 bg-emerald-950/25 text-emerald-100'
                      : 'border border-stone-800 bg-black/50 text-stone-400'
                    : unlocked
                    ? 'rounded border border-emerald-800/45 bg-emerald-100/70 text-emerald-950'
                    : 'rounded border border-[#5b3a1f]/35 bg-[#edd8b2]/70 text-[#5a3b22]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-bold">{game.shortTitle}</span>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase">
                  {unlocked ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Open</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" />
                      <span>Locked</span>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div
          className={`mt-2.5 mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase ${
            isDark ? 'text-stone-400' : 'text-[#5b3a1f]'
          }`}
        >
          <span>Secret Bonus Perks</span>
          <span className="tabular-nums">
            {prog.redeemedBonusCodes.length}/{Object.keys(BONUS_CODE_REWARDS).length} Claimed
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {Object.entries(BONUS_CODE_REWARDS).map(([codeKey, def]) => {
            const done = prog.redeemedBonusCodes.includes(codeKey);
            return (
              <div
                key={codeKey}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-[10px] ${
                  isDark
                    ? done
                      ? 'border border-amber-400/55 bg-amber-950/30 text-amber-100'
                      : 'border border-stone-800 bg-black/50 text-stone-400'
                    : done
                    ? 'rounded border border-amber-800/45 bg-amber-100/80 text-amber-950'
                    : 'rounded border border-[#5b3a1f]/30 bg-[#edd8b2]/55 text-[#5a3b22]'
                }`}
              >
                <span className="truncate font-bold">{done ? def.label : '??? Secret Perk'}</span>
                <span className="shrink-0 font-bold uppercase">
                  {done ? 'Claimed' : 'Locked'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
