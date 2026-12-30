import { useEffect, useState } from 'react';
import { HudWidgetLayout } from '../game/controlsConfig';
import {
  Award,
  Camera,
  Compass,
  Crosshair,
  Disc3,
  Fish,
  Flag,
  Flashlight,
  Gift,
  Landmark,
  MapPin,
  Music,
  Pizza,
  Radar,
  Smartphone,
  Sparkles,
  Trophy,
  UserCircle2,
  Video,
  Wind,
  X,
} from 'lucide-react';
import {
  BonusPackState,
  FLASHLIGHT_COLORS,
  hasFreeSpinToday,
  loadBonusPack,
  subscribeBonusPack,
} from '../game/bonusPack';
import BonusFeaturesModal, { BonusTab } from './BonusFeaturesModal';
import {
  DETECTOR_PRICE,
  FAST_TRAVEL_SPOTS,
  HOVERBOARD_PRICE,
  SECURITY_CAMS,
  TOWN_RINGS,
  TREASURE_CHESTS,
  UltimatePackState,
  depositToBank,
  loadUltimatePack,
  subscribeUltimatePack,
  togglePartyMode,
  unlockOrToggleDetector,
  unlockOrToggleHoverboard,
  withdrawFromBank,
} from '../game/ultimatePack';
import { MiniGameTab } from './MiniGamesModal';

export type PhoneScreen = 'home' | 'travel' | 'bank' | 'cams';

interface PhoneHudModalProps {
  cash: number;
  deliveryActive: boolean;
  raceActive: boolean;
  onFastTravel: (x: number, z: number, yaw: number, label: string) => void;
  onStartDelivery: () => void;
  onStartRace: () => void;
  onOpenMiniGame: (game: MiniGameTab) => void;
  onOpenPhotoMode: () => void;
  onSpendCash: (amount: number, label: string) => boolean;
  onAwardCash: (amount: number, reason: string) => void;
  onNotify: (msg: string) => void;
  customLayout?: HudWidgetLayout;
}

export default function PhoneHudModal({
  cash,
  deliveryActive,
  raceActive,
  onFastTravel,
  onStartDelivery,
  onStartRace,
  onOpenMiniGame,
  onOpenPhotoMode,
  onSpendCash,
  onAwardCash,
  onNotify,
  customLayout,
}: PhoneHudModalProps) {
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<PhoneScreen>('home');
  const [pack, setPack] = useState<UltimatePackState>(() => loadUltimatePack());
  const [bonus, setBonus] = useState<BonusPackState>(() => loadBonusPack());
  const [bonusTab, setBonusTab] = useState<BonusTab | null>(null);
  const [strobeOn, setStrobeOn] = useState(true);
  const [camIdx, setCamIdx] = useState(0);
  const [bankAmt, setBankAmt] = useState('50');

  useEffect(() => {
    setPack(loadUltimatePack());
    setBonus(loadBonusPack());
    const u1 = subscribeUltimatePack(setPack);
    const u2 = subscribeBonusPack(setBonus);
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    if (bonus.flashlightMode !== 'strobe') {
      setStrobeOn(true);
      return;
    }
    const id = window.setInterval(() => setStrobeOn((v) => !v), 120);
    return () => window.clearInterval(id);
  }, [bonus.flashlightMode]);

  const activeCam = SECURITY_CAMS[camIdx] || SECURITY_CAMS[0];
  const beamColor =
    FLASHLIGHT_COLORS.find((c) => c.id === bonus.flashlightColor) || FLASHLIGHT_COLORS[0];
  const freeSpinReady = hasFreeSpinToday(bonus);

  return (
    <>
      {bonus.flashlightMode !== 'off' && strobeOn && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 mix-blend-screen transition-opacity duration-75"
          style={{
            background:
              bonus.flashlightMode === 'wide'
                ? `radial-gradient(circle at 50% 48%, ${beamColor.glow} 0%, rgba(0,0,0,0) 68%)`
                : `radial-gradient(circle at 50% 48%, ${beamColor.glow} 0%, rgba(0,0,0,0) 42%)`,
          }}
        />
      )}
      <button
        type="button"
        onClick={() => {
          setScreen('home');
          setOpen(true);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        title="Quick-Travel Phone & Apps"
        className={
          customLayout?.customized
            ? 'fixed z-40 flex min-h-[34px] cursor-pointer items-center gap-1 border border-sky-400/75 bg-black/88 px-2.5 text-[10px] font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-950/70'
            : 'fixed right-3 z-40 flex min-h-[34px] cursor-pointer items-center gap-1 border border-sky-400/75 bg-black/88 px-2.5 text-[10px] font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-950/70 sm:right-4'
        }
        style={
          customLayout?.customized
            ? {
                left: `${customLayout.xPct}%`,
                top: `${customLayout.yPct}%`,
                transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
              }
            : {
                top: 'max(3.6rem, calc(env(safe-area-inset-top) + 3.1rem))',
                ...(customLayout && customLayout.scale !== 1
                  ? {
                      transform: `scale(${customLayout.scale})`,
                      transformOrigin: 'top right',
                    }
                  : {}),
              }
        }
      >
        <Smartphone className="h-3.5 w-3.5 text-sky-300" />
        <span className="hidden sm:inline">Phone</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="In-Game Phone"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-75 flex items-center justify-center bg-black/86 p-3"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.9)] w-full max-w-sm flex-col overflow-hidden rounded-2xl border-2 border-sky-400/70 bg-[#080c14] text-stone-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 bg-black/60 px-4 py-2.5">
              <div className="flex items-center gap-2">
                {screen !== 'home' && (
                  <button
                    type="button"
                    onClick={() => setScreen('home')}
                    className="cursor-pointer text-[10px] font-bold text-sky-300 uppercase hover:text-white"
                  >
                    &lt; Back
                  </button>
                )}
                <span className="font-display text-sm font-bold tracking-wider uppercase">
                  {screen === 'home'
                    ? 'Faz-Phone'
                    : screen === 'travel'
                    ? 'Fast Travel'
                    : screen === 'bank'
                    ? 'Midnight ATM'
                    : 'Security Cams'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                  ${Math.round(cash)}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close phone"
                  className="cursor-pointer text-stone-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {screen === 'home' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 border border-stone-800 bg-black/45 p-2 text-[10px] font-bold uppercase tabular-nums">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Disc3 className="h-3 w-3" /> Rings {pack.collectedRings.length}/{TOWN_RINGS.length}
                    </span>
                    <span className="flex items-center gap-1 text-cyan-300">
                      <Radar className="h-3 w-3" /> Chests {pack.dugTreasures.length}/{TREASURE_CHESTS.length}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-300">
                      <Landmark className="h-3 w-3" /> Bank ${pack.bankBalance}
                    </span>
                    <span className="flex items-center gap-1 text-sky-300">
                      <Fish className="h-3 w-3" /> Fish {pack.caughtFish.length}/7
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[10px] font-bold uppercase">
                    <button
                      type="button"
                      onClick={() => setScreen('travel')}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-sky-400/55 bg-sky-950/35 hover:bg-sky-900/55"
                    >
                      <MapPin className="h-4 w-4 text-sky-300" />
                      <span>Travel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('bank')}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-emerald-400/55 bg-emerald-950/35 hover:bg-emerald-900/55"
                    >
                      <Landmark className="h-4 w-4 text-emerald-300" />
                      <span>Bank ATM</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('cams')}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-amber-400/55 bg-amber-950/35 hover:bg-amber-900/55"
                    >
                      <Video className="h-4 w-4 text-amber-300" />
                      <span>Cams</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenPhotoMode();
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-fuchsia-400/55 bg-fuchsia-950/35 hover:bg-fuchsia-900/55"
                    >
                      <Camera className="h-4 w-4 text-fuchsia-300" />
                      <span>Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onStartDelivery();
                        setOpen(false);
                      }}
                      className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border ${
                        deliveryActive
                          ? 'border-orange-300 bg-orange-600/40'
                          : 'border-orange-400/55 bg-orange-950/35 hover:bg-orange-900/55'
                      }`}
                    >
                      <Pizza className="h-4 w-4 text-orange-300" />
                      <span>Delivery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onStartRace();
                        setOpen(false);
                      }}
                      className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border ${
                        raceActive
                          ? 'border-cyan-300 bg-cyan-600/40'
                          : 'border-cyan-400/55 bg-cyan-950/35 hover:bg-cyan-900/55'
                      }`}
                    >
                      <Flag className="h-4 w-4 text-cyan-300" />
                      <span>Race</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenMiniGame('fishing');
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-stone-600 bg-black/55 hover:border-sky-300"
                    >
                      <Fish className="h-4 w-4 text-sky-300" />
                      <span>Fishing</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenMiniGame('claw');
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-stone-600 bg-black/55 hover:border-fuchsia-300"
                    >
                      <Gift className="h-4 w-4 text-fuchsia-300" />
                      <span>Claw</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenMiniGame('bowling');
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-stone-600 bg-black/55 hover:border-emerald-300"
                    >
                      <Trophy className="h-4 w-4 text-emerald-300" />
                      <span>Bowling</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenMiniGame('whack');
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-stone-600 bg-black/55 hover:border-red-300"
                    >
                      <Crosshair className="h-4 w-4 text-red-300" />
                      <span>Targets</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setBonusTab('wheel');
                      }}
                      className={`relative flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border ${
                        freeSpinReady
                          ? 'border-amber-300 bg-amber-600/30 text-amber-100'
                          : 'border-amber-400/55 bg-amber-950/35 hover:bg-amber-900/55'
                      }`}
                    >
                      <Sparkles className="h-4 w-4 text-amber-300" />
                      <span>{freeSpinReady ? 'Free Spin' : 'Wheel'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setBonusTab('profile');
                      }}
                      className="flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-sky-400/55 bg-sky-950/35 hover:bg-sky-900/55"
                    >
                      <UserCircle2 className="h-4 w-4 text-sky-300" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setBonusTab('flashlight');
                      }}
                      className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border ${
                        bonus.flashlightMode !== 'off'
                          ? 'border-purple-300 bg-purple-600/35 text-purple-100'
                          : 'border-purple-400/55 bg-purple-950/35 hover:bg-purple-900/55'
                      }`}
                    >
                      <Flashlight className="h-4 w-4 text-purple-300" />
                      <span>Beam</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold uppercase">
                    <button
                      type="button"
                      onClick={() => {
                        if (!pack.hoverboardOwned) {
                          if (!onSpendCash(HOVERBOARD_PRICE, 'Hoverboard')) return;
                          unlockOrToggleHoverboard();
                          onNotify('Hoverboard unlocked! Ride fast on sidewalks!');
                        } else {
                          const next = unlockOrToggleHoverboard();
                          onNotify(next.hoverboardOn ? 'Hoverboard ON!' : 'Hoverboard stowed.');
                        }
                      }}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 border px-2 ${
                        pack.hoverboardOn
                          ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                          : 'border-stone-700 bg-black/55 text-stone-200'
                      }`}
                    >
                      <Wind className="h-3.5 w-3.5" />
                      <span>
                        {!pack.hoverboardOwned ? `Board $${HOVERBOARD_PRICE}` : pack.hoverboardOn ? 'Board ON' : 'Board OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!pack.detectorOwned) {
                          if (!onSpendCash(DETECTOR_PRICE, 'Metal Detector')) return;
                          unlockOrToggleDetector();
                          onNotify('Metal Detector ON! Listen for beeps near chests!');
                        } else {
                          const next = unlockOrToggleDetector();
                          onNotify(next.detectorOn ? 'Metal Detector ON!' : 'Metal Detector OFF.');
                        }
                      }}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 border px-2 ${
                        pack.detectorOn
                          ? 'border-cyan-300 bg-cyan-600/35 text-cyan-100'
                          : 'border-stone-700 bg-black/55 text-stone-200'
                      }`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>
                        {!pack.detectorOwned ? `Radar $${DETECTOR_PRICE}` : pack.detectorOn ? 'Radar ON' : 'Radar OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = togglePartyMode();
                        onNotify(next.partyModeOn ? 'DJ Booth Disco ON at House & Hotel!' : 'DJ Party lights off.');
                      }}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 border px-2 ${
                        pack.partyModeOn
                          ? 'border-fuchsia-300 bg-fuchsia-600/35 text-fuchsia-100'
                          : 'border-stone-700 bg-black/55 text-stone-200'
                      }`}
                    >
                      <Music className="h-3.5 w-3.5" />
                      <span>{pack.partyModeOn ? 'DJ Party ON' : 'DJ Party'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenMiniGame('gallery');
                      }}
                      className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1 border border-amber-400/55 bg-amber-950/30 px-2 text-amber-100"
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>Trophies</span>
                    </button>
                  </div>
                </div>
              )}

              {screen === 'travel' && (
                <div className="grid grid-cols-2 gap-2">
                  {FAST_TRAVEL_SPOTS.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        onFastTravel(sp.x, sp.z, sp.yaw, sp.label);
                        setOpen(false);
                      }}
                      className="cursor-pointer border border-stone-700 bg-black/55 p-2.5 text-left hover:border-sky-300"
                    >
                      <div className="text-xs font-bold" style={{ color: sp.color }}>
                        {sp.short}
                      </div>
                      <div className="text-[10px] text-stone-300">{sp.label}</div>
                    </button>
                  ))}
                </div>
              )}

              {screen === 'bank' && (
                <div className="space-y-3">
                  <div className="border border-emerald-400/55 bg-emerald-950/25 p-3 text-center">
                    <div className="text-[10px] font-bold text-emerald-300 uppercase">Savings Balance</div>
                    <div className="mt-1 font-mono text-3xl font-bold text-white tabular-nums">
                      ${pack.bankBalance}
                    </div>
                    <div className="mt-1 text-[10px] text-stone-300">
                      Earns +2% bonus interest automatically every 30s!
                    </div>
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={bankAmt}
                    onChange={(e) => setBankAmt(e.target.value)}
                    className="w-full border border-stone-600 bg-black px-3 py-2 font-mono text-sm text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const n = Math.max(1, Math.round(Number(bankAmt) || 0));
                        if (!onSpendCash(n, 'ATM Deposit')) return;
                        depositToBank(n);
                        onNotify(`Deposited $${n} into savings!`);
                      }}
                      className="min-h-[40px] cursor-pointer border border-emerald-300 bg-emerald-600/35 text-xs font-bold text-emerald-100 uppercase"
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const n = Math.max(1, Math.round(Number(bankAmt) || 0));
                        const got = withdrawFromBank(n);
                        if (got > 0) onAwardCash(got, 'ATM Withdraw');
                        else onNotify('Savings balance is empty.');
                      }}
                      className="min-h-[40px] cursor-pointer border border-sky-300 bg-sky-600/35 text-xs font-bold text-sky-100 uppercase"
                    >
                      Withdraw
                    </button>
                  </div>
                </div>
              )}

              {screen === 'cams' && (
                <div className="space-y-3">
                  <div className="relative flex h-36 flex-col justify-between overflow-hidden border border-emerald-400/60 bg-gradient-to-br from-[#071510] via-[#040908] to-[#0d1c16] p-3">
                    <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300">
                      <span>● REC · {activeCam.id}</span>
                      <span>{new Date().toLocaleTimeString()}</span>
                    </div>
                    <div className="text-center">
                      <div className="font-display text-lg font-bold tracking-wider text-emerald-100 uppercase">
                        {activeCam.label}
                      </div>
                      <div className="text-[10px] text-emerald-300/80">{activeCam.note}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravel(activeCam.x, activeCam.z, 0, activeCam.label);
                        setOpen(false);
                      }}
                      className="self-end border border-emerald-400/60 bg-emerald-950/70 px-2 py-0.5 text-[9px] font-bold text-emerald-100 uppercase cursor-pointer"
                    >
                      Warp Here
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SECURITY_CAMS.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCamIdx(idx)}
                        className={`cursor-pointer border p-2 text-[10px] font-bold uppercase ${
                          camIdx === idx
                            ? 'border-emerald-300 bg-emerald-600/35 text-emerald-100'
                            : 'border-stone-700 bg-black/55 text-stone-300'
                        }`}
                      >
                        {c.id}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <BonusFeaturesModal
        active={bonusTab}
        cash={cash}
        onClose={() => setBonusTab(null)}
        onAwardCash={onAwardCash}
        onSpendCash={onSpendCash}
        onNotify={onNotify}
      />
    </>
  );
}
