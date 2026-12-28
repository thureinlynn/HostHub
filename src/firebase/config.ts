export interface ResolvedFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
}

export interface FirebaseEnvVars {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_MEASUREMENT_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function resolveFirebaseConfig(
  env: FirebaseEnvVars,
  fallbackConfig: ResolvedFirebaseConfig,
): ResolvedFirebaseConfig {
  const apiKey = clean(env.VITE_FIREBASE_API_KEY);
  const projectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  const appId = clean(env.VITE_FIREBASE_APP_ID);

  // When a custom Firebase project is configured via Vercel/Vite env vars,
  // build the complete config from env vars and do NOT mix fields from the fallback applet config.
  if (apiKey && projectId && appId) {
    const authDomain = clean(env.VITE_FIREBASE_AUTH_DOMAIN) || `${projectId}.firebaseapp.com`;
    const storageBucket =
      clean(env.VITE_FIREBASE_STORAGE_BUCKET) || `${projectId}.firebasestorage.app`;
    const messagingSenderId = clean(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
    const measurementId = clean(env.VITE_FIREBASE_MEASUREMENT_ID);
    const firestoreDatabaseId = clean(env.VITE_FIREBASE_DATABASE_ID) || '(default)';

    return {
      projectId,
      appId,
      apiKey,
      authDomain,
      firestoreDatabaseId,
      storageBucket,
      messagingSenderId,
      ...(measurementId ? { measurementId } : {}),
    };
  }

  return fallbackConfig;
}
