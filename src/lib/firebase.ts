import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  FirestoreSettings,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

function pickEnvOrConfig(envValue: unknown, jsonValue: unknown): string {
  if (typeof envValue === 'string' && envValue.trim().length > 0) {
    return envValue.trim();
  }
  return typeof jsonValue === 'string' ? jsonValue.trim() : '';
}

const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

export const firebaseConfig = {
  ...firebaseConfigJson,
  projectId: pickEnvOrConfig(viteEnv.VITE_FIREBASE_PROJECT_ID, firebaseConfigJson.projectId),
  appId: pickEnvOrConfig(viteEnv.VITE_FIREBASE_APP_ID, firebaseConfigJson.appId),
  apiKey: pickEnvOrConfig(viteEnv.VITE_FIREBASE_API_KEY, firebaseConfigJson.apiKey),
  authDomain: pickEnvOrConfig(viteEnv.VITE_FIREBASE_AUTH_DOMAIN, firebaseConfigJson.authDomain),
  firestoreDatabaseId: pickEnvOrConfig(
    viteEnv.VITE_FIREBASE_DATABASE_ID,
    firebaseConfigJson.firestoreDatabaseId
  ),
  storageBucket: pickEnvOrConfig(viteEnv.VITE_FIREBASE_STORAGE_BUCKET, firebaseConfigJson.storageBucket),
  messagingSenderId: pickEnvOrConfig(
    viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
    firebaseConfigJson.messagingSenderId
  ),
  measurementId: pickEnvOrConfig(viteEnv.VITE_FIREBASE_MEASUREMENT_ID, firebaseConfigJson.measurementId),
};

if (!firebaseConfig.projectId || !firebaseConfig.firestoreDatabaseId || !firebaseConfig.apiKey) {
  console.error(
    '[Firebase] Missing required Firebase configuration (projectId, firestoreDatabaseId, or apiKey).'
  );
}

// Initialize Firebase App safely (supports HMR)
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

function initDb() {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const settings: FirestoreSettings = isBrowser
    ? {
        // Force reliable short HTTP long-polling in browser to prevent WebChannel /Listen/channel 404 stalls
        // behind Cloudflare proxies and Enterprise Firestore edge nodes.
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      }
    : {
        ignoreUndefinedProperties: true,
      };

  try {
    return initializeFirestore(app, settings, dbId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code === 'failed-precondition' || msg.includes('already been called')) {
      return getFirestore(app, dbId);
    }
    throw err;
  }
}

export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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
        auth.currentUser?.providerData.map((provider) => ({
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
  if (!isBrowser) return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Firestore boot connection check timed out')), 6000);
    });
    await Promise.race([
      getDocFromServer(doc(db, 'settings', 'public_config')),
      timeoutPromise,
    ]);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('[Firebase] Client is offline. Please verify Firebase configuration and network access.');
    } else {
      console.warn('[Firebase] Boot connection probe warning (REST fallback active):', msg);
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

void testConnection();

