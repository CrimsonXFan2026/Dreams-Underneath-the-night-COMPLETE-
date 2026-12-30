import { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  KeyRound,
  Lock,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import CodesPanel from './CodesPanel';
import { User } from '../firebase';
import {
  ModerationRecord,
  PlayerReport,
  applyModerationAction,
  formatComebackDate,
  isOwnerAccount,
  markReportStatus,
  resolveAppeal,
  subscribeOwnerModerations,
  subscribeOwnerReports,
} from '../game/moderationSync';
import {
  ServerComment,
  ServerSummary,
  deleteMyOnlineRoom,
  deleteServerComment,
  subscribeOnlineRooms,
  subscribeServerComments,
} from '../game/onlineSync';
import {
  ASSETS,
  AnimatronicId,
  ExtraModifiers,
} from '../game/types';

interface OwnerPanelProps {
  open: boolean;
  user?: User | null;
  onClose: () => void;
  unlocked: boolean;
  onUnlock: (pin: string) => boolean;
  modifiers: ExtraModifiers;
  onChangeModifiers: (m: ExtraModifiers) => void;
  freezeAi: boolean;
  onToggleFreezeAi: () => void;
  inGame: boolean;
  onOpenCustomNight: () => void;
  onStartFreeRoam: () => void;
  onUnlockAllNights: () => void;
  onSkipToSixAm: () => void;
  onRefillPower: () => void;
  onFixLight: () => void;
  onForceLightFail: () => void;
  onRepelAll: () => void;
  onTestJumpscare: (id: AnimatronicId) => void;
}

function defaultComebackValue(): string {
  const d = new Date(Date.now() + 24 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function OwnerPanel({
  open,
  user = null,
  onClose,
  unlocked,
  onUnlock,
  modifiers,
  onChangeModifiers,
  freezeAi,
  onToggleFreezeAi,
  inGame,
  onOpenCustomNight,
  onStartFreeRoam,
  onUnlockAllNights,
  onSkipToSixAm,
  onRefillPower,
  onFixLight,
  onForceLightFail,
  onRepelAll,
  onTestJumpscare,
}: OwnerPanelProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [bookPage, setBookPage] = useState<1 | 2 | 3 | 4>(1);

  const [reports, setReports] = useState<PlayerReport[]>([]);
  const [moderations, setModerations] = useState<ModerationRecord[]>([]);
  const [servers, setServers] = useState<ServerSummary[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [roomComments, setRoomComments] = useState<ServerComment[]>([]);
  const [targetUid, setTargetUid] = useState('');
  const [targetName, setTargetName] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [comebackValue, setComebackValue] = useState<string>(() => defaultComebackValue());
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [modBusy, setModBusy] = useState(false);
  const [modFeedback, setModFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const isOwner = isOwnerAccount(user);
  const canSeeModerationPage = isOwner && unlocked;

  useEffect(() => {
    if (!open || !canSeeModerationPage) {
      setBookPage(1);
      setModFeedback(null);
      setSelectedRoomId(null);
      setRoomComments([]);
    }
  }, [open, canSeeModerationPage]);

  useEffect(() => {
    if (!open || !canSeeModerationPage || (bookPage !== 2 && bookPage !== 4) || !user) return;
    const unsubReports = subscribeOwnerReports(user, setReports);
    const unsubMods = subscribeOwnerModerations(user, setModerations);
    return () => {
      unsubReports();
      unsubMods();
    };
  }, [open, canSeeModerationPage, bookPage, user]);

  useEffect(() => {
    if (!open || !canSeeModerationPage || bookPage !== 4 || !user) return;
    const unsubRooms = subscribeOnlineRooms(user, (list) => {
      setServers(list);
      setSelectedRoomId((prev) => prev && list.some((r) => r.id === prev) ? prev : list[0]?.id ?? null);
    });
    return unsubRooms;
  }, [open, canSeeModerationPage, bookPage, user]);

  useEffect(() => {
    if (!open || !canSeeModerationPage || bookPage !== 4 || !selectedRoomId) {
      setRoomComments([]);
      return;
    }
    return subscribeServerComments(selectedRoomId, setRoomComments);
  }, [open, canSeeModerationPage, bookPage, selectedRoomId]);

  if (!open) return null;

  const submitPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUnlock(pinInput.trim())) {
      setPinError(false);
      setPinInput('');
    } else {
      setPinError(true);
    }
  };

  const handleIssueModeration = async (action: 'suspend' | 'ban' | 'permanent_ban' | 'unban') => {
    if (!user || !canSeeModerationPage || modBusy) return;
    const uidClean = targetUid.trim();
    if (!uidClean) {
      setModFeedback({ ok: false, msg: 'Select a report or enter a Player UID first.' });
      return;
    }

    let untilMs = 0;
    if (action === 'suspend') {
      const parsed = Date.parse(comebackValue);
      if (!Number.isFinite(parsed) || parsed <= Date.now() + 60_000) {
        setModFeedback({ ok: false, msg: 'Pick a future comeback date & time.' });
        return;
      }
      untilMs = parsed;
    }

    setModBusy(true);
    setModFeedback(null);
    try {
      await applyModerationAction({
        ownerUser: user,
        targetUid: uidClean,
        playerName: targetName.trim() || 'Player',
        action,
        reason: actionReason.trim() || (action === 'unban' ? '' : 'Violated server rules'),
        suspendedUntilMs: untilMs,
      });
      if (selectedReportId && action !== 'unban') {
        await markReportStatus(user, selectedReportId, 'actioned');
      }
      const label =
        action === 'suspend'
          ? `Suspended until ${formatComebackDate(untilMs)}`
          : action === 'permanent_ban'
          ? 'Permanently banned (never come back)'
          : action === 'ban'
          ? 'Banned (appealable)'
          : 'Unbanned / restored';
      setModFeedback({ ok: true, msg: `${targetName.trim() || uidClean}: ${label}` });
      if (action === 'unban') {
        setSelectedReportId(null);
      }
    } catch (err) {
      setModFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setModBusy(false);
    }
  };

  const handleResolveAppeal = async (rec: ModerationRecord, accept: boolean) => {
    if (!user || !canSeeModerationPage || modBusy) return;
    setModBusy(true);
    setModFeedback(null);
    try {
      await resolveAppeal(
        user,
        rec,
        accept,
        accept ? undefined : `${rec.reason || 'Ban upheld'} — Appeal denied (Permanent Ban)`
      );
      setModFeedback({
        ok: true,
        msg: accept
          ? `Accepted appeal for ${rec.playerName} — account restored.`
          : `Denied appeal for ${rec.playerName} — permanent ban enforced.`,
      });
    } catch (err) {
      setModFeedback({ ok: false, msg: err instanceof Error ? err.message : 'Appeal resolution failed.' });
    } finally {
      setModBusy(false);
    }
  };

  const pendingAppeals = moderations.filter((m) => m.appealStatus === 'pending');
  const activeRestrictions = moderations.filter((m) => m.status !== 'active');

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-2 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-label={isOwner ? 'Owner Panel' : 'Codes'}
    >
      <button
        type="button"
        aria-label={isOwner ? 'Close Owner Panel' : 'Close Codes'}
        onClick={onClose}
        className="absolute inset-0 cursor-pointer"
      />

      {/* Open Antique Book UI (strict 524:308 aspect so controls stay centered on the pages) */}
      <div className="relative z-10 aspect-[524/308] w-[min(calc(var(--app-w)*0.94),calc(var(--app-h)*0.88*524/308),920px)]">
        <img
          src={ASSETS.ownerBook}
          alt={isOwner ? 'Owner panel open book' : 'Codes open book'}
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-fill drop-shadow-[0_24px_55px_rgba(0,0,0,0.95)]"
        />

        {/* Close Button perched on top-right book rim */}
        <button
          type="button"
          onClick={onClose}
          aria-label={isOwner ? 'Close Owner Panel' : 'Close Codes'}
          className="absolute top-2 right-3 z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-stone-900/50 bg-[#2b1a0e]/85 text-amber-100 transition-colors hover:bg-[#422815]"
        >
          <X className="h-4 w-4" />
        </button>

        {!isOwner ? (
          /* Non-owners see ONLY the numeric Codes screen — zero owner actions or info */
          <div className="absolute inset-0 z-20 flex flex-col px-[10%] py-[7%] text-[#2a190c] sm:px-[12%] sm:py-[7.5%]">
            <CodesPanel variant="parchment" />
          </div>
        ) : !unlocked ? (
          /* Owner PIN Lock Screen written on parchment (shown ONLY to verified owner) */
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-10 text-center text-[#2b190d]">
            <Lock className="mb-2 h-7 w-7 text-[#4d2c15]" />
            <h2 className="font-display text-2xl font-bold tracking-wider uppercase sm:text-3xl">
              Owner Panel
            </h2>
            <p className="mt-1 max-w-xs text-[11px] font-medium text-[#4a2e1a] sm:text-xs">
              Enter the Owner Code to unlock full controls.
            </p>
            <form onSubmit={submitPin} className="mt-4 flex flex-col items-center gap-2">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(false);
                }}
                placeholder="Owner code"
                className="w-44 rounded border border-[#5a381d]/70 bg-[#f6e8cb]/90 px-3 py-1.5 text-center text-sm font-bold text-[#2b190d] placeholder:text-[#7c5c3e] focus:outline-2 focus:outline-[#5a381d]"
              />
              {pinError && (
                <span className="text-[11px] font-bold text-red-800">Incorrect owner code.</span>
              )}
              <button
                type="submit"
                className="cursor-pointer rounded border border-[#3d2310] bg-[#4a2c16] px-6 py-1.5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-[#61391c]"
              >
                Unlock
              </button>
            </form>
          </div>
        ) : bookPage === 4 && canSeeModerationPage ? (
          /* PAGE 4 (STRICTLY OWNER-ONLY): Server Ratings, Comments & Server Reports */
          <div className="absolute inset-0 z-20 grid grid-cols-2 px-[8%] py-[5%] text-[#2a190c] sm:px-[9%] sm:py-[5.5%]">
            {/* LEFT PAGE: All Public Servers & Ratings */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-3 sm:pr-6">
              <div className="flex items-center justify-between border-b border-[#5b3a1f]/45 pb-1">
                <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-[#261509] uppercase sm:text-lg">
                  <Star className="h-3.5 w-3.5 fill-amber-700 text-amber-800" />
                  <span>Servers &amp; Ratings</span>
                </h2>
                <span className="text-[9px] font-bold text-[#5b3a1f] uppercase">
                  {servers.length} Live
                </span>
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                {servers.length === 0 ? (
                  <p className="py-2 text-[10px] text-[#5c3d22]">No live servers found.</p>
                ) : (
                  servers.map((srv) => {
                    const isSelected = selectedRoomId === srv.id;
                    return (
                      <div
                        key={srv.id}
                        className={`rounded border p-1.5 text-[10px] ${
                          isSelected
                            ? 'border-[#3d2310] bg-[#dfbe86]/95'
                            : 'border-[#5b3a1f]/40 bg-[#f2dfc0]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-bold">
                          <span className="truncate text-[#261509]">{srv.name}</span>
                          <span className="shrink-0 text-[9px] uppercase text-[#5b3a1f]">
                            {srv.mode}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[9px] text-[#4a2e1a]">
                          <span className="truncate">Host: {srv.hostName}</span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-amber-900">
                            <Star className="h-2.5 w-2.5 fill-amber-700 text-amber-800" />
                            {(srv.ratingCount ?? 0) > 0 ? `${srv.ratingAvg} (${srv.ratingCount})` : '—'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedRoomId(srv.id)}
                            className="cursor-pointer rounded border border-[#4a2e16] bg-[#4a2c16] px-1.5 py-0.5 text-[8px] font-bold text-amber-100 uppercase hover:bg-[#61391c]"
                          >
                            Comments
                          </button>
                          {!srv.permanent && (
                            <button
                              type="button"
                              onClick={() => void deleteMyOnlineRoom(srv.id)}
                              className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-red-900/60 bg-red-800/20 px-1.5 py-0.5 text-[8px] font-bold text-red-950 uppercase hover:bg-red-800/35"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-auto pt-1">
                <button
                  type="button"
                  onClick={() => setBookPage(2)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#4a2e16] bg-[#e8cfa1] px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase hover:bg-[#d8b77e]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Moderation</span>
                </button>
              </div>
            </div>

            {/* RIGHT PAGE: Selected Server Comments & Server Reports */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pl-3 sm:pl-6">
              <div className="flex items-center justify-between border-b border-[#5b3a1f]/45 pb-1">
                <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-[#261509] uppercase sm:text-lg">
                  <MessageSquare className="h-3.5 w-3.5 text-[#4a2c16]" />
                  <span>Server Feedback</span>
                </h2>
                <span className="text-[9px] font-bold text-[#5b3a1f] uppercase">
                  {roomComments.length} Comments
                </span>
              </div>

              <div className="max-h-[55%] flex-1 space-y-1 overflow-y-auto pr-1">
                {roomComments.length === 0 ? (
                  <p className="py-2 text-[10px] text-[#5c3d22]">
                    No comments on this server yet.
                  </p>
                ) : (
                  roomComments.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-1 rounded border border-[#5b3a1f]/40 bg-[#f6e4c5]/90 p-1.5 text-[10px]"
                    >
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold text-[#261509]">{c.authorName}</div>
                        <div className="break-words text-[9px] text-[#3f2612]">{c.text}</div>
                      </div>
                      {selectedRoomId && (
                        <button
                          type="button"
                          onClick={() => void deleteServerComment(selectedRoomId, c.id)}
                          aria-label="Delete server comment"
                          className="shrink-0 cursor-pointer p-0.5 text-red-900 hover:text-red-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1 border-t border-[#5b3a1f]/40 pt-1.5">
                <div className="text-[9px] font-bold tracking-wider text-[#4a2e1a] uppercase">
                  Server Reports ({reports.filter((r) => r.reason.startsWith('[Server]')).length})
                </div>
                <div className="max-h-[82px] space-y-1 overflow-y-auto">
                  {reports
                    .filter((r) => r.reason.startsWith('[Server]'))
                    .slice(0, 6)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="rounded border border-[#7c2d12]/50 bg-[#efe0be]/85 p-1 text-[9px]"
                      >
                        <div className="font-bold text-[#6e241b]">
                          {r.roomName} · {r.reason.replace('[Server] ', '')}
                        </div>
                        <div className="truncate text-[#3f2612]">
                          by {r.reporterName}: {r.details || 'No extra details'}
                        </div>
                      </div>
                    ))}
                  {reports.filter((r) => r.reason.startsWith('[Server]')).length === 0 && (
                    <p className="text-[9px] text-[#5c3d22]">No server reports filed.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : bookPage === 3 ? (
          /* PAGE 3: Numeric Codes Page inside Owner Panel */
          <div className="absolute inset-0 z-20 flex flex-col px-[9%] py-[6%] text-[#2a190c] sm:px-[10%] sm:py-[6.5%]">
            <div className="min-h-0 flex-1">
              <CodesPanel variant="parchment" />
            </div>
            <div className="mt-2 flex justify-start">
              <button
                type="button"
                onClick={() => setBookPage(1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#3d2310] bg-[#4a2c16] px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-100 uppercase hover:bg-[#613a1e]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back to Owner Panel</span>
              </button>
            </div>
          </div>
        ) : bookPage === 2 && canSeeModerationPage ? (
          /* PAGE 2 (STRICTLY OWNER-ONLY): Reports Queue, Suspension w/ Date, Ban/PermBan/Unban, Appeals */
          <div className="absolute inset-0 z-20 grid grid-cols-2 px-[8%] py-[5%] text-[#2a190c] sm:px-[9%] sm:py-[5.5%]">
            {/* LEFT PAGE: Player Reports & Moderation Actions */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-3 sm:pr-6">
              <div className="flex items-center justify-between border-b border-[#5b3a1f]/45 pb-1">
                <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-[#261509] uppercase sm:text-lg">
                  <Flag className="h-3.5 w-3.5 text-red-800" />
                  <span>Reports & Actions</span>
                </h2>
                <span className="text-[9px] font-bold text-[#5b3a1f] uppercase">
                  {reports.filter((r) => r.status === 'open').length} Open
                </span>
              </div>

              {/* Scrollable Incoming Reports */}
              <div className="max-h-[42%] flex-1 space-y-1 overflow-y-auto pr-1">
                {reports.length === 0 ? (
                  <p className="py-2 text-[10px] font-medium text-[#5c3d22]">
                    No player reports submitted yet.
                  </p>
                ) : (
                  reports.map((r) => (
                    <div
                      key={r.id}
                      className={`rounded border p-1.5 text-[10px] ${
                        selectedReportId === r.id
                          ? 'border-[#3d2310] bg-[#dfbe86]/95'
                          : r.status === 'open'
                          ? 'border-[#7c2d12]/55 bg-[#f2dfc0]/90'
                          : 'border-[#5b3a1f]/30 bg-[#ead8b8]/55 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold">
                        <span className="truncate text-[#261509]">
                          {r.reportedName} <span className="font-normal text-[#5b3a1f]">by {r.reporterName}</span>
                        </span>
                        <span
                          className={`px-1 text-[8px] uppercase ${
                            r.status === 'open'
                              ? 'bg-red-800/20 text-red-900'
                              : r.status === 'actioned'
                              ? 'bg-amber-800/20 text-amber-900'
                              : 'bg-stone-600/20 text-stone-700'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <div className="text-[9px] font-semibold text-[#6e241b]">{r.reason}</div>
                      {r.details && (
                        <div className="line-clamp-2 text-[9px] text-[#3f2612]">{r.details}</div>
                      )}
                      <div className="mt-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReportId(r.id);
                            setTargetUid(r.reportedUid);
                            setTargetName(r.reportedName);
                            setActionReason(r.reason);
                            setModFeedback(null);
                          }}
                          className="cursor-pointer rounded border border-[#4a2e16] bg-[#4a2c16] px-1.5 py-0.5 text-[9px] font-bold text-amber-100 uppercase hover:bg-[#61391c]"
                        >
                          Select
                        </button>
                        {r.status === 'open' && user && (
                          <button
                            type="button"
                            onClick={() => void markReportStatus(user, r.id, 'dismissed')}
                            className="cursor-pointer rounded border border-[#5b3a1f]/50 bg-[#e6cfab] px-1.5 py-0.5 text-[9px] font-bold text-[#3f2612] uppercase hover:bg-[#d7bc91]"
                          >
                            Dismiss
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Action Controls: Suspend w/ Comeback Date, Ban, Perm Ban, Unban */}
              <div className="space-y-1 border-t border-[#5b3a1f]/40 pt-1.5 text-[10px]">
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="text"
                    value={targetUid}
                    onChange={(e) => setTargetUid(e.target.value)}
                    placeholder="Player UID"
                    className="rounded border border-[#5a381d]/60 bg-[#f6e8cb]/90 px-1.5 py-1 text-[10px] font-semibold text-[#2b190d]"
                  />
                  <input
                    type="text"
                    value={targetName}
                    onChange={(e) => setTargetName(e.target.value)}
                    placeholder="Player Name"
                    className="rounded border border-[#5a381d]/60 bg-[#f6e8cb]/90 px-1.5 py-1 text-[10px] font-semibold text-[#2b190d]"
                  />
                </div>
                <input
                  type="text"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Reason (e.g. Inappropriate media / griefing)"
                  className="w-full rounded border border-[#5a381d]/60 bg-[#f6e8cb]/90 px-1.5 py-1 text-[10px] text-[#2b190d]"
                />
                <div className="flex items-center gap-1">
                  <span className="shrink-0 text-[9px] font-bold uppercase text-[#4a2e1a]">
                    Comeback Date:
                  </span>
                  <input
                    type="datetime-local"
                    value={comebackValue}
                    onChange={(e) => setComebackValue(e.target.value)}
                    className="min-w-0 flex-1 rounded border border-[#5a381d]/60 bg-[#f6e8cb]/90 px-1 py-0.5 text-[9px] font-semibold text-[#2b190d]"
                  />
                </div>

                {modFeedback && (
                  <div
                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      modFeedback.ok ? 'bg-emerald-900/15 text-emerald-900' : 'bg-red-900/15 text-red-900'
                    }`}
                  >
                    {modFeedback.msg}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={modBusy}
                    onClick={() => void handleIssueModeration('suspend')}
                    className="flex cursor-pointer items-center justify-center gap-1 rounded border border-amber-900/60 bg-amber-700/20 px-1.5 py-1 text-[9px] font-bold text-[#4a2408] uppercase hover:bg-amber-700/35 disabled:opacity-50"
                  >
                    <Clock className="h-3 w-3" />
                    <span>Suspend</span>
                  </button>
                  <button
                    type="button"
                    disabled={modBusy}
                    onClick={() => void handleIssueModeration('ban')}
                    className="flex cursor-pointer items-center justify-center gap-1 rounded border border-red-900/60 bg-red-800/20 px-1.5 py-1 text-[9px] font-bold text-red-950 uppercase hover:bg-red-800/35 disabled:opacity-50"
                  >
                    <Ban className="h-3 w-3" />
                    <span>Ban</span>
                  </button>
                  <button
                    type="button"
                    disabled={modBusy}
                    onClick={() => void handleIssueModeration('permanent_ban')}
                    className="flex cursor-pointer items-center justify-center gap-1 rounded border border-[#450a0a] bg-[#7f1d1d] px-1.5 py-1 text-[9px] font-bold text-red-50 uppercase hover:bg-[#991b1b] disabled:opacity-50"
                  >
                    <Skull className="h-3 w-3" />
                    <span>Perm Ban</span>
                  </button>
                  <button
                    type="button"
                    disabled={modBusy}
                    onClick={() => void handleIssueModeration('unban')}
                    className="flex cursor-pointer items-center justify-center gap-1 rounded border border-emerald-900/60 bg-emerald-800/20 px-1.5 py-1 text-[9px] font-bold text-emerald-950 uppercase hover:bg-emerald-800/35 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    <span>Unban</span>
                  </button>
                </div>
              </div>

              <div className="mt-auto pt-1">
                <button
                  type="button"
                  onClick={() => setBookPage(1)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#4a2e16] bg-[#e8cfa1] px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase hover:bg-[#d8b77e]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Cheats & Modes</span>
                </button>
              </div>
            </div>

            {/* RIGHT PAGE: Player Appeals & Active Bans/Suspensions */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pl-3 sm:pl-6">
              <div className="flex items-center justify-between border-b border-[#5b3a1f]/45 pb-1">
                <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-[#261509] uppercase sm:text-lg">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-900" />
                  <span>Appeals & Bans</span>
                </h2>
                <span className="text-[9px] font-bold text-[#5b3a1f] uppercase">
                  {pendingAppeals.length} Appeals
                </span>
              </div>

              {/* Pending Appeals */}
              <div className="space-y-1">
                <div className="text-[9px] font-bold tracking-wider text-[#4a2e1a] uppercase">
                  Appeals Inbox
                </div>
                {pendingAppeals.length === 0 ? (
                  <p className="text-[10px] text-[#5c3d22]">No pending appeals.</p>
                ) : (
                  pendingAppeals.map((rec) => (
                    <div
                      key={rec.uid}
                      className="rounded border border-[#7c2d12]/60 bg-[#f6e4c5]/95 p-1.5 text-[10px]"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{rec.playerName}</span>
                        <span className="text-[8px] uppercase text-red-900">{rec.status}</span>
                      </div>
                      <div className="text-[9px] text-[#5b3a1f]">Reason: {rec.reason || 'Rule Violation'}</div>
                      <div className="my-1 rounded bg-[#e8cfa1]/70 px-1.5 py-1 text-[9px] italic text-[#261509]">
                        &ldquo;{rec.appealText}&rdquo;
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={modBusy}
                          onClick={() => void handleResolveAppeal(rec, true)}
                          className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-emerald-900 bg-emerald-800 px-1.5 py-0.5 text-[9px] font-bold text-emerald-50 uppercase hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          disabled={modBusy}
                          onClick={() => void handleResolveAppeal(rec, false)}
                          className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded border border-red-950 bg-[#7f1d1d] px-1.5 py-0.5 text-[9px] font-bold text-red-50 uppercase hover:bg-[#991b1b]"
                        >
                          <Ban className="h-3 w-3" />
                          <span>Deny (Perm)</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Active Suspensions & Bans */}
              <div className="mt-1 space-y-1 border-t border-[#5b3a1f]/40 pt-1.5">
                <div className="text-[9px] font-bold tracking-wider text-[#4a2e1a] uppercase">
                  Active Suspensions & Bans ({activeRestrictions.length})
                </div>
                {activeRestrictions.length === 0 ? (
                  <p className="text-[10px] text-[#5c3d22]">No suspended or banned players.</p>
                ) : (
                  activeRestrictions.map((rec) => (
                    <div
                      key={rec.uid}
                      className="rounded border border-[#5b3a1f]/50 bg-[#efe0be]/85 p-1.5 text-[10px]"
                    >
                      <div className="flex items-center justify-between gap-1 font-bold">
                        <span className="truncate">{rec.playerName}</span>
                        <span
                          className={`px-1 text-[8px] uppercase ${
                            rec.status === 'permanent_ban'
                              ? 'bg-[#7f1d1d] text-white'
                              : rec.status === 'banned'
                              ? 'bg-red-800/20 text-red-950'
                              : 'bg-amber-800/25 text-amber-950'
                          }`}
                        >
                          {rec.status === 'permanent_ban' ? 'PERM BAN' : rec.status}
                        </span>
                      </div>
                      {rec.status === 'suspended' && rec.suspendedUntilMs > 0 && (
                        <div className="text-[9px] font-semibold text-[#5b3a1f]">
                          Comeback: {formatComebackDate(rec.suspendedUntilMs)}
                        </div>
                      )}
                      <div className="truncate text-[9px] text-[#4a2e1a]">
                        {rec.reason || 'No reason noted'}
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetUid(rec.uid);
                            setTargetName(rec.playerName);
                            setActionReason(rec.reason);
                          }}
                          className="cursor-pointer rounded border border-[#5b3a1f]/60 bg-[#e6cfab] px-1.5 py-0.5 text-[8px] font-bold uppercase hover:bg-[#d7bc91]"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          disabled={modBusy}
                          onClick={() => {
                            if (!user) return;
                            setModBusy(true);
                            void applyModerationAction({
                              ownerUser: user,
                              targetUid: rec.uid,
                              playerName: rec.playerName,
                              action: 'unban',
                              reason: '',
                            })
                              .then(() =>
                                setModFeedback({ ok: true, msg: `Unbanned ${rec.playerName}.` })
                              )
                              .finally(() => setModBusy(false));
                          }}
                          className="cursor-pointer rounded border border-emerald-900/60 bg-emerald-800/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-950 uppercase hover:bg-emerald-800/35"
                        >
                          Unban
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-auto flex items-center justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setBookPage(4)}
                  aria-label="Next page: Server Reviews and Feedback"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#3d2310] bg-[#4a2c16] px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-100 uppercase hover:bg-[#613a1e]"
                >
                  <span>Servers</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* PAGE 1: Two-page Owner Ledger */
          <div className="absolute inset-0 z-20 grid grid-cols-2 px-[8%] py-[5.5%] text-[#2a190c] sm:px-[9%] sm:py-[6%]">
            {/* LEFT PAGE: Owner Actions */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-3 sm:gap-2 sm:pr-7">
              <h2 className="border-b border-[#5b3a1f]/45 pb-1 font-display text-base font-bold tracking-wider text-[#261509] uppercase sm:text-xl">
                Owner Panel
              </h2>

              <div className="grid grid-cols-1 gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCustomNight();
                  }}
                  className="cursor-pointer rounded border border-[#4a2e16]/70 bg-[#e8cfa1]/85 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] sm:text-xs"
                >
                  Custom Night Builder
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartFreeRoam();
                  }}
                  className="cursor-pointer rounded border border-[#4a2e16]/70 bg-[#e8cfa1]/85 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] sm:text-xs"
                >
                  Launch Free Roam
                </button>

                <button
                  type="button"
                  onClick={onUnlockAllNights}
                  className="cursor-pointer rounded border border-[#4a2e16]/60 bg-[#edd8b2]/80 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] sm:text-xs"
                >
                  Unlock All 5 Nights
                </button>

                <button
                  type="button"
                  onClick={onRefillPower}
                  disabled={!inGame}
                  className="cursor-pointer rounded border border-[#4a2e16]/60 bg-[#edd8b2]/80 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] disabled:cursor-not-allowed disabled:opacity-45 sm:text-xs"
                >
                  Refill Power (100%)
                </button>

                <button
                  type="button"
                  onClick={onFixLight}
                  disabled={!inGame}
                  className="cursor-pointer rounded border border-[#4a2e16]/60 bg-[#edd8b2]/80 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] disabled:cursor-not-allowed disabled:opacity-45 sm:text-xs"
                >
                  Fix Flashlight
                </button>

                <button
                  type="button"
                  onClick={onRepelAll}
                  disabled={!inGame}
                  className="cursor-pointer rounded border border-[#4a2e16]/60 bg-[#edd8b2]/80 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide uppercase transition-colors hover:bg-[#d8b77e] disabled:cursor-not-allowed disabled:opacity-45 sm:text-xs"
                >
                  Repel All Animatronics
                </button>

                <button
                  type="button"
                  onClick={onForceLightFail}
                  disabled={!inGame}
                  className="cursor-pointer rounded border border-[#7c2d12]/60 bg-[#f0ccb3]/85 px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide text-[#5c1e0c] uppercase transition-colors hover:bg-[#e7b694] disabled:cursor-not-allowed disabled:opacity-45 sm:text-xs"
                >
                  Trigger Light Failure
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSkipToSixAm();
                  }}
                  disabled={!inGame}
                  className="cursor-pointer rounded border border-[#3d2310] bg-[#4a2c16] px-2.5 py-1.5 text-left text-[10px] font-bold tracking-wide text-amber-100 uppercase transition-colors hover:bg-[#613a1e] disabled:cursor-not-allowed disabled:opacity-40 sm:text-xs"
                >
                  Skip To 8:00 AM
                </button>
              </div>
            </div>

            {/* RIGHT PAGE: Extra Modes & Jumpscare Test (+ Verified Owner-Only '>' Flip) */}
            <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pl-3 sm:gap-2 sm:pl-7">
              <h2 className="border-b border-[#5b3a1f]/45 pb-1 font-display text-base font-bold tracking-wider text-[#261509] uppercase sm:text-xl">
                Permissions & Modes
              </h2>

              <div className="flex flex-col gap-1.5">
                <label className="flex cursor-pointer items-center justify-between rounded border border-[#4a2e16]/55 bg-[#efe0be]/80 px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs">
                  <span>AR Mask</span>
                  <input
                    type="checkbox"
                    checked={modifiers.arMask}
                    onChange={(e) => onChangeModifiers({ ...modifiers, arMask: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[#4a2c16]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded border border-[#4a2e16]/55 bg-[#efe0be]/80 px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs">
                  <span>Faster Nights</span>
                  <input
                    type="checkbox"
                    checked={modifiers.fasterNights}
                    onChange={(e) =>
                      onChangeModifiers({ ...modifiers, fasterNights: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#4a2c16]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded border border-[#4a2e16]/55 bg-[#efe0be]/80 px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs">
                  <span>Infinite Power</span>
                  <input
                    type="checkbox"
                    checked={modifiers.infinitePower}
                    onChange={(e) =>
                      onChangeModifiers({ ...modifiers, infinitePower: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#4a2c16]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded border border-[#4a2e16]/55 bg-[#efe0be]/80 px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs">
                  <span>Freeze AI</span>
                  <input
                    type="checkbox"
                    checked={freezeAi}
                    onChange={onToggleFreezeAi}
                    className="h-3.5 w-3.5 accent-[#4a2c16]"
                  />
                </label>
              </div>

              <div className="mt-1 border-t border-[#5b3a1f]/40 pt-1.5">
                <div className="mb-1 text-[9px] font-bold tracking-wider text-[#4a2e1a] uppercase sm:text-[10px]">
                  Test Jumpscare Audio
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(['freddy', 'bonnie', 'chica', 'foxy'] as AnimatronicId[]).map((bid) => (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => {
                        onClose();
                        onTestJumpscare(bid);
                      }}
                      className="cursor-pointer rounded border border-[#6e241b]/60 bg-[#edd1c2]/80 px-2 py-1 text-[10px] font-bold uppercase text-[#4d140e] hover:bg-[#dfb29f]"
                    >
                      {bid}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visible ONLY to verified Owner email (robloxnumber4work@gmail.com) */}
              {canSeeModerationPage && (
                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBookPage(3)}
                    aria-label="Open Codes page"
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#3d2310] bg-[#efe0be] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#261509] uppercase hover:bg-[#d8b77e]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Codes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookPage(2)}
                    aria-label="Next page: Owner Moderation & Appeals"
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#3d2310] bg-[#4a2c16] px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-100 uppercase hover:bg-[#613a1e]"
                  >
                    <span>Moderation</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
