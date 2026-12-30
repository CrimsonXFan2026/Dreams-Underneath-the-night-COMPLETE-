import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
}

export default function PWAInstallButton({ className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, iosBrowser, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide automatically once launched from Home Screen / installed app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Get App';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Add game to phone home screen"
        className={`flex min-h-[40px] cursor-pointer items-center gap-2 border border-amber-400/80 bg-[#1a1306]/90 px-3.5 py-1.5 text-xs font-bold tracking-wider text-amber-100 uppercase shadow-lg transition-colors hover:bg-amber-900/85 ${className}`}
      >
        {isInstallable ? (
          <Download className="h-4 w-4 shrink-0 text-amber-300" />
        ) : (
          <Smartphone className="h-4 w-4 shrink-0 text-amber-300" />
        )}
        <span className="whitespace-nowrap">{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add to Home Screen Instructions"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 p-3"
        >
          <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-md overflow-y-auto border border-amber-400/75 bg-[#0a0b10] p-4 text-stone-100 shadow-2xl sm:p-5">
            <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="./apple-touch-icon.png"
                  alt="Dreams app icon"
                  className="h-10 w-10 border border-amber-400/50 object-cover"
                />
                <div>
                  <h2 className="font-display text-lg leading-tight font-bold tracking-wider text-amber-200 uppercase">
                    Add to iPhone / iPad
                  </h2>
                  <p className="text-[10px] text-stone-400 uppercase">
                    Plays Full-Screen Landscape Like an App
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-stone-700 text-stone-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs text-stone-200">
                <div className="flex items-start gap-2.5 border border-stone-800 bg-black/60 p-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center border border-sky-400/60 bg-sky-950/70 font-bold text-sky-200">
                    1
                  </div>
                  <p className="leading-relaxed">
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 border border-sky-400/50 bg-sky-950/60 px-1.5 py-0.5 font-bold text-sky-200">
                      <Share className="h-3 w-3" /> Share
                    </span>{' '}
                    button in{' '}
                    {iosBrowser === 'chrome'
                      ? 'the top-right address bar of Chrome.'
                      : iosBrowser === 'safari'
                      ? 'Safari’s bottom or top toolbar.'
                      : 'your browser toolbar (or open this link in Safari).'}
                  </p>
                </div>

                <div className="flex items-start gap-2.5 border border-stone-800 bg-black/60 p-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center border border-emerald-400/60 bg-emerald-950/70 font-bold text-emerald-200">
                    2
                  </div>
                  <p className="leading-relaxed">
                    Scroll the share menu and tap{' '}
                    <span className="inline-flex items-center gap-1 border border-emerald-400/50 bg-emerald-950/60 px-1.5 py-0.5 font-bold text-emerald-200">
                      <PlusSquare className="h-3 w-3" /> Add to Home Screen
                    </span>
                    .
                  </p>
                </div>

                <div className="flex items-start gap-2.5 border border-stone-800 bg-black/60 p-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center border border-amber-400/60 bg-amber-950/70 font-bold text-amber-200">
                    3
                  </div>
                  <p className="leading-relaxed">
                    Tap <strong className="text-amber-200">Add</strong> in the top-right corner, then
                    open <strong className="text-white">Dreams</strong> from your Home Screen for
                    true edge-to-edge full-screen play!
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs leading-relaxed text-stone-200">
                <p>
                  Open your browser menu (<strong className="text-amber-200">⋮</strong> or{' '}
                  <strong className="text-amber-200">Share</strong>) and choose{' '}
                  <strong className="text-white">Add to Home Screen</strong> or{' '}
                  <strong className="text-white">Install App</strong> to launch straight into
                  full-screen landscape mode.
                </p>
                <p className="text-[11px] text-stone-400">
                  On iPhone or iPad, open the link in Safari or Chrome and tap Share → Add to Home
                  Screen.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 flex min-h-[40px] w-full cursor-pointer items-center justify-center border border-amber-400 bg-amber-600/30 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-600/50"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
