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

function clean(value: unknown, expectedKey?: string): string {
  if (typeof value !== 'string') return '';
  let out = value.trim();
  // Strip wrapping quotes if pasted as "value" or 'value'
  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim();
  }
  // Strip accidental KEY= prefix when users paste `VITE_FIREBASE_API_KEY=...` into the value box
  if (expectedKey) {
    const prefixRegex = new RegExp(`^${expectedKey}\\s*=\\s*`, 'i');
    if (prefixRegex.test(out)) {
      out = out.replace(prefixRegex, '').trim();
    }
  } else {
    out = out.replace(/^VITE_FIREBASE_[A-Z0-9_]+\s*=\s*/i, '').trim();
  }
  // Strip wrapping quotes again if pasted as KEY="value"
  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

export function resolveFirebaseConfig(
  env: FirebaseEnvVars,
  fallbackConfig: ResolvedFirebaseConfig,
): ResolvedFirebaseConfig {
  const apiKey = clean(env.VITE_FIREBASE_API_KEY, 'VITE_FIREBASE_API_KEY');
  const projectId = clean(env.VITE_FIREBASE_PROJECT_ID, 'VITE_FIREBASE_PROJECT_ID');
  const appId = clean(env.VITE_FIREBASE_APP_ID, 'VITE_FIREBASE_APP_ID');

  // When a custom Firebase project is configured via Vercel/Vite env vars,
  // build the complete config from env vars and do NOT mix fields from the fallback applet config.
  if (apiKey && projectId && appId) {
    const authDomain =
      clean(env.VITE_FIREBASE_AUTH_DOMAIN, 'VITE_FIREBASE_AUTH_DOMAIN') ||
      `${projectId}.firebaseapp.com`;
    const storageBucket =
      clean(env.VITE_FIREBASE_STORAGE_BUCKET, 'VITE_FIREBASE_STORAGE_BUCKET') ||
      `${projectId}.firebasestorage.app`;
    const messagingSenderId = clean(
      env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      'VITE_FIREBASE_MESSAGING_SENDER_ID',
    );
    const measurementId = clean(
      env.VITE_FIREBASE_MEASUREMENT_ID,
      'VITE_FIREBASE_MEASUREMENT_ID',
    );
    const rawDatabaseId = clean(
      env.VITE_FIREBASE_DATABASE_ID,
      'VITE_FIREBASE_DATABASE_ID',
    );
    const firestoreDatabaseId =
      !rawDatabaseId ||
      rawDatabaseId.toLowerCase() === 'default' ||
      rawDatabaseId === projectId
        ? '(default)'
        : rawDatabaseId;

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
