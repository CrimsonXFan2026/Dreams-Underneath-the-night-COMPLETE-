import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, User, db, handleFirestoreError } from '../firebase';
import { OnlineChatMessage } from '../components/OnlineChat';
import { DEFAULT_AVATAR_SKIN_ID, isValidAvatarSkinId } from './avatarSkins';
import { ANIMATRONIC_NAMES, AnimatronicId } from './types';

export type OnlineServerMode = 'rp' | 'infection' | 'nightshift';

export function parseOnlineServerMode(v: unknown): OnlineServerMode {
  if (v === 'infection' || v === 'nightshift') return v;
  return 'rp';
}

export type SuiteNeonTheme = 'amber' | 'cyan' | 'pink' | 'emerald' | 'crimson' | 'gold';

export interface OnlineHotelRoomClaim {
  roomKey: string;
  roomId: string;
  roomNum: number;
  ownerUid: string;
  ownerName: string;
  locked: boolean;
  openParty: boolean;
  guestUids: string[];
  suiteNeon: SuiteNeonTheme;
  hasJukebox: boolean;
  hasArcadeTv: boolean;
  hasLuxuryBed: boolean;
  stashCash: number;
  updatedAtMs: number;
}

export interface ServerSummary {
  id: string;
  name: string;
  mode: OnlineServerMode;
  hostUid: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  permanent: boolean;
  hasPin?: boolean;
  pinHash?: string;
  ratingAvg?: number;
  ratingCount?: number;
}

export async function hashRoomPin(pin: string): Promise<string> {
  const clean = pin.replace(/\D/g, '').slice(0, 6);
  if (!clean) return '';
  const salted = `dutn_room_pin_v1:${clean}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyRoomPin(srv: ServerSummary, enteredPin: string): Promise<boolean> {
  if (!srv.hasPin || !srv.pinHash) return true;
  const enteredHash = await hashRoomPin(enteredPin);
  return enteredHash === srv.pinHash;
}

export interface ServerComment {
  id: string;
  roomId: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface ServerRatingSummary {
  average: number;
  count: number;
  myStars: number;
}

export interface OnlinePlayerState {
  id: string;
  name: string;
  characterId: string;
  avatarSkin: string;
  workingRp: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  driving: boolean;
  hp: number;
  alive: boolean;
  kills: number;
  lastHitByUid: string;
  lastHitByName: string;
  chatBubble: string;
  chatBubbleUntil: number;
  heldItem: string;
  flashlightOn: boolean;
  emote: string;
  bodyPose: string;
  active: boolean;
  updatedAtMs: number;
}

export const ANIMATRONIC_ROSTER = [
  'freddy',
  'bonnie',
  'chica',
  'foxy',
  'fredbear',
  'springtrap',
  'n_freddy',
  'n_bonnie',
  'spring_bonnie',
  'w_foxy_alt',
  'w_chica_alt',
  'n_chica',
  'w_golden_freddy',
  'cupcake',
] as const;

const VALID_CHARS = new Set<string>(['guard', ...ANIMATRONIC_ROSTER]);

const DEFAULT_ROOMS: { id: string; name: string; mode: OnlineServerMode; intro: string }[] = [
  {
    id: 'rp-fazbear-town',
    name: "Freddy's Town RP #1",
    mode: 'rp',
    intro: 'Welcome to RP! Enter all buildings, buy houses/hotels/food, Work RP, and watch out for roaming animatronics!',
  },
  {
    id: 'rp-late-night',
    name: '24/7 Diner & Pizzeria RP',
    mode: 'rp',
    intro: 'Welcome to the 24/7 Diner RP server! Meet up at Freddy Fazbear Pizzeria or explore the Grand Hotel & Town!',
  },
  {
    id: 'inf-fazbear-arena',
    name: "Freddy's Infection Minigame",
    mode: 'infection',
    intro: 'Infection Arena ready! Attack players to eliminate them — hit Retry to respawn back in this match as a random animatronic!',
  },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function toMillis(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (typeof v === 'object' && v !== null && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
    return (v as { toMillis: () => number }).toMillis();
  }
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return Date.now();
}

export function randomOnlineSpawn(mode: OnlineServerMode): { x: number; z: number } {
  if (mode === 'infection') {
    const spots = [
      { x: -16, z: -12 },
      { x: 16, z: -12 },
      { x: -18, z: 18 },
      { x: 18, z: 18 },
      { x: -58, z: -36 },
      { x: 58, z: -36 },
      { x: 0, z: 34 },
      { x: 0, z: -34 },
    ];
    return spots[Math.floor(Math.random() * spots.length)];
  }
  return {
    x: 16 + (Math.random() - 0.5) * 6,
    z: 18 + (Math.random() - 0.5) * 6,
  };
}

let seededOnceSession = false;

export async function seedDefaultRoomsOnce(user: User): Promise<void> {
  if (seededOnceSession || !user.emailVerified) return;
  seededOnceSession = true;

  const firstRef = doc(db, 'onlineRooms', DEFAULT_ROOMS[0].id);
  try {
    const snap = await getDoc(firstRef);
    if (snap.exists()) return;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `onlineRooms/${DEFAULT_ROOMS[0].id}`);
  }

  for (const room of DEFAULT_ROOMS) {
    const roomRef = doc(db, 'onlineRooms', room.id);
    try {
      const existing = await getDoc(roomRef);
      if (existing.exists()) continue;
      await setDoc(roomRef, {
        id: room.id,
        name: room.name.slice(0, 36),
        mode: room.mode,
        hostUid: user.uid,
        hostName: 'Public Host',
        maxPlayers: 20,
        permanent: true,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      const msgId = `sys-${room.id}`;
      await setDoc(doc(db, 'onlineRooms', room.id, 'messages', msgId), {
        id: msgId,
        roomId: room.id,
        senderUid: user.uid,
        senderName: 'SERVER',
        text: room.intro.slice(0, 220),
        gifUrl: '',
        isSystem: true,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `onlineRooms/${room.id}`);
    }
  }
}

export function subscribeOnlineRooms(
  user: User,
  onRooms: (rooms: ServerSummary[]) => void
): () => void {
  const q = query(collection(db, 'onlineRooms'), where('isPublic', '==', true), limit(25));
  let unsubscribed = false;

  const unsub = onSnapshot(
    q,
    (snapshot) => {
      if (unsubscribed) return;
      if (snapshot.empty) {
        void seedDefaultRoomsOnce(user).catch(() => {});
        onRooms([]);
        return;
      }

      const baseRooms: ServerSummary[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawMax = Number(data.maxPlayers);
        const safeMax = Number.isFinite(rawMax) ? Math.max(1, Math.min(20, Math.round(rawMax))) : 20;
        return {
          id: String(data.id || d.id),
          name: String(data.name || 'Unnamed Server'),
          mode: parseOnlineServerMode(data.mode),
          hostUid: String(data.hostUid || ''),
          hostName: String(data.hostName || 'Host'),
          playerCount: 0,
          maxPlayers: safeMax,
          permanent: Boolean(data.permanent),
          hasPin: Boolean(data.hasPin && data.pinHash),
          pinHash: typeof data.pinHash === 'string' ? data.pinHash : '',
          ratingAvg: 0,
          ratingCount: 0,
        };
      });

      baseRooms.sort((a, b) => Number(b.permanent) - Number(a.permanent) || a.name.localeCompare(b.name));
      onRooms(baseRooms);

      void Promise.all(
        baseRooms.slice(0, 16).map(async (r) => {
          let count = 0;
          let ratingAvg = 0;
          let ratingCount = 0;
          try {
            const pSnap = await getDocs(
              query(collection(db, 'onlineRooms', r.id, 'players'), where('roomId', '==', r.id), limit(20))
            );
            const cutoff = Date.now() - 300_000;
            count = pSnap.docs.filter((pd) => {
              const pData = pd.data();
              return pData.active !== false && toMillis(pData.updatedAt) >= cutoff;
            }).length;
          } catch {
            count = 0;
          }
          try {
            const rSnap = await getDocs(
              query(collection(db, 'onlineRooms', r.id, 'ratings'), where('roomId', '==', r.id), limit(50))
            );
            if (!rSnap.empty) {
              let sum = 0;
              rSnap.forEach((rd) => {
                const s = Number(rd.data().stars);
                if (Number.isFinite(s) && s >= 1 && s <= 5) {
                  sum += s;
                  ratingCount += 1;
                }
              });
              ratingAvg = ratingCount > 0 ? Number((sum / ratingCount).toFixed(1)) : 0;
            }
          } catch {
            ratingAvg = 0;
            ratingCount = 0;
          }
          return { id: r.id, count, ratingAvg, ratingCount };
        })
      ).then((stats) => {
        if (unsubscribed) return;
        const map = new Map(stats.map((c) => [c.id, c]));
        onRooms(
          baseRooms.map((r) => {
            const st = map.get(r.id);
            return {
              ...r,
              playerCount: st?.count ?? 0,
              ratingAvg: st?.ratingAvg ?? 0,
              ratingCount: st?.ratingCount ?? 0,
            };
          })
        );
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'onlineRooms');
    }
  );

  return () => {
    unsubscribed = true;
    unsub();
  };
}

export async function createOnlineRoom(
  user: User,
  rawName: string,
  mode: OnlineServerMode,
  rawPlayerName: string,
  replaceExisting = false,
  roomPin = '',
  maxPlayers = 1
): Promise<string> {
  const hostName = (rawPlayerName.trim() || user.displayName || 'Player').slice(0, 20);
  const cleanName = rawName.trim().slice(0, 36);
  const safeMaxPlayers = Math.max(1, Math.min(20, Math.round(Number(maxPlayers) || 1)));
  const roomName =
    cleanName ||
    (mode === 'infection'
      ? `${hostName}'s Infection Arena`
      : mode === 'nightshift'
      ? `${hostName}'s 3D Nightshift`
      : `${hostName}'s RP`);

  // Enforce 1 custom (non-permanent) server per creator
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'onlineRooms'), where('isPublic', '==', true), limit(50))
    );
    const myExistingIds: string[] = [];
    existingSnap.forEach((d) => {
      const data = d.data();
      if (data.hostUid === user.uid && data.permanent === false) {
        myExistingIds.push(d.id);
      }
    });
    if (myExistingIds.length > 0) {
      if (!replaceExisting) {
        throw new Error(
          'Only 1 server per creator is allowed. Choose Replace My Server or delete your existing server first.'
        );
      }
      for (const oldId of myExistingIds) {
        await deleteDoc(doc(db, 'onlineRooms', oldId));
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('Only 1 server per creator')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, 'onlineRooms');
  }

  const roomId = makeId(mode);
  const cleanPin = roomPin.replace(/\D/g, '').slice(0, 6);
  const hasPin = cleanPin.length >= 4;
  const pinHash = hasPin ? await hashRoomPin(cleanPin) : '';

  try {
    await setDoc(doc(db, 'onlineRooms', roomId), {
      id: roomId,
      name: roomName.slice(0, 36),
      mode,
      hostUid: user.uid,
      hostName: hostName.slice(0, 24),
      maxPlayers: safeMaxPlayers,
      permanent: false,
      isPublic: true,
      ...(hasPin ? { hasPin: true, pinHash } : {}),
      createdAt: serverTimestamp(),
    });
    const sysId = makeId('sys');
    const intro =
      mode === 'infection'
        ? `${hostName} started an Infection server! Eliminate rivals and hit Retry to respawn back here!`
        : mode === 'nightshift'
        ? `${hostName} started a Real 3D Nightshift server! Survive together until 8:00 AM!`
        : `${hostName} created RP server "${roomName}"!`;
    await setDoc(doc(db, 'onlineRooms', roomId, 'messages', sysId), {
      id: sysId,
      roomId,
      senderUid: user.uid,
      senderName: 'SERVER',
      text: intro.slice(0, 220),
      gifUrl: '',
      isSystem: true,
      createdAt: serverTimestamp(),
    });
    return roomId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `onlineRooms/${roomId}`);
  }
}

export async function deleteMyOnlineRoom(roomId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'onlineRooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `onlineRooms/${roomId}`);
  }
}

export async function updateOnlineRoomSettings(
  roomId: string,
  updates: {
    mode?: OnlineServerMode;
    name?: string;
    maxPlayers?: number;
    hostName?: string;
    /** Pass a 4–6 digit PIN string to set/change, '' to remove PIN, or undefined to leave unchanged. */
    roomPin?: string;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (updates.mode === 'rp' || updates.mode === 'infection' || updates.mode === 'nightshift') {
    payload.mode = updates.mode;
  }
  if (typeof updates.name === 'string') {
    const cleanName = updates.name.trim().slice(0, 36);
    if (cleanName.length < 1) {
      throw new Error('Server name cannot be empty.');
    }
    payload.name = cleanName;
  }
  if (typeof updates.maxPlayers === 'number' && Number.isFinite(updates.maxPlayers)) {
    payload.maxPlayers = Math.max(1, Math.min(20, Math.round(updates.maxPlayers)));
  }
  if (typeof updates.hostName === 'string') {
    const cleanHost = updates.hostName.trim().slice(0, 24);
    if (cleanHost.length >= 1) {
      payload.hostName = cleanHost;
    }
  }
  if (updates.roomPin !== undefined) {
    const cleanPin = updates.roomPin.replace(/\D/g, '').slice(0, 6);
    if (cleanPin.length === 0) {
      payload.hasPin = false;
      payload.pinHash = '';
    } else if (cleanPin.length < 4) {
      throw new Error('Room PIN must be 4 to 6 digits (or leave blank to clear).');
    } else {
      payload.hasPin = true;
      payload.pinHash = await hashRoomPin(cleanPin);
    }
  }
  if (Object.keys(payload).length === 0) return;
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}`);
  }
}

export function subscribeOnlineRoom(
  roomId: string,
  onUpdate: (room: { id: string; name: string; mode: OnlineServerMode; maxPlayers: number } | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'onlineRooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      const rawMax = Number(d.maxPlayers);
      onUpdate({
        id: snap.id,
        name: String(d.name || 'Online Server'),
        mode: parseOnlineServerMode(d.mode),
        maxPlayers: Number.isFinite(rawMax) ? Math.max(1, Math.min(20, Math.round(rawMax))) : 20,
      });
    },
    (error) => {
      console.warn('Room subscription error:', error);
    }
  );
}

export async function joinOnlineRoom(
  user: User,
  roomId: string,
  rawPlayerName: string,
  requestedCharId: string,
  requestedSkinId = DEFAULT_AVATAR_SKIN_ID
): Promise<{
  room: { id: string; name: string; mode: OnlineServerMode; maxPlayers: number };
  spawn: { x: number; z: number; characterId: string; avatarSkin: string; kills: number };
}> {
  const roomRef = doc(db, 'onlineRooms', roomId);
  let roomData: Record<string, unknown> | undefined;
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      throw new Error('Server room no longer exists.');
    }
    roomData = snap.data();
  } catch (error) {
    if (error instanceof Error && error.message.includes('no longer exists')) throw error;
    handleFirestoreError(error, OperationType.GET, `onlineRooms/${roomId}`);
  }

  const mode = parseOnlineServerMode(roomData?.mode);
  const roomName = String(roomData?.name || 'Online Server');
  const rawMax = Number(roomData?.maxPlayers);
  const maxPlayers = Number.isFinite(rawMax) ? Math.max(1, Math.min(20, Math.round(rawMax))) : 20;

  // Enforce server player capacity (unless already an active member reconnecting)
  try {
    const pSnap = await getDocs(
      query(collection(db, 'onlineRooms', roomId, 'players'), where('roomId', '==', roomId), limit(25))
    );
    const cutoff = Date.now() - 300_000;
    const activePlayers = pSnap.docs.filter((pd) => {
      const pData = pd.data();
      return pData.active !== false && toMillis(pData.updatedAt) >= cutoff;
    });
    const alreadyInRoom = activePlayers.some((pd) => pd.id === user.uid || pd.data().uid === user.uid);
    if (!alreadyInRoom && activePlayers.length >= maxPlayers) {
      throw new Error(`This server is full (${activePlayers.length}/${maxPlayers} players).`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('server is full')) throw error;
    // Ignore transient list errors and proceed to write check
  }

  const safeName = (rawPlayerName.trim() || user.displayName || 'Guard').slice(0, 20) || 'Guard';
  const safeChar =
    mode === 'infection' || mode === 'nightshift'
      ? 'guard'
      : VALID_CHARS.has(requestedCharId)
        ? requestedCharId
        : 'guard';
  const safeSkin = isValidAvatarSkinId(requestedSkinId) ? requestedSkinId : DEFAULT_AVATAR_SKIN_ID;
  const sp = randomOnlineSpawn(mode);

  const playerRef = doc(db, 'onlineRooms', roomId, 'players', user.uid);
  let kills = 0;
  try {
    const existingSnap = await getDoc(playerRef);
    if (existingSnap.exists()) {
      kills = Math.max(0, Number(existingSnap.data().kills) || 0);
      await updateDoc(playerRef, {
        name: safeName,
        characterId: safeChar,
        avatarSkin: safeSkin,
        workingRp: false,
        x: sp.x,
        y: 0,
        z: sp.z,
        yaw: 0,
        driving: false,
        hp: 100,
        alive: true,
        lastHitByUid: '',
        lastHitByName: '',
        chatBubble: '',
        chatBubbleUntil: 0,
        heldItem: '',
        flashlightOn: false,
        emote: '',
        bodyPose: 'stand',
        active: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(playerRef, {
        uid: user.uid,
        roomId,
        name: safeName,
        characterId: safeChar,
        avatarSkin: safeSkin,
        workingRp: false,
        x: sp.x,
        y: 0,
        z: sp.z,
        yaw: 0,
        driving: false,
        hp: 100,
        alive: true,
        kills: 0,
        lastHitByUid: '',
        lastHitByName: '',
        chatBubble: '',
        chatBubbleUntil: 0,
        heldItem: '',
        flashlightOn: false,
        emote: '',
        bodyPose: 'stand',
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineRooms/${roomId}/players/${user.uid}`);
  }

  return {
    room: { id: roomId, name: roomName, mode, maxPlayers },
    spawn: { x: sp.x, z: sp.z, characterId: safeChar, avatarSkin: safeSkin, kills },
  };
}

export async function leaveOnlineRoom(uid: string, roomId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'onlineRooms', roomId, 'players', uid));
  } catch {
    // Ignore errors on best-effort leave cleanup
  }
}

export function subscribeRoomPlayers(
  roomId: string,
  onPlayers: (players: OnlinePlayerState[]) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'players'),
    where('roomId', '==', roomId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      // Generous 5-minute tolerance avoids hiding live players if device clocks differ slightly
      const cutoff = Date.now() - 300_000;
      const list: OnlinePlayerState[] = [];
      for (const d of snapshot.docs) {
        const data = d.data();
        const updatedAtMs = toMillis(data.updatedAt);
        if (data.active === false) continue;
        if (updatedAtMs < cutoff) continue;
        list.push({
          id: String(data.uid || d.id),
          name: String(data.name || 'Guard'),
          characterId: String(data.characterId || 'guard'),
          avatarSkin: isValidAvatarSkinId(data.avatarSkin) ? data.avatarSkin : DEFAULT_AVATAR_SKIN_ID,
          workingRp: Boolean(data.workingRp),
          x: Number(data.x) || 0,
          y: Number(data.y) || 0,
          z: Number(data.z) || 0,
          yaw: Number(data.yaw) || 0,
          driving: Boolean(data.driving),
          hp: Number(data.hp ?? 100),
          alive: data.alive !== false,
          kills: Number(data.kills) || 0,
          lastHitByUid: String(data.lastHitByUid || ''),
          lastHitByName: String(data.lastHitByName || ''),
          chatBubble: String(data.chatBubble || ''),
          chatBubbleUntil: Number(data.chatBubbleUntil) || 0,
          heldItem: String(data.heldItem || ''),
          flashlightOn: Boolean(data.flashlightOn),
          emote: String(data.emote || ''),
          bodyPose: String(data.bodyPose || 'stand'),
          active: data.active !== false,
          updatedAtMs,
        });
      }
      onPlayers(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `onlineRooms/${roomId}/players`);
    }
  );
}

export function subscribeRoomMessages(
  roomId: string,
  onMessages: (msgs: OnlineChatMessage[]) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'messages'),
    where('roomId', '==', roomId),
    limit(80)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: OnlineChatMessage[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          senderId: data.isSystem ? 'system' : String(data.senderUid || ''),
          senderName: String(data.senderName || 'Player'),
          text: String(data.text || ''),
          gifUrl: typeof data.gifUrl === 'string' && data.gifUrl.length > 0 ? data.gifUrl : undefined,
          audioUrl: typeof data.audioUrl === 'string' && data.audioUrl.length > 0 ? data.audioUrl : undefined,
          createdAt: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onMessages(list.slice(-60));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `onlineRooms/${roomId}/messages`);
    }
  );
}

export async function updateMyPlayerTransform(
  uid: string,
  roomId: string,
  name: string,
  x: number,
  y: number,
  z: number,
  yaw: number,
  driving: boolean,
  avatarSkin?: string,
  workingRp?: boolean,
  extras?: {
    heldItem?: string;
    flashlightOn?: boolean;
    emote?: string;
    bodyPose?: string;
  }
): Promise<void> {
  const playerRef = doc(db, 'onlineRooms', roomId, 'players', uid);
  try {
    await updateDoc(playerRef, {
      name: (name.trim() || 'Guard').slice(0, 20),
      x: Math.max(-560, Math.min(560, Number(x.toFixed(2)))),
      y: Math.max(0, Math.min(300, Number(y.toFixed(2)))),
      z: Math.max(-560, Math.min(560, Number(z.toFixed(2)))),
      yaw: Math.max(-99, Math.min(99, Number(yaw.toFixed(3)))),
      driving: Boolean(driving),
      ...(avatarSkin && isValidAvatarSkinId(avatarSkin) ? { avatarSkin } : {}),
      ...(workingRp !== undefined ? { workingRp: Boolean(workingRp) } : {}),
      ...(extras?.heldItem !== undefined ? { heldItem: extras.heldItem.slice(0, 32) } : {}),
      ...(extras?.flashlightOn !== undefined ? { flashlightOn: Boolean(extras.flashlightOn) } : {}),
      ...(extras?.emote !== undefined ? { emote: extras.emote.slice(0, 24) } : {}),
      ...(extras?.bodyPose !== undefined ? { bodyPose: extras.bodyPose.slice(0, 24) } : {}),
      active: true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Skip transient frame transform errors cleanly
  }
}

export async function reportRpAnimatronicDeath(
  user: User,
  roomId: string,
  killerName: string
): Promise<void> {
  const playerRef = doc(db, 'onlineRooms', roomId, 'players', user.uid);
  try {
    await updateDoc(playerRef, {
      hp: 0,
      alive: false,
      workingRp: false,
      driving: false,
      lastHitByUid: '',
      lastHitByName: (killerName.trim() || 'Animatronic').slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${user.uid}`);
  }
}

export async function respawnSameRoom(
  user: User,
  roomId: string,
  playerName: string,
  characterId: string,
  avatarSkin: string
): Promise<{ x: number; z: number; characterId: string }> {
  const sp = randomOnlineSpawn('rp');
  const safeName = (playerName.trim() || user.displayName || 'Player').slice(0, 20);
  const safeChar = VALID_CHARS.has(characterId) ? characterId : 'guard';
  const safeSkin = isValidAvatarSkinId(avatarSkin) ? avatarSkin : DEFAULT_AVATAR_SKIN_ID;

  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'players', user.uid), {
      name: safeName,
      characterId: safeChar,
      avatarSkin: safeSkin,
      workingRp: false,
      x: sp.x,
      y: 0,
      z: sp.z,
      yaw: 0,
      driving: false,
      hp: 100,
      alive: true,
      lastHitByUid: '',
      lastHitByName: '',
      chatBubble: '',
      chatBubbleUntil: 0,
      heldItem: '',
      flashlightOn: false,
      emote: '',
      bodyPose: 'stand',
      active: true,
      updatedAt: serverTimestamp(),
    });
    return { characterId: safeChar, x: sp.x, z: sp.z };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${user.uid}`);
  }
}

export async function reportNightshiftDowned(
  user: User,
  roomId: string,
  killerName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'players', user.uid), {
      hp: 0,
      alive: false,
      workingRp: false,
      driving: false,
      bodyPose: 'downed',
      lastHitByUid: '',
      lastHitByName: (killerName.trim() || 'Animatronic').slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore transient downed write
  }
}

export async function reviveNightshiftTeammate(
  roomId: string,
  targetUid: string
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'players', targetUid), {
      hp: 60,
      alive: true,
      bodyPose: 'stand',
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendOnlineChatMessage(
  user: User,
  roomId: string,
  senderName: string,
  text: string,
  gifUrl?: string,
  isSystem = false,
  audioUrl?: string
): Promise<void> {
  const cleanText = text.trim().slice(0, 220);
  const cleanGif = (gifUrl || '').trim().slice(0, 450000);
  const cleanAudio = (audioUrl || '').trim().slice(0, 450000);
  if (!cleanText && !cleanGif && !cleanAudio) return;

  const msgId = makeId(isSystem ? 'sys' : 'msg');
  try {
    await setDoc(doc(db, 'onlineRooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderUid: user.uid,
      senderName: (senderName.trim() || 'Player').slice(0, 24),
      text: cleanText,
      gifUrl: cleanGif,
      ...(cleanAudio ? { audioUrl: cleanAudio } : {}),
      isSystem,
      createdAt: serverTimestamp(),
    });

    if (!isSystem) {
      const bubbleText = (cleanText || (cleanGif ? '[GIF / Image]' : '[Sound Audio]')).slice(0, 48);
      await updateDoc(doc(db, 'onlineRooms', roomId, 'players', user.uid), {
        chatBubble: bubbleText,
        chatBubbleUntil: Date.now() + 4500,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineRooms/${roomId}/messages/${msgId}`);
  }
}

export async function attackOnlinePlayer(
  attacker: User,
  attackerName: string,
  attackerCharId: string,
  roomId: string,
  targetUid: string,
  targetCurrentHp: number,
  targetName: string,
  hasKnifeEquipped = false
): Promise<{ eliminated: boolean; blockedNoKnife?: boolean; alreadyDown?: boolean }> {
  if (attackerCharId !== 'guard' && !hasKnifeEquipped) {
    return { eliminated: false, blockedNoKnife: true };
  }
  const dmg = attackerCharId === 'guard' ? 35 : 50;
  const safeAttacker = (attackerName.trim() || 'Player').slice(0, 20);
  const targetRef = doc(db, 'onlineRooms', roomId, 'players', targetUid);

  try {
    // Read live server HP first so stale snapshots or simultaneous hits don't cause invalid writes
    const freshSnap = await getDoc(targetRef);
    if (!freshSnap.exists() || freshSnap.data().alive === false) {
      return { eliminated: false, alreadyDown: true };
    }
    const liveHp = Math.max(0, Number(freshSnap.data().hp ?? targetCurrentHp));
    if (liveHp <= 0) {
      return { eliminated: false, alreadyDown: true };
    }

    const nextHp = Math.max(0, Math.round(liveHp - dmg));
    const stillAlive = nextHp > 0;

    await updateDoc(targetRef, {
      hp: nextHp,
      alive: stillAlive,
      lastHitByUid: attacker.uid,
      lastHitByName: safeAttacker,
      updatedAt: serverTimestamp(),
    });

    if (!stillAlive) {
      try {
        await updateDoc(doc(db, 'onlineRooms', roomId, 'players', attacker.uid), {
          kills: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if attacker left simultaneously
      }
      await sendOnlineChatMessage(
        attacker,
        roomId,
        'INFECTION',
        `${safeAttacker} eliminated ${targetName}!`,
        undefined,
        true
      );
      return { eliminated: true };
    }
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'permission-denied' || (error instanceof Error && error.message.toLowerCase().includes('permission'))) {
      return { eliminated: false, alreadyDown: true };
    }
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${targetUid}`);
  }
  return { eliminated: false };
}

export async function ripOpenLockerPlayer(
  seeker: User,
  seekerName: string,
  seekerCharId: string,
  roomId: string,
  roomMode: OnlineServerMode,
  targetUid: string,
  targetName: string,
  lockerZone: string
): Promise<void> {
  const safeSeeker = (seekerName.trim() || 'Seeker').slice(0, 20);
  if (roomMode === 'infection') {
    await attackOnlinePlayer(seeker, safeSeeker, seekerCharId, roomId, targetUid, 100, targetName, true);
  }
  // Broadcast a tagged system event so the hiding target's client pops out & reports defeat cleanly
  await sendOnlineChatMessage(
    seeker,
    roomId,
    'HIDE & SEEK',
    `${safeSeeker} ripped ${targetName} out of ${lockerZone}! [RIP:${targetUid}]`,
    undefined,
    true
  );
}

export async function respawnAsRandomAnimatronic(
  user: User,
  roomId: string,
  playerName: string,
  avatarSkin = DEFAULT_AVATAR_SKIN_ID
): Promise<{ characterId: string; x: number; z: number; label: string }> {
  const randomBot =
    ANIMATRONIC_ROSTER[Math.floor(Math.random() * ANIMATRONIC_ROSTER.length)];
  const sp = randomOnlineSpawn('infection');
  const safeName = (playerName.trim() || user.displayName || 'Player').slice(0, 20);
  const safeSkin = isValidAvatarSkinId(avatarSkin) ? avatarSkin : DEFAULT_AVATAR_SKIN_ID;

  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'players', user.uid), {
      name: safeName,
      characterId: randomBot,
      avatarSkin: safeSkin,
      workingRp: false,
      x: sp.x,
      y: 0,
      z: sp.z,
      yaw: 0,
      driving: false,
      hp: 100,
      alive: true,
      lastHitByUid: '',
      lastHitByName: '',
      chatBubble: '',
      chatBubbleUntil: 0,
      active: true,
      updatedAt: serverTimestamp(),
    });

    const label = ANIMATRONIC_NAMES[randomBot as AnimatronicId] || randomBot.toUpperCase();
    await sendOnlineChatMessage(
      user,
      roomId,
      'INFECTION',
      `${safeName} rejoined as ${label}!`,
      undefined,
      true
    );
    return { characterId: randomBot, x: sp.x, z: sp.z, label };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${user.uid}`);
  }
}

export function subscribeServerComments(
  roomId: string,
  onComments: (comments: ServerComment[]) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'comments'),
    where('roomId', '==', roomId),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ServerComment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          roomId: String(data.roomId || roomId),
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || 'Player'),
          text: String(data.text || ''),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onComments(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `onlineRooms/${roomId}/comments`);
    }
  );
}

export async function addServerComment(
  user: User,
  roomId: string,
  authorName: string,
  rawText: string
): Promise<void> {
  const cleanText = rawText.trim().slice(0, 200);
  if (!cleanText) {
    throw new Error('Write a comment before posting.');
  }
  const commentId = makeId('cmt');
  try {
    await setDoc(doc(db, 'onlineRooms', roomId, 'comments', commentId), {
      id: commentId,
      roomId,
      authorUid: user.uid,
      authorName: (authorName.trim() || user.displayName || 'Player').slice(0, 24),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `onlineRooms/${roomId}/comments/${commentId}`);
  }
}

export async function deleteServerComment(roomId: string, commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'onlineRooms', roomId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `onlineRooms/${roomId}/comments/${commentId}`);
  }
}

export function subscribeServerRatings(
  roomId: string,
  myUid: string,
  onRatings: (summary: ServerRatingSummary) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'ratings'),
    where('roomId', '==', roomId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      let sum = 0;
      let count = 0;
      let myStars = 0;
      snap.forEach((d) => {
        const data = d.data();
        const s = Number(data.stars);
        if (Number.isFinite(s) && s >= 1 && s <= 5) {
          sum += s;
          count += 1;
          if ((data.raterUid || d.id) === myUid) {
            myStars = s;
          }
        }
      });
      onRatings({
        average: count > 0 ? Number((sum / count).toFixed(1)) : 0,
        count,
        myStars,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `onlineRooms/${roomId}/ratings`);
    }
  );
}

export async function setServerRating(
  user: User,
  roomId: string,
  stars: number
): Promise<void> {
  const clamped = Math.max(1, Math.min(5, Math.round(stars)));
  try {
    await setDoc(doc(db, 'onlineRooms', roomId, 'ratings', user.uid), {
      roomId,
      raterUid: user.uid,
      stars: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineRooms/${roomId}/ratings/${user.uid}`);
  }
}

export async function submitServerReport(
  user: User,
  srv: ServerSummary,
  reporterName: string,
  reason: string,
  details: string
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified account required to submit a report.');
  }
  if (!srv.hostUid || srv.hostUid === user.uid) {
    throw new Error('You cannot report your own server.');
  }
  const safeId = `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'reports', safeId), {
      id: safeId,
      roomId: srv.id.slice(0, 128),
      roomName: (srv.name || 'Online Server').trim().slice(0, 40),
      reporterUid: user.uid,
      reporterName: (reporterName || user.displayName || 'Player').trim().slice(0, 24),
      reportedUid: srv.hostUid.slice(0, 128),
      reportedName: (srv.hostName || 'Host').trim().slice(0, 24),
      reason: `[Server] ${(reason || 'Rule Violation').trim()}`.slice(0, 64),
      details: details.trim().slice(0, 240),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${safeId}`);
  }
}

export async function kickOnlinePlayer(
  user: User,
  roomId: string,
  targetUid: string,
  targetName: string
): Promise<void> {
  if (!targetUid || targetUid === user.uid) return;
  try {
    await setDoc(doc(db, 'onlineRooms', roomId, 'kicks', targetUid), {
      roomId,
      targetUid,
      targetName: (targetName || 'Player').trim().slice(0, 24),
      kickedByUid: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `onlineRooms/${roomId}/kicks/${targetUid}`);
  }
}

export function subscribeAmIKicked(
  roomId: string,
  myUid: string,
  onKicked: () => void
): () => void {
  return onSnapshot(
    doc(db, 'onlineRooms', roomId, 'kicks', myUid),
    (snap) => {
      if (snap.exists()) onKicked();
    },
    () => {
      // ignore if room was deleted
    }
  );
}

// =========================================================================
// PER-SERVER PRIVATE HOTEL ROOMS ($1,500 RENT / LOCKED AGAINST OTHER PLAYERS)
// =========================================================================
export function subscribeHotelRoomClaims(
  roomId: string,
  onClaims: (claims: Map<number, OnlineHotelRoomClaim>) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'hotelRooms'),
    where('roomId', '==', roomId),
    limit(165)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map = new Map<number, OnlineHotelRoomClaim>();
      snap.forEach((d) => {
        const data = d.data();
        const rNum = Number(data.roomNum) || Number(d.id);
        if (!Number.isFinite(rNum) || rNum < 101 || rNum > 3305) return;
        const rawNeon = String(data.suiteNeon || 'amber');
        const suiteNeon: SuiteNeonTheme =
          rawNeon === 'cyan' ||
          rawNeon === 'pink' ||
          rawNeon === 'emerald' ||
          rawNeon === 'crimson' ||
          rawNeon === 'gold'
            ? rawNeon
            : 'amber';
        const rawGuests = Array.isArray(data.guestUids)
          ? data.guestUids.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 15)
          : [];
        map.set(rNum, {
          roomKey: String(d.id),
          roomId: String(data.roomId || roomId),
          roomNum: rNum,
          ownerUid: String(data.ownerUid || ''),
          ownerName: String(data.ownerName || 'Guest'),
          locked: data.locked !== false,
          openParty: Boolean(data.openParty),
          guestUids: rawGuests,
          suiteNeon,
          hasJukebox: Boolean(data.hasJukebox),
          hasArcadeTv: Boolean(data.hasArcadeTv),
          hasLuxuryBed: Boolean(data.hasLuxuryBed),
          stashCash: Math.max(0, Number(data.stashCash) || 0),
          updatedAtMs: toMillis(data.updatedAt),
        });
      });
      onClaims(map);
    },
    (err) => {
      console.warn('Hotel rooms subscription error:', err);
    }
  );
}

export async function claimOnlineHotelRoom(
  user: User,
  roomId: string,
  roomNum: number,
  ownerName: string,
  locked = true
): Promise<boolean> {
  const roomKey = String(roomNum);
  const safeName = (ownerName.trim() || user.displayName || 'Guest').slice(0, 24) || 'Guest';
  const ref = doc(db, 'onlineRooms', roomId, 'hotelRooms', roomKey);
  try {
    const existing = await getDoc(ref);
    if (existing.exists() && existing.data().ownerUid && existing.data().ownerUid !== user.uid) {
      return false;
    }
    if (existing.exists()) {
      await updateDoc(ref, {
        ownerName: safeName,
        locked,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        roomId,
        roomNum,
        ownerUid: user.uid,
        ownerName: safeName,
        locked,
        openParty: false,
        guestUids: [],
        suiteNeon: 'amber',
        hasJukebox: false,
        hasArcadeTv: false,
        hasLuxuryBed: false,
        stashCash: 0,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineRooms/${roomId}/hotelRooms/${roomKey}`);
  }
}

export async function toggleOnlineHotelRoomLock(
  user: User,
  roomId: string,
  roomNum: number,
  ownerName: string,
  nextLocked: boolean
): Promise<void> {
  const roomKey = String(roomNum);
  const safeName = (ownerName.trim() || user.displayName || 'Guest').slice(0, 24) || 'Guest';
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'hotelRooms', roomKey), {
      ownerName: safeName,
      locked: nextLocked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/hotelRooms/${roomKey}`);
  }
}

export async function updateOnlineHotelSuite(
  roomId: string,
  roomNum: number,
  updates: {
    locked?: boolean;
    openParty?: boolean;
    guestUids?: string[];
    suiteNeon?: SuiteNeonTheme;
    hasJukebox?: boolean;
    hasArcadeTv?: boolean;
    hasLuxuryBed?: boolean;
    stashCash?: number;
  }
): Promise<void> {
  const roomKey = String(roomNum);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.locked !== undefined) payload.locked = Boolean(updates.locked);
  if (updates.openParty !== undefined) payload.openParty = Boolean(updates.openParty);
  if (updates.guestUids !== undefined) {
    payload.guestUids = Array.from(new Set(updates.guestUids)).slice(0, 15);
  }
  if (updates.suiteNeon !== undefined) payload.suiteNeon = updates.suiteNeon;
  if (updates.hasJukebox !== undefined) payload.hasJukebox = Boolean(updates.hasJukebox);
  if (updates.hasArcadeTv !== undefined) payload.hasArcadeTv = Boolean(updates.hasArcadeTv);
  if (updates.hasLuxuryBed !== undefined) payload.hasLuxuryBed = Boolean(updates.hasLuxuryBed);
  if (updates.stashCash !== undefined) {
    payload.stashCash = Math.max(0, Math.min(1000000, Math.round(updates.stashCash)));
  }
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'hotelRooms', roomKey), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/hotelRooms/${roomKey}`);
  }
}

// =========================================================================
// GLOBAL USERNAME PROPAGATION WHEN CHANGED IN SETTINGS
// =========================================================================
export async function syncPlayerNameInRoom(
  user: User,
  roomId: string,
  nextName: string
): Promise<void> {
  const safe20 = (nextName.trim() || user.displayName || 'Player').slice(0, 20) || 'Player';
  const safe24 = (nextName.trim() || user.displayName || 'Player').slice(0, 24) || 'Player';
  try {
    const pRef = doc(db, 'onlineRooms', roomId, 'players', user.uid);
    const pSnap = await getDoc(pRef);
    if (pSnap.exists()) {
      await updateDoc(pRef, {
        name: safe20,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore transient sync failure
  }

  try {
    const hrSnap = await getDocs(
      query(collection(db, 'onlineRooms', roomId, 'hotelRooms'), where('roomId', '==', roomId), limit(165))
    );
    await Promise.all(
      hrSnap.docs
        .filter((d) => d.data().ownerUid === user.uid)
        .map((d) =>
          updateDoc(d.ref, {
            ownerName: safe24,
            updatedAt: serverTimestamp(),
          }).catch(() => {})
        )
    );
  } catch {
    // ignore transient hotel rename failure
  }
}

export async function syncPlayerNameEverywhere(
  user: User,
  nextName: string,
  activeRoomId?: string
): Promise<void> {
  const safe20 = (nextName.trim() || user.displayName || 'Player').slice(0, 20) || 'Player';
  const safe24 = (nextName.trim() || user.displayName || 'Player').slice(0, 24) || 'Player';

  try {
    window.localStorage.setItem('dutn_online_name_v1', safe20);
  } catch {
    // ignore storage quota errors
  }

  if (!user.emailVerified) return;

  if (activeRoomId) {
    await syncPlayerNameInRoom(user, activeRoomId, safe20);
  }

  // Update hosted custom servers, hotel rooms, and authored comments across public rooms
  try {
    const roomsSnap = await getDocs(
      query(collection(db, 'onlineRooms'), where('isPublic', '==', true), limit(50))
    );
    await Promise.all(
      roomsSnap.docs.map(async (rDoc) => {
        const rData = rDoc.data();
        if (rData.hostUid === user.uid && rData.permanent === false && rData.hostName !== safe24) {
          await updateDoc(rDoc.ref, { hostName: safe24 }).catch(() => {});
        }
        try {
          const cSnap = await getDocs(
            query(collection(db, 'onlineRooms', rDoc.id, 'comments'), where('roomId', '==', rDoc.id), limit(60))
          );
          await Promise.all(
            cSnap.docs
              .filter((c) => c.data().authorUid === user.uid && c.data().authorName !== safe24)
              .map((c) => updateDoc(c.ref, { authorName: safe24 }).catch(() => {}))
          );
        } catch {
          // ignore per-room comment list failures
        }
      })
    );
  } catch {
    // ignore room sweep errors
  }

  // Update Pizza Rush leaderboard display name
  try {
    const arcadeRef = doc(db, 'arcadeScores', user.uid);
    const arcadeSnap = await getDoc(arcadeRef);
    if (arcadeSnap.exists() && arcadeSnap.data().playerName !== safe24) {
      await updateDoc(arcadeRef, {
        playerName: safe24,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore arcade score rename failure
  }
}

// =========================================================================
// PLAYER-TO-PLAYER TRADING & CASH TRANSFERS (/onlineRooms/{roomId}/transfers)
// =========================================================================
export interface OnlinePlayerTransfer {
  id: string;
  roomId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  cashAmount: number;
  itemId: string;
  itemQty: number;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAtMs: number;
}

export function subscribeRoomTransfers(
  roomId: string,
  myUid: string,
  onTransfers: (transfers: OnlinePlayerTransfer[]) => void
): () => void {
  const q = query(
    collection(db, 'onlineRooms', roomId, 'transfers'),
    where('roomId', '==', roomId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: OnlinePlayerTransfer[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const fromUid = String(data.fromUid || '');
        const toUid = String(data.toUid || '');
        if (fromUid !== myUid && toUid !== myUid) return;
        const st = String(data.status || 'pending');
        list.push({
          id: String(data.id || d.id),
          roomId: String(data.roomId || roomId),
          fromUid,
          fromName: String(data.fromName || 'Player'),
          toUid,
          toName: String(data.toName || 'Player'),
          cashAmount: Math.max(0, Number(data.cashAmount) || 0),
          itemId: String(data.itemId || ''),
          itemQty: Math.max(0, Number(data.itemQty) || 0),
          status:
            st === 'accepted' || st === 'declined' || st === 'cancelled'
              ? st
              : 'pending',
          createdAtMs: toMillis(data.createdAt),
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onTransfers(list);
    },
    (err) => {
      console.warn('Transfers subscription error:', err);
    }
  );
}

export async function sendPlayerTransfer(
  user: User,
  roomId: string,
  fromName: string,
  toUid: string,
  toName: string,
  cashAmount: number,
  itemId = '',
  itemQty = 0
): Promise<string> {
  if (!toUid || toUid === user.uid) {
    throw new Error('Choose another player in this server.');
  }
  const safeCash = Math.max(0, Math.min(5000, Math.round(cashAmount)));
  const safeItem = itemId.trim().slice(0, 32);
  const safeQty = safeItem ? Math.max(1, Math.min(5, Math.round(itemQty || 1))) : 0;
  if (safeCash <= 0 && !safeItem) {
    throw new Error('Select cash or an item to send.');
  }

  const transferId = makeId('tr');
  try {
    await setDoc(doc(db, 'onlineRooms', roomId, 'transfers', transferId), {
      id: transferId,
      roomId,
      fromUid: user.uid,
      fromName: (fromName.trim() || user.displayName || 'Player').slice(0, 24),
      toUid,
      toName: (toName.trim() || 'Player').slice(0, 24),
      cashAmount: safeCash,
      itemId: safeItem,
      itemQty: safeQty,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return transferId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `onlineRooms/${roomId}/transfers/${transferId}`);
  }
}

export async function respondPlayerTransfer(
  roomId: string,
  transferId: string,
  nextStatus: 'accepted' | 'declined' | 'cancelled'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineRooms', roomId, 'transfers', transferId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/transfers/${transferId}`);
  }
}

// =========================================================================
// LIVE SHARED SERVER EVENTS: CO-OP NIGHTSHIFT, ROUNDS & VAULT HEIST
// =========================================================================
export type LiveStateKey = 'nightshift' | 'round' | 'heist';

export interface CoopBotSync {
  x: number;
  z: number;
  stun: number;
  inLocker: boolean;
}

export interface CoopNightshiftPayload {
  night: number;
  clockSec: number;
  power: number;
  leftDoor: boolean;
  rightDoor: boolean;
  backDoor: boolean;
  ventWest: boolean;
  ventEast: boolean;
  doneTaskIds: string[];
  bots: Record<string, CoopBotSync>;
}

export interface SyncedRoundPayload {
  kind: 'infection' | 'hide' | 'coop';
  roundNo: number;
  durationSec: number;
  seekerUid: string;
  seekerName: string;
  infectedUids: string[];
  foundUids: string[];
  winnerLabel: string;
}

export interface SyncedHeistPayload {
  targetId: 'pizzeria_vault' | 'bank_vault' | 'hotel_vault';
  targetName: string;
  x: number;
  z: number;
  progress: number;
  alarmOn: boolean;
  payout: number;
  participants: string[];
  winnerLabel: string;
}

export interface LiveStateDoc {
  id: LiveStateKey;
  roomId: string;
  kind: LiveStateKey;
  status: 'idle' | 'active' | 'powerout' | 'win' | 'lose' | 'drilling' | 'escape';
  leaderUid: string;
  leaderName: string;
  startedAtMs: number;
  endsAtMs: number;
  seq: number;
  stateJson: string;
  updatedByUid: string;
}

export function subscribeLiveRoomState(
  roomId: string,
  stateKey: LiveStateKey,
  onState: (docData: LiveStateDoc | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'onlineRooms', roomId, 'liveState', stateKey),
    (snap) => {
      if (!snap.exists()) {
        onState(null);
        return;
      }
      const d = snap.data();
      onState({
        id: stateKey,
        roomId: String(d.roomId || roomId),
        kind: stateKey,
        status: (String(d.status || 'idle') as LiveStateDoc['status']),
        leaderUid: String(d.leaderUid || ''),
        leaderName: String(d.leaderName || 'Host'),
        startedAtMs: Number(d.startedAtMs) || 0,
        endsAtMs: Number(d.endsAtMs) || 0,
        seq: Number(d.seq) || 0,
        stateJson: String(d.stateJson || '{}'),
        updatedByUid: String(d.updatedByUid || ''),
      });
    },
    (err) => {
      console.warn(`LiveState(${stateKey}) error:`, err);
    }
  );
}

export async function upsertLiveRoomState(
  user: User,
  roomId: string,
  stateKey: LiveStateKey,
  data: {
    status: LiveStateDoc['status'];
    leaderUid: string;
    leaderName: string;
    startedAtMs: number;
    endsAtMs: number;
    seq: number;
    payload: unknown;
  }
): Promise<void> {
  const ref = doc(db, 'onlineRooms', roomId, 'liveState', stateKey);
  const rawJson = JSON.stringify(data.payload ?? {}).slice(0, 3950);
  try {
    await setDoc(ref, {
      id: stateKey,
      roomId,
      kind: stateKey,
      status: data.status,
      leaderUid: (data.leaderUid || user.uid).slice(0, 128),
      leaderName: (data.leaderName.trim() || user.displayName || 'Host').slice(0, 24),
      startedAtMs: Math.max(0, Math.round(data.startedAtMs)),
      endsAtMs: Math.max(0, Math.round(data.endsAtMs)),
      seq: Math.max(0, Math.round(data.seq)),
      stateJson: rawJson,
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn(`LiveState(${stateKey}) write skipped:`, error);
  }
}

export function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

