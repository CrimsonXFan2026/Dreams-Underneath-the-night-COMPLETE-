import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Plus,
  Send,
  Settings,
  Skull,
  Users,
  X,
} from 'lucide-react';
import { User } from '../firebase';
import { hasBlockedTerms } from '../game/chatFilter';
import {
  ModerationRecord,
  formatComebackDate,
  getEffectiveModerationState,
  submitPlayerAppeal,
  subscribeMyModeration,
} from '../game/moderationSync';
import {
  OnlineServerMode,
  ServerSummary,
  createOnlineRoom,
  subscribeOnlineRooms,
} from '../game/onlineSync';
import { getAvatarSkin, hexNumToCss } from '../game/avatarSkins';
import { ANIMATRONIC_NAMES, AnimatronicId } from '../game/types';

export type { ServerSummary };

export interface OnlineJoinConfig {
  roomId: string;
  playerName: string;
  characterId: string;
  avatarSkin: string;
}

interface OnlineBrowserProps {
  user: User;
  lockedUsername: string;
  avatarSkin: string;
  onLockUsername: (username: string) => void;
  onOpenSkinPicker: () => void;
  onOpenSettings: () => void;
  onBack: () => void;
  onOpenAccount: () => void;
  onJoinServer: (cfg: OnlineJoinConfig) => void;
}

const NAME_STORAGE_KEY = 'dutn_online_name_v1';

const PLAYABLE_AVATARS: { id: string; label: string }[] = [
  { id: 'guard', label: 'Night Guard' },
  { id: 'freddy', label: ANIMATRONIC_NAMES.freddy },
  { id: 'bonnie', label: ANIMATRONIC_NAMES.bonnie },
  { id: 'chica', label: ANIMATRONIC_NAMES.chica },
  { id: 'foxy', label: ANIMATRONIC_NAMES.foxy },
  { id: 'springtrap', label: ANIMATRONIC_NAMES.springtrap },
  { id: 'fredbear', label: ANIMATRONIC_NAMES.fredbear },
  { id: 'w_golden_freddy', label: ANIMATRONIC_NAMES.w_golden_freddy },
];

export default function OnlineBrowser({
  user,
  lockedUsername,
  avatarSkin,
  onLockUsername,
  onOpenSkinPicker,
  onOpenSettings,
  onBack,
  onOpenAccount,
  onJoinServer,
}: OnlineBrowserProps) {
  const [servers, setServers] = useState<ServerSummary[]>([]);
  const [connected, setConnected] = useState(false);
  const [draftName, setDraftName] = useState(() => {
    if (lockedUsername) return lockedUsername;
    const accountDefault = (user.displayName || user.email?.split('@')[0] || '').trim().slice(0, 20);
    if (accountDefault) return accountDefault;
    try {
      return window.localStorage.getItem(NAME_STORAGE_KEY) || `Guard${Math.floor(100 + Math.random() * 900)}`;
    } catch {
      return 'NightGuard';
    }
  });
  const [nameError, setNameError] = useState<string | null>(null);
  const [characterId, setCharacterId] = useState<string>('guard');
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomMode, setNewRoomMode] = useState<OnlineServerMode>('rp');

  const [modRecord, setModRecord] = useState<ModerationRecord | null>(null);
  const [appealDraft, setAppealDraft] = useState('');
  const [appealSending, setAppealSending] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [appealSuccess, setAppealSuccess] = useState(false);

  const isNameLocked = Boolean(lockedUsername && lockedUsername.trim().length >= 2);
  const effectivePlayerName = isNameLocked ? lockedUsername.trim().slice(0, 20) : draftName.trim().slice(0, 20);

  useEffect(() => {
    if (isNameLocked) {
      setDraftName(lockedUsername.trim().slice(0, 20));
    }
  }, [isNameLocked, lockedUsername]);

  useEffect(() => {
    if (!effectivePlayerName) return;
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, effectivePlayerName);
    } catch {
      // ignore storage errors
    }
  }, [effectivePlayerName]);

  useEffect(() => {
    const unsub = subscribeOnlineRooms(user, (list) => {
      setServers(list);
      setConnected(true);
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    return subscribeMyModeration(user.uid, setModRecord);
  }, [user.uid]);

  const modState = getEffectiveModerationState(modRecord);

  const ensureAndLockUsername = (): string | null => {
    const chosen = (isNameLocked ? lockedUsername : draftName).trim().slice(0, 20);
    if (chosen.length < 2) {
      setNameError('Enter at least 2 characters for your username.');
      return null;
    }
    if (hasBlockedTerms(chosen, true)) {
      setNameError('Username blocked by safety filter. Pick another.');
      return null;
    }
    setNameError(null);
    if (!isNameLocked) {
      onLockUsername(chosen);
    }
    return chosen;
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (creating || modState.blocked) return;
    const finalName = ensureAndLockUsername();
    if (!finalName) return;

    setCreating(true);
    try {
      const roomId = await createOnlineRoom(user, newRoomName, newRoomMode, finalName);
      setCreateOpen(false);
      onJoinServer({
        roomId,
        playerName: finalName,
        characterId,
        avatarSkin,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = (srv: ServerSummary) => {
    if (modState.blocked) return;
    const finalName = ensureAndLockUsername();
    if (!finalName) return;
    onJoinServer({
      roomId: srv.id,
      playerName: finalName,
      characterId: characterId as AnimatronicId | 'guard',
      avatarSkin,
    });
  };

  const handleAppealSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (appealSending) return;
    setAppealError(null);
    setAppealSending(true);
    try {
      await submitPlayerAppeal(user, appealDraft);
      setAppealSuccess(true);
      setAppealDraft('');
    } catch (err) {
      setAppealError(err instanceof Error ? err.message : 'Failed to submit appeal.');
    } finally {
      setAppealSending(false);
    }
  };

  return (
    <div className="relative flex h-dvh w-dvw flex-col overflow-hidden bg-[#06070b] text-stone-100">
      <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-20" />

      {/* Top Header */}
      <div
        className="relative z-10 flex items-center justify-between border-b border-stone-800 bg-black/80 px-4 py-3 sm:px-6"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-stone-700 px-3 text-xs font-bold uppercase hover:border-amber-300 hover:text-amber-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-purple-300" />
            <h1 className="font-display text-xl font-bold tracking-wider uppercase sm:text-2xl">
              Online Servers &amp; RPs
            </h1>
          </div>
        </div>

        {/* + Create RP / Infection Server Button */}
        {!modState.blocked && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 border border-emerald-300 bg-emerald-600/30 px-4 font-display text-sm font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/45"
          >
            <Plus className="h-4 w-4" />
            <span>Create RP / Infection</span>
          </button>
        )}
      </div>

      {/* Main Content */}
      {modState.blocked ? (
        <div className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto p-3 sm:p-4">
          <div className="max-h-[calc(var(--app-h)*0.86)] w-full max-w-lg overflow-y-auto border border-red-500/70 bg-[#12080b]/95 p-5 text-stone-100 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-center gap-3 border-b border-red-500/35 pb-3">
              {modState.isPermanent ? (
                <Ban className="h-7 w-7 shrink-0 text-red-400" />
              ) : modState.record.status === 'suspended' ? (
                <Clock className="h-7 w-7 shrink-0 text-amber-300" />
              ) : (
                <AlertTriangle className="h-7 w-7 shrink-0 text-red-400" />
              )}
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wider text-red-200 uppercase">
                  {modState.isPermanent
                    ? 'Permanently Banned'
                    : modState.record.status === 'suspended'
                    ? 'Account Suspended'
                    : 'Account Banned'}
                </h2>
                <p className="text-xs text-stone-400">Player: {modState.record.playerName}</p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="border border-stone-800 bg-black/60 p-3">
                <div className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">Reason</div>
                <div className="mt-1 text-stone-100">
                  {modState.record.reason || 'Rule violation reported in Online Mode.'}
                </div>
              </div>

              {modState.record.status === 'suspended' && modState.record.suspendedUntilMs > 0 && (
                <div className="border border-amber-500/50 bg-amber-950/30 p-3">
                  <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                    Comeback Date &amp; Time
                  </div>
                  <div className="mt-1 font-display text-lg font-bold text-amber-100">
                    {formatComebackDate(modState.record.suspendedUntilMs)}
                  </div>
                </div>
              )}

              {modState.isPermanent ? (
                <div className="border border-red-600/60 bg-red-950/50 p-3 text-xs font-semibold text-red-200">
                  This permanent ban cannot be appealed. You will not be able to return to Online servers.
                </div>
              ) : modState.record.appealStatus === 'pending' || appealSuccess ? (
                <div className="border border-sky-500/50 bg-sky-950/30 p-3 text-xs text-sky-100">
                  <div className="font-bold uppercase text-sky-300">Appeal Pending Owner Review</div>
                  <p className="mt-1 text-stone-300">
                    Your appeal has been sent to the Owner Panel. Check back after review.
                  </p>
                </div>
              ) : modState.canAppeal ? (
                <form onSubmit={handleAppealSubmit} className="space-y-2.5 border-t border-stone-800 pt-3">
                  <label className="block text-xs font-bold tracking-wider text-stone-300 uppercase">
                    Submit an Appeal to the Owner
                  </label>
                  <textarea
                    value={appealDraft}
                    onChange={(e) => setAppealDraft(e.target.value.slice(0, 400))}
                    rows={3}
                    maxLength={400}
                    placeholder="Explain what happened and why you should be unbanned..."
                    className="w-full border border-stone-700 bg-black p-2.5 text-xs text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none select-text"
                  />
                  {appealError && <p className="text-xs font-semibold text-red-400">{appealError}</p>}
                  <button
                    type="submit"
                    disabled={appealSending || appealDraft.trim().length < 3}
                    className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 border border-sky-400 bg-sky-600/30 font-display text-sm font-bold tracking-wider text-sky-100 uppercase hover:bg-sky-500/45 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    <span>{appealSending ? 'Sending Appeal...' : 'Send Appeal'}</span>
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="relative z-10 flex flex-1 flex-row gap-3 overflow-hidden p-3 sm:p-5"
          style={{ paddingBottom: 'max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem))' }}
        >
          {/* Left Profile Column (always horizontal side-by-side) */}
          <div className="flex w-60 shrink-0 flex-col gap-2.5 overflow-y-auto border border-stone-800 bg-[#0b0d13]/90 p-3 sm:w-64 sm:gap-3 sm:p-3.5">
            <button
              type="button"
              onClick={onOpenAccount}
              className="flex cursor-pointer items-center gap-2 border border-emerald-500/45 bg-emerald-950/25 px-2.5 py-2 text-left transition-colors hover:border-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-emerald-100">
                  {user.displayName || 'Verified Account'}
                </div>
                <div className="truncate text-[9px] text-stone-400">{user.email}</div>
              </div>
            </button>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                  Your Online Username
                </label>
                {isNameLocked && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-300 uppercase">
                    <Lock className="h-3 w-3" />
                    Locked
                  </span>
                )}
              </div>

              {isNameLocked ? (
                <div className="space-y-1.5">
                  <div className="flex h-9 items-center justify-between border border-amber-500/50 bg-black/80 px-2.5 text-xs font-bold text-amber-100">
                    <span className="truncate">{lockedUsername}</span>
                    <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 border border-stone-700 bg-black/50 py-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase hover:border-sky-400"
                  >
                    <Settings className="h-3 w-3" />
                    <span>Change in Settings</span>
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(e.target.value.slice(0, 20));
                      setNameError(null);
                    }}
                    maxLength={20}
                    className="h-9 w-full border border-stone-700 bg-black px-2.5 text-xs text-white focus:border-sky-400 focus:outline-none select-text"
                  />
                  <p className="mt-1 text-[10px] text-stone-500">
                    Locks once you join or create a server (changeable later in Settings).
                  </p>
                </>
              )}
              {nameError && <p className="mt-1 text-[10px] font-semibold text-red-400">{nameError}</p>}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                Character Skin (25 Humans)
              </label>
              <div className="flex items-center justify-between gap-2 border border-stone-700 bg-black/75 px-2.5 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-5 w-5 shrink-0 border border-white/25"
                    style={{ backgroundColor: hexNumToCss(getAvatarSkin(avatarSkin).shirtColor) }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-stone-100">
                      {getAvatarSkin(avatarSkin).name}
                    </div>
                    <div className="truncate text-[9px] text-stone-400">
                      {getAvatarSkin(avatarSkin).role}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenSkinPicker}
                  className="shrink-0 cursor-pointer border border-sky-400/70 bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-100 uppercase hover:bg-sky-500/40"
                >
                  Change Skin
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                RP Form (Human Skin or Bot)
              </label>
              <select
                value={characterId}
                onChange={(e) => setCharacterId(e.target.value)}
                className="h-9 w-full border border-stone-700 bg-black px-2 text-xs text-white focus:border-sky-400 focus:outline-none"
              >
                {PLAYABLE_AVATARS.map((av) => (
                  <option key={av.id} value={av.id}>
                    {av.id === 'guard' ? `Human: ${getAvatarSkin(avatarSkin).name}` : av.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-stone-500">
                In Infection mode, everyone spawns in their human skin and retries as a random animatronic if eliminated!
              </p>
            </div>

            <div className="mt-auto border-t border-stone-800 pt-2 text-[11px] text-stone-400">
              Connection:{' '}
              {connected ? (
                <span className="font-bold text-emerald-300">Live</span>
              ) : (
                <span className="text-amber-300">Connecting...</span>
              )}
            </div>
          </div>

          {/* Right Servers List */}
          <div className="flex-1 overflow-y-auto border border-stone-800 bg-[#0b0d13]/85 p-3">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {servers.map((srv) => {
                const isInf = srv.mode === 'infection';
                return (
                  <div
                    key={srv.id}
                    className={`flex items-center justify-between gap-3 border p-3.5 transition-colors ${
                      isInf
                        ? 'border-red-500/50 bg-red-950/15 hover:border-red-400'
                        : 'border-sky-500/45 bg-sky-950/15 hover:border-sky-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isInf ? 'bg-red-500/25 text-red-200' : 'bg-sky-500/25 text-sky-200'
                          }`}
                        >
                          {isInf ? 'Infection' : 'RP'}
                        </span>
                        <h3 className="truncate font-display text-base font-bold tracking-wide text-white uppercase">
                          {srv.name}
                        </h3>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-stone-400">
                        <span>Host: {srv.hostName}</span>
                        <span className="flex items-center gap-1 tabular-nums text-stone-200">
                          {isInf ? (
                            <Skull className="h-3 w-3 text-red-300" />
                          ) : (
                            <Users className="h-3 w-3 text-sky-300" />
                          )}
                          {srv.playerCount}/{srv.maxPlayers}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleJoinRoom(srv)}
                      className={`min-h-[40px] shrink-0 cursor-pointer border px-4 font-display text-sm font-bold tracking-wider uppercase ${
                        isInf
                          ? 'border-red-300 bg-red-600/35 text-red-100 hover:bg-red-500/50'
                          : 'border-sky-300 bg-sky-600/35 text-sky-100 hover:bg-sky-500/50'
                      }`}
                    >
                      Join
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Create RP / Infection Modal */}
      {createOpen && !modState.blocked && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[calc(var(--app-h)*0.92)] w-full max-w-md overflow-y-auto border border-emerald-400/60 bg-[#0b0e14] p-4 text-stone-100 shadow-2xl sm:p-5"
          >
            <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-3">
              <h2 className="font-display text-xl font-bold tracking-wider uppercase">
                Create Online Server
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-300 uppercase">
                  Server Name
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value.slice(0, 36))}
                  placeholder={newRoomMode === 'infection' ? "e.g. Foxy's Infection Brawl" : "e.g. Freddy's Night RP"}
                  className="h-10 w-full border border-stone-700 bg-black px-3 text-sm text-white focus:border-emerald-400 focus:outline-none select-text"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-300 uppercase">
                  Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewRoomMode('rp')}
                    className={`cursor-pointer border p-3 text-left transition-colors ${
                      newRoomMode === 'rp'
                        ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-base font-bold uppercase">RP</div>
                    <div className="text-[10px]">Drive, explore beyond town &amp; chat</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewRoomMode('infection')}
                    className={`cursor-pointer border p-3 text-left transition-colors ${
                      newRoomMode === 'infection'
                        ? 'border-red-300 bg-red-500/25 text-red-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-base font-bold uppercase">Infection</div>
                    <div className="text-[10px]">Fight players &amp; Retry as random animatronic</div>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 min-h-[44px] w-full cursor-pointer border border-emerald-300 bg-emerald-600/35 font-display text-base font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/50"
            >
              Create &amp; Enter
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
