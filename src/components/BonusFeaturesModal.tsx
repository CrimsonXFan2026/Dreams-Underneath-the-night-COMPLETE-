import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Disc3,
  Fish,
  Flashlight,
  Gift,
  Landmark,
  Radar,
  Sparkles,
  Trophy,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  BonusPackState,
  FLASHLIGHT_COLORS,
  FlashlightMode,
  PAID_SPIN_COST,
  WHEEL_SLICES,
  getPlayerRank,
  hasFreeSpinToday,
  loadBonusPack,
  playWheelTick,
  resolveWheelPrize,
  setFlashlightConfig,
  subscribeBonusPack,
} from '../game/bonusPack';
import { LORE_TAPES, loadProgression } from '../game/progression';
import {
  FISH_CATALOG,
  PLUSHIE_CATALOG,
  TOWN_RINGS,
  TREASURE_CHESTS,
  TROPHY_GALLERY,
  UltimatePackState,
  loadUltimatePack,
  subscribeUltimatePack,
} from '../game/ultimatePack';

export type BonusTab = 'wheel' | 'profile' | 'flashlight';

interface BonusFeaturesModalProps {
  active: BonusTab | null;
  cash: number;
  onClose: () => void;
  onAwardCash: (amount: number, reason: string) => void;
  onSpendCash: (amount: number, label: string) => boolean;
  onNotify: (msg: string) => void;
}

const SLICE_DEG = 360 / WHEEL_SLICES.length;
const CONIC_BG = `conic-gradient(${WHEEL_SLICES.map(
  (s, i) => `${s.color} ${i * SLICE_DEG}deg ${(i + 1) * SLICE_DEG}deg`
).join(', ')})`;

export default function BonusFeaturesModal({
  active,
  cash,
  onClose,
  onAwardCash,
  onSpendCash,
  onNotify,
}: BonusFeaturesModalProps) {
  const [bonus, setBonus] = useState<BonusPackState>(() => loadBonusPack());
  const [pack, setPack] = useState<UltimatePackState>(() => loadUltimatePack());
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setBonus(loadBonusPack());
    setPack(loadUltimatePack());
    const u1 = subscribeBonusPack(setBonus);
    const u2 = subscribeUltimatePack(setPack);
    return () => {
      u1();
      u2();
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (active) {
      setLastResult(null);
      setPack(loadUltimatePack());
      setBonus(loadBonusPack());
    }
  }, [active]);

  if (!active) return null;

  const freeReady = hasFreeSpinToday(bonus);

  const handleSpin = () => {
    if (spinning) return;
    const useFree = freeReady;
    if (!useFree && !onSpendCash(PAID_SPIN_COST, 'Prize Wheel Spin')) {
      setLastResult(`Need $${PAID_SPIN_COST} to spin again!`);
      return;
    }

    setSpinning(true);
    setLastResult(null);
    playWheelTick(460);

    const winIndex = Math.floor(Math.random() * WHEEL_SLICES.length);
    const sliceCenter = winIndex * SLICE_DEG + SLICE_DEG / 2;
    // Align winning slice center under top pointer (0deg)
    const targetMod = (360 - sliceCenter) % 360;
    const nextRot = rotation + 360 * 5 + ((targetMod - (rotation % 360) + 360) % 360);
    setRotation(nextRot);

    spinTimerRef.current = window.setTimeout(() => {
      const prize = resolveWheelPrize(WHEEL_SLICES[winIndex], useFree);
      onAwardCash(prize.cashAward, 'Prize Wheel');
      setLastResult(prize.title);
      onNotify(`Wheel: ${prize.title}`);
      playWheelTick(WHEEL_SLICES[winIndex].id === 'jackpot' ? 880 : 660);
      setSpinning(false);
    }, 2850);
  };

  const prog = loadProgression();
  const xp =
    pack.collectedRings.length * 15 +
    pack.dugTreasures.length * 60 +
    pack.caughtFish.length * 40 +
    pack.plushies.length * 55 +
    pack.seenTrophies.length * 30 +
    pack.deliveriesDone * 25 +
    prog.collectedTapes.length * 80 +
    prog.unlockedBadges.length * 70 +
    bonus.totalSpins * 10;
  const rank = getPlayerRank(xp);
  const xpPct = Math.min(100, Math.round((xp / rank.nextXp) * 100));

  const formatBestRace = (ms: number | null) => {
    if (ms === null) return '—';
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bonus Phone App"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-80 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.9)] w-full max-w-md flex-col overflow-hidden rounded-xl border border-amber-400/65 bg-[#0a0c14] text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 bg-black/60 px-4 py-2.5">
          <div className="flex items-center gap-2">
            {active === 'wheel' && <Sparkles className="h-4 w-4 text-amber-300" />}
            {active === 'profile' && <UserCircle2 className="h-4 w-4 text-sky-300" />}
            {active === 'flashlight' && <Flashlight className="h-4 w-4 text-purple-300" />}
            <h2 className="font-display text-sm font-bold tracking-wider uppercase">
              {active === 'wheel'
                ? 'Mystery Prize Wheel'
                : active === 'profile'
                ? 'Player Profile & Rank'
                : 'Flashlight Beam Studio'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-emerald-300 tabular-nums">
              ${Math.round(cash)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close app"
              className="cursor-pointer text-stone-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {active === 'wheel' && (
            <div className="flex flex-col items-center gap-3">
              <div className="relative mt-1 flex items-center justify-center">
                {/* Top pointer */}
                <div className="absolute -top-2.5 z-10 h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-amber-300 drop-shadow" />
                <div
                  className="relative h-56 w-56 rounded-full border-4 border-amber-300/80 shadow-xl"
                  style={{
                    background: CONIC_BG,
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning ? 'transform 2.8s cubic-bezier(0.18, 0.89, 0.24, 1)' : 'none',
                  }}
                >
                  {WHEEL_SLICES.map((s, i) => {
                    const deg = i * SLICE_DEG + SLICE_DEG / 2;
                    return (
                      <div
                        key={s.id}
                        className="pointer-events-none absolute top-1/2 left-1/2 origin-left text-[10px] font-black text-white uppercase drop-shadow"
                        style={{
                          transform: `rotate(${deg - 90}deg) translate(34px, -50%)`,
                          width: '68px',
                        }}
                      >
                        {s.label}
                      </div>
                    );
                  })}
                  <div className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-200 bg-[#0b0d14] text-[10px] font-bold text-amber-200 uppercase">
                    Spin
                  </div>
                </div>
              </div>

              {lastResult && (
                <div className="w-full border border-emerald-400/60 bg-emerald-950/35 px-3 py-2 text-center text-sm font-bold text-emerald-200">
                  {lastResult}
                </div>
              )}

              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                className="min-h-[44px] w-full cursor-pointer border border-amber-300 bg-amber-500/30 font-display text-base font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/45 disabled:opacity-50"
              >
                {spinning
                  ? 'Spinning...'
                  : freeReady
                  ? 'Spin FREE (Daily Bonus!)'
                  : `Spin Again ($${PAID_SPIN_COST})`}
              </button>

              <div className="flex w-full items-center justify-between text-[11px] text-stone-400 tabular-nums">
                <span>Total Spins: {bonus.totalSpins}</span>
                <span>Jackpots Won: {bonus.jackpotsWon}</span>
              </div>
            </div>
          )}

          {active === 'profile' && (
            <div className="space-y-3">
              <div className="border border-sky-400/50 bg-gradient-to-br from-sky-950/45 to-[#0b0e18] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      Current Rank
                    </div>
                    <div
                      className="font-display text-xl font-bold uppercase"
                      style={{ color: rank.color }}
                    >
                      {rank.title}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-[10px] font-bold text-stone-400 uppercase">Total XP</div>
                    <div className="font-mono text-lg font-bold text-white">{xp}</div>
                  </div>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/70">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${xpPct}%`, backgroundColor: rank.color }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[9px] text-stone-400 tabular-nums">
                  <span>{xpPct}% to next rank</span>
                  <span>Goal: {rank.nextXp} XP</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Landmark className="h-4 w-4 shrink-0 text-emerald-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Bank Savings</div>
                    <div className="font-bold text-emerald-200">${pack.bankBalance}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Disc3 className="h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Town Rings</div>
                    <div className="font-bold text-amber-200">
                      {pack.collectedRings.length}/{TOWN_RINGS.length}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Radar className="h-4 w-4 shrink-0 text-cyan-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Buried Chests</div>
                    <div className="font-bold text-cyan-200">
                      {pack.dugTreasures.length}/{TREASURE_CHESTS.length}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Fish className="h-4 w-4 shrink-0 text-sky-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Fish Species</div>
                    <div className="font-bold text-sky-200">
                      {pack.caughtFish.length}/{FISH_CATALOG.length} ({pack.totalFishCaught} caught)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Gift className="h-4 w-4 shrink-0 text-pink-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Plushies</div>
                    <div className="font-bold text-pink-200">
                      {pack.plushies.length}/{PLUSHIE_CATALOG.length}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Trophy className="h-4 w-4 shrink-0 text-emerald-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Bowling Best</div>
                    <div className="font-bold text-emerald-200">{pack.bowlingHighScore} pts</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Award className="h-4 w-4 shrink-0 text-amber-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Trophies / Tapes</div>
                    <div className="font-bold text-amber-100">
                      {pack.seenTrophies.length}/{TROPHY_GALLERY.length} · {prog.collectedTapes.length}/{LORE_TAPES.length}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 border border-stone-800 bg-black/55 p-2.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-orange-300" />
                  <div>
                    <div className="text-[9px] text-stone-400 uppercase">Race / Deliveries</div>
                    <div className="font-bold text-orange-100">
                      {formatBestRace(pack.bestRaceMs)} · {pack.deliveriesDone} runs
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {active === 'flashlight' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                  Beam Color
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {FLASHLIGHT_COLORS.map((c) => {
                    const selected = bonus.flashlightColor === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setFlashlightConfig(
                            c.id,
                            bonus.flashlightMode === 'off' ? 'steady' : bonus.flashlightMode
                          );
                          onNotify(`Flashlight set to ${c.label}!`);
                        }}
                        className={`flex cursor-pointer items-center gap-2 border p-2.5 text-left text-xs font-bold transition-colors ${
                          selected
                            ? 'border-white bg-white/12 text-white'
                            : 'border-stone-700 bg-black/50 text-stone-300 hover:border-stone-500'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: c.hex, boxShadow: `0 0 10px ${c.hex}` }}
                        />
                        <span className="truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                  Beam Mode
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['off', 'steady', 'wide', 'strobe'] as FlashlightMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setFlashlightConfig(bonus.flashlightColor, m);
                        onNotify(`Flashlight beam: ${m.toUpperCase()}`);
                      }}
                      className={`min-h-[38px] cursor-pointer border text-[10px] font-bold uppercase ${
                        bonus.flashlightMode === m
                          ? 'border-purple-300 bg-purple-600/35 text-purple-100'
                          : 'border-stone-700 bg-black/55 text-stone-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-stone-400">
                Your custom flashlight beam stays active as you explore both Freedom Mode and Online servers!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
