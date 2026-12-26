import { useEffect, useState } from 'react';
import { Check, Sparkles, UserCheck, X } from 'lucide-react';
import { AVATAR_SKINS, AvatarSkinDef, getAvatarSkin, hexNumToCss } from '../game/avatarSkins';

interface AvatarSkinModalProps {
  open: boolean;
  initialSkinId?: string;
  requiredFirstPick?: boolean;
  title?: string;
  onConfirm: (skinId: string) => void;
  onClose?: () => void;
}

function SkinAvatarPortrait({ skin, size = 'md' }: { skin: AvatarSkinDef; size?: 'sm' | 'md' }) {
  const hair = hexNumToCss(skin.hairColor);
  const face = hexNumToCss(skin.skinColor);
  const shirt = hexNumToCss(skin.shirtColor);
  const accent = hexNumToCss(skin.accentColor);
  const hat = hexNumToCss(skin.hatColor);
  const wrapClass = size === 'sm' ? 'h-12 w-12' : 'h-24 w-24';

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${wrapClass} shrink-0 border border-stone-700/80 bg-[#090d14]`}
      aria-hidden="true"
    >
      {/* Shoulders / Shirt */}
      <rect x="12" y="42" width="40" height="22" rx="6" fill={shirt} />
      <rect x="12" y="52" width="40" height="5" fill={accent} />
      {/* Neck & Face */}
      <rect x="27" y="36" width="10" height="9" fill={face} />
      <rect x="20" y="16" width="24" height="24" rx="4" fill={face} />
      {/* Hair back/top */}
      <rect x="19" y="14" width="26" height="9" rx="3" fill={hair} />
      {/* Eyes */}
      <rect x="25" y="26" width="4" height="4" rx="1" fill="#0f172a" />
      <rect x="35" y="26" width="4" height="4" rx="1" fill="#0f172a" />
      {/* Glasses */}
      {skin.glasses && skin.glasses !== 'none' && (
        <rect
          x="22"
          y="25"
          width="20"
          height="6"
          rx="1.5"
          fill={skin.glasses === 'visor' ? accent : '#09090b'}
          fillOpacity={skin.glasses === 'round' ? 0.45 : 0.88}
          stroke="#e2e8f0"
          strokeWidth="1"
        />
      )}
      {/* Hat / Headgear */}
      {(skin.hatType === 'cap' || skin.hatType === 'visor') && (
        <>
          <rect x="18" y="11" width="28" height="8" rx="2" fill={hat} />
          <rect x="18" y="17" width="32" height="3" fill={hat} />
        </>
      )}
      {(skin.hatType === 'fedora' || skin.hatType === 'safari' || skin.hatType === 'cowboy') && (
        <>
          <rect x="12" y="16" width="40" height="4" rx="2" fill={hat} />
          <rect x="20" y="7" width="24" height="10" rx="2" fill={hat} />
          <rect x="20" y="14" width="24" height="2.5" fill={accent} />
        </>
      )}
      {skin.hatType === 'chef' && (
        <>
          <circle cx="24" cy="10" r="6" fill={hat} />
          <circle cx="32" cy="8" r="7" fill={hat} />
          <circle cx="40" cy="10" r="6" fill={hat} />
          <rect x="20" y="12" width="24" height="7" fill={hat} />
        </>
      )}
      {skin.hatType === 'wizard' && (
        <>
          <polygon points="32,1 18,17 46,17" fill={hat} />
          <rect x="12" y="16" width="40" height="3.5" rx="1.5" fill={hat} />
        </>
      )}
      {(skin.hatType === 'helmet' || skin.hatType === 'knight') && (
        <>
          <path d="M18 20 C18 8, 46 8, 46 20 Z" fill={hat} />
          {skin.hatType === 'knight' && <rect x="29" y="5" width="6" height="8" fill={accent} />}
        </>
      )}
      {skin.hatType === 'beanie' && <path d="M19 20 C19 9, 45 9, 45 20 Z" fill={hat} />}
      {skin.hatType === 'headband' && <rect x="19" y="17" width="26" height="5" fill={hat} />}
      {skin.hatType === 'headset' && (
        <>
          <path d="M17 24 C17 10, 47 10, 47 24" fill="none" stroke={hat} strokeWidth="3" />
          <rect x="15" y="23" width="5" height="9" rx="2" fill={accent} />
          <rect x="44" y="23" width="5" height="9" rx="2" fill={accent} />
        </>
      )}
    </svg>
  );
}

export default function AvatarSkinModal({
  open,
  initialSkinId,
  requiredFirstPick = false,
  title = 'Choose Your Character Skin',
  onConfirm,
  onClose,
}: AvatarSkinModalProps) {
  const [selectedId, setSelectedId] = useState<string>(() => getAvatarSkin(initialSkinId).id);

  useEffect(() => {
    if (open) {
      setSelectedId(getAvatarSkin(initialSkinId).id);
    }
  }, [initialSkinId, open]);

  if (!open) return null;

  const activeSkin = getAvatarSkin(selectedId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/88 p-2.5 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.94)] w-full max-w-5xl flex-col overflow-hidden border border-sky-400/70 bg-[#080c12] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-black/60 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase sm:text-xl">
                {title}
              </h2>
              <p className="text-[10px] text-stone-400 sm:text-xs">
                Pick how everyone will see you in the world (25 human characters — no animatronics).
              </p>
            </div>
          </div>

          {!requiredFirstPick && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              aria-label="Close character selector"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Always-Horizontal Split Body */}
        <div className="flex min-h-0 flex-1 flex-row gap-3 overflow-hidden p-3 sm:p-4">
          {/* Left Preview Card */}
          <div className="flex w-52 shrink-0 flex-col justify-between border border-stone-800 bg-black/65 p-3 sm:w-60 sm:p-4">
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Selected Look
                </span>
                <span>25 Characters</span>
              </div>

              <div className="mt-3 flex flex-col items-center border border-stone-800 bg-[#0b1019] p-3 text-center">
                <SkinAvatarPortrait skin={activeSkin} size="md" />
                <div className="mt-2.5 font-display text-xl font-bold tracking-wide text-white uppercase">
                  {activeSkin.name}
                </div>
                <div className="text-[11px] font-semibold text-amber-300">{activeSkin.role}</div>
              </div>

              <div className="mt-2.5 flex items-center justify-center gap-2 text-[10px] text-stone-400">
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block h-3 w-3 border border-white/40"
                    style={{ backgroundColor: hexNumToCss(activeSkin.shirtColor) }}
                  />
                  Outfit
                </span>
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block h-3 w-3 border border-white/40"
                    style={{ backgroundColor: hexNumToCss(activeSkin.accentColor) }}
                  />
                  Accent
                </span>
                <span className="flex items-center gap-1">
                  <span
                    className="inline-block h-3 w-3 border border-white/40"
                    style={{ backgroundColor: hexNumToCss(activeSkin.hatColor) }}
                  />
                  Hat
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onConfirm(activeSkin.id)}
              className="mt-3 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 border border-emerald-300 bg-emerald-600/35 px-3 font-display text-base font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/50"
            >
              <Check className="h-4 w-4" />
              <span>Wear &amp; Enter</span>
            </button>
          </div>

          {/* Right 25-Skin Grid */}
          <div className="flex-1 overflow-y-auto pr-1">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {AVATAR_SKINS.map((skin) => {
                const isSelected = skin.id === activeSkin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => setSelectedId(skin.id)}
                    className={`flex cursor-pointer flex-col items-center border p-2 text-center transition-colors ${
                      isSelected
                        ? 'border-sky-300 bg-sky-500/25 text-white'
                        : 'border-stone-800 bg-black/60 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <SkinAvatarPortrait skin={skin} size="sm" />
                    <span className="mt-1.5 line-clamp-1 font-display text-xs font-bold tracking-wide uppercase">
                      {skin.name}
                    </span>
                    <span className="line-clamp-1 text-[9px] text-stone-400">{skin.role}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
