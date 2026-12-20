import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

interface FirebaseWebConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

// Non-eager glob so firebase-applet-config.json is never required at build time
// and its API key is never loaded unless the user explicitly enables cloud sync.
const configLoaders = import.meta.glob<{ default: FirebaseWebConfig }>(
  '../firebase-applet-config.json'
);

let appInstance: FirebaseApp | null = null;
let firestoreInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let initPromise: Promise<{ db: Firestore; auth: Auth } | null> | null = null;
let consoleUrl = '';

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function hasFirebaseConfigAvailable(): boolean {
  return Object.keys(configLoaders).length > 0;
}

export function getFirebaseConsoleUrl(): string {
  return consoleUrl;
}

export function getAuthInstance(): Auth | null {
  return authInstance;
}

export function getDb(): Firestore {
  if (!firestoreInstance) {
    throw new Error('Cloud sync is not active. Running in local on-device mode.');
  }
  return firestoreInstance;
}

export async function initFirebase(): Promise<{ db: Firestore; auth: Auth } | null> {
  if (firestoreInstance && authInstance) {
    return { db: firestoreInstance, auth: authInstance };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const loader = Object.values(configLoaders)[0];
    if (!loader) return null;

    try {
      const mod = await loader();
      const cfg = mod.default;
      if (!cfg?.apiKey || !cfg?.projectId) {
        return null;
      }

      appInstance = initializeApp(cfg);

      try {
        firestoreInstance = initializeFirestore(
          appInstance,
          {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          },
          cfg.firestoreDatabaseId
        );
      } catch {
        firestoreInstance = cfg.firestoreDatabaseId
          ? getFirestore(appInstance, cfg.firestoreDatabaseId)
          : getFirestore(appInstance);
      }

      authInstance = getAuth(appInstance);
      consoleUrl = cfg.firestoreDatabaseId
        ? `https://console.firebase.google.com/project/${cfg.projectId}/firestore/databases/${cfg.firestoreDatabaseId}/data?openUpgradeDialog=true`
        : '';

      return { db: firestoreInstance, auth: authInstance };
    } catch {
      return null;
    }
  })();

  const result = await initPromise;
  if (!result) initPromise = null;
  return result;
}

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
  const currentUser = authInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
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

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested || !firestoreInstance) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(firestoreInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Offline mode active — using cached local data.');
    }
  }
}
