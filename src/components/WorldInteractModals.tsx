import { BedDouble, Briefcase, Building2, Check, Home, KeyRound, ShoppingBag, Skull, Utensils, X } from 'lucide-react';
import { InventoryItemId } from '../game/inventory';
import { SHOP_CATALOG, ShopGearState, ShopItemId } from '../game/shop';

export type ActiveBuildingModal = 'none' | 'work' | 'food' | 'house' | 'hotel' | 'shop' | 'arcade' | 'codes' | 'sega';

export interface FoodCatalogItem {
  id: InventoryItemId;
  name: string;
  price: number;
  hungerGain: number;
  energyGain: number;
  badge: string;
}

export const FOOD_CATALOG: FoodCatalogItem[] = [
  { id: 'pizza_slice', name: 'Hot Faz-Pizza Slice', price: 8, hungerGain: 35, energyGain: 5, badge: '+35 Hunger' },
  { id: 'donut', name: 'Glazed Donut', price: 5, hungerGain: 22, energyGain: 10, badge: '+22 Hunger · +10 Energy' },
  { id: 'coffee_cup', name: 'Midnight Roast Coffee', price: 6, hungerGain: 5, energyGain: 40, badge: '+40 Energy' },
  { id: 'energy_soda', name: 'Fizzy Faz Energy', price: 8, hungerGain: 5, energyGain: 35, badge: '+35 Energy · Speed' },
  { id: 'first_aid', name: 'Diner Deluxe Box', price: 15, hungerGain: 45, energyGain: 30, badge: '+45 Hunger · +30 Energy' },
];

export const HOUSE_PRICE = 300;
export const HOTEL_ROOM_PRICE = 1500;
export const HOTEL_OWN_PRICE = 5000;

interface WorldInteractModalsProps {
  modal: ActiveBuildingModal;
  venueLabel: string;
  cash: number;
  ownedHouse: boolean;
  ownedHotel: boolean;
  workingRp: boolean;
  shopGear: ShopGearState;
  feedbackMsg: string | null;
  onClose: () => void;
  onWorkSolo3D: () => void;
  onToggleWorkRp: () => void;
  onBuyFood: (item: FoodCatalogItem, mode: 'eat' | 'bag') => void;
  onBuyHouse: () => void;
  onSleepFree: (source: string) => void;
  onGrabHomeSnack: () => void;
  onRentHotelRoom: () => void;
  onBuyHotel: () => void;
  onBuyGear: (itemId: ShopItemId) => void;
  onGrabKnife?: () => void;
  onOpenHotelElevator?: (view: 'elevator' | 'control') => void;
}

export default function WorldInteractModals({
  modal,
  venueLabel,
  cash,
  ownedHouse,
  ownedHotel,
  workingRp,
  shopGear,
  feedbackMsg,
  onClose,
  onWorkSolo3D,
  onToggleWorkRp,
  onBuyFood,
  onBuyHouse,
  onSleepFree,
  onGrabHomeSnack,
  onRentHotelRoom,
  onBuyHotel,
  onBuyGear,
  onGrabKnife,
  onOpenHotelElevator,
}: WorldInteractModalsProps) {
  if (modal === 'none' || modal === 'arcade' || modal === 'codes' || modal === 'sega') return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-65 flex items-center justify-center bg-black/84 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.92)] w-full max-w-3xl flex-col overflow-y-auto border border-stone-700 bg-[#0b0e14] p-4 text-stone-100 shadow-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2.5">
          <div className="flex items-center gap-2">
            {modal === 'work' && <Briefcase className="h-5 w-5 text-amber-300" />}
            {modal === 'food' && <Utensils className="h-5 w-5 text-sky-300" />}
            {modal === 'house' && <Home className="h-5 w-5 text-violet-300" />}
            {modal === 'hotel' && <Building2 className="h-5 w-5 text-amber-300" />}
            {modal === 'shop' && <ShoppingBag className="h-5 w-5 text-emerald-300" />}
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase sm:text-2xl">
                {modal === 'work'
                  ? "Freddy's Pizzeria · Choose How To Work"
                  : modal === 'food'
                  ? `${venueLabel || 'Food Counter'} · Buy Food & Drinks`
                  : modal === 'house'
                  ? 'Dream House Estate'
                  : modal === 'hotel'
                  ? 'Fazbear Grand Hotel'
                  : 'Faz-Gear Nightshift Shop'}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="border border-emerald-400/60 bg-emerald-950/60 px-2.5 py-1 text-xs font-bold text-emerald-200 tabular-nums">
              Cash ${Math.round(cash)}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div className="mb-3 border border-sky-400/60 bg-sky-950/45 px-3 py-2 text-xs font-semibold text-sky-100">
            {feedbackMsg}
          </div>
        )}

        {modal === 'work' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col justify-between border border-amber-400/65 bg-amber-950/20 p-4">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Real 3D Mode · Solo
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-white uppercase">
                  Work Solo Nightshift
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Teleports ONLY you into the real 3D security office with <strong>no other players</strong>. Survive until 8:00 AM (+$50), then return straight back here!
                </p>
              </div>
              <button
                type="button"
                onClick={onWorkSolo3D}
                className="mt-4 min-h-[44px] w-full cursor-pointer border border-amber-300 bg-amber-500/30 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/45"
              >
                Teleport to Office (Solo 3D)
              </button>
            </div>

            <div className="flex flex-col justify-between border border-red-400/65 bg-red-950/20 p-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wider text-red-300 uppercase">
                    Live World · Enter/Exit Anytime
                  </span>
                  <Skull className="h-4 w-4 text-red-400" />
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-white uppercase">
                  {workingRp ? 'Clock Out (Work RP Active)' : 'Work RP (Live Pizzeria)'}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Stay in this live world so everyone still sees you move! Walk in and out the open doors anytime, earn +$15 shift ticks, and remember: <strong>animatronics can&apos;t kill players or each other unless they hold a Knife</strong>!
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleWorkRp}
                className={`mt-4 min-h-[44px] w-full cursor-pointer border font-display text-sm font-bold tracking-wider uppercase ${
                  workingRp
                    ? 'border-stone-400 bg-stone-800 text-stone-100 hover:bg-stone-700'
                    : 'border-red-300 bg-red-600/35 text-red-100 hover:bg-red-500/50'
                }`}
              >
                {workingRp ? 'Clock Out of RP Shift' : 'Clock In · Start Work RP'}
              </button>
            </div>
          </div>
        )}

        {modal === 'food' && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {FOOD_CATALOG.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between border border-stone-800 bg-black/60 p-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-white uppercase">{item.name}</h3>
                    <span className="shrink-0 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                      ${item.price}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-emerald-300">{item.badge}</div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={cash < item.price}
                    onClick={() => onBuyFood(item, 'eat')}
                    className="min-h-[34px] cursor-pointer border border-sky-400/70 bg-sky-600/30 text-[10px] font-bold text-sky-100 uppercase hover:bg-sky-500/45 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Eat Now
                  </button>
                  <button
                    type="button"
                    disabled={cash < item.price}
                    onClick={() => onBuyFood(item, 'bag')}
                    className="min-h-[34px] cursor-pointer border border-amber-400/70 bg-amber-600/30 text-[10px] font-bold text-amber-100 uppercase hover:bg-amber-500/45 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Put in Bag
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {modal === 'house' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col justify-between border border-violet-400/60 bg-violet-950/20 p-4">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-violet-300 uppercase">
                  {ownedHouse ? 'Your Private Property' : 'Property For Sale'}
                </div>
                <h3 className="mt-1 font-display text-2xl font-bold text-white uppercase">
                  {ownedHouse ? 'You Own Dream House!' : `Buy Dream House · $${HOUSE_PRICE}`}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Your own furnished 2-story suburban home with master bedroom, living room, and stocked fridge. Saved forever to your profile!
                </p>
              </div>
              {ownedHouse ? (
                <div className="mt-4 flex items-center justify-center gap-1.5 border border-emerald-400 bg-emerald-600/25 py-2.5 text-xs font-bold text-emerald-200 uppercase">
                  <Check className="h-4 w-4" />
                  <span>Deed Owned</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={cash < HOUSE_PRICE}
                  onClick={onBuyHouse}
                  className="mt-4 min-h-[44px] w-full cursor-pointer border border-violet-300 bg-violet-600/35 font-display text-sm font-bold tracking-wider text-violet-100 uppercase hover:bg-violet-500/50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {cash < HOUSE_PRICE ? `Need $${HOUSE_PRICE} to Buy House` : `Buy House ($${HOUSE_PRICE})`}
                </button>
              )}
            </div>

            <div className="flex flex-col justify-between border border-stone-800 bg-black/60 p-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white uppercase">Home Living Perks</h3>
                <p className="mt-1 text-xs text-stone-400">
                  {ownedHouse
                    ? 'Enjoy free full sleep recovery and grab home snacks anytime!'
                    : 'Buy this house to unlock free rest & kitchen snacks whenever you walk inside.'}
                </p>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={!ownedHouse}
                  onClick={() => onSleepFree('Dream House Bed')}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-2 border border-emerald-400/70 bg-emerald-600/30 font-display text-sm font-bold text-emerald-100 uppercase hover:bg-emerald-500/45 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <BedDouble className="h-4 w-4" />
                  <span>Sleep in Home Bed (Free)</span>
                </button>
                <button
                  type="button"
                  disabled={!ownedHouse}
                  onClick={onGrabHomeSnack}
                  className="flex min-h-[40px] cursor-pointer items-center justify-center gap-2 border border-sky-400/70 bg-sky-600/30 font-display text-sm font-bold text-sky-100 uppercase hover:bg-sky-500/45 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Utensils className="h-4 w-4" />
                  <span>Grab Free Fridge Snack</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {modal === 'hotel' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col justify-between border border-sky-400/60 bg-sky-950/20 p-4">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                  {ownedHotel ? 'VIP Owner Suite' : 'Private Suite Key'}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-white uppercase">
                  {ownedHotel ? 'Claim / Stay VIP Suite (FREE)' : `Get Hotel Room · $${HOTEL_ROOM_PRICE.toLocaleString()}`}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Pay <strong>${HOTEL_ROOM_PRICE.toLocaleString()}</strong> to claim a private 3D hotel suite (Floors 2–33), restore Energy to 100%, and lock out other players online!
                </p>
              </div>
              <button
                type="button"
                disabled={!ownedHotel && cash < HOTEL_ROOM_PRICE}
                onClick={onRentHotelRoom}
                className="mt-4 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 border border-sky-300 bg-sky-600/35 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-500/50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <KeyRound className="h-4 w-4" />
                <span>
                  {ownedHotel
                    ? 'Claim / Rest VIP Suite (Free)'
                    : cash < HOTEL_ROOM_PRICE
                    ? `Need $${HOTEL_ROOM_PRICE.toLocaleString()}`
                    : `Pay $${HOTEL_ROOM_PRICE.toLocaleString()} for Room`}
                </span>
              </button>
            </div>

            <div className="flex flex-col justify-between border border-amber-400/65 bg-amber-950/20 p-4">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  {ownedHotel ? 'You Own This Building' : 'Real Estate Ownership'}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-white uppercase">
                  {ownedHotel ? 'Grand Hotel Owner!' : `Buy Fazbear Hotel · $${HOTEL_OWN_PRICE}`}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-300">
                  Own the entire Fazbear Grand Hotel! Enjoy free VIP stays anytime AND collect +$25 hotel income every 25s while exploring or RPing.
                </p>
              </div>
              {ownedHotel ? (
                <div className="mt-4 flex items-center justify-center gap-1.5 border border-emerald-400 bg-emerald-600/25 py-2.5 text-xs font-bold text-emerald-200 uppercase">
                  <Check className="h-4 w-4" />
                  <span>Hotel Owned (+$25 Passive Rent)</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={cash < HOTEL_OWN_PRICE}
                  onClick={onBuyHotel}
                  className="mt-4 min-h-[44px] w-full cursor-pointer border border-amber-300 bg-amber-600/35 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {cash < HOTEL_OWN_PRICE ? `Need $${HOTEL_OWN_PRICE} to Buy Hotel` : `Buy Entire Hotel ($${HOTEL_OWN_PRICE})`}
                </button>
              )}
            </div>

            {onOpenHotelElevator && (
              <div className="col-span-2 grid grid-cols-1 gap-2 border-t border-stone-800 pt-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onOpenHotelElevator('elevator')}
                  className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-amber-300 bg-amber-600/35 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/50"
                >
                  <Building2 className="h-4 w-4" />
                  <span>Walk to 3D Elevator (1–33F)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenHotelElevator('control')}
                  className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-orange-400 bg-orange-600/30 font-display text-sm font-bold tracking-wider text-orange-100 uppercase hover:bg-orange-500/45"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Walk to 3D Mechanic Control Room</span>
                </button>
              </div>
            )}
          </div>
        )}

        {modal === 'shop' && (
          <div className="grid grid-cols-2 gap-2.5">
            {SHOP_CATALOG.map((item) => {
              const count =
                item.id === 'battery_pack'
                  ? shopGear.batteryPacks
                  : item.id === 'spare_fuse'
                  ? shopGear.spareFuses
                  : item.id === 'fizzy_pack'
                  ? shopGear.fizzyPacks
                  : 0;
              const isOwned =
                item.id === 'flashlight_capacitor'
                  ? shopGear.flashlightCapacitor
                  : item.id === 'golden_wrench'
                  ? shopGear.goldenWrench
                  : item.id === 'vent_cooler'
                  ? shopGear.ventCooler
                  : count >= (item.maxCount ?? 5);

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between border p-3 ${
                    isOwned ? 'border-emerald-500/60 bg-emerald-950/20' : 'border-stone-800 bg-black/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold tracking-wide text-white uppercase">
                        {item.name}
                      </h3>
                      {item.kind === 'upgrade' ? (
                        <span
                          className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isOwned ? 'bg-emerald-500/30 text-emerald-200' : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {isOwned ? 'OWNED' : `$${item.price}`}
                        </span>
                      ) : (
                        <span className="shrink-0 bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                          {count}/5 · ${item.price}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] text-amber-200/90">{item.effect2D}</p>
                    <p className="mt-0.5 text-[11px] text-sky-200/90">{item.effect3D}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isOwned || cash < item.price}
                    onClick={() => onBuyGear(item.id)}
                    className="mt-3 min-h-[36px] w-full cursor-pointer border border-emerald-400/70 bg-emerald-600/30 font-display text-xs font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/45 disabled:cursor-not-allowed disabled:border-stone-700 disabled:bg-stone-900 disabled:text-stone-500"
                  >
                    {isOwned
                      ? item.kind === 'upgrade'
                        ? 'Equipped Permanently'
                        : 'Max Stock (5/5)'
                      : cash < item.price
                      ? `Need $${item.price}`
                      : `Buy ($${item.price})`}
                  </button>
                </div>
              );
            })}
            {onGrabKnife && (
              <div className="flex flex-col justify-between border border-red-500/65 bg-red-950/20 p-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold tracking-wide text-red-100 uppercase">
                      Knife
                    </h3>
                    <span className="shrink-0 bg-red-500/25 px-1.5 py-0.5 text-[10px] font-bold text-red-200 uppercase">
                      Free
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-red-200/90">
                    Equip in your inventory to attack.
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-300">
                    Animatronics cannot kill each other or players without holding a Knife.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGrabKnife}
                  className="mt-3 min-h-[36px] w-full cursor-pointer border border-red-400/75 bg-red-600/35 font-display text-xs font-bold tracking-wider text-red-100 uppercase hover:bg-red-500/50"
                >
                  Put Knife in Bag
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
