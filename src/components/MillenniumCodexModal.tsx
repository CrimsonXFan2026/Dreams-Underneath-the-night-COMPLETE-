import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Search, Volume2, X } from 'lucide-react';
import { audioEngine } from '../game/audio';
import {
  MILLENNIUM_CATALOG,
  MILLENNIUM_CATEGORY_META,
  MillenniumCategory,
  MillenniumItem,
  MillenniumState,
  claimMillenniumReward,
  loadMillenniumState,
  recordMillenniumStat,
  saveMillenniumState,
  solveMillenniumTrivia,
  subscribeMillenniumState,
  unlockOrActivateItem,
} from '../game/millenniumCatalog';
import { HudWidgetLayout } from '../game/controlsConfig';

interface MillenniumCodexModalProps {
  cash: number;
  onSpendCash: (amount: number, label: string) => boolean;
  onAwardCash: (amount: number, reason: string) => void;
  onNotify: (msg: string) => void;
  onPlayEmoteQuip?: (text: string) => void;
  onSpawnDecor?: (kind: 'arcade' | 'sofa' | 'tv' | 'disco' | 'rug' | 'lamp' | 'bunkbed' | 'fridge') => void;
  customLayout?: HudWidgetLayout;
}

const DECOR_CYCLE: ('arcade' | 'sofa' | 'tv' | 'disco' | 'rug' | 'lamp' | 'bunkbed' | 'fridge')[] = [
  'arcade',
  'sofa',
  'lamp',
  'tv',
  'rug',
  'disco',
  'bunkbed',
  'fridge',
];

export default function MillenniumCodexModal({
  cash,
  onSpendCash,
  onAwardCash,
  onNotify,
  onPlayEmoteQuip,
  onSpawnDecor,
  customLayout,
}: MillenniumCodexModalProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<MillenniumCategory>('achievements');
  const [filterMode, setFilterMode] = useState<'all' | 'ready' | 'owned'>('all');
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [st, setSt] = useState<MillenniumState>(() => loadMillenniumState());

  useEffect(() => {
    setSt(loadMillenniumState());
    return subscribeMillenniumState(setSt);
  }, []);

  const readyClaimCount = useMemo(() => {
    let count = 0;
    for (const item of MILLENNIUM_CATALOG) {
      if (st.claimedIds.includes(item.id)) continue;
      if (item.statKey && item.statGoal && (st.stats[item.statKey] || 0) >= item.statGoal) {
        count++;
      }
    }
    return count;
  }, [st]);

  const unlockedTotal = st.claimedIds.length + st.ownedIds.length;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MILLENNIUM_CATALOG.filter((item) => {
      if (!q && item.category !== tab) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterMode === 'owned') {
        return st.claimedIds.includes(item.id) || st.ownedIds.includes(item.id);
      }
      if (filterMode === 'ready') {
        if (st.claimedIds.includes(item.id)) return false;
        return Boolean(
          item.statKey && item.statGoal && (st.stats[item.statKey] || 0) >= item.statGoal
        );
      }
      return true;
    });
  }, [filterMode, search, st.claimedIds, st.ownedIds, st.stats, tab]);

  const shownItems = filteredItems.slice(0, visibleLimit);

  const handleAction = (item: MillenniumItem) => {
    if (item.category === 'achievements' || item.category === 'challenges' || item.category === 'collectibles') {
      const reward = claimMillenniumReward(item.id);
      if (reward > 0) {
        audioEngine.playClick(660, 0.08, 0.14);
        onAwardCash(reward, item.name);
        onNotify(`Claimed +$${reward} from ${item.name}!`);
      } else {
        onNotify('Complete the objective goal first!');
      }
      return;
    }

    if (item.category === 'emotes') {
      const freq = 320 + (item.index % 15) * 48;
      audioEngine.playClick(freq, 0.12, 0.14);
      recordMillenniumStat('emotesPlayed', 1);
      onPlayEmoteQuip?.(item.name);
      onNotify(`Played ${item.name}`);
      return;
    }

    if (item.category === 'lore') {
      audioEngine.playCameraMotionBeep();
      onNotify(`${item.name} decrypted.`);
      return;
    }

    if (item.category === 'perks' || item.category === 'titles' || item.category === 'filters' || item.category === 'decor') {
      const owned = st.ownedIds.includes(item.id);
      const price = item.price ?? 15;
      if (!owned && !onSpendCash(price, item.name)) return;

      if (item.category === 'decor') {
        const kind = DECOR_CYCLE[item.index % DECOR_CYCLE.length];
        onSpawnDecor?.(kind);
        unlockOrActivateItem(item);
        onNotify(`Placed ${item.name} in 3D at your location!`);
        return;
      }

      unlockOrActivateItem(item);
      audioEngine.playClick(540, 0.08, 0.11);
      onNotify(
        item.category === 'titles'
          ? `Equipped Title: ${item.name}`
          : item.category === 'filters'
          ? `Equipped Lens Filter: ${item.name}`
          : `Activated ${item.name}!`
      );
    }
  };

  const handleResetVisuals = () => {
    saveMillenniumState({
      ...st,
      equippedTitle: null,
      equippedLensColor: null,
      equippedTrailColor: null,
    });
    onNotify('Cleared equipped lens & title.');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerDown={(e) => e.stopPropagation()}
        className={
          customLayout?.customized
            ? 'fixed z-40 flex min-h-[34px] cursor-pointer touch-manipulation select-none items-center gap-1.5 border border-cyan-400/70 bg-slate-950/95 px-2.5 py-1 text-[11px] font-bold tracking-wide text-cyan-100 hover:bg-cyan-950/80 tabular-nums'
            : 'fixed bottom-[7.4rem] left-3 z-40 flex min-h-[34px] cursor-pointer touch-manipulation select-none items-center gap-1.5 border border-cyan-400/70 bg-slate-950/95 px-2.5 py-1 text-[11px] font-bold tracking-wide text-cyan-100 hover:bg-cyan-950/80 sm:left-4 tabular-nums'
        }
        style={
          customLayout?.customized
            ? {
                left: `${customLayout.xPct}%`,
                top: `${customLayout.yPct}%`,
                transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
              }
            : customLayout && customLayout.scale !== 1
            ? {
                transform: `scale(${customLayout.scale})`,
                transformOrigin: 'bottom left',
              }
            : undefined
        }
      >
        <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
        <span className="whitespace-nowrap">1,000+ Codex</span>
        {readyClaimCount > 0 && (
          <span className="text-amber-300 font-extrabold">· {readyClaimCount} Ready</span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="1000+ Additions Codex and Arsenal"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/85 p-3 sm:p-4"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-4xl flex-col overflow-hidden border border-slate-700 bg-[#0b0f17] text-slate-100 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-3">
              <div>
                <h2 className="font-display text-base font-bold tracking-wide text-white sm:text-lg">
                  Millennium 1,000+ Codex &amp; Arsenal
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                  <span>1,000 Catalog Entries</span>
                  <span aria-hidden="true">·</span>
                  <span>619+ 3D World Objects</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-300">{unlockedTotal}/1,000 Unlocked</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">
                    Tokens {st.collectedTokenIds.length}/50 · Crates {st.openedCrateIds.length}/35
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold text-emerald-300 tabular-nums">
                  ${Math.round(cash)}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close codex"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Live Stat Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/80 px-4 py-2 text-[11px] text-slate-300 tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span>Hide Count: <strong className="text-white">{st.stats.lockersHidden}</strong></span>
                <span>· Breath: <strong className="text-white">{Math.round(st.stats.breathSeconds)}s</strong></span>
                <span>· Flashed: <strong className="text-white">{st.stats.botsFlashed}</strong></span>
                <span>· Trivia: <strong className="text-white">{st.stats.triviaAnswered}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                {(st.equippedTitle || st.equippedLensColor) && (
                  <button
                    type="button"
                    onClick={handleResetVisuals}
                    className="cursor-pointer border border-slate-700 px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:text-white whitespace-nowrap"
                  >
                    Clear Title/Lens
                  </button>
                )}
              </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-4 py-2.5">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleLimit(40);
                  }}
                  placeholder="Search all 1,000 items..."
                  className="w-full border border-slate-700 bg-slate-950 py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1 bg-slate-950 p-1 border border-slate-800">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'ready', label: `Ready (${readyClaimCount})` },
                    { id: 'owned', label: 'Unlocked' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFilterMode(f.id);
                      setVisibleLimit(40);
                    }}
                    className={`cursor-pointer px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${
                      filterMode === f.id
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex overflow-x-auto border-b border-slate-800 bg-slate-950/90">
              {MILLENNIUM_CATEGORY_META.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setTab(cat.id);
                    setSearch('');
                    setVisibleLimit(40);
                  }}
                  className={`min-h-[40px] shrink-0 cursor-pointer border-b-2 px-3 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    tab === cat.id && !search
                      ? 'border-cyan-400 bg-cyan-500/10 text-cyan-200'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.label} ({cat.count})
                </button>
              ))}
            </div>

            {/* Items Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {shownItems.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No matching entries in this view. Try another filter or category.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {shownItems.map((item) => {
                    const isClaimed = st.claimedIds.includes(item.id);
                    const isOwned = st.ownedIds.includes(item.id);
                    const curStat = item.statKey ? st.stats[item.statKey] || 0 : 0;
                    const goal = item.statGoal || 1;
                    const ready = Boolean(item.statKey && item.statGoal && !isClaimed && curStat >= goal);
                    const isEquipped =
                      (item.category === 'titles' && st.equippedTitle === item.name) ||
                      (item.category === 'filters' && isOwned && st.equippedLensColor === item.colorHex);

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between gap-2.5 border p-3 ${
                          isEquipped || ready
                            ? 'border-cyan-400/70 bg-cyan-950/20'
                            : isClaimed || isOwned
                            ? 'border-emerald-500/40 bg-emerald-950/10'
                            : 'border-slate-800 bg-slate-950/75'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {item.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                              #{String(item.index).padStart(4, '0')} · {item.category}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                            {item.description}
                          </p>
                          {item.statKey && item.statGoal && !isClaimed && (
                            <div className="mt-2">
                              <div className="h-1.5 w-full overflow-hidden bg-slate-800">
                                <div
                                  className="h-full bg-cyan-400"
                                  style={{
                                    width: `${Math.min(100, (curStat / goal) * 100)}%`,
                                  }}
                                />
                              </div>
                              <div className="mt-1 text-[10px] text-slate-400 tabular-nums">
                                Progress: {Math.min(goal, Math.round(curStat))}/{goal} · Reward ${item.rewardCash ?? 15}
                              </div>
                            </div>
                          )}
                        </div>

                        {item.category === 'trivia' ? (
                          isClaimed ? (
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                              <Check className="h-3.5 w-3.5" />
                              <span>Solved (+${item.rewardCash ?? 15} Earned)</span>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              {(item.choices || []).map((ch, cIdx) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => {
                                    const res = solveMillenniumTrivia(item.id, cIdx);
                                    if (res.correct) {
                                      audioEngine.playClick(760, 0.08, 0.14);
                                      onAwardCash(res.reward, `Trivia #${item.index}`);
                                      onNotify(`Correct! +$${res.reward} Cash`);
                                    } else {
                                      audioEngine.playClick(180, 0.1, 0.12);
                                      onNotify('Incorrect answer — try again!');
                                    }
                                  }}
                                  className="min-h-[36px] cursor-pointer border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-200 hover:border-cyan-400 hover:text-white"
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                          )
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            {item.colorHex && (
                              <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                <span
                                  className="inline-block h-3 w-3 border border-white/30"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                                <span>{item.colorHex}</span>
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAction(item)}
                              disabled={
                                (isClaimed &&
                                  (item.category === 'achievements' ||
                                    item.category === 'challenges' ||
                                    item.category === 'collectibles')) ||
                                (Boolean(item.statKey) && !ready && !isClaimed)
                              }
                              className={`ml-auto flex min-h-[36px] cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                                isClaimed
                                  ? 'cursor-default border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                                  : ready
                                  ? 'border-amber-300 bg-amber-600/35 text-amber-100 hover:bg-amber-600/55'
                                  : item.statKey
                                  ? 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                                  : isEquipped
                                  ? 'border-cyan-300 bg-cyan-600/35 text-cyan-100'
                                  : 'border-slate-600 bg-slate-900 text-slate-100 hover:border-cyan-400'
                              }`}
                            >
                              {item.category === 'lore' && <Volume2 className="h-3.5 w-3.5" />}
                              <span>
                                {isClaimed
                                  ? 'Completed'
                                  : item.statKey
                                  ? ready
                                    ? `Claim $${item.rewardCash ?? 15}`
                                    : 'In Progress'
                                  : item.category === 'collectibles'
                                  ? 'Find in 3D Town'
                                  : item.category === 'emotes'
                                  ? 'Play FX'
                                  : item.category === 'lore'
                                  ? 'Play Signal'
                                  : item.category === 'decor'
                                  ? isOwned
                                    ? 'Place Again'
                                    : `Place $${item.price ?? 15}`
                                  : item.category === 'perks'
                                  ? isOwned
                                    ? 'Activate Buff'
                                    : `Buy & Buff $${item.price ?? 15}`
                                  : isEquipped
                                  ? 'Equipped'
                                  : isOwned
                                  ? 'Equip'
                                  : `Buy $${item.price ?? 15}`}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {visibleLimit < filteredItems.length && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((v) => v + 60)}
                    className="min-h-[40px] cursor-pointer border border-cyan-400/70 bg-slate-900 px-5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-950"
                  >
                    Load More ({filteredItems.length - visibleLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
