import { Flame, Shield, Skull, Trophy, Users, X, Zap } from 'lucide-react';
import { HudWidgetLayout } from '../game/controlsConfig';

export type RoundModeType = 'none' | 'hide_seek' | 'coop_night' | 'infection_match';

export interface ActiveRoundState {
  type: RoundModeType;
  role: 'hider' | 'seeker' | 'crew' | 'survivor' | 'infected';
  timeLeft: number;
  power: number;
  doorsClosed: boolean;
  infectedCount?: number;
  survivorCount?: number;
  foundCount?: number;
}

export interface ActiveHeistBanner {
  active: boolean;
  targetName: string;
  phase: 'drilling' | 'escape';
  progress: number;
  payout: number;
}

export interface RoundWinnerSummary {
  type: 'hide_seek' | 'coop_night' | 'infection_match';
  title: string;
  subtitle: string;
  rewardCash: number;
  standings: { name: string; status: string }[];
}

interface OnlineRoundHudProps {
  round: ActiveRoundState;
  heist?: ActiveHeistBanner | null;
  summary: RoundWinnerSummary | null;
  playerCount: number;
  onStartRound: (type: 'hide_seek' | 'coop_night' | 'infection_match') => void;
  onStartHeist?: () => void;
  onToggleDoors: () => void;
  onEndRound: () => void;
  onCloseSummary: () => void;
  customLayout?: HudWidgetLayout;
}

export default function OnlineRoundHud({
  round,
  heist,
  summary,
  playerCount,
  onStartRound,
  onStartHeist,
  onToggleDoors,
  onEndRound,
  onCloseSummary,
  customLayout,
}: OnlineRoundHudProps) {
  const mins = Math.floor(Math.max(0, round.timeLeft) / 60);
  const secs = Math.floor(Math.max(0, round.timeLeft) % 60);
  const clock = `${mins}:${String(secs).padStart(2, '0')}`;

  return (
    <>
      {round.type === 'none' && !summary && (
        <div
          className={
            customLayout?.customized
              ? 'fixed z-35 flex flex-wrap items-center gap-1.5'
              : 'fixed left-3 z-35 flex flex-wrap items-center gap-1.5'
          }
          style={
            customLayout?.customized
              ? {
                  left: `${customLayout.xPct}%`,
                  top: `${customLayout.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
                }
              : {
                  top: 'max(4.4rem, calc(env(safe-area-inset-top) + 3.9rem))',
                  ...(customLayout && customLayout.scale !== 1
                    ? {
                        transform: `scale(${customLayout.scale})`,
                        transformOrigin: 'top left',
                      }
                    : {}),
                }
          }
        >
          <button
            type="button"
            onClick={() => onStartRound('hide_seek')}
            className="flex min-h-[30px] cursor-pointer items-center gap-1 border border-fuchsia-400/70 bg-[#1a0b24]/95 px-2 text-[10px] font-bold tracking-wider text-fuchsia-100 uppercase hover:bg-fuchsia-900/90"
          >
            <Users className="h-3 w-3 text-fuchsia-300" />
            <span>Hide & Seek</span>
          </button>
          <button
            type="button"
            onClick={() => onStartRound('infection_match')}
            className="flex min-h-[30px] cursor-pointer items-center gap-1 border border-rose-400/70 bg-[#240a0e]/95 px-2 text-[10px] font-bold tracking-wider text-rose-100 uppercase hover:bg-rose-900/90"
          >
            <Skull className="h-3 w-3 text-rose-300" />
            <span>Infection Match</span>
          </button>
          <button
            type="button"
            onClick={() => onStartRound('coop_night')}
            className="flex min-h-[30px] cursor-pointer items-center gap-1 border border-amber-400/70 bg-[#231705]/95 px-2 text-[10px] font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-900/90"
          >
            <Shield className="h-3 w-3 text-amber-300" />
            <span>Co-op Shift</span>
          </button>
          {onStartHeist && (!heist || !heist.active) && (
            <button
              type="button"
              onClick={onStartHeist}
              className="flex min-h-[30px] cursor-pointer items-center gap-1 border border-emerald-400/70 bg-[#072115]/95 px-2 text-[10px] font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-900/90"
            >
              <Flame className="h-3 w-3 text-emerald-300" />
              <span>Vault Heist</span>
            </button>
          )}
        </div>
      )}

      {round.type !== 'none' && (
        <div
          className={
            customLayout?.customized
              ? 'fixed z-40 flex items-center gap-2 border border-amber-400/80 bg-[#090c14]/95 px-3 py-1.5 text-[11px] shadow-xl'
              : 'fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 border border-amber-400/80 bg-[#090c14]/95 px-3 py-1.5 text-[11px] shadow-xl'
          }
          style={
            customLayout?.customized
              ? {
                  left: `${customLayout.xPct}%`,
                  top: `${customLayout.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
                }
              : {
                  top: 'max(2.9rem, calc(env(safe-area-inset-top) + 2.5rem))',
                  ...(customLayout && customLayout.scale !== 1
                    ? {
                        transform: `translateX(-50%) scale(${customLayout.scale})`,
                        transformOrigin: 'top center',
                      }
                    : {}),
                }
          }
        >
          <span className="font-display font-bold tracking-wider text-amber-300 uppercase">
            {round.type === 'hide_seek'
              ? `Hide & Seek · ${round.role.toUpperCase()}`
              : round.type === 'infection_match'
              ? `Infection · ${round.role.toUpperCase()}`
              : 'Co-op Nightshift'}
          </span>
          <span className="border border-stone-600 bg-stone-900 px-1.5 py-0.5 font-mono font-bold text-white tabular-nums">
            {clock}
          </span>
          {round.type === 'infection_match' && (
            <span className="text-[10px] font-bold text-rose-300 tabular-nums">
              {round.survivorCount ?? 0} Guards · {round.infectedCount ?? 0} Infected
            </span>
          )}
          {round.type === 'coop_night' && (
            <>
              <span className="flex items-center gap-0.5 font-bold text-sky-300 tabular-nums">
                <Zap className="h-3 w-3" />
                {Math.round(round.power)}%
              </span>
              <button
                type="button"
                onClick={onToggleDoors}
                className={`cursor-pointer border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  round.doorsClosed
                    ? 'border-emerald-300 bg-emerald-700/80 text-white'
                    : 'border-stone-500 bg-stone-800 text-stone-200'
                }`}
              >
                {round.doorsClosed ? 'Doors Shut' : 'Close Doors'}
              </button>
            </>
          )}
          <span className="hidden text-[10px] text-stone-300 sm:inline tabular-nums">{playerCount} online</span>
          <button
            type="button"
            onClick={onEndRound}
            aria-label="Stop round"
            className="cursor-pointer border border-red-500/60 bg-red-950/80 p-0.5 text-red-200 hover:bg-red-800"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {heist && heist.active && (
        <div
          className="fixed left-1/2 z-39 flex -translate-x-1/2 items-center gap-2.5 border border-emerald-400/80 bg-[#061810]/95 px-3 py-1 text-[11px] shadow-xl"
          style={{
            top:
              round.type !== 'none'
                ? 'max(5.2rem, calc(env(safe-area-inset-top) + 4.8rem))'
                : 'max(2.9rem, calc(env(safe-area-inset-top) + 2.5rem))',
          }}
        >
          <Flame className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          <span className="font-bold tracking-wide text-emerald-200 uppercase">
            {heist.phase === 'drilling'
              ? `HEIST: ${heist.targetName} (${Math.round(heist.progress)}%)`
              : `VAULT CRACKED! REACH SOUTH GETAWAY VAN (+$${heist.payout})`}
          </span>
          <div className="w-20 h-2 bg-slate-900 border border-emerald-500/40 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${Math.max(4, Math.min(100, heist.progress))}%` }}
            />
          </div>
        </div>
      )}

      {summary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Round Results"
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/82 p-4"
        >
          <div className="w-full max-w-sm border border-amber-400/80 bg-[#0d1016] p-4 shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-amber-300">
              <Trophy className="h-5 w-5" />
              <span className="font-display text-lg font-bold tracking-wider uppercase">{summary.title}</span>
            </div>
            <p className="mt-1 text-center text-xs text-stone-300">{summary.subtitle}</p>
            <div className="mt-3 space-y-1.5 border border-stone-800 bg-black/50 p-2.5">
              {summary.standings.map((row, idx) => (
                <div key={`${row.name}_${idx}`} className="flex items-center justify-between text-xs">
                  <span className="font-bold text-stone-100">
                    #{idx + 1} {row.name}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-300 uppercase">{row.status}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 text-center text-xs font-bold text-emerald-300 tabular-nums">
              Reward Earned: +${summary.rewardCash} Cash!
            </div>
            <button
              type="button"
              onClick={onCloseSummary}
              className="mt-3 min-h-[38px] w-full cursor-pointer border border-amber-400/80 bg-amber-600/30 font-display text-xs font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-600/50"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </>
  );
}

