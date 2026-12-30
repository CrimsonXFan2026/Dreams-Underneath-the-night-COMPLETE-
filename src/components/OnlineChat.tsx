import {
  ChangeEvent,
  ClipboardEvent,
  DragEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  Keyboard,
  Menu,
  MessageSquare,
  Music,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Upload,
  X,
} from 'lucide-react';
import { isCssForcedLandscape, toLandscapePoint, useIsCssPortrait } from '../game/orientation';
import LandscapeKeyboard from './LandscapeKeyboard';
import { requestLandscapeLock } from './LandscapeGuard';
import {
  ChatPrefs,
  TOTAL_REPHRASE_COUNT,
  filterChatText,
  inspectAudioFileForSafety,
  inspectImageFileForSafety,
  isSafeAudioUrl,
  isSafeMediaUrl,
  saveChatPrefs,
} from '../game/chatFilter';
import { HudWidgetLayout } from '../game/controlsConfig';

export interface OnlineChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  gifUrl?: string;
  audioUrl?: string;
  createdAt: number;
}

interface OnlineChatProps {
  messages: OnlineChatMessage[];
  prefs: ChatPrefs;
  onUpdatePrefs: (next: ChatPrefs) => void;
  onSendMessage: (text: string, gifUrl?: string, audioUrl?: string) => void;
  onInputFocusChange?: (focused: boolean) => void;
  customLayout?: HudWidgetLayout;
}

interface StagedMedia {
  kind: 'image' | 'audio';
  dataUrl: string;
  label: string;
}

const QUICK_EMOJIS = ['😂', '🔥', '💀', '👀', '😱', '🍕', '🚗', '🐻', '❤️', '👑', '⚡', '👋'];

const AUDIO_URL_RE = /^https?:\/\/.+\.(mp3|wav|ogg|m4a|webm|aac|flac)(\?.*)?$/i;
const IMAGE_URL_RE =
  /^https?:\/\/.+\.(gif|webp|png|jpe?g)(\?.*)?$/i;

export default function OnlineChat({
  messages,
  prefs,
  onUpdatePrefs,
  onSendMessage,
  onInputFocusChange,
  customLayout,
}: OnlineChatProps) {
  const [open, setOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [chooserCaption, setChooserCaption] = useState('');
  const [chooserUrl, setChooserUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [staged, setStaged] = useState<StagedMedia | null>(null);
  const [dragHover, setDragHover] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [chatFocused, setChatFocused] = useState(false);
  const [softKbTarget, setSoftKbTarget] = useState<'chat' | 'chooserUrl' | 'chooserCaption' | null>(null);
  const [allowOsKb, setAllowOsKb] = useState(false);
  const portraitLocked = useIsCssPortrait();
  const [chatSize, setChatSize] = useState<{ w: number; h: number }>(() => {
    try {
      const raw = window.localStorage.getItem('dutn_chat_size_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { w?: number; h?: number };
        if (typeof parsed.w === 'number' && typeof parsed.h === 'number') {
          return {
            w: Math.max(220, Math.min(620, parsed.w)),
            h: Math.max(105, Math.min(440, parsed.h)),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { w: 330, h: 155 };
  });
  const resizeRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, startW: 330, startH: 155 });

  useEffect(() => {
    try {
      window.localStorage.setItem('dutn_chat_size_v1', JSON.stringify(chatSize));
    } catch {
      // ignore
    }
  }, [chatSize]);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const chooserUrlRef = useRef<HTMLInputElement | null>(null);
  const chooserCaptionRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, open]);

  const onInputFocusChangeRef = useRef(onInputFocusChange);
  useEffect(() => {
    onInputFocusChangeRef.current = onInputFocusChange;
  }, [onInputFocusChange]);

  useEffect(() => {
    onInputFocusChangeRef.current?.(chooserOpen || softKbTarget !== null || chatFocused);
  }, [chooserOpen, softKbTarget, chatFocused]);

  useEffect(() => {
    if (!chooserOpen) {
      setScanError(null);
      setStaged(null);
      setChooserUrl('');
      setChooserCaption('');
      setSoftKbTarget((cur) => (cur === 'chat' ? cur : null));
    }
  }, [chooserOpen]);

  const showTempNotice = (msg: string) => {
    setChatNotice(msg);
    window.setTimeout(() => setChatNotice((cur) => (cur === msg ? null : cur)), 3400);
  };

  const snapBackToLandscapeAfterPicker = () => {
    void requestLandscapeLock(true, true);
    const onFocusBack = () => {
      window.removeEventListener('focus', onFocusBack);
      void requestLandscapeLock(true, true);
    };
    window.addEventListener('focus', onFocusBack, { once: true });
    window.setTimeout(() => void requestLandscapeLock(true, true), 120);
    window.setTimeout(() => void requestLandscapeLock(true, true), 450);
  };

  // Attempt OS fullscreen + landscape lock FIRST, then launch native file selector horizontally
  const openHorizontalPicker = (pickerEl: HTMLInputElement | null) => {
    if (!pickerEl) return;
    const isAppleMobile =
      typeof navigator !== 'undefined' &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

    if (!isAppleMobile && (!document.fullscreenElement || isCssForcedLandscape())) {
      void requestLandscapeLock(true, true);
      window.setTimeout(() => {
        snapBackToLandscapeAfterPicker();
        pickerEl.click();
      }, 90);
      return;
    }
    snapBackToLandscapeAfterPicker();
    pickerEl.click();
  };

  // Recover horizontal landscape lock even if user cancels OS file chooser
  useEffect(() => {
    const imgEl = imageInputRef.current;
    const audEl = audioInputRef.current;
    const onCancel = () => {
      void requestLandscapeLock(true, true);
    };
    imgEl?.addEventListener('cancel', onCancel);
    audEl?.addEventListener('cancel', onCancel);
    return () => {
      imgEl?.removeEventListener('cancel', onCancel);
      audEl?.removeEventListener('cancel', onCancel);
    };
  }, [chooserOpen]);

  // Tell OS keyboard & browser to go horizontal FIRST; only focus native OS keyboard if OS
  // actually enters horizontal landscape (otherwise keep vertical OS keyboard closed & use LandscapeKeyboard)
  const activateChatInput = (
    target: 'chat' | 'chooserUrl' | 'chooserCaption',
    el: HTMLInputElement | null
  ) => {
    if (!isCssForcedLandscape()) {
      void requestLandscapeLock(true, true);
      if (target === 'chat') setChatFocused(true);
      return;
    }
    el?.blur();
    void requestLandscapeLock(true, true).then(() => {
      window.setTimeout(() => {
        if (!isCssForcedLandscape()) {
          setAllowOsKb(true);
          window.setTimeout(() => {
            el?.focus();
            if (target === 'chat') setChatFocused(true);
          }, 30);
        } else {
          setSoftKbTarget(target);
        }
      }, 150);
    });
  };

  const processSelectedFile = async (file: File, openChooserResult = false): Promise<StagedMedia | null> => {
    const isAudio =
      file.type.startsWith('audio/') ||
      /\.(mp3|wav|ogg|m4a|webm|aac|flac)$/i.test(file.name || '');

    if (isAudio) {
      if (!prefs.osAudioEnabled) {
        const msg = 'OS Sound Audio is turned OFF — enable it in chat settings.';
        if (openChooserResult) setScanError(msg);
        else showTempNotice(msg);
        return null;
      }
      setAnalyzing(true);
      setScanError(null);
      try {
        const safety = await inspectAudioFileForSafety(file);
        if (!safety.safe || !safety.compressedDataUrl) {
          const msg = safety.reason || 'Audio blocked by automatic safety filter.';
          if (openChooserResult) setScanError(msg);
          else showTempNotice(msg);
          return null;
        }
        const res: StagedMedia = {
          kind: 'audio',
          dataUrl: safety.compressedDataUrl,
          label: `${file.name || 'Sound Clip'}${
            safety.durationSec ? ` (${safety.durationSec.toFixed(1)}s)` : ''
          }`,
        };
        if (openChooserResult) setStaged(res);
        return res;
      } catch {
        const msg = 'Could not analyze audio file.';
        if (openChooserResult) setScanError(msg);
        else showTempNotice(msg);
        return null;
      } finally {
        setAnalyzing(false);
      }
    }

    if (!prefs.osGifEnabled) {
      const msg = 'OS Images/GIF is turned OFF — enable it in chat settings.';
      if (openChooserResult) setScanError(msg);
      else showTempNotice(msg);
      return null;
    }

    setAnalyzing(true);
    setScanError(null);
    try {
      // Always filter OS device images/GIFs even when text Chat Filtering is OFF
      const safety = await inspectImageFileForSafety(file);
      if (!safety.safe || !safety.compressedDataUrl) {
        const msg = safety.reason || 'Image blocked by automatic safety filter.';
        if (openChooserResult) setScanError(msg);
        else showTempNotice(msg);
        return null;
      }
      const urlCheck = isSafeMediaUrl(safety.compressedDataUrl);
      if (!urlCheck.safe) {
        const msg = urlCheck.reason || 'Image format unsupported.';
        if (openChooserResult) setScanError(msg);
        else showTempNotice(msg);
        return null;
      }
      const res: StagedMedia = {
        kind: 'image',
        dataUrl: safety.compressedDataUrl,
        label: file.name || 'Image / GIF',
      };
      if (openChooserResult) setStaged(res);
      return res;
    } catch {
      const msg = 'Could not process image/GIF.';
      if (openChooserResult) setScanError(msg);
      else showTempNotice(msg);
      return null;
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const raw = draft.trim();
    if (!raw) return;

    const isImgUrl =
      IMAGE_URL_RE.test(raw) ||
      /^https?:\/\/media\.tenor\.com\//i.test(raw) ||
      /^https?:\/\/media[0-9]*\.giphy\.com\//i.test(raw);
    const isAudUrl = AUDIO_URL_RE.test(raw);

    if (isAudUrl) {
      if (!prefs.osAudioEnabled) {
        showTempNotice('OS Sound Audio is turned OFF — cannot send audio!');
        return;
      }
      const check = isSafeAudioUrl(raw);
      if (!check.safe) {
        showTempNotice(check.reason || 'Audio link blocked by automatic safety filter.');
        return;
      }
      onSendMessage('', undefined, raw);
      setDraft('');
      return;
    }

    if (isImgUrl) {
      if (!prefs.osGifEnabled) {
        showTempNotice('OS Images/GIF is turned OFF — cannot send image/GIF!');
        return;
      }
      const urlCheck = isSafeMediaUrl(raw);
      if (!urlCheck.safe) {
        showTempNotice(urlCheck.reason || 'Media link blocked by automatic safety filter.');
        return;
      }
      onSendMessage('', raw);
      setDraft('');
      return;
    }

    const clean = prefs.chatFilter ? filterChatText(raw, prefs.rephraseEnabled) : raw;
    onSendMessage(clean);
    setDraft('');
    setEmojiOpen(false);
  };

  const handlePaste = (e: ClipboardEvent<HTMLElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (
        item.kind === 'file' &&
        (item.type.startsWith('image/') || item.type.startsWith('audio/'))
      ) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          if (chooserOpen) {
            void processSelectedFile(file, true);
          } else {
            void processSelectedFile(file, false).then((res) => {
              if (!res) return;
              const textOut = prefs.chatFilter
                ? filterChatText(draft.trim(), prefs.rephraseEnabled)
                : draft.trim();
              if (res.kind === 'image') onSendMessage(textOut, res.dataUrl);
              else onSendMessage(textOut, undefined, res.dataUrl);
              setDraft('');
            });
          }
        }
        return;
      }
    }
  };

  const handleImageFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void requestLandscapeLock(true, true);
    if (file) {
      void processSelectedFile(file, true);
    }
  };

  const handleAudioFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void requestLandscapeLock(true, true);
    if (file) {
      void processSelectedFile(file, true);
    }
  };

  const handleChooserDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragHover(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void processSelectedFile(file, true);
    }
  };

  const handleStageUrl = () => {
    const raw = chooserUrl.trim();
    if (!raw) return;
    setScanError(null);
    if (AUDIO_URL_RE.test(raw)) {
      if (!prefs.osAudioEnabled) {
        setScanError('OS Sound Audio is turned OFF.');
        return;
      }
      const check = isSafeAudioUrl(raw);
      if (!check.safe) {
        setScanError(check.reason || 'Audio link blocked by safety filter.');
        return;
      }
      setStaged({ kind: 'audio', dataUrl: raw, label: 'HTTPS Sound Link' });
      return;
    }

    if (!prefs.osGifEnabled) {
      setScanError('OS Images/GIF is turned OFF.');
      return;
    }
    const imgCheck = isSafeMediaUrl(raw);
    if (!imgCheck.safe) {
      setScanError(imgCheck.reason || 'Media link blocked by safety filter.');
      return;
    }
    setStaged({ kind: 'image', dataUrl: raw, label: 'HTTPS Image / GIF Link' });
  };

  const handleSendStaged = () => {
    if (!staged) return;
    const rawCap = chooserCaption.trim();
    const cleanCap = prefs.chatFilter ? filterChatText(rawCap, prefs.rephraseEnabled) : rawCap;
    if (staged.kind === 'image') {
      onSendMessage(cleanCap, staged.dataUrl);
    } else {
      onSendMessage(cleanCap, undefined, staged.dataUrl);
    }
    setChooserOpen(false);
  };

  const toggleFilter = () => {
    const next: ChatPrefs = { ...prefs, chatFilter: !prefs.chatFilter };
    onUpdatePrefs(next);
    saveChatPrefs(next);
  };

  const toggleRephrase = () => {
    const next: ChatPrefs = { ...prefs, rephraseEnabled: !prefs.rephraseEnabled };
    onUpdatePrefs(next);
    saveChatPrefs(next);
  };

  const toggleOsGif = () => {
    const next: ChatPrefs = { ...prefs, osGifEnabled: !prefs.osGifEnabled };
    onUpdatePrefs(next);
    saveChatPrefs(next);
  };

  const toggleOsAudio = () => {
    const next: ChatPrefs = { ...prefs, osAudioEnabled: !prefs.osAudioEnabled };
    onUpdatePrefs(next);
    saveChatPrefs(next);
  };

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={
            customLayout?.customized
              ? 'fixed z-45 flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-sky-400/70 bg-black/88 px-3 text-xs font-bold text-sky-100 uppercase hover:bg-sky-950/70'
              : 'fixed top-14 right-3 z-45 flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-sky-400/70 bg-black/88 px-3 text-xs font-bold text-sky-100 uppercase hover:bg-sky-950/70 sm:top-16 sm:right-4'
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
                  transformOrigin: 'top right',
                }
              : undefined
          }
        >
          <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
          <span>Chat ({messages.length})</span>
        </button>
      ) : (
        <div
          data-chat-box="true"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            width: `min(calc(var(--app-w) * 0.92), ${chatSize.w}px)`,
            ...(customLayout?.customized && !(chatFocused || softKbTarget === 'chat')
              ? {
                  left: `${customLayout.xPct}%`,
                  top: `${customLayout.yPct}%`,
                  right: 'auto',
                  transform: `translate(-50%, -50%) scale(${customLayout.scale})`,
                }
              : customLayout && customLayout.scale !== 1
              ? {
                  transform: `scale(${customLayout.scale})`,
                  transformOrigin: 'top right',
                }
              : {}),
          }}
          className={`fixed right-2 z-45 flex flex-col border border-stone-600/80 bg-[#080a0f]/92 text-stone-100 shadow-2xl sm:right-4 ${
            chatFocused || softKbTarget === 'chat'
              ? 'top-1.5 sm:top-2'
              : customLayout?.customized
              ? ''
              : 'top-13 sm:top-15'
          }`}
        >
          {/* Header with Resize Presets + 3-Lines Menu Dropdown + Close */}
          <div className="relative flex items-center justify-between border-b border-stone-800 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-sky-300" />
              <span className="font-display text-xs font-bold tracking-wider uppercase">Live Chat</span>
            </div>

            <div className="flex items-center gap-1">
              {[
                { label: 'S', w: 250, h: 110 },
                { label: 'M', w: 330, h: 155 },
                { label: 'L', w: 460, h: 250 },
              ].map((pre) => (
                <button
                  key={pre.label}
                  type="button"
                  onClick={() => setChatSize({ w: pre.w, h: pre.h })}
                  title={`Resize chat to ${pre.label}`}
                  className={`flex h-6 w-5 cursor-pointer items-center justify-center border text-[9px] font-bold ${
                    Math.abs(chatSize.w - pre.w) < 25 && Math.abs(chatSize.h - pre.h) < 25
                      ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                      : 'border-stone-700 text-stone-400 hover:border-stone-400 hover:text-white'
                  }`}
                >
                  {pre.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Chat settings menu"
                title="Chat Filter & OS Media/Sound Settings"
                className={`flex h-7 w-7 cursor-pointer items-center justify-center border transition-colors ${
                  menuOpen
                    ? 'border-amber-300 bg-amber-500/20 text-amber-200'
                    : 'border-stone-700 text-stone-300 hover:border-stone-400 hover:text-white'
                }`}
              >
                <Menu className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize chat"
                className="flex h-7 w-7 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {menuOpen && (
              <div className="absolute top-full right-0 z-50 mt-1 w-60 border border-stone-600 bg-[#0d1017] p-2 shadow-2xl">
                <button
                  type="button"
                  onClick={toggleFilter}
                  className="flex w-full cursor-pointer items-center justify-between px-2.5 py-2 text-left text-[11px] font-semibold uppercase hover:bg-white/5"
                >
                  <span>Chat Filtering</span>
                  <span className={prefs.chatFilter ? 'font-bold text-emerald-300' : 'font-bold text-red-400'}>
                    {prefs.chatFilter ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleRephrase}
                  disabled={!prefs.chatFilter}
                  className="flex w-full cursor-pointer items-center justify-between border-t border-stone-800 px-2.5 py-2 text-left text-[11px] font-semibold uppercase hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>Nice-Word Rephrase</span>
                  <span
                    className={
                      prefs.chatFilter && prefs.rephraseEnabled
                        ? 'font-bold text-lime-300'
                        : 'font-bold text-stone-400'
                    }
                  >
                    {prefs.rephraseEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
                <div className="px-2.5 pb-1.5 text-[9px] text-stone-400">
                  {TOTAL_REPHRASE_COUNT.toLocaleString()}+ friendly swaps for swears &amp; slang
                </div>
                <button
                  type="button"
                  onClick={toggleOsGif}
                  className="flex w-full cursor-pointer items-center justify-between border-t border-stone-800 px-2.5 py-2 text-left text-[11px] font-semibold uppercase hover:bg-white/5"
                >
                  <span>OS Images / GIF</span>
                  <span className={prefs.osGifEnabled ? 'font-bold text-sky-300' : 'font-bold text-red-400'}>
                    {prefs.osGifEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleOsAudio}
                  className="flex w-full cursor-pointer items-center justify-between border-t border-stone-800 px-2.5 py-2 text-left text-[11px] font-semibold uppercase hover:bg-white/5"
                >
                  <span>OS Sound Audio</span>
                  <span className={prefs.osAudioEnabled ? 'font-bold text-amber-300' : 'font-bold text-red-400'}>
                    {prefs.osAudioEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
                <div className="border-t border-stone-800 px-2.5 py-1.5 text-[9px] leading-tight text-emerald-300/90">
                  Images &amp; Sound Audio: Always Auto-Filtered
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Chat History (user-resizeable & auto-compacts while typing) */}
          <div
            ref={feedRef}
            style={{
              height:
                chatFocused || softKbTarget === 'chat'
                  ? `min(${Math.min(chatSize.h, 96)}px, calc(var(--app-h) * 0.28))`
                  : `min(${chatSize.h}px, calc(var(--app-h) * 0.62))`,
            }}
            className="flex min-h-[54px] flex-col gap-1.5 overflow-y-auto px-2.5 py-2 text-[11px] select-text"
          >
            {messages.length === 0 && (
              <div className="py-3 text-center text-[10px] italic text-stone-400">
                Chat refreshed for your session — say hi!
              </div>
            )}
            {messages.map((m) => {
              const isSystem = m.senderId === 'system';
              const displayText = prefs.chatFilter
                ? filterChatText(m.text, prefs.rephraseEnabled)
                : m.text;
              const safeMedia = m.gifUrl && isSafeMediaUrl(m.gifUrl).safe ? m.gifUrl : null;
              const safeAudio = m.audioUrl && isSafeAudioUrl(m.audioUrl).safe ? m.audioUrl : null;
              return (
                <div key={m.id} className="leading-snug break-words">
                  <span
                    className={
                      isSystem ? 'font-bold text-amber-300' : 'font-bold text-sky-300'
                    }
                  >
                    {m.senderName}:{' '}
                  </span>
                  {displayText && <span className="text-stone-100">{displayText}</span>}
                  {safeMedia && (
                    <div className="mt-1">
                      <img
                        src={safeMedia}
                        alt="Chat image or GIF"
                        className="max-h-24 max-w-[180px] border border-stone-700 object-contain"
                      />
                    </div>
                  )}
                  {m.gifUrl && !safeMedia && (
                    <span className="text-[10px] italic text-red-300">[Blocked unsafe image]</span>
                  )}
                  {safeAudio && (
                    <div className="mt-1">
                      <audio
                        controls
                        preload="metadata"
                        src={safeAudio}
                        className="h-8 w-full max-w-[230px]"
                      />
                    </div>
                  )}
                  {m.audioUrl && !safeAudio && (
                    <span className="text-[10px] italic text-red-300">[Blocked unsafe audio]</span>
                  )}
                </div>
              );
            })}
          </div>

          {chatNotice && (
            <div className="border-t border-red-500/40 bg-red-950/70 px-2.5 py-1 text-[10px] font-bold text-red-200">
              {chatNotice}
            </div>
          )}

          {/* Quick Emoji Row */}
          {emojiOpen && (
            <div className="flex flex-wrap gap-1 border-t border-stone-800 bg-black/70 px-2 py-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setDraft((d) => `${d}${em}`);
                    inputRef.current?.focus();
                  }}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-sm hover:bg-white/10"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar supporting Emojis + Horizontal Keyboard + Horizontal Media & Sound Audio Chooser */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-1 border-t border-stone-800 bg-black/60 p-1.5"
          >
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              title="Emojis"
              aria-label="Toggle emoji tray"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-stone-700 text-stone-300 hover:border-amber-300 hover:text-amber-200"
            >
              <Smile className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                void requestLandscapeLock(true, true);
                setMenuOpen(false);
                setSoftKbTarget(null);
                setChooserOpen(true);
              }}
              title="Open Horizontal Device Image & Sound Chooser"
              aria-label="Open Media & Sound Chooser"
              className="flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 border border-sky-500/70 bg-sky-950/50 px-1.5 text-[10px] font-bold text-sky-100 uppercase hover:bg-sky-900/70"
            >
              <ImageIcon className="h-3 w-3 text-sky-300" />
              <Music className="h-3 w-3 text-amber-300" />
            </button>

            <button
              type="button"
              onClick={() => {
                void requestLandscapeLock(true, true);
                setSoftKbTarget((cur) => (cur === 'chat' ? null : 'chat'));
              }}
              title="Always-Horizontal Landscape Keyboard"
              aria-label="Toggle horizontal landscape keyboard"
              className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors ${
                softKbTarget === 'chat'
                  ? 'border-sky-300 bg-sky-500/30 text-sky-100'
                  : 'border-stone-700 text-stone-300 hover:border-sky-300 hover:text-sky-200'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>

            <input
              ref={inputRef}
              type="text"
              readOnly={portraitLocked && !allowOsKb}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={handlePaste}
              onBeforeInput={(e) => {
                const nativeEvt = e.nativeEvent as InputEvent & { dataTransfer?: DataTransfer | null };
                const files = nativeEvt?.dataTransfer?.files;
                if (
                  files &&
                  files.length > 0 &&
                  (files[0].type.startsWith('image/') || files[0].type.startsWith('audio/'))
                ) {
                  e.preventDefault();
                  void processSelectedFile(files[0], false).then((res) => {
                    if (!res) return;
                    const textOut = prefs.chatFilter
                      ? filterChatText(draft.trim(), prefs.rephraseEnabled)
                      : draft.trim();
                    if (res.kind === 'image') onSendMessage(textOut, res.dataUrl);
                    else onSendMessage(textOut, undefined, res.dataUrl);
                    setDraft('');
                  });
                }
              }}
              onClick={(e) => {
                if (portraitLocked && !allowOsKb) {
                  e.preventDefault();
                  activateChatInput('chat', e.currentTarget);
                }
              }}
              onFocus={(e) => {
                if (allowOsKb) {
                  void requestLandscapeLock(true, true);
                  setChatFocused(true);
                  return;
                }
                activateChatInput('chat', e.currentTarget);
              }}
              onBlur={() => {
                setChatFocused(false);
                setAllowOsKb(false);
              }}
              placeholder="Chat, emoji, or media link..."
              maxLength={220}
              className="h-8 min-w-0 flex-1 border border-stone-700 bg-[#0d1016] px-2 text-xs text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none select-text"
            />

            <button
              type="submit"
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-emerald-400/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-800/70"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Bottom-Left Drag-to-Resize Handle */}
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const pt = toLandscapePoint(e.clientX, e.clientY);
              e.currentTarget.setPointerCapture(e.pointerId);
              resizeRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: pt.x,
                startY: pt.y,
                startW: chatSize.w,
                startH: chatSize.h,
              };
            }}
            onPointerMove={(e) => {
              const r = resizeRef.current;
              if (!r.active || r.pointerId !== e.pointerId) return;
              e.stopPropagation();
              const pt = toLandscapePoint(e.clientX, e.clientY);
              const nextW = Math.max(220, Math.min(620, r.startW + (r.startX - pt.x)));
              const nextH = Math.max(96, Math.min(440, r.startH + (pt.y - r.startY)));
              setChatSize({ w: Math.round(nextW), h: Math.round(nextH) });
            }}
            onPointerUp={(e) => {
              if (resizeRef.current.pointerId === e.pointerId) {
                resizeRef.current.active = false;
              }
            }}
            onPointerCancel={() => {
              resizeRef.current.active = false;
            }}
            title="Drag corner to resize chat"
            aria-label="Drag corner to resize chat"
            className="absolute -bottom-1.5 -left-1.5 flex h-5 w-5 cursor-nesw-resize touch-none items-center justify-center border border-sky-400/80 bg-[#0d1017] text-[9px] font-black text-sky-300 shadow"
          >
            ↙
          </div>
        </div>
      )}

      {/* Always-Horizontal Landscape Device Media & Sound Chooser Modal */}
      {chooserOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Horizontal Device Media and Sound Chooser"
          onPointerDown={(e) => e.stopPropagation()}
          onPaste={handlePaste}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/84 p-3 backdrop-blur-sm"
        >
          <div className="flex max-h-[calc(var(--app-h)*0.90)] w-[min(calc(var(--app-w)*0.94),700px)] flex-col overflow-hidden border border-sky-400/70 bg-[#090c12] p-3.5 text-stone-100 shadow-2xl sm:p-4">
            <div className="mb-2.5 flex items-center justify-between border-b border-stone-800 pb-2">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-sky-300" />
                <h2 className="font-display text-base font-bold tracking-wider uppercase sm:text-lg">
                  Device Image &amp; Sound Chooser
                </h2>
                <span className="border border-emerald-500/50 bg-emerald-950/50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200 uppercase">
                  Auto-Filtered
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChooserOpen(false)}
                aria-label="Close media chooser"
                className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept="image/gif,image/webp,image/png,image/jpeg,image/*"
              onChange={handleImageFileChange}
              className="hidden"
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm,.aac,.flac"
              onChange={handleAudioFileChange}
              className="hidden"
            />

            {/* Strict Horizontal 2-Column Side-by-Side Layout */}
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto">
              {/* Left Column: Device File Pickers + Drag/Paste + URL */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={analyzing || !prefs.osGifEnabled}
                  onClick={() => openHorizontalPicker(imageInputRef.current)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 border border-sky-400/75 bg-sky-950/45 px-3 py-2 text-left transition-colors hover:bg-sky-900/60 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ImageIcon className="h-5 w-5 shrink-0 text-sky-300" />
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold tracking-wider text-sky-100 uppercase sm:text-sm">
                      Choose Any Safe Image / GIF
                    </div>
                    <div className="truncate text-[9px] text-stone-300">
                      Photos auto-resize · NSFW filtered
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={analyzing || !prefs.osAudioEnabled}
                  onClick={() => openHorizontalPicker(audioInputRef.current)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 border border-amber-400/75 bg-amber-950/40 px-3 py-2 text-left transition-colors hover:bg-amber-900/55 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Music className="h-5 w-5 shrink-0 text-amber-300" />
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold tracking-wider text-amber-100 uppercase sm:text-sm">
                      Choose Sound Audio
                    </div>
                    <div className="truncate text-[9px] text-stone-300">
                      MP3/WAV/OGG/M4A · Sound analyzed
                    </div>
                  </div>
                </button>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragHover(true);
                  }}
                  onDragLeave={() => setDragHover(false)}
                  onDrop={handleChooserDrop}
                  className={`flex flex-1 flex-col items-center justify-center border border-dashed px-2 py-2.5 text-center text-[10px] transition-colors ${
                    dragHover
                      ? 'border-emerald-300 bg-emerald-950/40 text-emerald-100'
                      : 'border-stone-700 bg-black/50 text-stone-400'
                  }`}
                >
                  <Upload className="mb-1 h-4 w-4 text-stone-300" />
                  <span>Drop or Ctrl+V an image/GIF or audio clip here</span>
                </div>

                <div className="flex gap-1">
                  <input
                    ref={chooserUrlRef}
                    type="text"
                    readOnly={portraitLocked && !allowOsKb}
                    value={chooserUrl}
                    onChange={(e) => setChooserUrl(e.target.value)}
                    onClick={(e) => {
                      if (portraitLocked && !allowOsKb) {
                        e.preventDefault();
                        activateChatInput('chooserUrl', e.currentTarget);
                      }
                    }}
                    onFocus={(e) => {
                      if (allowOsKb) {
                        void requestLandscapeLock(true, true);
                        return;
                      }
                      activateChatInput('chooserUrl', e.currentTarget);
                    }}
                    onBlur={() => setAllowOsKb(false)}
                    placeholder="Or paste HTTPS image / audio URL..."
                    className="h-8 min-w-0 flex-1 border border-stone-700 bg-black px-2 text-[10px] text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none select-text"
                  />
                  <button
                    type="button"
                    onClick={handleStageUrl}
                    className="h-8 shrink-0 cursor-pointer border border-stone-600 bg-stone-900 px-2.5 text-[10px] font-bold uppercase hover:border-sky-300 hover:text-sky-200"
                  >
                    Load
                  </button>
                </div>
              </div>

              {/* Right Column: Safety Analysis + Preview + Send */}
              <div className="flex flex-col justify-between gap-2 border border-stone-800 bg-black/55 p-2.5">
                <div className="flex items-center gap-1.5 border-b border-stone-800 pb-1.5 text-[10px] font-bold uppercase">
                  {analyzing ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 animate-pulse text-sky-300" />
                      <span className="text-sky-200">Scanning Image / Sound...</span>
                    </>
                  ) : scanError ? (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
                      <span className="text-red-300">Blocked by Safety Filter</span>
                    </>
                  ) : staged ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                      <span className="truncate text-emerald-200">Safe: {staged.label}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-stone-400" />
                      <span className="text-stone-400">Waiting for Image or Audio</span>
                    </>
                  )}
                </div>

                <div className="flex min-h-[96px] flex-1 items-center justify-center overflow-hidden bg-[#06080c] p-2">
                  {analyzing ? (
                    <span className="text-xs text-sky-200">Analyzing safety &amp; preparing...</span>
                  ) : scanError ? (
                    <div className="text-center text-xs font-semibold text-red-300">{scanError}</div>
                  ) : staged?.kind === 'image' ? (
                    <img
                      src={staged.dataUrl}
                      alt={staged.label}
                      className="max-h-[130px] max-w-full object-contain"
                    />
                  ) : staged?.kind === 'audio' ? (
                    <div className="flex w-full flex-col items-center gap-2">
                      <Music className="h-7 w-7 text-amber-300" />
                      <audio controls src={staged.dataUrl} className="h-9 w-full" />
                    </div>
                  ) : (
                    <span className="text-center text-[10px] text-stone-500">
                      Pick an image or sound clip from your device to inspect &amp; preview here horizontally.
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <input
                    ref={chooserCaptionRef}
                    type="text"
                    readOnly={portraitLocked && !allowOsKb}
                    value={chooserCaption}
                    onChange={(e) => setChooserCaption(e.target.value.slice(0, 120))}
                    onClick={(e) => {
                      if (portraitLocked && !allowOsKb) {
                        e.preventDefault();
                        activateChatInput('chooserCaption', e.currentTarget);
                      }
                    }}
                    onFocus={(e) => {
                      if (allowOsKb) {
                        void requestLandscapeLock(true, true);
                        return;
                      }
                      activateChatInput('chooserCaption', e.currentTarget);
                    }}
                    onBlur={() => setAllowOsKb(false)}
                    placeholder="Optional caption..."
                    maxLength={120}
                    className="h-8 w-full border border-stone-700 bg-black px-2 text-xs text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none select-text"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChooserOpen(false)}
                      className="h-9 cursor-pointer border border-stone-700 bg-stone-900 px-3 text-[10px] font-bold uppercase hover:border-stone-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!staged || analyzing || Boolean(scanError)}
                      onClick={handleSendStaged}
                      className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 border border-emerald-400 bg-emerald-600/35 font-display text-sm font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/50 disabled:cursor-not-allowed disabled:border-stone-700 disabled:bg-stone-900 disabled:text-stone-500"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send to Chat</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Always-Horizontal Landscape Keyboard (stays horizontal even when OS is locked portrait) */}
      <LandscapeKeyboard
        open={softKbTarget !== null}
        value={
          softKbTarget === 'chooserUrl'
            ? chooserUrl
            : softKbTarget === 'chooserCaption'
            ? chooserCaption
            : draft
        }
        placeholder={
          softKbTarget === 'chooserUrl'
            ? 'Paste HTTPS image / audio URL...'
            : softKbTarget === 'chooserCaption'
            ? 'Optional caption...'
            : 'Chat, emoji, or media link...'
        }
        submitLabel={
          softKbTarget === 'chooserUrl'
            ? 'Load'
            : softKbTarget === 'chooserCaption'
            ? 'Done'
            : 'Send'
        }
        maxLength={softKbTarget === 'chooserCaption' ? 120 : 220}
        onChange={(next) => {
          if (softKbTarget === 'chooserUrl') setChooserUrl(next);
          else if (softKbTarget === 'chooserCaption') setChooserCaption(next);
          else setDraft(next);
        }}
        onSubmit={() => {
          if (softKbTarget === 'chooserUrl') {
            handleStageUrl();
            setSoftKbTarget(null);
            return;
          }
          if (softKbTarget === 'chooserCaption') {
            setSoftKbTarget(null);
            return;
          }
          const raw = draft.trim();
          if (raw) {
            const fakeEvt = { preventDefault() {} } as FormEvent;
            handleSubmit(fakeEvt);
          }
          setSoftKbTarget(null);
        }}
        onClose={() => setSoftKbTarget(null)}
        onUseOsKeyboard={() => {
          const target = softKbTarget;
          setSoftKbTarget(null);
          setAllowOsKb(true);
          void requestLandscapeLock(true, true).then(() => {
            window.setTimeout(() => {
              if (target === 'chooserUrl') chooserUrlRef.current?.focus();
              else if (target === 'chooserCaption') chooserCaptionRef.current?.focus();
              else {
                inputRef.current?.focus();
                setChatFocused(true);
              }
            }, 80);
          });
        }}
      />
    </>
  );
}
