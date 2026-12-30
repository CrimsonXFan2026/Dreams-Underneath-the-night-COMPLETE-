import { useEffect, useState } from 'react';
import { Award, Crosshair, Fish, Gift, Trophy, Volume2, X } from 'lucide-react';
import { audioEngine } from '../game/audio';
import { recordMillenniumStat } from '../game/millenniumCatalog';
import {
  BOWLING_COST,
  CLAW_PULL_PRICE,
  FISH_CATALOG,
  FishDef,
  PLUSHIE_CATALOG,
  PlushieDef,
  TROPHY_GALLERY,
  UltimatePackState,
  getTrophySprite,
  loadUltimatePack,
  recordBowlingScore,
  recordFishCatch,
  recordPlushieWin,
  subscribeUltimatePack,
} from '../game/ultimatePack';

export type MiniGameTab = 'none' | 'fishing' | 'claw' | 'bowling' | 'whack' | 'gallery';

interface MiniGamesModalProps {
  active: MiniGameTab;
  cash: number;
  onClose: () => void;
  onAwardCash: (amount: number, reason: string) => void;
  onSpendCash: (amount: number, label: string) => boolean;
}

export default function MiniGamesModal({
  active,
  cash,
  onClose,
  onAwardCash,
  onSpendCash,
}: MiniGamesModalProps) {
  const [pack, setPack] = useState<UltimatePackState>(() => loadUltimatePack());

  const [currentTab, setCurrentTab] = useState<MiniGameTab>(active);

  // Fishing state
  const [fishPhase, setFishPhase] = useState<'idle' | 'waiting' | 'bite'>('idle');
  const [fishMsg, setFishMsg] = useState('Cast your line off Whispering Lake dock!');
  const [lastCatch, setLastCatch] = useState<FishDef | null>(null);

  // Claw machine state
  const [clawX, setClawX] = useState(50);
  const [clawDropping, setClawDropping] = useState(false);
  const [clawMsg, setClawMsg] = useState(`Move the claw and press Drop ($${CLAW_PULL_PRICE}/play)!`);
  const [lastPlush, setLastPlush] = useState<PlushieDef | null>(null);

  // Neon Bowling state
  const [bowlAim, setBowlAim] = useState(50);
  const [bowlPower, setBowlPower] = useState(72);
  const [bowlRolling, setBowlRolling] = useState(false);
  const [pinsDown, setPinsDown] = useState<number[]>([]);
  const [bowlMsg, setBowlMsg] = useState(`Aim your shot & roll ($${BOWLING_COST}/frame)!`);

  // Faz-Target Blitz state
  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzTimeLeft, setBlitzTimeLeft] = useState(20);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzBest, setBlitzBest] = useState(() => {
    try {
      return Number(window.localStorage.getItem('dutn_target_blitz_best') || 0);
    } catch {
      return 0;
    }
  });
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzSlot, setBlitzSlot] = useState<number>(-1);
  const [blitzTargetKind, setBlitzTargetKind] = useState<'bot' | 'gold' | 'trap'>('bot');
  const [blitzMsg, setBlitzMsg] = useState('Flash animatronic cutouts fast (+10). Dodge Springtrap (-10)!');

  useEffect(() => {
    setCurrentTab(active);
  }, [active]);

  useEffect(() => {
    setPack(loadUltimatePack());
    return subscribeUltimatePack(setPack);
  }, []);

  useEffect(() => {
    if (active === 'none' || currentTab !== 'fishing' || fishPhase !== 'waiting') return;
    const waitMs = 1400 + Math.random() * 1900;
    const id = window.setTimeout(() => {
      setFishPhase('bite');
      setFishMsg('BITE! Tap REEL IN now!');
      audioEngine.playClick(920, 0.14, 0.14);
    }, waitMs);
    return () => window.clearTimeout(id);
  }, [active, currentTab, fishPhase]);

  useEffect(() => {
    if (active === 'none' || currentTab !== 'whack' || !blitzActive) return;
    const timer = window.setInterval(() => {
      setBlitzTimeLeft((t) => {
        if (t <= 1) {
          setBlitzActive(false);
          setBlitzSlot(-1);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    const pop = window.setInterval(() => {
      setBlitzSlot(Math.floor(Math.random() * 9));
      const r = Math.random();
      setBlitzTargetKind(r > 0.84 ? 'gold' : r < 0.2 ? 'trap' : 'bot');
    }, 640);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(pop);
    };
  }, [active, currentTab, blitzActive]);

  useEffect(() => {
    if (!blitzActive && blitzTimeLeft === 0 && currentTab === 'whack') {
      const cashWon = Math.max(0, Math.floor(blitzScore / 8));
      if (blitzScore > blitzBest) {
        setBlitzBest(blitzScore);
        try {
          window.localStorage.setItem('dutn_target_blitz_best', String(blitzScore));
        } catch {
          // ignore
        }
      }
      if (cashWon > 0) {
        onAwardCash(cashWon, `Faz-Target Blitz (${blitzScore} pts)`);
        setBlitzMsg(`Time! Final Score ${blitzScore} · Earned +$${cashWon}!`);
      } else {
        setBlitzMsg(`Time! Final Score ${blitzScore}.`);
      }
      setBlitzTimeLeft(20);
    }
  }, [blitzActive, blitzBest, blitzScore, blitzTimeLeft, currentTab, onAwardCash]);

  if (active === 'none') return null;

  const handleCast = () => {
    setLastCatch(null);
    setFishPhase('waiting');
    setFishMsg('Waiting for a fish to bite...');
    audioEngine.playClick(420, 0.08, 0.1);
  };

  const handleReel = () => {
    if (fishPhase !== 'bite') {
      setFishPhase('idle');
      setFishMsg('Too early! Wait until it bites.');
      return;
    }
    const r = Math.random();
    const caught =
      r > 0.94
        ? FISH_CATALOG[6]
        : r > 0.86
        ? FISH_CATALOG[5]
        : r > 0.72
        ? FISH_CATALOG[4]
        : r > 0.56
        ? FISH_CATALOG[3]
        : r > 0.36
        ? FISH_CATALOG[2]
        : r > 0.16
        ? FISH_CATALOG[1]
        : FISH_CATALOG[0];
    recordFishCatch(caught.id);
    setLastCatch(caught);
    setFishPhase('idle');
    setFishMsg(`Caught ${caught.name} (${caught.rarity}) · Sold for +$${caught.value}!`);
    onAwardCash(caught.value, `Fishing: ${caught.name}`);
    audioEngine.playClick(820, 0.12, 0.14);
  };

  const handleClawDrop = () => {
    if (clawDropping) return;
    if (!onSpendCash(CLAW_PULL_PRICE, 'Claw Machine')) return;
    setClawDropping(true);
    setLastPlush(null);
    setClawMsg('Dropping claw...');
    audioEngine.playClick(340, 0.1, 0.1);
    window.setTimeout(() => {
      const centerBonus = Math.max(0, 1 - Math.abs(clawX - 50) / 60);
      const roll = Math.random();
      if (roll < 0.58 + centerBonus * 0.25) {
        const idx =
          roll < 0.08
            ? 5
            : roll < 0.22
            ? 4
            : roll < 0.38
            ? 3
            : Math.floor(Math.random() * 3);
        const prize = PLUSHIE_CATALOG[idx];
        recordPlushieWin(prize.id);
        setLastPlush(prize);
        const cashBonus = prize.rarity === 'Legendary' ? 85 : prize.rarity === 'Rare' ? 35 : 15;
        onAwardCash(cashBonus, `Won ${prize.name}`);
        setClawMsg(`YOU WON ${prize.name} (+$${cashBonus} value)!`);
        audioEngine.playClick(980, 0.18, 0.15);
      } else {
        recordPlushieWin(null);
        setClawMsg('Oh! Slipped out of the claw — try again!');
        audioEngine.playClick(210, 0.14, 0.12);
      }
      setClawDropping(false);
    }, 950);
  };

  const handleRollBowl = () => {
    if (bowlRolling) return;
    if (!onSpendCash(BOWLING_COST, 'Neon Bowling')) return;
    setBowlRolling(true);
    setPinsDown([]);
    setBowlMsg('Rolling down the neon lane...');
    audioEngine.playClick(280, 0.12, 0.12);
    window.setTimeout(() => {
      const aimAcc = 1 - Math.abs(bowlAim - 50) / 50;
      const powAcc = 1 - Math.abs(bowlPower - 78) / 78;
      const skill = aimAcc * 0.65 + powAcc * 0.35 + Math.random() * 0.22;
      const count = skill > 0.92 ? 10 : Math.min(9, Math.max(1, Math.round(skill * 10)));
      const down: number[] = [];
      for (let i = 0; i < count; i++) down.push(i);
      setPinsDown(down);
      const pts = count === 10 ? 300 : count * 22;
      const reward = count === 10 ? 60 : count >= 7 ? 28 : count >= 4 ? 14 : 6;
      const isBest = recordBowlingScore(pts);
      onAwardCash(reward, count === 10 ? 'Neon Bowling STRIKE!' : `Bowling (${count} pins)`);
      setBowlMsg(
        count === 10
          ? `STRIKE!! 10 Pins · +$${reward}${isBest ? ' (NEW BEST!)' : ''}`
          : `Knocked ${count}/10 pins (${pts} pts) · +$${reward}`
      );
      audioEngine.playClick(count === 10 ? 960 : 580, 0.16, 0.14);
      setBowlRolling(false);
    }, 780);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Town Mini-Game"
      className="fixed inset-0 z-75 flex items-center justify-center bg-black/88 p-3"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-lg flex-col overflow-hidden border border-stone-600 bg-[#0b0e15] text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-2.5">
          <div className="flex items-center gap-2 font-display text-lg font-bold tracking-wider uppercase">
            {currentTab === 'fishing' && <Fish className="h-4 w-4 text-sky-300" />}
            {currentTab === 'claw' && <Gift className="h-4 w-4 text-fuchsia-300" />}
            {currentTab === 'bowling' && <Trophy className="h-4 w-4 text-emerald-300" />}
            {currentTab === 'whack' && <Crosshair className="h-4 w-4 text-red-300" />}
            {currentTab === 'gallery' && <Award className="h-4 w-4 text-amber-300" />}
            <span>
              {currentTab === 'fishing'
                ? 'Whispering Lake Fishing'
                : currentTab === 'claw'
                ? 'Faz-Plush Claw Machine'
                : currentTab === 'bowling'
                ? 'Neon Bowling Lane'
                : currentTab === 'whack'
                ? 'Faz-Target Blitz'
                : 'Animatronic Trophy Gallery'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-emerald-300 tabular-nums">${Math.round(cash)}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Direct Mini-Game Switcher Strip */}
        <div className="flex flex-wrap gap-1 border-b border-stone-800 bg-black/55 px-3 py-1.5 text-[10px] font-bold uppercase">
          {(
            [
              { id: 'fishing', label: 'Fishing' },
              { id: 'claw', label: 'Claw' },
              { id: 'bowling', label: 'Bowling' },
              { id: 'whack', label: 'Targets' },
              { id: 'gallery', label: 'Trophies' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCurrentTab(t.id)}
              className={`cursor-pointer border px-2 py-1 transition-colors ${
                currentTab === t.id
                  ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                  : 'border-stone-800 bg-black/40 text-stone-400 hover:text-stone-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {currentTab === 'fishing' && (
            <div className="space-y-4">
              <div
                className={`flex h-28 flex-col items-center justify-center border p-3 text-center transition-colors ${
                  fishPhase === 'bite'
                    ? 'border-amber-300 bg-amber-900/40 text-amber-100'
                    : fishPhase === 'waiting'
                    ? 'border-sky-400/60 bg-sky-950/35 text-sky-100'
                    : 'border-stone-700 bg-black/50 text-stone-200'
                }`}
              >
                <div className="font-display text-xl font-bold uppercase">
                  {fishPhase === 'bite' ? '!! FISH ON !!' : fishPhase === 'waiting' ? 'Bobber Floating...' : 'Ready to Cast'}
                </div>
                <p className="mt-1 text-xs">{fishMsg}</p>
                {lastCatch && (
                  <span
                    className="mt-2 border border-white/25 px-2 py-0.5 text-[10px] font-bold uppercase"
                    style={{ color: lastCatch.color }}
                  >
                    {lastCatch.name} · +${lastCatch.value}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCast}
                  disabled={fishPhase === 'waiting'}
                  className="min-h-[44px] cursor-pointer border border-sky-400 bg-sky-600/30 font-display text-sm font-bold text-sky-100 uppercase hover:bg-sky-500/45 disabled:opacity-50"
                >
                  Cast Line
                </button>
                <button
                  type="button"
                  onClick={handleReel}
                  disabled={fishPhase === 'idle'}
                  className={`min-h-[44px] cursor-pointer border font-display text-sm font-bold uppercase disabled:opacity-40 ${
                    fishPhase === 'bite'
                      ? 'border-amber-300 bg-amber-500/45 text-white'
                      : 'border-stone-600 bg-stone-900 text-stone-300'
                  }`}
                >
                  Reel In!
                </button>
              </div>
              <div>
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                  Catch Log ({pack.caughtFish.length}/{FISH_CATALOG.length}) · Total {pack.totalFishCaught}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FISH_CATALOG.map((f) => {
                    const got = pack.caughtFish.includes(f.id);
                    return (
                      <div
                        key={f.id}
                        className={`border px-2 py-1.5 text-[11px] ${
                          got ? 'border-sky-500/45 bg-sky-950/20 text-white' : 'border-stone-800 bg-black/45 text-stone-500'
                        }`}
                      >
                        <div className="font-bold">{got ? f.name : '???'}</div>
                        <div className="text-[9px]">{f.rarity} · ${f.value}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {currentTab === 'claw' && (
            <div className="space-y-4">
              <div className="relative h-36 overflow-hidden border border-fuchsia-400/50 bg-gradient-to-b from-[#1a0b2e] to-[#0a0c12]">
                <div
                  className="absolute top-0 flex flex-col items-center transition-all duration-150"
                  style={{ left: `${clawX}%`, transform: 'translateX(-50%)' }}
                >
                  <div className={`w-1 bg-stone-300 transition-all duration-500 ${clawDropping ? 'h-24' : 'h-7'}`} />
                  <div className="h-4 w-7 border-x-2 border-b-2 border-amber-300" />
                </div>
                <div className="absolute inset-x-3 bottom-2 flex items-end justify-around">
                  {PLUSHIE_CATALOG.map((pl) => (
                    <div
                      key={pl.id}
                      className="h-7 w-7 rounded-full border border-white/30 shadow-md"
                      style={{ backgroundColor: pl.color }}
                      title={pl.name}
                    />
                  ))}
                </div>
              </div>
              <p className="text-center text-xs font-bold text-fuchsia-200">{clawMsg}</p>
              {lastPlush && (
                <div className="text-center text-[11px] font-bold text-amber-300 uppercase">
                  New/Won: {lastPlush.name} ({lastPlush.rarity})
                </div>
              )}
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={clawX}
                  onChange={(e) => setClawX(Number(e.target.value))}
                  className="flex-1 accent-fuchsia-400"
                />
                <button
                  type="button"
                  disabled={clawDropping}
                  onClick={handleClawDrop}
                  className="min-h-[40px] cursor-pointer border border-fuchsia-300 bg-fuchsia-600/35 px-5 font-display text-sm font-bold text-fuchsia-100 uppercase hover:bg-fuchsia-500/50 disabled:opacity-50"
                >
                  Drop (${CLAW_PULL_PRICE})
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {PLUSHIE_CATALOG.map((p) => {
                  const own = pack.plushies.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`border p-2 text-center text-[10px] ${
                        own ? 'border-amber-400/55 bg-amber-950/20 text-amber-100' : 'border-stone-800 text-stone-500'
                      }`}
                    >
                      <div className="font-bold">{own ? p.name : 'Locked'}</div>
                      <div className="text-[9px]">{p.rarity}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {currentTab === 'bowling' && (
            <div className="space-y-4">
              <div className="relative flex h-28 flex-col items-center justify-center border border-emerald-400/50 bg-[#071316]">
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-5 w-3 rounded-t-full border transition-all ${
                        pinsDown.includes(i)
                          ? 'scale-75 rotate-45 border-stone-700 bg-stone-800 opacity-35'
                          : 'border-white bg-emerald-200 shadow-[0_0_8px_#34d399]'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-3 text-xs font-bold text-emerald-200">{bowlMsg}</p>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-3">
                  <span className="w-16 font-bold text-stone-300 uppercase">Aim</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={bowlAim}
                    onChange={(e) => setBowlAim(Number(e.target.value))}
                    className="flex-1 accent-emerald-400"
                  />
                  <span className="w-8 text-right tabular-nums">{bowlAim}</span>
                </label>
                <label className="flex items-center gap-3">
                  <span className="w-16 font-bold text-stone-300 uppercase">Power</span>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={bowlPower}
                    onChange={(e) => setBowlPower(Number(e.target.value))}
                    className="flex-1 accent-sky-400"
                  />
                  <span className="w-8 text-right tabular-nums">{bowlPower}</span>
                </label>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                  Best Score: {pack.bowlingHighScore}
                </span>
                <button
                  type="button"
                  disabled={bowlRolling}
                  onClick={handleRollBowl}
                  className="min-h-[42px] cursor-pointer border border-emerald-300 bg-emerald-600/35 px-6 font-display text-sm font-bold text-emerald-100 uppercase hover:bg-emerald-500/55 disabled:opacity-50"
                >
                  Roll Ball (${BOWLING_COST})
                </button>
              </div>
            </div>
          )}

          {currentTab === 'whack' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border border-stone-800 bg-black/50 px-3 py-2 text-xs tabular-nums">
                <span>Score: <strong className="text-amber-300">{blitzScore}</strong></span>
                <span>Combo: <strong className="text-sky-300">{blitzCombo}x</strong></span>
                <span>Best: <strong className="text-emerald-300">{blitzBest}</strong></span>
                <span className={blitzTimeLeft <= 5 && blitzActive ? 'font-bold text-red-400' : 'text-stone-300'}>
                  {blitzTimeLeft}s
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }).map((_, idx) => {
                  const hasTarget = blitzActive && blitzSlot === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!blitzActive}
                      onClick={() => {
                        if (!blitzActive) return;
                        if (blitzSlot !== idx) {
                          setBlitzCombo(0);
                          audioEngine.playClick(200, 0.05, 0.08);
                          return;
                        }
                        if (blitzTargetKind === 'trap') {
                          setBlitzScore((s) => Math.max(0, s - 10));
                          setBlitzCombo(0);
                          audioEngine.playClick(160, 0.12, 0.14);
                          setBlitzMsg('Ouch! Springtrap decoy (-10 pts)');
                        } else {
                          const pts = (blitzTargetKind === 'gold' ? 25 : 10) + Math.min(15, blitzCombo * 2);
                          setBlitzScore((s) => s + pts);
                          setBlitzCombo((c) => c + 1);
                          recordMillenniumStat('botsFlashed', 1);
                          audioEngine.playClick(blitzTargetKind === 'gold' ? 980 : 720, 0.08, 0.12);
                          setBlitzMsg(blitzTargetKind === 'gold' ? `Golden Freddy! +${pts}!` : `Target hit! +${pts}`);
                        }
                        setBlitzSlot(-1);
                      }}
                      className={`flex h-20 cursor-pointer flex-col items-center justify-center border text-[11px] font-bold uppercase transition-colors ${
                        hasTarget
                          ? blitzTargetKind === 'gold'
                            ? 'border-amber-300 bg-amber-500/35 text-amber-100'
                            : blitzTargetKind === 'trap'
                            ? 'border-red-400 bg-red-900/45 text-red-100'
                            : 'border-sky-300 bg-sky-600/35 text-white'
                          : 'border-stone-800 bg-[#070a10] text-stone-600'
                      }`}
                    >
                      {hasTarget ? (
                        <>
                          <span>
                            {blitzTargetKind === 'gold'
                              ? 'GOLD FREDDY'
                              : blitzTargetKind === 'trap'
                              ? 'TRAP!'
                              : 'BOT'}
                          </span>
                          <span className="text-[9px] font-normal">
                            {blitzTargetKind === 'gold' ? '+25' : blitzTargetKind === 'trap' ? 'DO NOT HIT' : '+10'}
                          </span>
                        </>
                      ) : (
                        <span>·</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-center text-xs text-stone-300">{blitzMsg}</p>

              <button
                type="button"
                disabled={blitzActive}
                onClick={() => {
                  setBlitzScore(0);
                  setBlitzCombo(0);
                  setBlitzTimeLeft(20);
                  setBlitzSlot(Math.floor(Math.random() * 9));
                  setBlitzTargetKind('bot');
                  setBlitzActive(true);
                  setBlitzMsg('GO! Tap targets before they vanish!');
                  audioEngine.playClick(640, 0.1, 0.12);
                }}
                className="min-h-[42px] w-full cursor-pointer border border-red-400/80 bg-red-950/40 font-display text-sm font-bold text-red-100 uppercase hover:bg-red-900/60 disabled:opacity-45"
              >
                {blitzActive ? 'Round In Progress...' : 'Start 20s Target Blitz'}
              </button>
            </div>
          )}

          {currentTab === 'gallery' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TROPHY_GALLERY.map((tr) => {
                const seen = pack.seenTrophies.includes(tr.id);
                return (
                  <div
                    key={tr.id}
                    className={`flex items-start gap-2.5 border p-2.5 ${
                      seen ? 'border-amber-400/50 bg-amber-950/15' : 'border-stone-800 bg-black/45 opacity-75'
                    }`}
                  >
                    <img
                      src={getTrophySprite(tr.id)}
                      alt={tr.name}
                      className="h-12 w-12 shrink-0 border border-stone-700 bg-black object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-amber-100">{tr.name}</span>
                        <button
                          type="button"
                          onClick={() => audioEngine.playClick(tr.toneHz, 0.25, 0.16)}
                          className="cursor-pointer text-sky-300 hover:text-white"
                          title="Play sound"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-[9px] font-bold text-stone-400 uppercase">{tr.role}</div>
                      <p className="mt-1 text-[10px] leading-snug text-stone-300">{tr.lore}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
