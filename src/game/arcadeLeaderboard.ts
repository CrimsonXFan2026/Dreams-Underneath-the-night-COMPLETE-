import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { OperationType, User, db, handleFirestoreError } from '../firebase';

export interface ArcadeLeaderboardEntry {
  uid: string;
  playerName: string;
  highScore: number;
  bestWave: number;
}

export function subscribeArcadeLeaderboard(
  onEntries: (entries: ArcadeLeaderboardEntry[]) => void
): () => void {
  const q = query(
    collection(db, 'arcadeScores'),
    orderBy('highScore', 'desc'),
    limit(15)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ArcadeLeaderboardEntry[] = [];
      snap.forEach((d) => {
        const data = d.data();
        const hs = Math.max(0, Math.floor(Number(data.highScore) || 0));
        if (hs <= 0) return;
        list.push({
          uid: String(data.uid || d.id),
          playerName: String(data.playerName || 'Player').slice(0, 24),
          highScore: hs,
          bestWave: Math.max(1, Math.floor(Number(data.bestWave) || 1)),
        });
      });
      list.sort((a, b) => b.highScore - a.highScore);
      onEntries(list.slice(0, 10));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'arcadeScores');
    }
  );
}

export async function submitArcadeScore(
  user: User | null | undefined,
  playerName: string,
  score: number,
  wave: number
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const cleanScore = Math.max(0, Math.min(1_000_000, Math.floor(score)));
  const cleanWave = Math.max(1, Math.min(999, Math.floor(wave)));
  if (cleanScore < 10) return false;

  const ref = doc(db, 'arcadeScores', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prev = Number(snap.data().highScore) || 0;
      if (cleanScore <= prev) return false;
    }
    await setDoc(ref, {
      uid: user.uid,
      playerName: (playerName.trim() || user.displayName || 'Player').slice(0, 24),
      highScore: cleanScore,
      bestWave: cleanWave,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `arcadeScores/${user.uid}`);
  }
}
