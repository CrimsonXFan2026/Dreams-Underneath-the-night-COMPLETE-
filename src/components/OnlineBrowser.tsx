import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Folder,
  Globe,
  Lock,
  Menu,
  Plus,
  Send,
  Settings,
  Skull,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ServerMenuModal from './ServerMenuModal';
import { User } from '../firebase';
import { hasBlockedTerms } from '../game/chatFilter';
import {
  ModerationRecord,
  formatComebackDate,
  getEffectiveModerationState,
  isOwnerAccount,
  submitPlayerAppeal,
  subscribeMyModeration,
} from '../game/moderationSync';
import {
  OnlineServerMode,
  ServerSummary,
  createOnlineRoom,
  deleteMyOnlineRoom,
  subscribeOnlineRooms,
  verifyRoomPin,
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
  const [createError, setCreateError] = useState<string | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomMode, setNewRoomMode] = useState<OnlineServerMode>('rp');
  const [newRoomMaxPlayers, setNewRoomMaxPlayers] = useState<number>(1);
  const [newRoomPin, setNewRoomPin] = useState('');

  const [pinPromptServer, setPinPromptServer] = useState<ServerSummary | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinChecking, setPinChecking] = useState(false);

  const [menuServer, setMenuServer] = useState<ServerSummary | null>(null);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const isOwner = isOwnerAccount(user);

  const handleQuickDeleteServer = async (srvId: string) => {
    if (deleteBusyId) return;
    setDeleteBusyId(srvId);
    try {
      await deleteMyOnlineRoom(srvId);
      setConfirmDeleteId(null);
    } finally {
      setDeleteBusyId(null);
    }
  };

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

  const myExistingServer =
    servers.find((s) => !s.permanent && s.hostUid && s.hostUid === user.uid) ?? null;

  const officialServers = servers.filter((s) => s.permanent);
  const creatorGroupsMap = new Map<string, { creatorKey: string; creatorName: string; servers: ServerSummary[] }>();
  for (const srv of servers) {
    if (srv.permanent) continue;
    const key = srv.hostUid || srv.hostName.toLowerCase();
    const existing = creatorGroupsMap.get(key);
    if (existing) {
      existing.servers.push(srv);
    } else {
      creatorGroupsMap.set(key, {
        creatorKey: key,
        creatorName: srv.hostName || 'Creator',
        servers: [srv],
      });
    }
  }
  const creatorFolders = Array.from(creatorGroupsMap.values()).sort((a, b) =>
    a.creatorName.localeCompare(b.creatorName)
  );

  const toggleFolder = (key: string) => {
    setOpenFolders((prev) => ({ ...prev, [key]: prev[key] === false ? true : false }));
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (creating || modState.blocked) return;
    const finalName = ensureAndLockUsername();
    if (!finalName) return;

    setCreating(true);
    setCreateError(null);
    try {
      const roomId = await createOnlineRoom(
        user,
        newRoomName,
        newRoomMode,
        finalName,
        Boolean(myExistingServer),
        newRoomPin,
        newRoomMaxPlayers
      );
      setCreateOpen(false);
      setNewRoomName('');
      setNewRoomMaxPlayers(1);
      setNewRoomPin('');
      onJoinServer({
        roomId,
        playerName: finalName,
        characterId,
        avatarSkin,
      });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create server.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = (srv: ServerSummary) => {
    if (modState.blocked) return;
    if (srv.playerCount >= srv.maxPlayers && srv.hostUid !== user.uid) return;
    const finalName = ensureAndLockUsername();
    if (!finalName) return;
    const bypassPin = srv.hostUid === user.uid || isOwnerAccount(user);
    if (srv.hasPin && !bypassPin) {
      setPinPromptServer(srv);
      setPinDraft('');
      setPinError(null);
      return;
    }
    onJoinServer({
      roomId: srv.id,
      playerName: finalName,
      characterId: characterId as AnimatronicId | 'guard',
      avatarSkin,
    });
  };

  const handleConfirmPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pinPromptServer || pinChecking) return;
    const finalName = ensureAndLockUsername();
    if (!finalName) return;
    setPinChecking(true);
    setPinError(null);
    try {
      const ok = await verifyRoomPin(pinPromptServer, pinDraft);
      if (!ok) {
        setPinError('Incorrect Room PIN. Ask the host for the right code.');
        return;
      }
      const target = pinPromptServer;
      setPinPromptServer(null);
      setPinDraft('');
      onJoinServer({
        roomId: target.id,
        playerName: finalName,
        characterId: characterId as AnimatronicId | 'guard',
        avatarSkin,
      });
    } finally {
      setPinChecking(false);
    }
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

        {/* + Create Online Server Button */}
        {!modState.blocked && (
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="flex min-h-[40px] cursor-pointer items-center gap-1.5 border border-emerald-300 bg-emerald-600/30 px-4 font-display text-sm font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/45"
          >
            <Plus className="h-4 w-4" />
            <span>{myExistingServer ? 'Manage / Replace Server' : 'Create Online Server'}</span>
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

          {/* Right Servers List: Official Servers + Creator Folders */}
          <div className="flex-1 space-y-4 overflow-y-auto border border-stone-800 bg-[#0b0d13]/85 p-3">
            {/* Official Servers */}
            {officialServers.length > 0 && (
              <section>
                <h2 className="mb-2 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                  Official Servers
                </h2>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {officialServers.map((srv) => {
                    const isInf = srv.mode === 'infection';
                    const isNightshift = srv.mode === 'nightshift';
                    const isFull = srv.playerCount >= srv.maxPlayers;
                    return (
                      <div
                        key={srv.id}
                        className={`flex items-center justify-between gap-2 border p-3.5 transition-colors ${
                          isInf
                            ? 'border-red-500/50 bg-red-950/15 hover:border-red-400'
                            : isNightshift
                            ? 'border-amber-500/50 bg-amber-950/15 hover:border-amber-400'
                            : 'border-sky-500/45 bg-sky-950/15 hover:border-sky-400'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                isInf
                                  ? 'bg-red-500/25 text-red-200'
                                  : isNightshift
                                  ? 'bg-amber-500/25 text-amber-200'
                                  : 'bg-sky-500/25 text-sky-200'
                              }`}
                            >
                              {isInf ? 'Infection' : isNightshift ? '3D Nightshift' : 'RP'}
                            </span>
                            <h3 className="truncate font-display text-base font-bold tracking-wide text-white uppercase">
                              {srv.name}
                            </h3>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-stone-400">
                            <span>Host: {srv.hostName}</span>
                            <span className="flex items-center gap-1 tabular-nums text-stone-200">
                              {isInf ? (
                                <Skull className="h-3 w-3 text-red-300" />
                              ) : (
                                <Users className={`h-3 w-3 ${isNightshift ? 'text-amber-300' : 'text-sky-300'}`} />
                              )}
                              {srv.playerCount}/{srv.maxPlayers}
                            </span>
                            {(srv.ratingCount ?? 0) > 0 && (
                              <span className="flex items-center gap-0.5 text-amber-300 tabular-nums">
                                <Star className="h-3 w-3 fill-amber-300" />
                                {srv.ratingAvg} ({srv.ratingCount})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMenuServer(srv)}
                            aria-label={`Options for ${srv.name}`}
                            title="Comment, Rate, or Report Server"
                            className="flex h-[40px] w-[38px] cursor-pointer items-center justify-center border border-stone-700 bg-black/50 text-stone-300 hover:border-amber-300 hover:text-amber-200"
                          >
                            <Menu className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isFull}
                            onClick={() => handleJoinRoom(srv)}
                            className={`min-h-[40px] cursor-pointer border px-4 font-display text-sm font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-45 ${
                              isInf
                                ? 'border-red-300 bg-red-600/35 text-red-100 hover:bg-red-500/50'
                                : isNightshift
                                ? 'border-amber-300 bg-amber-600/35 text-amber-100 hover:bg-amber-500/50'
                                : 'border-sky-300 bg-sky-600/35 text-sky-100 hover:bg-sky-500/50'
                            }`}
                          >
                            {isFull ? 'Full' : 'Join'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Player Creator Folders (1 server per creator) */}
            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                  Creator Folders ({creatorFolders.length})
                </h2>
                <span className="text-[10px] text-stone-500">1 server per creator</span>
              </div>

              {creatorFolders.length === 0 ? (
                <div className="border border-dashed border-stone-800 bg-black/40 p-5 text-center text-xs text-stone-500">
                  No player-created servers yet. Click Create Online Server to open your creator folder!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {creatorFolders.map((folder) => {
                    const primaryServer = folder.servers[0];
                    const isExpanded = openFolders[folder.creatorKey] !== false;
                    const isMine = primaryServer?.hostUid === user.uid;
                    return (
                      <div
                        key={folder.creatorKey}
                        className={`border ${
                          isMine
                            ? 'border-emerald-500/55 bg-emerald-950/15'
                            : 'border-amber-500/40 bg-amber-950/10'
                        }`}
                      >
                        {/* Folder Header with 3-lines Menu Button */}
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => toggleFolder(folder.creatorKey)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-amber-300" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-amber-300" />
                            )}
                            <Folder className="h-4 w-4 shrink-0 text-amber-300" />
                            <span className="truncate font-display text-sm font-bold tracking-wide text-amber-100 uppercase">
                              {folder.creatorName}
                            </span>
                            {isMine && (
                              <span className="shrink-0 bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200 uppercase">
                                Your Folder
                              </span>
                            )}
                            {(primaryServer?.ratingCount ?? 0) > 0 && (
                              <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                                <Star className="h-3 w-3 fill-amber-300" />
                                {primaryServer.ratingAvg}
                              </span>
                            )}
                          </button>

                          {primaryServer && (
                            <button
                              type="button"
                              onClick={() => setMenuServer(primaryServer)}
                              aria-label={`Folder options for ${folder.creatorName}`}
                              title="Report, Comment, or Rate Server"
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-black/60 text-stone-200 hover:border-amber-300 hover:text-amber-200"
                            >
                              <Menu className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        {/* Folder Contents */}
                        {isExpanded && (
                          <div className="space-y-2 border-t border-stone-800/80 bg-black/35 p-2.5">
                            {folder.servers.map((srv) => {
                              const isInf = srv.mode === 'infection';
                              const isNightshift = srv.mode === 'nightshift';
                              const isFull = srv.playerCount >= srv.maxPlayers && srv.hostUid !== user.uid;
                              return (
                                <div
                                  key={srv.id}
                                  className={`flex items-center justify-between gap-2 border p-3 transition-colors ${
                                    isInf
                                      ? 'border-red-500/45 bg-red-950/15 hover:border-red-400'
                                      : isNightshift
                                      ? 'border-amber-500/45 bg-amber-950/15 hover:border-amber-400'
                                      : 'border-sky-500/40 bg-sky-950/15 hover:border-sky-400'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                          isInf
                                            ? 'bg-red-500/25 text-red-200'
                                            : isNightshift
                                            ? 'bg-amber-500/25 text-amber-200'
                                            : 'bg-sky-500/25 text-sky-200'
                                        }`}
                                      >
                                        {isInf ? 'Infection' : isNightshift ? '3D Nightshift' : 'RP'}
                                      </span>
                                      <h3 className="truncate font-display text-base font-bold tracking-wide text-white uppercase">
                                        {srv.name}
                                      </h3>
                                      {srv.hasPin && (
                                        <span
                                          title="PIN Locked (Friends Only)"
                                          className="inline-flex shrink-0 items-center gap-0.5 border border-amber-400/60 bg-amber-950/50 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 uppercase"
                                        >
                                          <Lock className="h-2.5 w-2.5" />
                                          PIN
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-stone-400">
                                      <span className="flex items-center gap-1 tabular-nums text-stone-200">
                                        {isInf ? (
                                          <Skull className="h-3 w-3 text-red-300" />
                                        ) : (
                                          <Users className={`h-3 w-3 ${isNightshift ? 'text-amber-300' : 'text-sky-300'}`} />
                                        )}
                                        {srv.playerCount}/{srv.maxPlayers}
                                      </span>
                                      {(srv.ratingCount ?? 0) > 0 && (
                                        <span className="flex items-center gap-0.5 text-amber-300 tabular-nums">
                                          <Star className="h-3 w-3 fill-amber-300" />
                                          {srv.ratingAvg} ({srv.ratingCount})
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    {(isOwner || srv.hostUid === user.uid) && !srv.permanent && (
                                      confirmDeleteId === srv.id ? (
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            disabled={deleteBusyId === srv.id}
                                            onClick={() => void handleQuickDeleteServer(srv.id)}
                                            className="min-h-[38px] cursor-pointer border border-red-400 bg-red-600/50 px-2 text-[10px] font-bold text-white uppercase hover:bg-red-500/70 disabled:opacity-50"
                                          >
                                            {deleteBusyId === srv.id ? '...' : 'Del'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(null)}
                                            className="min-h-[38px] cursor-pointer border border-stone-600 bg-black/70 px-2 text-[10px] font-bold text-stone-300 uppercase"
                                          >
                                            No
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(srv.id)}
                                          aria-label={`Delete ${srv.name}`}
                                          title={isOwner && srv.hostUid !== user.uid ? "Delete User's Server (Owner)" : 'Delete My Server'}
                                          className="flex h-[38px] w-[36px] cursor-pointer items-center justify-center border border-red-500/60 bg-red-950/45 text-red-200 hover:border-red-300 hover:bg-red-900/60"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      )
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setMenuServer(srv)}
                                      aria-label={`Options for ${srv.name}`}
                                      title="Comment, Rate, Edit, or Report Server"
                                      className="flex h-[38px] w-[36px] cursor-pointer items-center justify-center border border-stone-700 bg-black/50 text-stone-300 hover:border-amber-300 hover:text-amber-200"
                                    >
                                      <Menu className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isFull}
                                      onClick={() => handleJoinRoom(srv)}
                                      className={`min-h-[38px] cursor-pointer border px-4 font-display text-sm font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-45 ${
                                        isInf
                                          ? 'border-red-300 bg-red-600/35 text-red-100 hover:bg-red-500/50'
                                          : isNightshift
                                          ? 'border-amber-300 bg-amber-600/35 text-amber-100 hover:bg-amber-500/50'
                                          : 'border-sky-300 bg-sky-600/35 text-sky-100 hover:bg-sky-500/50'
                                      }`}
                                    >
                                      {isFull ? 'Full' : 'Join'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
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
              {myExistingServer && (
                <div className="border border-amber-500/60 bg-amber-950/30 p-2.5 text-xs text-amber-100">
                  Only <strong>1 server per creator</strong> is allowed. Creating a new server will replace{' '}
                  <strong>{myExistingServer.name}</strong> in your creator folder.
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-300 uppercase">
                  Server Name
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value.slice(0, 36))}
                  placeholder={
                    newRoomMode === 'infection'
                      ? "e.g. Foxy's Infection Brawl"
                      : newRoomMode === 'nightshift'
                      ? "e.g. 3D Nightshift Squad"
                      : "e.g. Freddy's Night RP"
                  }
                  className="h-10 w-full border border-stone-700 bg-black px-3 text-sm text-white focus:border-emerald-400 focus:outline-none select-text"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-300 uppercase">
                  Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewRoomMode('rp')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      newRoomMode === 'rp'
                        ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">RP</div>
                    <div className="text-[10px] leading-tight">Town, hotel &amp; chat</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewRoomMode('infection')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      newRoomMode === 'infection'
                        ? 'border-red-300 bg-red-500/25 text-red-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">Infection</div>
                    <div className="text-[10px] leading-tight">PvP &amp; bot respawn</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewRoomMode('nightshift')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      newRoomMode === 'nightshift'
                        ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">3D Nightshift</div>
                    <div className="text-[10px] leading-tight">Work pizzeria co-op</div>
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="create-max-players" className="text-xs font-bold text-stone-300 uppercase">
                    Max Players
                  </label>
                  <span className="border border-emerald-400/60 bg-emerald-950/50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-200 tabular-nums">
                    {newRoomMaxPlayers} / 20
                  </span>
                </div>
                <input
                  id="create-max-players"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={newRoomMaxPlayers}
                  onChange={(e) => setNewRoomMaxPlayers(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  aria-label="Max Players"
                  className="h-2 w-full cursor-pointer accent-emerald-400"
                />
                <div className="mt-1 flex justify-between text-[10px] font-bold text-stone-400 tabular-nums">
                  <span>1</span>
                  <span>5</span>
                  <span>10</span>
                  <span>15</span>
                  <span>20</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-300 uppercase">
                  Friends-Only PIN (Optional · 4–6 Digits)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={newRoomPin}
                  onChange={(e) => setNewRoomPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Leave blank for open server"
                  className="h-10 w-full border border-stone-700 bg-black px-3 font-mono text-sm tracking-[0.2em] text-amber-200 placeholder:tracking-normal placeholder:text-stone-500 focus:border-amber-400 focus:outline-none select-text"
                />
              </div>

              {createError && (
                <p className="text-xs font-semibold text-red-400">{createError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={creating}
              className="mt-5 min-h-[44px] w-full cursor-pointer border border-emerald-300 bg-emerald-600/35 font-display text-base font-bold tracking-wider text-emerald-100 uppercase hover:bg-emerald-500/50 disabled:opacity-50"
            >
              {creating
                ? 'Creating...'
                : myExistingServer
                ? 'Replace My Server & Enter'
                : 'Create & Enter'}
            </button>
          </form>
        </div>
      )}

      {/* Room PIN Entry Prompt */}
      {pinPromptServer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enter Room PIN"
          className="fixed inset-0 z-55 flex items-center justify-center bg-black/84 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleConfirmPin}
            className="w-full max-w-xs border border-amber-400/70 bg-[#0b0e14] p-4 text-stone-100 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-stone-800 pb-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-300" />
                <h2 className="font-display text-base font-bold tracking-wider uppercase">
                  Friends-Only PIN
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPinPromptServer(null)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-stone-300">
              Enter the room PIN for <strong>{pinPromptServer.name}</strong>.
            </p>
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoFocus
              value={pinDraft}
              onChange={(e) => {
                setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 6));
                setPinError(null);
              }}
              placeholder="PIN"
              className="h-11 w-full border border-amber-400/60 bg-black px-3 text-center font-mono text-lg font-bold tracking-[0.25em] text-amber-100 focus:outline-2 focus:outline-amber-300 select-text"
            />
            {pinError && <p className="mt-2 text-xs font-semibold text-red-400">{pinError}</p>}
            <button
              type="submit"
              disabled={pinChecking || pinDraft.length < 4}
              className="mt-4 min-h-[40px] w-full cursor-pointer border border-amber-300 bg-amber-600/35 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/50 disabled:opacity-45"
            >
              {pinChecking ? 'Checking...' : 'Unlock & Join'}
            </button>
          </form>
        </div>
      )}

      {/* 3-Lines Server Menu Modal (Comments / 1-5 Star Rating / Report to Owner / Delete) */}
      <ServerMenuModal
        server={menuServer}
        user={user}
        playerName={effectivePlayerName || user.displayName || 'Player'}
        onClose={() => setMenuServer(null)}
      />
    </div>
  );
}
