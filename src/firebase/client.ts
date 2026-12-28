import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import bundledConfig from '../../firebase-applet-config.json';
import { resolveFirebaseConfig, type FirebaseEnvVars } from './config';

export const firebaseConfig = resolveFirebaseConfig(
  import.meta.env as unknown as FirebaseEnvVars,
  bundledConfig,
);

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export function getConfiguredFirestore(targetApp: FirebaseApp): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId?.trim();
  const hasNamedDb = Boolean(dbId && dbId !== '(default)');
  try {
    return hasNamedDb
      ? initializeFirestore(targetApp, { experimentalAutoDetectLongPolling: true }, dbId)
      : initializeFirestore(targetApp, { experimentalAutoDetectLongPolling: true });
  } catch {
    // Firestore was already initialized on this app instance (e.g. hot reload)
    return hasNamedDb ? getFirestore(targetApp, dbId) : getFirestore(targetApp);
  }
}

// Passes explicit Enterprise firestoreDatabaseId when configured, or uses (default) for custom Firebase projects
export const db = getConfiguredFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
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

export async function testFirestoreConnection(): Promise<void> {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
    console.error('Firebase configuration is missing required fields (apiKey, projectId, appId).');
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn(
        `Firestore is temporarily offline or unreachable for project "${firebaseConfig.projectId}" (database: "${firebaseConfig.firestoreDatabaseId}").`,
      );
    }
  }
}
