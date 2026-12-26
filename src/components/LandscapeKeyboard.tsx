import { useState } from 'react';
import { CornerDownLeft, Delete, Keyboard, Send, X } from 'lucide-react';

interface LandscapeKeyboardProps {
  open: boolean;
  value: string;
  placeholder?: string;
  submitLabel?: string;
  maxLength?: number;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  onUseOsKeyboard?: () => void;
}

const NUM_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const ALPHA_ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const ALPHA_ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const ALPHA_ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const SYM_ROW_1 = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'];
const SYM_ROW_2 = ['-', '_', '=', '+', '/', ':', ';', "'", '"'];
const SYM_ROW_3 = ['.', ',', '?', '!', '~', '[', ']'];

export default function LandscapeKeyboard({
  open,
  value,
  placeholder = 'Type here...',
  submitLabel = 'Send',
  maxLength = 220,
  onChange,
  onSubmit,
  onClose,
  onUseOsKeyboard,
}: LandscapeKeyboardProps) {
  const [shifted, setShifted] = useState(false);
  const [symbols, setSymbols] = useState(false);

  if (!open) return null;

  const appendChar = (ch: string) => {
    if (value.length >= maxLength) return;
    const out = symbols ? ch : shifted ? ch.toUpperCase() : ch;
    onChange(`${value}${out}`.slice(0, maxLength));
    if (shifted && !symbols) setShifted(false);
  };

  const handleBackspace = () => {
    if (!value) return;
    const chars = Array.from(value);
    chars.pop();
    onChange(chars.join(''));
  };

  const row1 = symbols ? SYM_ROW_1 : ALPHA_ROW_1;
  const row2 = symbols ? SYM_ROW_2 : ALPHA_ROW_2;
  const row3 = symbols ? SYM_ROW_3 : ALPHA_ROW_3;

  return (
    <div
      data-chat-box="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-x-0 bottom-0 z-[95] flex flex-col border-t border-sky-400/75 bg-[#070a10]/96 px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] text-stone-100 shadow-[0_-14px_38px_rgba(0,0,0,0.92)] backdrop-blur-md"
    >
      {/* Top Preview & Mode Bar */}
      <div className="mx-auto mb-1.5 flex w-full max-w-3xl items-center gap-1.5">
        <div className="flex h-8 min-w-0 flex-1 items-center overflow-x-auto border border-stone-700 bg-black/85 px-2.5 text-xs text-white">
          {value ? (
            <span className="truncate font-mono">{value}</span>
          ) : (
            <span className="truncate text-stone-500">{placeholder}</span>
          )}
        </div>

        {onUseOsKeyboard && (
          <button
            type="button"
            onClick={onUseOsKeyboard}
            title="Switch to Device OS Keyboard (Landscape)"
            className="flex h-8 shrink-0 cursor-pointer items-center gap-1 border border-stone-600 bg-stone-900 px-2 text-[10px] font-bold text-stone-200 uppercase hover:border-sky-300 hover:text-sky-200"
          >
            <Keyboard className="h-3.5 w-3.5 text-sky-300" />
            <span>OS KB</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSubmit}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1 border border-emerald-400 bg-emerald-600/40 px-3 font-display text-xs font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/55"
        >
          <Send className="h-3 w-3" />
          <span>{submitLabel}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Hide horizontal keyboard"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-stone-900 text-stone-300 hover:border-red-400 hover:text-red-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Horizontal QWERTY Key Grid */}
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1 select-none">
        {/* Numbers */}
        <div className="grid grid-cols-10 gap-1">
          {NUM_ROW.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => appendChar(k)}
              className="flex h-7 cursor-pointer items-center justify-center border border-stone-700/90 bg-[#121722] text-[11px] font-bold text-stone-200 active:bg-sky-600/60"
            >
              {k}
            </button>
          ))}
        </div>

        {/* Row 1 */}
        <div className="grid grid-cols-10 gap-1">
          {row1.map((k) => {
            const label = symbols ? k : shifted ? k.toUpperCase() : k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => appendChar(k)}
                className="flex h-8 cursor-pointer items-center justify-center border border-stone-700 bg-[#161c28] text-xs font-bold text-white active:bg-sky-600/60"
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Row 2 */}
        <div className="mx-auto grid w-[92%] grid-cols-9 gap-1">
          {row2.map((k) => {
            const label = symbols ? k : shifted ? k.toUpperCase() : k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => appendChar(k)}
                className="flex h-8 cursor-pointer items-center justify-center border border-stone-700 bg-[#161c28] text-xs font-bold text-white active:bg-sky-600/60"
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Row 3: Shift + 7 keys + Backspace */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShifted((v) => !v)}
            className={`flex h-8 w-12 shrink-0 cursor-pointer items-center justify-center border text-[10px] font-bold uppercase ${
              shifted
                ? 'border-sky-300 bg-sky-500/35 text-sky-100'
                : 'border-stone-700 bg-[#11151f] text-stone-300'
            }`}
          >
            Shift
          </button>

          <div className="grid flex-1 grid-cols-7 gap-1">
            {row3.map((k) => {
              const label = symbols ? k : shifted ? k.toUpperCase() : k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => appendChar(k)}
                  className="flex h-8 cursor-pointer items-center justify-center border border-stone-700 bg-[#161c28] text-xs font-bold text-white active:bg-sky-600/60"
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="flex h-8 w-12 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-[#1b1418] text-red-200 active:bg-red-700/60"
          >
            <Delete className="h-4 w-4" />
          </button>
        </div>

        {/* Bottom Space & Symbols Row */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSymbols((v) => !v)}
            className="flex h-8 w-14 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-[#11151f] text-[10px] font-bold text-amber-200 uppercase"
          >
            {symbols ? 'ABC' : '?123'}
          </button>
          <button
            type="button"
            onClick={() => appendChar('.')}
            className="flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-[#161c28] text-xs font-bold"
          >
            .
          </button>
          <button
            type="button"
            onClick={() => appendChar(' ')}
            className="flex h-8 flex-1 cursor-pointer items-center justify-center border border-stone-600 bg-[#1a2232] text-[10px] font-bold tracking-widest text-stone-300 uppercase active:bg-sky-600/50"
          >
            Space
          </button>
          <button
            type="button"
            onClick={() => appendChar('/')}
            className="flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-[#161c28] text-xs font-bold"
          >
            /
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className="flex h-8 w-16 shrink-0 cursor-pointer items-center justify-center gap-1 border border-emerald-400/80 bg-emerald-950/60 text-[10px] font-bold text-emerald-100 uppercase active:bg-emerald-700"
          >
            <CornerDownLeft className="h-3.5 w-3.5" />
            <span>Go</span>
          </button>
        </div>
      </div>
    </div>
  );
}
