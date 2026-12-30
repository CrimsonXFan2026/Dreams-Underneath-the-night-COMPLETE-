import { FormEvent, useEffect, useState } from 'react';
import {
  Flag,
  Lock,
  MessageSquare,
  Pencil,
  Send,
  Star,
  Trash2,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { User } from '../firebase';
import { filterChatText, loadChatPrefs } from '../game/chatFilter';
import { isOwnerAccount } from '../game/moderationSync';
import {
  OnlinePlayerState,
  OnlineServerMode,
  ServerComment,
  ServerRatingSummary,
  ServerSummary,
  addServerComment,
  deleteMyOnlineRoom,
  deleteServerComment,
  kickOnlinePlayer,
  setServerRating,
  subscribeRoomPlayers,
  subscribeServerComments,
  subscribeServerRatings,
  submitServerReport,
  updateOnlineRoomSettings,
} from '../game/onlineSync';

interface ServerMenuModalProps {
  server: ServerSummary | null;
  user: User;
  playerName: string;
  onClose: () => void;
}

type MenuTab = 'comments' | 'rate' | 'report' | 'players' | 'edit';

const SERVER_REPORT_REASONS = [
  'Inappropriate Server Name',
  'Harassment / Bullying',
  'Griefing / Trolling',
  'Spam or Scam',
  'Other Rule Violation',
];

export default function ServerMenuModal({
  server,
  user,
  playerName,
  onClose,
}: ServerMenuModalProps) {
  const [tab, setTab] = useState<MenuTab>('comments');
  const [comments, setComments] = useState<ServerComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [ratings, setRatings] = useState<ServerRatingSummary>({
    average: 0,
    count: 0,
    myStars: 0,
  });
  const [hoverStars, setHoverStars] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);

  const [reportReason, setReportReason] = useState(SERVER_REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [livePlayers, setLivePlayers] = useState<OnlinePlayerState[]>([]);
  const [kickBusyUid, setKickBusyUid] = useState<string | null>(null);
  const [kickMsg, setKickMsg] = useState<string | null>(null);

  const [editName, setEditName] = useState('');
  const [editMode, setEditMode] = useState<OnlineServerMode>('rp');
  const [editMaxPlayers, setEditMaxPlayers] = useState<number>(1);
  const [editPin, setEditPin] = useState('');
  const [clearPin, setClearPin] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const roomId = server?.id ?? null;
  const isOwner = isOwnerAccount(user);
  const isCreator = Boolean(server?.hostUid && server.hostUid === user.uid);
  const canModeratePlayers = isCreator || isOwner;
  const canEditServer = Boolean(server && !server.permanent && (isCreator || isOwner));

  useEffect(() => {
    if (!roomId || !server) return;
    setTab('comments');
    setCommentDraft('');
    setCommentError(null);
    setRatingNotice(null);
    setReportMsg(null);
    setReportDetails('');
    setHoverStars(0);
    setKickMsg(null);
    setConfirmDelete(false);
    setEditName(server.name);
    setEditMode(server.mode);
    setEditMaxPlayers(Math.max(1, Math.min(20, server.maxPlayers || 1)));
    setEditPin('');
    setClearPin(false);
    setEditMsg(null);

    const unsubComments = subscribeServerComments(roomId, setComments);
    const unsubRatings = subscribeServerRatings(roomId, user.uid, setRatings);
    const unsubPlayers = canModeratePlayers ? subscribeRoomPlayers(roomId, setLivePlayers) : () => {};
    return () => {
      unsubComments();
      unsubRatings();
      unsubPlayers();
    };
  }, [roomId, user.uid, canModeratePlayers]);

  if (!server) return null;

  const canDeleteServer = !server.permanent && (isCreator || isOwner);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEditServer || editBusy) return;
    setEditBusy(true);
    setEditMsg(null);
    try {
      const trimmedPin = editPin.replace(/\D/g, '').slice(0, 6);
      await updateOnlineRoomSettings(server.id, {
        name: editName,
        mode: editMode,
        maxPlayers: editMaxPlayers,
        roomPin: clearPin ? '' : trimmedPin.length > 0 ? trimmedPin : undefined,
      });
      setEditPin('');
      setClearPin(false);
      const modeTitle =
        editMode === 'infection'
          ? 'Infection'
          : editMode === 'nightshift'
          ? '3D Nightshift'
          : 'Normal RP';
      setEditMsg({
        ok: true,
        text: `Saved! Mode: ${modeTitle} · Max ${editMaxPlayers} player${editMaxPlayers === 1 ? '' : 's'}.`,
      });
    } catch (err) {
      setEditMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not update server.',
      });
    } finally {
      setEditBusy(false);
    }
  };

  const handleKick = async (p: OnlinePlayerState) => {
    if (!canModeratePlayers || kickBusyUid) return;
    setKickBusyUid(p.id);
    setKickMsg(null);
    try {
      await kickOnlinePlayer(user, server.id, p.id, p.name);
      setKickMsg(`Removed ${p.name} from the server.`);
    } catch (err) {
      setKickMsg(err instanceof Error ? err.message : 'Failed to remove player.');
    } finally {
      setKickBusyUid(null);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (commentBusy) return;
    const raw = commentDraft.trim();
    if (!raw) return;

    setCommentBusy(true);
    setCommentError(null);
    try {
      const prefs = loadChatPrefs();
      const clean = prefs.chatFilter ? filterChatText(raw, prefs.rephraseEnabled) : raw;
      await addServerComment(user, server.id, playerName, clean);
      setCommentDraft('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleRate = async (stars: number) => {
    if (ratingBusy) return;
    setRatingBusy(true);
    setRatingNotice(null);
    try {
      await setServerRating(user, server.id, stars);
      setRatingNotice(`Saved your ${stars}-star rating!`);
    } catch (err) {
      setRatingNotice(err instanceof Error ? err.message : 'Could not save rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reportBusy) return;
    setReportBusy(true);
    setReportMsg(null);
    try {
      await submitServerReport(user, server, playerName, reportReason, reportDetails);
      setReportMsg({
        ok: true,
        text: 'Report sent to the Owner Panel for review.',
      });
      setReportDetails('');
    } catch (err) {
      setReportMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to send report.',
      });
    } finally {
      setReportBusy(false);
    }
  };

  const handleDeleteServer = async () => {
    if (!canDeleteServer || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await deleteMyOnlineRoom(server.id);
      onClose();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not delete server.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const activeStars = hoverStars || ratings.myStars;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Server options for ${server.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.90)] w-full max-w-lg flex-col overflow-hidden border border-amber-400/55 bg-[#0b0d14] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-800 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold tracking-wider text-amber-100 uppercase">
              {server.name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-stone-400">
              <span>Creator: {server.hostName}</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Star className="h-3 w-3 fill-amber-300" />
                {ratings.count > 0 ? `${ratings.average} (${ratings.count})` : 'No ratings yet'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close server menu"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-stone-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex overflow-x-auto border-b border-stone-800 bg-black/50 text-[11px] font-bold uppercase">
          <button
            type="button"
            onClick={() => setTab('comments')}
            className={`flex min-h-[40px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 transition-colors ${
              tab === 'comments'
                ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat ({comments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('rate')}
            className={`flex min-h-[40px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 transition-colors ${
              tab === 'rate'
                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            <span>Rate</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`flex min-h-[40px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 transition-colors ${
              tab === 'report'
                ? 'border-red-400 bg-red-500/15 text-red-100'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Report</span>
          </button>
          {canModeratePlayers && (
            <button
              type="button"
              onClick={() => setTab('players')}
              className={`flex min-h-[40px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 transition-colors ${
                tab === 'players'
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                  : 'border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Kick ({livePlayers.length})</span>
            </button>
          )}
          {canEditServer && (
            <button
              type="button"
              onClick={() => setTab('edit')}
              className={`flex min-h-[40px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 transition-colors ${
                tab === 'edit'
                  ? 'border-purple-400 bg-purple-500/15 text-purple-100'
                  : 'border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'comments' && (
            <div className="flex flex-col gap-3">
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value.slice(0, 200))}
                  placeholder="Write a comment about this server..."
                  maxLength={200}
                  className="h-9 min-w-0 flex-1 border border-stone-700 bg-black px-2.5 text-xs text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none select-text"
                />
                <button
                  type="submit"
                  disabled={commentBusy || !commentDraft.trim()}
                  className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 border border-sky-400 bg-sky-600/30 px-3 text-xs font-bold text-sky-100 uppercase hover:bg-sky-500/45 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Post</span>
                </button>
              </form>
              {commentError && <p className="text-xs font-semibold text-red-400">{commentError}</p>}

              <div className="space-y-2">
                {comments.length === 0 ? (
                  <p className="py-4 text-center text-xs text-stone-500">
                    No comments yet. Be the first to leave one!
                  </p>
                ) : (
                  comments.map((c) => {
                    const canDelete = c.authorUid === user.uid || isOwner;
                    return (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-2 border border-stone-800 bg-black/55 p-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-sky-300">{c.authorName}</div>
                          <p className="mt-0.5 break-words text-xs text-stone-100">{c.text}</p>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void deleteServerComment(server.id, c.id)}
                            aria-label="Delete comment"
                            className="shrink-0 cursor-pointer p-1 text-stone-500 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'rate' && (
            <div className="flex flex-col items-center gap-3 py-3 text-center">
              <div className="font-display text-3xl font-bold text-amber-200 tabular-nums">
                {ratings.count > 0 ? `${ratings.average} / 5` : 'No Ratings'}
              </div>
              <div className="text-xs text-stone-400">
                {ratings.count === 1 ? '1 player rating' : `${ratings.count} player ratings`}
              </div>

              <div
                className="flex items-center gap-2 py-2"
                onMouseLeave={() => setHoverStars(0)}
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const filled = starVal <= activeStars;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      disabled={ratingBusy}
                      aria-label={`Rate ${starVal} stars`}
                      onMouseEnter={() => setHoverStars(starVal)}
                      onClick={() => void handleRate(starVal)}
                      className="cursor-pointer p-1 transition-transform hover:scale-110 disabled:opacity-50"
                    >
                      <Star
                        className={`h-9 w-9 ${
                          filled
                            ? 'fill-amber-300 text-amber-300'
                            : 'text-stone-600 hover:text-amber-200'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-stone-300">
                {ratings.myStars > 0
                  ? `You rated this server ${ratings.myStars} star${ratings.myStars === 1 ? '' : 's'}. Tap another star to update.`
                  : 'Tap a star to rate this server.'}
              </p>

              {ratingNotice && (
                <div className="text-xs font-semibold text-emerald-300">{ratingNotice}</div>
              )}
            </div>
          )}

          {tab === 'report' && (
            <div>
              {isCreator ? (
                <div className="border border-amber-500/45 bg-amber-950/25 p-3 text-xs text-amber-100">
                  This is your own server. You cannot report your own server, but you can delete it below if you want to close it or make a new one.
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                      Reason
                    </label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="h-9 w-full border border-stone-700 bg-black px-2.5 text-xs text-white focus:border-red-400 focus:outline-none"
                    >
                      {SERVER_REPORT_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                      Details (Optional)
                    </label>
                    <textarea
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value.slice(0, 240))}
                      rows={3}
                      maxLength={240}
                      placeholder="Describe what happened in this server..."
                      className="w-full border border-stone-700 bg-black p-2.5 text-xs text-white placeholder:text-stone-500 focus:border-red-400 focus:outline-none select-text"
                    />
                  </div>

                  {reportMsg && (
                    <div
                      className={`text-xs font-semibold ${
                        reportMsg.ok ? 'text-emerald-300' : 'text-red-400'
                      }`}
                    >
                      {reportMsg.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={reportBusy}
                    className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 border border-red-400 bg-red-600/30 font-display text-sm font-bold tracking-wider text-red-100 uppercase hover:bg-red-500/45 disabled:opacity-50"
                  >
                    <Flag className="h-4 w-4" />
                    <span>{reportBusy ? 'Sending Report...' : 'Submit Report to Owner'}</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {tab === 'players' && canModeratePlayers && (
            <div className="space-y-2">
              {kickMsg && (
                <div className="border border-emerald-500/50 bg-emerald-950/35 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                  {kickMsg}
                </div>
              )}
              {livePlayers.length === 0 ? (
                <p className="py-5 text-center text-xs text-stone-400">
                  No players currently active inside this server.
                </p>
              ) : (
                livePlayers.map((p) => {
                  const isSelf = p.id === user.uid;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 border border-stone-800 bg-black/55 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{p.name}</div>
                        <div className="text-[10px] uppercase text-stone-400">{p.characterId}</div>
                      </div>
                      {!isSelf ? (
                        <button
                          type="button"
                          disabled={kickBusyUid === p.id}
                          onClick={() => void handleKick(p)}
                          className="flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 border border-red-400/70 bg-red-950/50 px-2.5 text-[10px] font-bold text-red-100 uppercase hover:bg-red-900/60 disabled:opacity-45"
                        >
                          <UserX className="h-3 w-3" />
                          <span>{kickBusyUid === p.id ? 'Kicking...' : 'Kick'}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-300 uppercase">You</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
          {tab === 'edit' && canEditServer && (
            <form onSubmit={handleSaveSettings} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                  Server Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMode('rp')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      editMode === 'rp'
                        ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">Normal RP</div>
                    <div className="text-[10px] leading-tight">Town &amp; chat</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode('infection')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      editMode === 'infection'
                        ? 'border-red-300 bg-red-500/25 text-red-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">Infection</div>
                    <div className="text-[10px] leading-tight">PvP &amp; bot retry</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMode('nightshift')}
                    className={`cursor-pointer border p-2.5 text-left transition-colors ${
                      editMode === 'nightshift'
                        ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                        : 'border-stone-700 bg-black/50 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div className="font-display text-sm font-bold uppercase">3D Nightshift</div>
                    <div className="text-[10px] leading-tight">Co-op shift</div>
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="edit-max-players" className="text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                    Max Players
                  </label>
                  <span className="font-mono text-xs font-bold text-purple-200 tabular-nums">
                    {editMaxPlayers} / 20
                  </span>
                </div>
                <input
                  id="edit-max-players"
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={editMaxPlayers}
                  onChange={(e) => setEditMaxPlayers(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  aria-label="Max Players"
                  className="h-2 w-full cursor-pointer accent-purple-400"
                />
                <div className="mt-0.5 flex justify-between text-[9px] font-bold text-stone-500 tabular-nums">
                  <span>1</span>
                  <span>5</span>
                  <span>10</span>
                  <span>15</span>
                  <span>20</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                  Server Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value.slice(0, 36))}
                  maxLength={36}
                  className="h-9 w-full border border-stone-700 bg-black px-2.5 text-xs text-white focus:border-purple-400 focus:outline-none select-text"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 text-[11px] font-bold tracking-wider text-stone-300 uppercase">
                    <Lock className="h-3 w-3 text-amber-300" />
                    <span>Room PIN (Optional)</span>
                  </label>
                  {server.hasPin && (
                    <label className="flex cursor-pointer items-center gap-1 text-[10px] font-bold text-amber-200 uppercase">
                      <input
                        type="checkbox"
                        checked={clearPin}
                        onChange={(e) => {
                          setClearPin(e.target.checked);
                          if (e.target.checked) setEditPin('');
                        }}
                      />
                      <span>Remove PIN</span>
                    </label>
                  )}
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  disabled={clearPin}
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={server.hasPin ? 'Enter new PIN to replace' : 'Leave blank to keep open'}
                  className="h-9 w-full border border-stone-700 bg-black px-2.5 font-mono text-xs tracking-[0.2em] text-amber-200 placeholder:tracking-normal placeholder:text-stone-500 focus:border-amber-400 focus:outline-none disabled:opacity-45 select-text"
                />
              </div>

              {editMsg && (
                <div
                  className={`text-xs font-semibold ${
                    editMsg.ok ? 'text-emerald-300' : 'text-red-400'
                  }`}
                >
                  {editMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={editBusy || editName.trim().length < 1}
                className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 border border-purple-300 bg-purple-600/35 font-display text-sm font-bold tracking-wider text-purple-100 uppercase hover:bg-purple-500/50 disabled:opacity-50"
              >
                <Pencil className="h-4 w-4" />
                <span>{editBusy ? 'Saving Changes...' : 'Save Server Settings'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Footer for creator / owner deletion */}
        {canDeleteServer && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 bg-black/55 px-4 py-2.5">
            <span className="text-[11px] text-stone-400">
              {isCreator ? 'Your creator server' : 'Owner moderation · Delete user server'}
            </span>
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[34px] cursor-pointer border border-stone-600 bg-black/70 px-2.5 text-[11px] font-bold text-stone-300 uppercase hover:border-stone-400"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => void handleDeleteServer()}
                  className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-red-400 bg-red-600/45 px-3 text-[11px] font-bold text-white uppercase hover:bg-red-500/60 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deleteBusy ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setConfirmDelete(true)}
                className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-red-500/70 bg-red-950/50 px-3 text-[11px] font-bold text-red-200 uppercase hover:bg-red-900/60 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{isCreator ? 'Delete Server' : "Delete User's Server"}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
