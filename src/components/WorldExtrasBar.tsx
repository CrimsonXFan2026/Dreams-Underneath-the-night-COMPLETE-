import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Car,
  CloudRain,
  Disc3,
  Flame,
  Gift,
  Home,
  Lock,
  Music,
  PawPrint,
  Shirt,
  Sparkles,
  Sun,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  BUDDY_CATALOG,
  CAR_CATALOG,
  CAR_PAINTS,
  DAILY_QUEST_DEFS,
  MegaPackState,
  RadioStationId,
  STREAK_REWARDS,
  TOWN_EVENTS,
  TownEventId,
  UNDERGLOW_PRICE,
  WARDROBE_CATALOG,
  buyOrEquipWardrobe,
  buyOrSelectBuddy,
  buyOrSelectCar,
  claimDailyQuest,
  claimLoginStreak,
  incrementDailyQuest,
  isStreakClaimable,
  loadMegaPack,
  setCarPaint,
  setRadioPreferences,
  subscribeMegaPack,
  unequipWardrobeSlot,
  unlockOrToggleUnderglow,
} from '../game/megaPack';
import { radioEngine } from '../game/radioEngine';
import {
  BADGE_DEFS,
  DECOR_CATALOG,
  EmoteId,
  LORE_TAPES,
  ProgressionState,
  TimeCycleMode,
  WeatherMode,
  isSecretBackroomOpen,
  loadProgression,
  purchaseDecorItem,
  setTimeCycleMode,
  setWeatherMode,
  subscribeProgression,
  unlockBadge,
} from '../game/progression';
import { HudWidgetLayout } from '../game/controlsConfig';

export type ExtrasTab =
  | 'emotes'
  | 'cars'
  | 'buddies'
  | 'wardrobe'
  | 'quests'
  | 'radio'
  | 'weather'
  | 'lore'
  | 'decor';

interface WorldExtrasBarProps {
  cash: number;
  ownedHouse: boolean;
  ownedHotel: boolean;
  activeEmote: EmoteId;
  activeEvent?: TownEventId | null;
  onSelectEmote: (emote: EmoteId) => void;
  onSpendCash: (amount: number, label: string) => boolean;
  onAwardCash?: (amount: number, reason: string) => void;
  onTriggerEvent?: (eventId: TownEventId) => void;
  onNotify?: (msg: string) => void;
  positionClass?: string;
  customLayout?: HudWidgetLayout;
}

const EMOTES: { id: EmoteId; label: string; desc: string }[] = [
  { id: 'wave', label: 'Wave', desc: 'Friendly hello wave' },
  { id: 'dance', label: 'Dance', desc: 'Party boogie moves' },
  { id: 'sit', label: 'Sit', desc: 'Take a chill seat' },
  { id: 'sleep', label: 'Sleep Zzz', desc: '3D nap & snooze animation' },
  { id: 'guitar', label: 'Guitar', desc: 'Rock the stage' },
  { id: 'none', label: 'Stop', desc: 'Return to normal' },
];

const WEATHERS: { id: WeatherMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'storm', label: 'Storm' },
  { id: 'outage', label: 'Outage' },
];

const TIMES: { id: TimeCycleMode; label: string }[] = [
  { id: 'auto', label: 'Auto Cycle' },
  { id: 'day', label: 'Morning' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'midnight', label: 'Midnight' },
];

const RADIO_STATIONS: { id: RadioStationId; label: string; desc: string }[] = [
  { id: 'off', label: 'Radio Off', desc: 'Quiet nightshift ambience' },
  { id: 'arcade', label: 'Retro Arcade', desc: 'Upbeat 8-bit chiptune loop' },
  { id: 'lofi', label: 'Midnight Lo-Fi', desc: 'Chill diner night chords' },
  { id: 'spooky', label: 'Spooky Faz-Hall', desc: 'Eerie music box melody' },
  { id: 'synthwave', label: 'Highway Synth', desc: 'Fast driving neon pulse' },
];

const GLOW_COLORS = [
  { label: 'Cyan', hex: 0x38bdf8, css: '#38bdf8' },
  { label: 'Pink', hex: 0xec4899, css: '#ec4899' },
  { label: 'Gold', hex: 0xfbbf24, css: '#fbbf24' },
  { label: 'Lime', hex: 0x22c55e, css: '#22c55e' },
  { label: 'Purple', hex: 0xa855f7, css: '#a855f7' },
];

export default function WorldExtrasBar({
  cash,
  ownedHouse,
  ownedHotel,
  activeEmote,
  activeEvent = null,
  onSelectEmote,
  onSpendCash,
  onAwardCash,
  onTriggerEvent,
  onNotify,
  positionClass = 'fixed bottom-20 left-3 z-40 sm:left-4',
  customLayout,
}: WorldExtrasBarProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ExtrasTab>('cars');
  const [prog, setProg] = useState<ProgressionState>(() => loadProgression());
  const [mega, setMega] = useState<MegaPackState>(() => loadMegaPack());
  const [openTapeId, setOpenTapeId] = useState<string | null>(null);

  useEffect(() => {
    setProg(loadProgression());
    setMega(loadMegaPack());
    const u1 = subscribeProgression(setProg);
    const u2 = subscribeMegaPack(setMega);
    return () => {
      u1();
      u2();
    };
  }, []);

  const handleEmote = (id: EmoteId) => {
    onSelectEmote(id);
    if (id !== 'none') {
      incrementDailyQuest('use_emote', 1);
      if (unlockBadge('party_animal')) {
        onNotify?.('Badge unlocked: Showtime!');
      } else {
        onNotify?.(`Emote: ${id.toUpperCase()}`);
      }
    }
  };

  const handleBuyDecor = (id: string) => {
    const item = DECOR_CATALOG.find((d) => d.id === id);
    if (!item || prog.ownedDecor.includes(id)) return;
    if (item.property === 'house' && !ownedHouse) {
      onNotify?.('Buy Dream House Estate first to place house decor!');
      return;
    }
    if (item.property === 'hotel' && !ownedHotel) {
      onNotify?.('Buy Fazbear Grand Hotel first to place hotel decor!');
      return;
    }
    if (!onSpendCash(item.price, item.name)) return;
    purchaseDecorItem(item.id);
    onNotify?.(`Placed ${item.name} inside your ${item.property === 'hotel' ? 'Hotel' : 'House'}!`);
  };

  const handleSelectStation = (id: RadioStationId) => {
    setRadioPreferences(id, mega.radioVolume);
    radioEngine.setStation(id, mega.radioVolume);
    onNotify?.(id === 'off' ? 'Radio turned off.' : `Playing ${RADIO_STATIONS.find((s) => s.id === id)?.label}!`);
  };

  const secretOpen = isSecretBackroomOpen(prog);
  const streakReady = isStreakClaimable(mega);

  return (
    <>
      <div
        className={
          customLayout?.customized
            ? 'fixed z-40 flex items-center gap-1.5'
            : `${positionClass} flex items-center gap-1.5`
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
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            setOpen(true);
          }}
          className="relative flex min-h-[34px] cursor-pointer items-center gap-1 border border-fuchsia-400/65 bg-black/88 px-2.5 text-[10px] font-bold tracking-wider text-fuchsia-100 uppercase hover:bg-fuchsia-950/75"
        >
          <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
          <span className="hidden sm:inline">Extras</span>
          {streakReady && <span className="h-2 w-2 rounded-full bg-amber-300" />}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('radio');
            setOpen(true);
          }}
          title="Car Radio & Jukebox"
          className={`flex min-h-[34px] cursor-pointer items-center gap-1 border px-2 text-[10px] font-bold uppercase ${
            mega.radioStation !== 'off'
              ? 'border-sky-300 bg-sky-900/80 text-sky-100'
              : 'border-stone-500/70 bg-black/88 text-stone-300 hover:border-sky-400'
          }`}
        >
          <Music className="h-3.5 w-3.5" />
          {mega.radioStation !== 'off' && <span className="hidden sm:inline">ON</span>}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('lore');
            setOpen(true);
          }}
          title="Lore Tapes & Badges"
          className="flex min-h-[34px] cursor-pointer items-center gap-1 border border-amber-400/60 bg-black/88 px-2 text-[10px] font-bold text-amber-200 uppercase hover:bg-amber-950/65 tabular-nums"
        >
          <Award className="h-3.5 w-3.5" />
          <span>{prog.collectedTapes.length}/{LORE_TAPES.length}</span>
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="World Extras"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/86 p-3 sm:p-4"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-2xl flex-col overflow-hidden border border-stone-600 bg-[#0a0d14] text-stone-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-fuchsia-300" />
                <h2 className="font-display text-lg font-bold tracking-wider uppercase">
                  World Extras &amp; Shop
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-emerald-300 tabular-nums">
                  ${Math.round(cash)}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close extras"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex overflow-x-auto border-b border-stone-800 bg-black/55 text-[10px] font-bold uppercase sm:text-xs">
              {(
                [
                  { id: 'cars', label: 'Cars', icon: Car },
                  { id: 'buddies', label: 'Buddies', icon: PawPrint },
                  { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
                  { id: 'quests', label: 'Quests', icon: CalendarCheck },
                  { id: 'radio', label: 'Radio', icon: Music },
                  { id: 'emotes', label: 'Emotes', icon: Sparkles },
                  { id: 'weather', label: 'Weather', icon: CloudRain },
                  { id: 'lore', label: 'Lore', icon: BookOpen },
                  { id: 'decor', label: 'Decor', icon: Home },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-3 ${
                    tab === id
                      ? 'border-amber-300 bg-amber-500/15 text-amber-100'
                      : 'border-transparent text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {id === 'quests' && streakReady && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {/* CARS & CUSTOM RIDES */}
              {tab === 'cars' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {CAR_CATALOG.map((car) => {
                      const owned = mega.ownedCars.includes(car.id);
                      const active = mega.activeCar === car.id;
                      return (
                        <div
                          key={car.id}
                          className={`flex flex-col justify-between gap-2 border p-3 ${
                            active
                              ? 'border-sky-300 bg-sky-950/35'
                              : owned
                              ? 'border-emerald-500/45 bg-emerald-950/15'
                              : 'border-stone-800 bg-black/55'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-white">{car.name}</span>
                              <span className="text-[10px] text-amber-300">{car.speedMult}x Speed</span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-stone-400">{car.desc}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (owned) {
                                buyOrSelectCar(car.id);
                                radioEngine.playCarHorn(car.horn);
                                onNotify?.(`Equipped ${car.name}! Press H while driving for horn.`);
                              } else {
                                if (!onSpendCash(car.price, car.name)) return;
                                buyOrSelectCar(car.id);
                                radioEngine.playCarHorn(car.horn);
                                onNotify?.(`Bought & equipped ${car.name}!`);
                              }
                            }}
                            className={`min-h-[34px] cursor-pointer border text-[11px] font-bold uppercase ${
                              active
                                ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                                : owned
                                ? 'border-stone-600 bg-stone-900 text-stone-200 hover:border-sky-400'
                                : 'border-emerald-300 bg-emerald-600/30 text-emerald-100 hover:bg-emerald-500/45'
                            }`}
                          >
                            {active ? 'Equipped' : owned ? 'Drive This' : `Buy $${car.price}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-stone-800 pt-3">
                    <div className="mb-2 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      Custom Paint Color
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CAR_PAINTS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setCarPaint(p.hex);
                            onNotify?.(`Car paint: ${p.label}`);
                          }}
                          className={`flex min-h-[32px] cursor-pointer items-center gap-1.5 border px-2.5 text-[10px] font-bold uppercase ${
                            mega.carPaint === p.hex ? 'border-white text-white' : 'border-stone-700 text-stone-300'
                          }`}
                        >
                          <span className="h-3 w-3 rounded-full border border-white/30" style={{ backgroundColor: p.css }} />
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-stone-800 pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                        Neon Underglow
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!mega.underglowOwned) {
                            if (!onSpendCash(UNDERGLOW_PRICE, 'Neon Underglow')) return;
                            unlockOrToggleUnderglow(mega.underglowColor);
                            onNotify?.('Neon Underglow unlocked!');
                          } else {
                            unlockOrToggleUnderglow();
                          }
                        }}
                        className={`cursor-pointer border px-2.5 py-1 text-[10px] font-bold uppercase ${
                          !mega.underglowOwned
                            ? 'border-emerald-300 bg-emerald-600/30 text-emerald-100'
                            : mega.underglowOn
                            ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                            : 'border-stone-700 bg-stone-900 text-stone-300'
                        }`}
                      >
                        {!mega.underglowOwned ? `Unlock $${UNDERGLOW_PRICE}` : mega.underglowOn ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    {mega.underglowOwned && (
                      <div className="flex flex-wrap gap-1.5">
                        {GLOW_COLORS.map((c) => (
                          <button
                            key={c.label}
                            type="button"
                            onClick={() => unlockOrToggleUnderglow(c.hex)}
                            className="flex cursor-pointer items-center gap-1 border border-stone-700 px-2 py-1 text-[10px] font-bold text-stone-200 uppercase hover:border-white"
                          >
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.css }} />
                            <span>{c.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MINI ANIMATRONIC BUDDIES */}
              {tab === 'buddies' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-stone-300">
                    <span>Pick a tiny plushie buddy that floats right beside you in 3D!</span>
                    {mega.activeBuddy !== 'none' && (
                      <button
                        type="button"
                        onClick={() => buyOrSelectBuddy('none')}
                        className="cursor-pointer border border-stone-700 px-2 py-0.5 text-[10px] font-bold uppercase hover:border-stone-400"
                      >
                        Hide Buddy
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {BUDDY_CATALOG.map((b) => {
                      const owned = mega.ownedBuddies.includes(b.id);
                      const active = mega.activeBuddy === b.id;
                      return (
                        <div
                          key={b.id}
                          className={`flex flex-col justify-between gap-2 border p-3 ${
                            active
                              ? 'border-amber-300 bg-amber-950/30'
                              : owned
                              ? 'border-emerald-500/45 bg-emerald-950/15'
                              : 'border-stone-800 bg-black/55'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 text-xs font-bold text-white">
                              <span
                                className="h-3 w-3 rounded-full border border-white/40"
                                style={{ backgroundColor: `#${b.bodyColor.toString(16).padStart(6, '0')}` }}
                              />
                              <span>{b.name}</span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-stone-400">{b.bonusText}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (owned) {
                                buyOrSelectBuddy(b.id);
                                onNotify?.(`${b.name} is now following you!`);
                              } else {
                                if (!onSpendCash(b.price, b.name)) return;
                                buyOrSelectBuddy(b.id);
                                onNotify?.(`Adopted ${b.name}!`);
                              }
                            }}
                            className={`min-h-[34px] cursor-pointer border text-[11px] font-bold uppercase ${
                              active
                                ? 'border-amber-300 bg-amber-600/30 text-amber-100'
                                : owned
                                ? 'border-stone-600 bg-stone-900 text-stone-200'
                                : 'border-emerald-300 bg-emerald-600/30 text-emerald-100'
                            }`}
                          >
                            {active ? 'Following You' : owned ? 'Equip' : `Adopt $${b.price}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* WARDROBE HATS & TRAILS */}
              {tab === 'wardrobe' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300">
                    <span>Active Hat: <strong className="text-amber-300 uppercase">{mega.activeHat}</strong> · Trail: <strong className="text-sky-300 uppercase">{mega.activeTrail}</strong></span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => unequipWardrobeSlot('hat')}
                        className="cursor-pointer border border-stone-700 px-2 py-0.5 text-[10px] uppercase hover:border-stone-400"
                      >
                        No Hat
                      </button>
                      <button
                        type="button"
                        onClick={() => unequipWardrobeSlot('trail')}
                        className="cursor-pointer border border-stone-700 px-2 py-0.5 text-[10px] uppercase hover:border-stone-400"
                      >
                        No Trail
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {WARDROBE_CATALOG.map((item) => {
                      const owned = mega.ownedWardrobe.includes(item.id);
                      const equipped =
                        item.slot === 'hat' ? mega.activeHat === item.value : mega.activeTrail === item.value;
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col justify-between gap-2 border p-3 ${
                            equipped
                              ? 'border-fuchsia-300 bg-fuchsia-950/30'
                              : owned
                              ? 'border-stone-700 bg-black/55'
                              : 'border-stone-800 bg-black/45'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="flex items-center gap-1.5 text-white">
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                                {item.name}
                              </span>
                              <span className="text-[9px] text-stone-400 uppercase">{item.slot}</span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-stone-400">{item.desc}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (!owned) {
                                if (!onSpendCash(item.price, item.name)) return;
                              }
                              buyOrEquipWardrobe(item);
                              onNotify?.(`${owned ? 'Equipped' : 'Unlocked'} ${item.name}!`);
                            }}
                            className={`min-h-[34px] cursor-pointer border text-[11px] font-bold uppercase ${
                              equipped
                                ? 'border-fuchsia-300 bg-fuchsia-600/30 text-fuchsia-100'
                                : owned
                                ? 'border-stone-600 bg-stone-900 text-stone-200'
                                : 'border-emerald-300 bg-emerald-600/30 text-emerald-100'
                            }`}
                          >
                            {equipped ? 'Equipped' : owned ? 'Equip' : `Buy $${item.price}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DAILY QUESTS, STREAKS & LIVE TOWN EVENTS */}
              {tab === 'quests' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border border-amber-400/55 bg-amber-950/25 p-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200 uppercase">
                        <Flame className="h-4 w-4 text-amber-400" />
                        <span>Daily Streak · Day {mega.loginStreak}</span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-stone-300">
                        Play every day for bigger cash rewards (up to ${STREAK_REWARDS[STREAK_REWARDS.length - 1]})!
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!streakReady}
                      onClick={() => {
                        const reward = claimLoginStreak();
                        if (reward > 0) {
                          onAwardCash?.(reward, `Day ${mega.loginStreak} Streak`);
                        }
                      }}
                      className={`min-h-[36px] shrink-0 border px-3 text-[11px] font-bold uppercase ${
                        streakReady
                          ? 'cursor-pointer border-amber-300 bg-amber-500/35 text-amber-100 hover:bg-amber-500/55'
                          : 'cursor-not-allowed border-stone-700 bg-stone-900 text-stone-500'
                      }`}
                    >
                      {streakReady
                        ? `Claim $${STREAK_REWARDS[Math.min(STREAK_REWARDS.length - 1, mega.loginStreak - 1)]}`
                        : 'Claimed'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      Daily Quests
                    </div>
                    {DAILY_QUEST_DEFS.map((q) => {
                      const progVal = Math.min(q.goal, mega.questProgress[q.id] || 0);
                      const done = progVal >= q.goal;
                      const claimed = mega.questClaimed.includes(q.id);
                      return (
                        <div key={q.id} className="flex items-center justify-between gap-2 border border-stone-800 bg-black/55 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-stone-100">{q.title}</div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden bg-stone-800">
                              <div
                                className="h-full bg-emerald-400 transition-all"
                                style={{ width: `${Math.min(100, (progVal / q.goal) * 100)}%` }}
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!done || claimed}
                            onClick={() => {
                              const reward = claimDailyQuest(q.id);
                              if (reward > 0) onAwardCash?.(reward, `Quest: ${q.title}`);
                            }}
                            className={`min-h-[32px] shrink-0 border px-2.5 text-[10px] font-bold uppercase ${
                              claimed
                                ? 'border-emerald-500/30 text-emerald-400'
                                : done
                                ? 'cursor-pointer border-emerald-300 bg-emerald-600/35 text-emerald-100'
                                : 'border-stone-700 text-stone-400 tabular-nums'
                            }`}
                          >
                            {claimed ? 'Done' : done ? `Claim $${q.rewardCash}` : `${progVal}/${q.goal}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {onTriggerEvent && (
                    <div className="border-t border-stone-800 pt-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-fuchsia-300 uppercase">
                        <Gift className="h-3.5 w-3.5" />
                        <span>Live Town Events {activeEvent ? `· Running` : ''}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                        {TOWN_EVENTS.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              onTriggerEvent(ev.id);
                              setOpen(false);
                            }}
                            className="cursor-pointer border border-stone-700 bg-black/60 p-2.5 text-left hover:border-amber-300"
                          >
                            <div className="text-[11px] font-bold uppercase" style={{ color: ev.color }}>
                              {ev.name}
                            </div>
                            <div className="mt-0.5 text-[9px] text-stone-400">{ev.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CAR RADIO & HOTEL JUKEBOX */}
              {tab === 'radio' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border border-sky-500/40 bg-sky-950/20 p-3">
                    <Volume2 className="h-4 w-4 text-sky-300" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(mega.radioVolume * 100)}
                      onChange={(e) => {
                        const v = Number(e.target.value) / 100;
                        setRadioPreferences(mega.radioStation, v);
                        radioEngine.setVolume(v);
                      }}
                      className="flex-1 accent-sky-400"
                    />
                    <span className="w-10 text-right text-xs font-bold text-sky-200 tabular-nums">
                      {Math.round(mega.radioVolume * 100)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {RADIO_STATIONS.map((st) => {
                      const active = mega.radioStation === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => handleSelectStation(st.id)}
                          className={`cursor-pointer border p-3 text-left ${
                            active
                              ? 'border-sky-300 bg-sky-600/30 text-sky-100'
                              : 'border-stone-700 bg-black/55 text-stone-200 hover:border-sky-400'
                          }`}
                        >
                          <div className="font-display text-sm font-bold uppercase">{st.label}</div>
                          <div className="mt-0.5 text-[10px] text-stone-400">{st.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'emotes' && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EMOTES.map((em) => {
                    const active = activeEmote === em.id;
                    return (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => handleEmote(em.id)}
                        className={`cursor-pointer border p-3 text-left transition-colors ${
                          active
                            ? 'border-fuchsia-300 bg-fuchsia-600/30 text-fuchsia-100'
                            : 'border-stone-700 bg-black/55 text-stone-200 hover:border-fuchsia-400'
                        }`}
                      >
                        <div className="font-display text-sm font-bold uppercase">{em.label}</div>
                        <div className="mt-0.5 text-[10px] text-stone-400">{em.desc}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'weather' && (
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                      <Zap className="h-3.5 w-3.5" />
                      <span>Weather &amp; Power Outage</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {WEATHERS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWeatherMode(w.id)}
                          className={`min-h-[38px] cursor-pointer border text-xs font-bold uppercase ${
                            prog.weatherMode === w.id
                              ? 'border-sky-300 bg-sky-600/35 text-sky-100'
                              : 'border-stone-700 bg-black/50 text-stone-300 hover:border-sky-400'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                      <Sun className="h-3.5 w-3.5" />
                      <span>Day / Night Sky</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {TIMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTimeCycleMode(t.id)}
                          className={`min-h-[38px] cursor-pointer border text-xs font-bold uppercase ${
                            prog.timeMode === t.id
                              ? 'border-amber-300 bg-amber-600/30 text-amber-100'
                              : 'border-stone-700 bg-black/50 text-stone-300 hover:border-amber-400'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'lore' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border border-amber-500/45 bg-amber-950/20 px-3 py-2 text-xs">
                    <span className="font-bold text-amber-200">
                      Secret Backroom (Behind Freddy&apos;s Pizzeria)
                    </span>
                    <span className={`font-bold uppercase ${secretOpen ? 'text-emerald-300' : 'text-stone-400'}`}>
                      {secretOpen ? 'OPEN' : 'LOCKED'}
                    </span>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      Hidden Lore Tapes ({prog.collectedTapes.length}/{LORE_TAPES.length})
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {LORE_TAPES.map((tape) => {
                        const found = prog.collectedTapes.includes(tape.id);
                        const expanded = openTapeId === tape.id;
                        return (
                          <button
                            key={tape.id}
                            type="button"
                            onClick={() => found && setOpenTapeId(expanded ? null : tape.id)}
                            className={`border p-2.5 text-left ${
                              found
                                ? 'cursor-pointer border-amber-400/55 bg-amber-950/20 text-amber-100'
                                : 'cursor-default border-stone-800 bg-black/50 text-stone-500'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-bold">
                              <span className="flex items-center gap-1.5 truncate">
                                <Disc3 className="h-3.5 w-3.5 shrink-0" />
                                {found ? tape.title : 'Missing Tape'}
                              </span>
                              {!found && <Lock className="h-3 w-3 shrink-0" />}
                            </div>
                            <div className="mt-0.5 text-[10px] text-stone-400">{tape.location}</div>
                            {found && expanded && (
                              <p className="mt-1.5 border-t border-stone-700 pt-1.5 text-[11px] leading-relaxed text-stone-200">
                                {tape.text}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
                      Badges ({prog.unlockedBadges.length}/{BADGE_DEFS.length})
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {BADGE_DEFS.map((b) => {
                        const unlocked = prog.unlockedBadges.includes(b.id);
                        return (
                          <div
                            key={b.id}
                            className={`border p-2 ${
                              unlocked
                                ? 'border-emerald-400/55 bg-emerald-950/25 text-emerald-100'
                                : 'border-stone-800 bg-black/45 text-stone-500'
                            }`}
                          >
                            <div className="flex items-center gap-1 text-[11px] font-bold">
                              <Award className="h-3 w-3 shrink-0" />
                              <span className="truncate">{b.name}</span>
                            </div>
                            <div className="mt-0.5 text-[9px] leading-tight">{b.desc}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'decor' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-stone-400">
                    Buy furniture and neon signs that appear in 3D inside your owned Dream House Estate or Fazbear Grand Hotel.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {DECOR_CATALOG.map((item) => {
                      const owned = prog.ownedDecor.includes(item.id);
                      const hasProp = item.property === 'hotel' ? ownedHotel : ownedHouse;
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col justify-between gap-2 border p-3 ${
                            owned
                              ? 'border-emerald-500/55 bg-emerald-950/20'
                              : 'border-stone-800 bg-black/55'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{item.name}</span>
                              <span className="text-[9px] font-bold text-amber-300 uppercase">
                                {item.property}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-stone-400">{item.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={owned || !hasProp}
                            onClick={() => handleBuyDecor(item.id)}
                            className={`min-h-[34px] w-full cursor-pointer border text-[11px] font-bold uppercase ${
                              owned
                                ? 'border-emerald-500/40 bg-emerald-900/20 text-emerald-300'
                                : !hasProp
                                ? 'cursor-not-allowed border-stone-800 bg-stone-950 text-stone-500'
                                : 'border-emerald-300 bg-emerald-600/30 text-emerald-100 hover:bg-emerald-500/45'
                            }`}
                          >
                            {owned
                              ? 'Placed in 3D'
                              : !hasProp
                              ? `Own ${item.property} first`
                              : `Buy $${item.price}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
