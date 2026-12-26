import { useState } from 'react';
import { CheckCircle2, Cloud, LogOut, ShieldCheck, X } from 'lucide-react';
import { User, signInWithAppleAccount, signInWithGoogleAccount, signOutAccount } from '../firebase';

interface AccountModalProps {
  open: boolean;
  user: User | null;
  authReady: boolean;
  requireForOnline?: boolean;
  onClose: () => void;
  onSignedIn?: (user: User) => void;
}

export default function AccountModal({
  open,
  user,
  authReady,
  requireForOnline = false,
  onClose,
  onSignedIn,
}: AccountModalProps) {
  const [busy, setBusy] = useState<'none' | 'google' | 'apple' | 'signout'>('none');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogle = async () => {
    setErrorMsg(null);
    setBusy('google');
    try {
      const signedUser = await signInWithGoogleAccount();
      onSignedIn?.(signedUser);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Sign-in was cancelled. Try again when ready.');
      } else {
        setErrorMsg('Google sign-in could not complete. Please allow popups and try again.');
      }
    } finally {
      setBusy('google');
      setBusy('none');
    }
  };

  const handleApple = async () => {
    setErrorMsg(null);
    setBusy('apple');
    try {
      const signedUser = await signInWithAppleAccount();
      onSignedIn?.(signedUser);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Apple Sign-In is not enabled in the Firebase console yet. Enable Apple under Authentication -> Sign-in method, or use Sign in with Google above!'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Apple sign-in was cancelled.');
      } else {
        setErrorMsg('Apple sign-in could not complete. Use Sign in with Google for instant access.');
      }
    } finally {
      setBusy('none');
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setBusy('signout');
    try {
      await signOutAccount();
    } finally {
      setBusy('none');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 px-[max(0.75rem,env(safe-area-inset-left))] py-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-sm"
    >
      <div className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-md overflow-y-auto border border-sky-500/60 bg-[#0b0d13] p-5 text-stone-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-300" />
            <h2 className="font-display text-xl font-bold tracking-wider uppercase sm:text-2xl">
              {requireForOnline ? 'Account Required for Online' : 'Player Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!authReady ? (
          <div className="py-8 text-center text-xs tracking-wider text-stone-400 uppercase">
            Checking your account...
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 border border-emerald-500/45 bg-emerald-950/20 p-3.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Player'}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-emerald-300/70 object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-300/70 bg-emerald-900/50 font-display text-xl font-bold text-emerald-100">
                  {(user.displayName || user.email || 'G')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-display text-lg font-bold text-white uppercase">
                    {user.displayName || 'Night Guard'}
                  </span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                </div>
                <div className="truncate text-xs text-stone-300">{user.email}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-emerald-300 uppercase">
                  <Cloud className="h-3 w-3" />
                  <span>Recognized · Cloud Save &amp; Online Unlocked</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {requireForOnline ? (
                <button
                  type="button"
                  onClick={() => onSignedIn?.(user)}
                  className="min-h-[42px] flex-1 cursor-pointer border border-purple-300 bg-purple-600/35 px-4 font-display text-base font-bold tracking-wider text-purple-100 uppercase hover:bg-purple-500/50"
                >
                  Enter Online
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] flex-1 cursor-pointer border border-sky-300 bg-sky-600/30 px-4 font-display text-base font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-500/45"
                >
                  Done
                </button>
              )}

              <button
                type="button"
                disabled={busy === 'signout'}
                onClick={handleSignOut}
                className="flex min-h-[42px] cursor-pointer items-center gap-1.5 border border-stone-600 bg-black/70 px-4 text-xs font-bold tracking-wider text-stone-300 uppercase hover:border-red-400 hover:text-red-200 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <p className="text-xs leading-relaxed text-stone-300">
              {requireForOnline
                ? 'Sign in with your Google or Apple account so Online recognizes you, saves your nights and settings, and lets you play everything across sessions.'
                : 'Sign in so the game recognizes your profile and automatically saves your nights cleared, Freedom Mode cash/stats, and control settings.'}
            </p>

            <button
              type="button"
              disabled={busy !== 'none'}
              onClick={handleGoogle}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 border border-white/80 bg-white px-4 font-display text-base font-bold tracking-wider text-black uppercase transition-colors hover:bg-stone-200 disabled:opacity-50"
            >
              <span>{busy === 'google' ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            <button
              type="button"
              disabled={busy !== 'none'}
              onClick={handleApple}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 border border-stone-500 bg-black px-4 font-display text-base font-bold tracking-wider text-white uppercase transition-colors hover:border-stone-300 hover:bg-stone-900 disabled:opacity-50"
            >
              <span>{busy === 'apple' ? 'Signing in...' : 'Sign in with Apple'}</span>
            </button>

            {errorMsg && (
              <div className="border border-red-500/60 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
