import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db: Firestore = (() => {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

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
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function sanitizeFirestoreId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return clean || 'user_doc';
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  await ensureUserFirestoreDocs(result.user);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserFirestoreDocs(user: User): Promise<void> {
  const uid = sanitizeFirestoreId(user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'KONVA User')
    .trim()
    .slice(0, 80);
  const email = (user.email || '').trim().slice(0, 160);
  const photoUrl = (user.photoURL || '').trim().slice(0, 512);

  const publicPath = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        displayName,
        status: 'ACTIVE',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  if (email) {
    const privatePath = `users/${uid}/private/info`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email,
          ...(photoUrl ? { photoUrl } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, privatePath);
    }
  }
}

export interface FirestoreConversationSummary {
  id: string;
  ownerId: string;
  title: string;
  assistantRole: 'SEARCH_GUIDE' | 'QUICK_HELPER' | 'SAFETY_ANALYST' | 'SUPPORT_COPILOT';
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface FirestoreMessageRecord {
  id: string;
  ownerId: string;
  role: 'user' | 'model';
  text: string;
  groundedSourcesCount?: number;
}

export function subscribeToUserConversations(
  uid: string,
  onData: (items: FirestoreConversationSummary[]) => void,
  onErr?: (err: Error) => void
): Unsubscribe {
  const cleanUid = sanitizeFirestoreId(uid);
  const path = 'aiConversations';
  const q = query(
    collection(db, path),
    where('ownerId', '==', cleanUid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirestoreConversationSummary[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreConversationSummary, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onErr && error instanceof Error) {
        onErr(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToConversationMessages(
  conversationId: string,
  uid: string,
  onData: (items: FirestoreMessageRecord[]) => void,
  onErr?: (err: Error) => void
): Unsubscribe {
  const cleanConvId = sanitizeFirestoreId(conversationId);
  const cleanUid = sanitizeFirestoreId(uid);
  const path = `aiConversations/${cleanConvId}/messages`;
  const q = query(
    collection(db, 'aiConversations', cleanConvId, 'messages'),
    where('ownerId', '==', cleanUid),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FirestoreMessageRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreMessageRecord, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onErr && error instanceof Error) {
        onErr(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createConversationRecord(params: {
  uid: string;
  title: string;
  assistantRole: FirestoreConversationSummary['assistantRole'];
  model: FirestoreConversationSummary['model'];
}): Promise<string> {
  const cleanUid = sanitizeFirestoreId(params.uid);
  const convId = `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `aiConversations/${convId}`;
  try {
    await setDoc(doc(db, 'aiConversations', convId), {
      ownerId: cleanUid,
      title: params.title.trim().slice(0, 120) || 'KONVA Assistant Chat',
      assistantRole: params.assistantRole,
      model: params.model,
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function appendConversationMessage(params: {
  conversationId: string;
  uid: string;
  role: 'user' | 'model';
  text: string;
  groundedSourcesCount?: number;
}): Promise<void> {
  const cleanConvId = sanitizeFirestoreId(params.conversationId);
  const cleanUid = sanitizeFirestoreId(params.uid);
  const path = `aiConversations/${cleanConvId}/messages`;
  try {
    await addDoc(collection(db, 'aiConversations', cleanConvId, 'messages'), {
      ownerId: cleanUid,
      role: params.role,
      text: params.text.trim().slice(0, 12000),
      ...(typeof params.groundedSourcesCount === 'number'
        ? { groundedSourcesCount: Math.min(50, Math.max(0, Math.floor(params.groundedSourcesCount))) }
        : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function verifyFirebaseUserActiveStatus(
  uid: string
): Promise<{ active: boolean; status: 'ACTIVE' | 'SUSPENDED' | 'UNKNOWN' }> {
  const cleanUid = sanitizeFirestoreId(uid);
  const path = `users/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', cleanUid));
    if (!snap.exists()) {
      return { active: true, status: 'UNKNOWN' };
    }
    const status = (snap.data()?.status as 'ACTIVE' | 'SUSPENDED' | undefined) || 'ACTIVE';
    return { active: status === 'ACTIVE', status };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

