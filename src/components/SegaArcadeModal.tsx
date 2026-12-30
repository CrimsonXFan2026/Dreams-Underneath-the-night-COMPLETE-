import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, Save, X } from 'lucide-react';
import {
  SEGA_GAMES,
  SegaGameDef,
  ensureSegaPersistenceHooks,
  loadSegaSave,
  recordSegaGameSession,
} from '../game/codes';

interface SegaArcadeModalProps {
  game: SegaGameDef | null;
  onClose: () => void;
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function SegaArcadeModal({ game, onClose }: SegaArcadeModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startMsRef = useRef<number>(0);
  const savedOnceRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const [activeGame, setActiveGame] = useState<SegaGameDef | null>(game);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [sessionSecs, setSessionSecs] = useState(0);
  const [unlockedGames, setUnlockedGames] = useState<SegaGameDef[]>([]);

  useEffect(() => {
    setActiveGame(game);
  }, [game]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const gameId = activeGame?.id ?? null;

  useEffect(() => {
    if (!gameId) return;
    ensureSegaPersistenceHooks();
    const saveState = loadSegaSave();
    setUnlockedGames(SEGA_GAMES.filter((g) => saveState.unlockedGames.includes(g.id) || g.id === gameId));
    startMsRef.current = Date.now();
    savedOnceRef.current = false;
    setSavedNotice(null);
    setSessionSecs(0);

    const tickTimer = window.setInterval(() => {
      setSessionSecs(Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000)));
    }, 1000);

    const flushSave = () => {
      if (savedOnceRef.current) return;
      savedOnceRef.current = true;
      const secs = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
      recordSegaGameSession(gameId, secs);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        flushSave();
        onCloseRef.current();
      }
    };

    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(tickTimer);
      flushSave();
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gameId]);

  if (!activeGame) return null;

  const handleSaveNow = () => {
    const secs = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
    startMsRef.current = Date.now();
    setSessionSecs(0);
    recordSegaGameSession(activeGame.id, secs);
    setSavedNotice('Saved!');
    window.setTimeout(() => setSavedNotice(null), 1600);
  };

  const handleSwitchGame = (next: SegaGameDef) => {
    if (next.id === activeGame.id) return;
    if (!savedOnceRef.current) {
      savedOnceRef.current = true;
      const secs = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
      recordSegaGameSession(activeGame.id, secs);
    }
    setActiveGame(next);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const handleExit = () => {
    if (!savedOnceRef.current) {
      savedOnceRef.current = true;
      const secs = Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000));
      recordSegaGameSession(activeGame.id, secs);
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onCloseRef.current();
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${activeGame.title} Arcade`}
      className="fixed inset-0 z-80 flex flex-col bg-black text-stone-100"
    >
      {/* Slim Fullscreen Arcade Bar */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-800 bg-[#080d18] px-3 py-1.5 sm:px-4"
        style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate font-display text-base font-bold tracking-wider text-white uppercase sm:text-lg">
            {activeGame.title}
          </h2>
          <span aria-hidden="true" className="hidden text-stone-600 sm:inline">
            ·
          </span>
          <span className="hidden font-mono text-[11px] text-sky-300 tabular-nums sm:inline">
            {formatDuration(sessionSecs)}
          </span>
          {unlockedGames.length > 1 && (
            <div className="hidden items-center gap-1 md:flex">
              {unlockedGames.map((ug) => (
                <button
                  key={ug.id}
                  type="button"
                  onClick={() => handleSwitchGame(ug)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    ug.id === activeGame.id
                      ? 'border-sky-300 bg-sky-500/30 text-white'
                      : 'border-stone-700 bg-black/50 text-stone-400 hover:text-white'
                  }`}
                >
                  {ug.shortTitle}
                </button>
              ))}
            </div>
          )}
          {savedNotice && (
            <span className="text-[11px] font-bold text-emerald-300">{savedNotice}</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleSaveNow}
            className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-emerald-500/65 bg-emerald-950/40 px-2.5 text-[11px] font-bold text-emerald-200 uppercase hover:bg-emerald-900/50 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <a
            href={activeGame.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[34px] items-center gap-1.5 border border-sky-500/65 bg-sky-950/40 px-2.5 text-[11px] font-bold text-sky-200 uppercase hover:bg-sky-900/50 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Open Direct</span>
          </a>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="flex min-h-[34px] w-[34px] cursor-pointer items-center justify-center border border-stone-700 bg-stone-900 text-stone-200 hover:border-stone-400"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="flex min-h-[34px] cursor-pointer items-center gap-1 border border-amber-400/75 bg-amber-500/20 px-3 text-[11px] font-bold text-amber-100 uppercase hover:bg-amber-500/35 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Fullscreen Embedded Game Frame */}
      <div className="relative min-h-0 flex-1 bg-black">
        <iframe
          src={activeGame.url}
          title={activeGame.title}
          allow="fullscreen; autoplay; gamepad; clipboard-read; clipboard-write"
          allowFullScreen
          referrerPolicy="no-referrer"
          className="h-full w-full border-0 bg-black"
        />
      </div>

      {/* Quiet fallback bar if third-party site refuses iframe embedding */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-900 bg-[#070a10] px-3 py-1 text-[10px] text-stone-400 sm:px-4"
        style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom))' }}
      >
        <span className="truncate">
          Progress saves when you exit or leave the app. If the frame is blocked by your browser, tap Open Direct.
        </span>
        <span className="hidden shrink-0 font-mono text-stone-500 sm:inline">allsonicgames.net</span>
      </div>
    </div>
  );
}
