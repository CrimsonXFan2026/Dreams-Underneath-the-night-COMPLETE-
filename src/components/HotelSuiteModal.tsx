import React, { useState } from 'react';
import { Crown, KeyRound, Lock, Music, ShieldCheck, Sparkles, Tv, Unlock, Users, Wallet, X } from 'lucide-react';
import { OnlineHotelRoomClaim, OnlinePlayerState, SuiteNeonTheme } from '../game/onlineSync';

interface HotelSuiteModalProps {
  claim: OnlineHotelRoomClaim;
  players: OnlinePlayerState[];
  myCash: number;
  onClose: () => void;
  onUpdateSettings: (updates: {
    locked?: boolean;
    openParty?: boolean;
    guestUids?: string[];
    suiteNeon?: SuiteNeonTheme;
  }) => void;
  onBuyUpgrade: (upgrade: 'jukebox' | 'arcade' | 'luxury_bed', cost: number) => void;
  onStashChange: (deltaCash: number) => void;
}

const NEON_THEMES: { id: SuiteNeonTheme; label: string; dot: string }[] = [
  { id: 'amber', label: 'Amber', dot: '#fbbf24' },
  { id: 'cyan', label: 'Cyan', dot: '#38bdf8' },
  { id: 'pink', label: 'Neon Pink', dot: '#e879f9' },
  { id: 'emerald', label: 'Emerald', dot: '#34d399' },
  { id: 'crimson', label: 'Crimson', dot: '#f87171' },
  { id: 'gold', label: 'Gold VIP', dot: '#fef08a' },
];

export const HotelSuiteModal: React.FC<HotelSuiteModalProps> = ({
  claim,
  players,
  myCash,
  onClose,
  onUpdateSettings,
  onBuyUpgrade,
  onStashChange,
}) => {
  const [stashStep, setStashStep] = useState(100);
  const otherPlayers = players.filter((p) => p.id !== claim.ownerUid);

  const toggleGuest = (uid: string) => {
    const has = claim.guestUids.includes(uid);
    const next = has
      ? claim.guestUids.filter((id) => id !== uid)
      : [...claim.guestUids, uid].slice(0, 15);
    onUpdateSettings({ guestUids: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#0b101b] p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 font-black tracking-wide text-lg">
              <Crown className="h-5 w-5" />
              <span>SUITE {claim.roomNum} CONTROL</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Manage Guest Keys, Party Access, 3D Upgrades & Cash Stash
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-1 text-xs font-bold text-emerald-300 tabular-nums">
              Cash: ${myCash}
            </span>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[68vh] overflow-y-auto pr-1">
          {/* Access & Guest Keys */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="text-xs font-black uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" /> Access & Guest Keys
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onUpdateSettings({ locked: !claim.locked, openParty: claim.locked ? claim.openParty : false })}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                  claim.locked && !claim.openParty
                    ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {claim.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                {claim.locked ? 'Locked (Private)' : 'Unlocked'}
              </button>

              <button
                onClick={() => onUpdateSettings({ openParty: !claim.openParty, locked: claim.openParty ? true : false })}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                  claim.openParty
                    ? 'border-emerald-500/45 bg-emerald-950/60 text-emerald-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                {claim.openParty ? 'Party Open: ON' : 'Open Party'}
              </button>
            </div>

            <div className="pt-1">
              <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                Server Players ({claim.guestUids.length}/15 Keys)
              </div>
              {otherPlayers.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs text-slate-500">
                  No other players currently in server.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {otherPlayers.map((p) => {
                    const hasKey = claim.guestUids.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => toggleGuest(p.id)}
                        className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          hasKey
                            ? 'border-sky-500/45 bg-sky-950/50 text-sky-200'
                            : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        <span className="text-[10px] font-black uppercase">
                          {hasKey ? 'KEY GRANTED' : '+ GIVE KEY'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Suite Cash Stash */}
            <div className="border-t border-slate-800 pt-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-amber-300 mb-2">
                <span className="flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5" /> Safe Cash Stash
                </span>
                <span className="tabular-nums">${claim.stashCash}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[50, 100, 250].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setStashStep(amt)}
                    className={`flex-1 rounded border py-1 text-[11px] font-bold tabular-nums ${
                      stashStep === amt
                        ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <button
                  disabled={myCash < stashStep}
                  onClick={() => onStashChange(stashStep)}
                  className="rounded-lg bg-emerald-600/80 hover:bg-emerald-500 disabled:opacity-40 py-1.5 text-xs font-bold text-white"
                >
                  Deposit ${stashStep}
                </button>
                <button
                  disabled={claim.stashCash <= 0}
                  onClick={() => onStashChange(-Math.min(claim.stashCash, stashStep))}
                  className="rounded-lg bg-amber-600/80 hover:bg-amber-500 disabled:opacity-40 py-1.5 text-xs font-bold text-white"
                >
                  Withdraw
                </button>
              </div>
            </div>
          </div>

          {/* 3D Suite Upgrades & Neon Theme */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> 3D Suite Furniture & Neon
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-400 mb-1.5">Ceiling Neon Strip Theme</div>
              <div className="grid grid-cols-3 gap-1.5">
                {NEON_THEMES.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => onUpdateSettings({ suiteNeon: n.id })}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-bold ${
                      claim.suiteNeon === n.id
                        ? 'border-white bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: n.dot }}
                    />
                    <span className="truncate">{n.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="flex items-center gap-2.5">
                  <Music className="h-4 w-4 text-fuchsia-400" />
                  <div>
                    <div className="text-xs font-bold text-white">3D Neon Jukebox</div>
                    <div className="text-[11px] text-slate-400">Play music inside suite</div>
                  </div>
                </div>
                {claim.hasJukebox ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> INSTALLED
                  </span>
                ) : (
                  <button
                    disabled={myCash < 180}
                    onClick={() => onBuyUpgrade('jukebox', 180)}
                    className="rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-40 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                  >
                    Buy $180
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="flex items-center gap-2.5">
                  <Tv className="h-4 w-4 text-sky-400" />
                  <div>
                    <div className="text-xs font-bold text-white">Arcade TV Console</div>
                    <div className="text-[11px] text-slate-400">Play Pizza Rush in suite</div>
                  </div>
                </div>
                {claim.hasArcadeTv ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> INSTALLED
                  </span>
                ) : (
                  <button
                    disabled={myCash < 260}
                    onClick={() => onBuyUpgrade('arcade', 260)}
                    className="rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                  >
                    Buy $260
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="flex items-center gap-2.5">
                  <Crown className="h-4 w-4 text-amber-400" />
                  <div>
                    <div className="text-xs font-bold text-white">Royal Gold Canopy Bed</div>
                    <div className="text-[11px] text-slate-400">VIP suite canopy frame</div>
                  </div>
                </div>
                {claim.hasLuxuryBed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> INSTALLED
                  </span>
                ) : (
                  <button
                    disabled={myCash < 220}
                    onClick={() => onBuyUpgrade('luxury_bed', 220)}
                    className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                  >
                    Buy $220
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
