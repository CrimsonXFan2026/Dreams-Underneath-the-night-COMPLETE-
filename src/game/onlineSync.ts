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

export type OnlineServerMode = 'rp' | 'infection';

export interface ServerSummary {
  id: string;
  name: string;
  mode: OnlineServerMode;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  permanent: boolean;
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
        return {
          id: String(data.id || d.id),
          name: String(data.name || 'Unnamed Server'),
          mode: data.mode === 'infection' ? 'infection' : 'rp',
          hostName: String(data.hostName || 'Host'),
          playerCount: 0,
          maxPlayers: Number(data.maxPlayers || 20),
          permanent: Boolean(data.permanent),
        };
      });

      baseRooms.sort((a, b) => Number(b.permanent) - Number(a.permanent) || a.name.localeCompare(b.name));
      onRooms(baseRooms);

      void Promise.all(
        baseRooms.slice(0, 12).map(async (r) => {
          try {
            const pSnap = await getDocs(
              query(collection(db, 'onlineRooms', r.id, 'players'), where('roomId', '==', r.id), limit(20))
            );
            const cutoff = Date.now() - 300_000;
            const activeCount = pSnap.docs.filter((pd) => {
              const pData = pd.data();
              return pData.active !== false && toMillis(pData.updatedAt) >= cutoff;
            }).length;
            return { id: r.id, count: activeCount };
          } catch {
            return { id: r.id, count: 0 };
          }
        })
      ).then((counts) => {
        if (unsubscribed) return;
        const map = new Map(counts.map((c) => [c.id, c.count]));
        onRooms(baseRooms.map((r) => ({ ...r, playerCount: map.get(r.id) ?? 0 })));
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
  rawPlayerName: string
): Promise<string> {
  const hostName = (rawPlayerName.trim() || user.displayName || 'Player').slice(0, 20);
  const cleanName = rawName.trim().slice(0, 36);
  const roomName =
    cleanName || (mode === 'infection' ? `${hostName}'s Infection Arena` : `${hostName}'s RP`);
  const roomId = makeId(mode);

  try {
    await setDoc(doc(db, 'onlineRooms', roomId), {
      id: roomId,
      name: roomName.slice(0, 36),
      mode,
      hostUid: user.uid,
      hostName: hostName.slice(0, 24),
      maxPlayers: 20,
      permanent: false,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    const sysId = makeId('sys');
    const intro =
      mode === 'infection'
        ? `${hostName} started an Infection server! Eliminate rivals and hit Retry to respawn back here!`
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

export async function joinOnlineRoom(
  user: User,
  roomId: string,
  rawPlayerName: string,
  requestedCharId: string,
  requestedSkinId = DEFAULT_AVATAR_SKIN_ID
): Promise<{
  room: { id: string; name: string; mode: OnlineServerMode };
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

  const mode: OnlineServerMode = roomData?.mode === 'infection' ? 'infection' : 'rp';
  const roomName = String(roomData?.name || 'Online Server');
  const safeName = (rawPlayerName.trim() || user.displayName || 'Guard').slice(0, 20) || 'Guard';
  const safeChar =
    mode === 'infection'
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
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlineRooms/${roomId}/players/${user.uid}`);
  }

  return {
    room: { id: roomId, name: roomName, mode },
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
  workingRp?: boolean
): Promise<void> {
  const playerRef = doc(db, 'onlineRooms', roomId, 'players', uid);
  try {
    await updateDoc(playerRef, {
      name: (name.trim() || 'Guard').slice(0, 20),
      x: Math.max(-289, Math.min(289, Number(x.toFixed(2)))),
      y: Math.max(0, Math.min(18, Number(y.toFixed(2)))),
      z: Math.max(-289, Math.min(289, Number(z.toFixed(2)))),
      yaw: Math.max(-99, Math.min(99, Number(yaw.toFixed(3)))),
      driving: Boolean(driving),
      ...(avatarSkin && isValidAvatarSkinId(avatarSkin) ? { avatarSkin } : {}),
      ...(workingRp !== undefined ? { workingRp: Boolean(workingRp) } : {}),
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
      active: true,
      updatedAt: serverTimestamp(),
    });
    return { characterId: safeChar, x: sp.x, z: sp.z };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${user.uid}`);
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
  targetName: string
): Promise<{ eliminated: boolean }> {
  const dmg = attackerCharId === 'guard' ? 35 : 50;
  const nextHp = Math.max(0, Math.round(targetCurrentHp - dmg));
  const stillAlive = nextHp > 0;
  const safeAttacker = (attackerName.trim() || 'Player').slice(0, 20);

  const targetRef = doc(db, 'onlineRooms', roomId, 'players', targetUid);
  try {
    await updateDoc(targetRef, {
      hp: nextHp,
      alive: stillAlive,
      lastHitByUid: attacker.uid,
      lastHitByName: safeAttacker,
      updatedAt: serverTimestamp(),
    });

    if (!stillAlive) {
      await updateDoc(doc(db, 'onlineRooms', roomId, 'players', attacker.uid), {
        kills: increment(1),
        updatedAt: serverTimestamp(),
      });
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
    handleFirestoreError(error, OperationType.UPDATE, `onlineRooms/${roomId}/players/${targetUid}`);
  }
  return { eliminated: false };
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
