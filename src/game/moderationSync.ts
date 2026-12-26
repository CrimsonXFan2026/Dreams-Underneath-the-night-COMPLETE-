import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, User, db, handleFirestoreError } from '../firebase';

export const OWNER_EMAIL = 'robloxnumber4work@gmail.com';

export function isOwnerAccount(user: User | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === OWNER_EMAIL;
}

export type ModerationStatus = 'active' | 'suspended' | 'banned' | 'permanent_ban';
export type AppealStatus = 'none' | 'pending' | 'accepted' | 'denied';
export type ReportStatus = 'open' | 'actioned' | 'dismissed';

export interface PlayerReport {
  id: string;
  roomId: string;
  roomName: string;
  reporterUid: string;
  reporterName: string;
  reportedUid: string;
  reportedName: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAtMs: number;
}

export interface ModerationRecord {
  uid: string;
  playerName: string;
  status: ModerationStatus;
  reason: string;
  suspendedUntilMs: number;
  appealStatus: AppealStatus;
  appealText: string;
  appealSubmittedAtMs: number;
  updatedByUid: string;
}

export type EffectiveModerationState =
  | { blocked: false }
  | {
      blocked: true;
      record: ModerationRecord;
      canAppeal: boolean;
      isPermanent: boolean;
    };

export function getEffectiveModerationState(
  record: ModerationRecord | null,
  nowMs = Date.now()
): EffectiveModerationState {
  if (!record || record.status === 'active') {
    return { blocked: false };
  }
  if (record.status === 'suspended' && record.suspendedUntilMs > 0 && nowMs >= record.suspendedUntilMs) {
    return { blocked: false };
  }
  const isPermanent = record.status === 'permanent_ban' || record.appealStatus === 'denied';
  const canAppeal =
    !isPermanent &&
    (record.status === 'suspended' || record.status === 'banned') &&
    record.appealStatus === 'none';

  return {
    blocked: true,
    record,
    canAppeal,
    isPermanent,
  };
}

export function formatComebackDate(ms: number): string {
  if (!ms || ms <= 0) return 'N/A';
  try {
    return new Date(ms).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

export async function submitPlayerReport(
  user: User,
  roomId: string,
  roomName: string,
  reporterName: string,
  reportedUid: string,
  reportedName: string,
  reason: string,
  details: string
): Promise<void> {
  if (!user.emailVerified || reportedUid === user.uid) return;
  const safeId = `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reports/${safeId}`;
  try {
    await setDoc(doc(db, 'reports', safeId), {
      id: safeId,
      roomId: roomId.slice(0, 128),
      roomName: (roomName || 'Online Room').trim().slice(0, 40) || 'Online Room',
      reporterUid: user.uid,
      reporterName: (reporterName || 'Player').trim().slice(0, 24) || 'Player',
      reportedUid: reportedUid.slice(0, 128),
      reportedName: (reportedName || 'Player').trim().slice(0, 24) || 'Player',
      reason: (reason || 'Rule Violation').trim().slice(0, 64) || 'Rule Violation',
      details: details.trim().slice(0, 240),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyModeration(
  uid: string,
  onChange: (record: ModerationRecord | null) => void
): () => void {
  const path = `moderation/${uid}`;
  return onSnapshot(
    doc(db, 'moderation', uid),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onChange({
        uid: String(d.uid || uid),
        playerName: String(d.playerName || 'Player'),
        status: (d.status as ModerationStatus) || 'active',
        reason: String(d.reason || ''),
        suspendedUntilMs: Number(d.suspendedUntilMs) || 0,
        appealStatus: (d.appealStatus as AppealStatus) || 'none',
        appealText: String(d.appealText || ''),
        appealSubmittedAtMs: Number(d.appealSubmittedAtMs) || 0,
        updatedByUid: String(d.updatedByUid || ''),
      });
    },
    (error) => {
      console.warn('Moderation listener failed:', path, error);
      onChange(null);
    }
  );
}

export async function submitPlayerAppeal(user: User, appealText: string): Promise<void> {
  const cleaned = appealText.trim().slice(0, 400);
  if (cleaned.length < 3) {
    throw new Error('Please write at least a short explanation for your appeal.');
  }
  const path = `moderation/${user.uid}`;
  try {
    await updateDoc(doc(db, 'moderation', user.uid), {
      appealStatus: 'pending',
      appealText: cleaned,
      appealSubmittedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeOwnerReports(
  user: User,
  onChange: (reports: PlayerReport[]) => void
): () => void {
  if (!isOwnerAccount(user)) {
    onChange([]);
    return () => {};
  }
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: PlayerReport[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const ts = d.createdAt as { toMillis?: () => number } | null | undefined;
        list.push({
          id: String(d.id || docSnap.id),
          roomId: String(d.roomId || ''),
          roomName: String(d.roomName || 'Room'),
          reporterUid: String(d.reporterUid || ''),
          reporterName: String(d.reporterName || 'Player'),
          reportedUid: String(d.reportedUid || ''),
          reportedName: String(d.reportedName || 'Player'),
          reason: String(d.reason || 'Report'),
          details: String(d.details || ''),
          status: (d.status as ReportStatus) || 'open',
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        });
      });
      onChange(list);
    },
    (error) => {
      console.warn('Owner reports listener failed:', error);
    }
  );
}

export function subscribeOwnerModerations(
  user: User,
  onChange: (records: ModerationRecord[]) => void
): () => void {
  if (!isOwnerAccount(user)) {
    onChange([]);
    return () => {};
  }
  const q = query(collection(db, 'moderation'), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ModerationRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          uid: String(d.uid || docSnap.id),
          playerName: String(d.playerName || 'Player'),
          status: (d.status as ModerationStatus) || 'active',
          reason: String(d.reason || ''),
          suspendedUntilMs: Number(d.suspendedUntilMs) || 0,
          appealStatus: (d.appealStatus as AppealStatus) || 'none',
          appealText: String(d.appealText || ''),
          appealSubmittedAtMs: Number(d.appealSubmittedAtMs) || 0,
          updatedByUid: String(d.updatedByUid || ''),
        });
      });
      onChange(list);
    },
    (error) => {
      console.warn('Owner moderation list listener failed:', error);
    }
  );
}

export async function markReportStatus(
  ownerUser: User,
  reportId: string,
  status: ReportStatus
): Promise<void> {
  if (!isOwnerAccount(ownerUser)) return;
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyModerationAction(params: {
  ownerUser: User;
  targetUid: string;
  playerName: string;
  action: 'suspend' | 'ban' | 'permanent_ban' | 'unban';
  reason: string;
  suspendedUntilMs?: number;
}): Promise<void> {
  const { ownerUser, targetUid, playerName, action, reason, suspendedUntilMs } = params;
  if (!isOwnerAccount(ownerUser)) {
    throw new Error('Only the verified game owner can perform moderation actions.');
  }
  const cleanUid = targetUid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Invalid player UID.');
  }

  const nextStatus: ModerationStatus =
    action === 'unban'
      ? 'active'
      : action === 'suspend'
      ? 'suspended'
      : action === 'permanent_ban'
      ? 'permanent_ban'
      : 'banned';

  const untilMs =
    action === 'suspend'
      ? Math.max(Date.now() + 60_000, Number(suspendedUntilMs) || Date.now() + 24 * 3600_000)
      : 0;

  const path = `moderation/${cleanUid}`;
  try {
    await setDoc(doc(db, 'moderation', cleanUid), {
      uid: cleanUid,
      playerName: (playerName || 'Player').trim().slice(0, 24) || 'Player',
      status: nextStatus,
      reason:
        action === 'unban'
          ? ''
          : (reason || 'Moderation action issued by owner').trim().slice(0, 240),
      suspendedUntilMs: untilMs,
      appealStatus: action === 'permanent_ban' ? 'denied' : action === 'unban' ? 'accepted' : 'none',
      appealText: '',
      appealSubmittedAtMs: 0,
      updatedByUid: ownerUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resolveAppeal(
  ownerUser: User,
  record: ModerationRecord,
  accept: boolean,
  denyReason?: string
): Promise<void> {
  if (!isOwnerAccount(ownerUser)) {
    throw new Error('Only the verified game owner can resolve appeals.');
  }
  const path = `moderation/${record.uid}`;
  try {
    await setDoc(doc(db, 'moderation', record.uid), {
      uid: record.uid,
      playerName: (record.playerName || 'Player').trim().slice(0, 24) || 'Player',
      status: accept ? 'active' : 'permanent_ban',
      reason: accept
        ? 'Appeal accepted'
        : (denyReason || record.reason || 'Appeal denied — permanent ban').trim().slice(0, 240),
      suspendedUntilMs: 0,
      appealStatus: accept ? 'accepted' : 'denied',
      appealText: record.appealText.slice(0, 400),
      appealSubmittedAtMs: record.appealSubmittedAtMs || 0,
      updatedByUid: ownerUser.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
