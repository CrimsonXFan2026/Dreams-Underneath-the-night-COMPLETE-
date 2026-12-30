import { useState } from 'react';
import { Camera, Download, X } from 'lucide-react';

export type PhotoFilterId = 'normal' | 'vhs' | 'nvg' | 'sepia' | 'cyber';

interface PhotoModeOverlayProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const FILTERS: { id: PhotoFilterId; label: string; css: string }[] = [
  { id: 'normal', label: 'Normal', css: '' },
  { id: 'vhs', label: 'VHS', css: 'contrast(1.18) saturate(0.85) hue-rotate(-8deg)' },
  { id: 'nvg', label: 'Night Vision', css: 'sepia(1) hue-rotate(70deg) saturate(2.5) contrast(1.25)' },
  { id: 'sepia', label: 'Retro', css: 'sepia(0.82) contrast(1.08)' },
  { id: 'cyber', label: 'Neon', css: 'saturate(1.9) contrast(1.15) hue-rotate(15deg)' },
];

export default function PhotoModeOverlay({ open, onClose, onNotify }: PhotoModeOverlayProps) {
  const [filter, setFilter] = useState<PhotoFilterId>('vhs');
  const [zoom, setZoom] = useState(1);

  if (!open) return null;

  const active = FILTERS.find((f) => f.id === filter) || FILTERS[0];

  const handleSnap = () => {
    try {
      const src = document.querySelector('canvas');
      if (!src) {
        onNotify('No 3D view available to capture.');
        return;
      }
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext('2d');
      if (!ctx) return;
      ctx.filter = active.css || 'none';
      const sw = src.width / zoom;
      const sh = src.height / zoom;
      ctx.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, out.width, out.height);
      const link = document.createElement('a');
      link.download = `dreams-snapshot-${Date.now()}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
      onNotify('Snapshot saved!');
    } catch {
      onNotify('Snapshot captured (browser blocked file download).');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-72 flex flex-col justify-between p-4">
      {filter !== 'normal' && (
        <div
          className="fixed inset-0 -z-10"
          style={{
            backdropFilter: active.css,
            backgroundColor:
              filter === 'nvg' ? 'rgba(16, 185, 129, 0.14)' : filter === 'cyber' ? 'rgba(168, 85, 247, 0.1)' : 'transparent',
          }}
        />
      )}
      <div className="pointer-events-auto flex items-center justify-between">
        <div className="flex items-center gap-2 border border-white/40 bg-black/70 px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
          <Camera className="h-3.5 w-3.5 text-fuchsia-300" />
          <span>Photo Mode · {active.label}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 cursor-pointer items-center justify-center border border-white/40 bg-black/75 text-white hover:bg-red-900/70"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="pointer-events-auto mx-auto flex w-full max-w-md flex-col gap-2 border border-white/30 bg-black/78 p-3 backdrop-blur-sm">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`cursor-pointer border px-2.5 py-1 text-[10px] font-bold uppercase ${
                filter === f.id ? 'border-fuchsia-300 bg-fuchsia-600/45 text-white' : 'border-stone-600 text-stone-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-stone-300 uppercase">Zoom</span>
          <input
            type="range"
            min={1}
            max={2}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-fuchsia-400"
          />
          <button
            type="button"
            onClick={handleSnap}
            className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-emerald-300 bg-emerald-600/40 px-3 text-xs font-bold text-emerald-100 uppercase hover:bg-emerald-500/60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Snap</span>
          </button>
        </div>
      </div>
    </div>
  );
}
