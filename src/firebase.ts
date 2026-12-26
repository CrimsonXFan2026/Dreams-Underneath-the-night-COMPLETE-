import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  OAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_SHOP_GEAR, ShopGearState, sanitizeShopGear } from './game/shop';
import { GameOptions, SavedProgress } from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export { onAuthStateChanged };
export type { User };

export interface CloudSaveData {
  progress: SavedProgress;
  freedomStats: {
    hunger: number;
    energy: number;
    cash: number;
    ownedHouse?: boolean;
    ownedHotel?: boolean;
  };
  options: GameOptions;
  shopGear?: ShopGearState;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signInWithAppleAccount(): Promise<User> {
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export async function loadCloudSave(user: User): Promise<CloudSaveData | null> {
  if (!UID_PATTERN.test(user.uid) || user.uid.length > 128) return null;
  const docPath = `userSaves/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'userSaves', user.uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const nightsCleared = Math.round(clampNum(d.nightsCleared, 0, 999, 0));
    const highestNight = Math.round(clampNum(d.highestNight, 1, 6, 1));
    const lockedUsername =
      typeof d.lockedUsername === 'string' ? d.lockedUsername.trim().slice(0, 20) : undefined;
    const avatarSkin =
      typeof d.avatarSkin === 'string' && d.avatarSkin.trim().length > 0
        ? d.avatarSkin.trim().slice(0, 32)
        : undefined;
    return {
      progress: {
        highestNight,
        nightsCleared,
        bestTimeLabel: typeof d.bestTimeLabel === 'string' ? d.bestTimeLabel.slice(0, 20) : '12:00 AM',
        fiveNightsBeaten: Boolean(d.fiveNightsBeaten) || nightsCleared >= 5,
      },
      freedomStats: {
        hunger: Math.round(clampNum(d.hunger, 0, 100, 90)),
        energy: Math.round(clampNum(d.energy, 0, 100, 95)),
        cash: Math.round(clampNum(d.cash, 0, 10000000, 45)),
        ownedHouse: Boolean(d.ownedHouse),
        ownedHotel: Boolean(d.ownedHotel),
      },
      options: {
        muted: Boolean(d.muted),
        scanlines: d.scanlines !== undefined ? Boolean(d.scanlines) : true,
        difficulty: d.difficulty === 'hard' ? 'hard' : 'normal',
        lookSensitivity: Number(clampNum(d.lookSensitivity, 0.3, 2.5, 1.0).toFixed(2)),
        joystickStyle: d.joystickStyle === 'roblox' ? 'roblox' : 'original',
        lookClickButton: d.lookClickButton === 'right' ? 'right' : 'left',
        graphicsQuality:
          d.graphicsQuality === 'low' || d.graphicsQuality === 'medium' ? d.graphicsQuality : 'high',
        ...(lockedUsername ? { lockedUsername } : {}),
        ...(avatarSkin ? { avatarSkin } : {}),
      },
      shopGear: d.shopGear ? sanitizeShopGear(d.shopGear) : { ...DEFAULT_SHOP_GEAR },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function saveCloudSave(user: User, data: CloudSaveData): Promise<void> {
  if (!UID_PATTERN.test(user.uid) || user.uid.length > 128) return;
  if (!user.emailVerified) return;

  const docPath = `userSaves/${user.uid}`;
  const rawName = (user.displayName || user.email?.split('@')[0] || 'Night Guard').trim();
  const displayName = (rawName || 'Night Guard').slice(0, 40);
  const providerId = (user.providerData?.[0]?.providerId || 'google.com').slice(0, 40) || 'google.com';
  const lockedUsername = (data.options.lockedUsername || '').trim().slice(0, 20);
  const avatarSkin = (data.options.avatarSkin || '').trim().slice(0, 32);
  const gear = sanitizeShopGear(data.shopGear);

  const payload: Record<string, unknown> = {
    uid: user.uid,
    displayName,
    providerId,
    highestNight: Math.round(clampNum(data.progress.highestNight, 1, 6, 1)),
    nightsCleared: Math.round(clampNum(data.progress.nightsCleared, 0, 999, 0)),
    bestTimeLabel: (data.progress.bestTimeLabel || '12:00 AM').slice(0, 20),
    fiveNightsBeaten: Boolean(data.progress.fiveNightsBeaten) || data.progress.nightsCleared >= 5,
    hunger: Math.round(clampNum(data.freedomStats.hunger, 0, 100, 90)),
    energy: Math.round(clampNum(data.freedomStats.energy, 0, 100, 95)),
    cash: Math.round(clampNum(data.freedomStats.cash, 0, 10000000, 45)),
    ownedHouse: Boolean(data.freedomStats.ownedHouse),
    ownedHotel: Boolean(data.freedomStats.ownedHotel),
    muted: Boolean(data.options.muted),
    scanlines: Boolean(data.options.scanlines),
    difficulty: data.options.difficulty === 'hard' ? 'hard' : 'normal',
    lookSensitivity: Number(clampNum(data.options.lookSensitivity, 0.3, 2.5, 1.0).toFixed(2)),
    joystickStyle: data.options.joystickStyle === 'roblox' ? 'roblox' : 'original',
    lookClickButton: data.options.lookClickButton === 'right' ? 'right' : 'left',
    graphicsQuality:
      data.options.graphicsQuality === 'low' || data.options.graphicsQuality === 'medium'
        ? data.options.graphicsQuality
        : 'high',
    shopGear: gear,
    updatedAt: serverTimestamp(),
  };

  if (lockedUsername.length >= 2) {
    payload.lockedUsername = lockedUsername;
  }
  if (avatarSkin.length > 0) {
    payload.avatarSkin = avatarSkin;
  }

  try {
    await setDoc(doc(db, 'userSaves', user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
