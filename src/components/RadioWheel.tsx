import React from 'react';
import { Radio, X } from 'lucide-react';

export interface RadioCallout {
  id: string;
  label: string;
  message: string;
  color: string;
}

export const RADIO_CALLOUTS: RadioCallout[] = [
  {
    id: 'foxy',
    label: 'Foxy Alert!',
    message: 'Foxy spotted! Watch hallways & shut doors!',
    color: '#ef4444',
  },
  {
    id: 'power',
    label: 'Power Low!',
    message: 'Power dropping fast — conserve doors & cameras!',
    color: '#f59e0b',
  },
  {
    id: 'backup',
    label: 'Need Backup!',
    message: 'Need backup on my ping right now!',
    color: '#38bdf8',
  },
  {
    id: 'hotel',
    label: 'Meet at Hotel',
    message: 'Squad rally at Fazbear Grand Hotel lobby!',
    color: '#fbbf24',
  },
  {
    id: 'suite',
    label: 'Suite Party!',
    message: 'Come visit my Hotel Suite — doors open!',
    color: '#e879f9',
  },
  {
    id: 'heist',
    label: 'Start Heist!',
    message: 'Group up for a Co-op Vault Heist on my ping!',
    color: '#22c55e',
  },
];

interface RadioWheelProps {
  onSendCallout: (callout: RadioCallout) => void;
  onClose: () => void;
}

export const RadioWheel: React.FC<RadioWheelProps> = ({ onSendCallout, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-400/40 bg-[#090d16] p-4 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
          <div className="flex items-center gap-2 text-sky-300 font-black text-sm tracking-wider uppercase">
            <Radio className="h-4 w-4" /> Tactical Radio & Waypoint Ping
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {RADIO_CALLOUTS.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                onSendCallout(c);
                onClose();
              }}
              className="flex flex-col items-start rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-slate-500 hover:bg-slate-800"
            >
              <span className="text-xs font-black tracking-wide" style={{ color: c.color }}>
                {c.label}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 leading-snug">{c.message}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-500">
          Broadcasts alert to team chat and places a 10s 3D beacon at your location. (Hotkey: V)
        </p>
      </div>
    </div>
  );
};
