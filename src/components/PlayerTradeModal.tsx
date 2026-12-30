import React, { useState } from 'react';
import { ArrowRightLeft, Gift, Package, X } from 'lucide-react';
import { OnlinePlayerState } from '../game/onlineSync';

export interface TradableInventoryItem {
  id: string;
  label: string;
  count: number;
}

interface PlayerTradeModalProps {
  players: OnlinePlayerState[];
  myUid: string;
  myCash: number;
  items: TradableInventoryItem[];
  onSend: (target: OnlinePlayerState, cashAmount: number, itemId: string, itemQty: number) => Promise<void>;
  onClose: () => void;
}

export const PlayerTradeModal: React.FC<PlayerTradeModalProps> = ({
  players,
  myUid,
  myCash,
  items,
  onSend,
  onClose,
}) => {
  const others = players.filter((p) => p.id !== myUid);
  const [targetUid, setTargetUid] = useState(others[0]?.id || '');
  const [cashAmount, setCashAmount] = useState(50);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');

  const selectedTarget = others.find((p) => p.id === targetUid) || others[0];

  const handleSubmit = async () => {
    if (!selectedTarget) return;
    if (cashAmount > myCash) {
      setErr('Not enough cash.');
      return;
    }
    setErr('');
    setSending(true);
    try {
      await onSend(selectedTarget, cashAmount, selectedItemId, selectedItemId ? 1 : 0);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to send offer.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-emerald-400/35 bg-[#090d16] p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2 text-emerald-300 font-black text-base tracking-wide">
            <ArrowRightLeft className="h-4 w-4" />
            <span>SEND CASH OR ITEM</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {others.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-center text-xs text-slate-400">
            No other players are currently in this server to trade with.
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Recipient Player
              </label>
              <select
                value={selectedTarget?.id || ''}
                onChange={(e) => setTargetUid(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white outline-none focus:border-emerald-400"
              >
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                <span>Cash Gift (Your Cash: ${myCash})</span>
                <span className="text-emerald-300 tabular-nums">${cashAmount}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 25, 50, 150, 500].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setCashAmount(amt)}
                    disabled={amt > myCash}
                    className={`rounded-lg border py-1.5 text-xs font-bold tabular-nums disabled:opacity-35 ${
                      cashAmount === amt
                        ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                <Package className="h-3.5 w-3.5" /> Optional Supply Item
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                <button
                  onClick={() => setSelectedItemId('')}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold ${
                    selectedItemId === ''
                      ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  Cash Only
                </button>
                {items
                  .filter((it) => it.count > 0)
                  .map((it) => (
                    <button
                      key={it.id}
                      onClick={() => setSelectedItemId(it.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold flex items-center justify-between ${
                        selectedItemId === it.id
                          ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                          : 'border-slate-800 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <span className="truncate">{it.label}</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">x{it.count}</span>
                    </button>
                  ))}
              </div>
            </div>

            {err && <div className="text-xs font-bold text-rose-400">{err}</div>}

            <button
              disabled={sending || (cashAmount <= 0 && !selectedItemId)}
              onClick={handleSubmit}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 py-2.5 text-xs font-black tracking-wide text-white"
            >
              <Gift className="h-4 w-4" />
              {sending ? 'Sending...' : `Send Offer to ${selectedTarget?.name}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
