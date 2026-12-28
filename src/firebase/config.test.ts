import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveFirebaseConfig, type ResolvedFirebaseConfig } from './config';

const FALLBACK: ResolvedFirebaseConfig = {
  projectId: 'default-applet-project',
  appId: '1:100:web:abc',
  apiKey: 'fallback-key',
  authDomain: 'default-applet-project.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-db',
  storageBucket: 'default-applet-project.firebasestorage.app',
  messagingSenderId: '100',
};

test('resolveFirebaseConfig falls back to bundled config when VITE_FIREBASE vars are absent', () => {
  const resolved = resolveFirebaseConfig({}, FALLBACK);
  assert.deepEqual(resolved, FALLBACK);
});

test('resolveFirebaseConfig uses custom project env vars and defaults database ID to (default)', () => {
  const resolved = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'custom-key',
      VITE_FIREBASE_PROJECT_ID: 'hosthub-d6c1a',
      VITE_FIREBASE_APP_ID: '1:999:web:xyz',
    },
    FALLBACK,
  );

  assert.equal(resolved.projectId, 'hosthub-d6c1a');
  assert.equal(resolved.apiKey, 'custom-key');
  assert.equal(resolved.appId, '1:999:web:xyz');
  assert.equal(resolved.authDomain, 'hosthub-d6c1a.firebaseapp.com');
  assert.equal(resolved.storageBucket, 'hosthub-d6c1a.firebasestorage.app');
  assert.equal(resolved.firestoreDatabaseId, '(default)');
});

test('resolveFirebaseConfig respects explicit authDomain, storageBucket, and named databaseId', () => {
  const resolved = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: ' custom-key ',
      VITE_FIREBASE_AUTH_DOMAIN: ' hosthub-d6c1a.firebaseapp.com ',
      VITE_FIREBASE_PROJECT_ID: ' hosthub-d6c1a ',
      VITE_FIREBASE_STORAGE_BUCKET: ' hosthub-d6c1a.appspot.com ',
      VITE_FIREBASE_MESSAGING_SENDER_ID: ' 555 ',
      VITE_FIREBASE_APP_ID: ' 1:555:web:123 ',
      VITE_FIREBASE_DATABASE_ID: ' custom-db ',
    },
    FALLBACK,
  );

  assert.equal(resolved.apiKey, 'custom-key');
  assert.equal(resolved.authDomain, 'hosthub-d6c1a.firebaseapp.com');
  assert.equal(resolved.storageBucket, 'hosthub-d6c1a.appspot.com');
  assert.equal(resolved.messagingSenderId, '555');
  assert.equal(resolved.firestoreDatabaseId, 'custom-db');
});

test('resolveFirebaseConfig strips accidental KEY= prefixes and wrapping quotes from env values', () => {
  const resolved = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'VITE_FIREBASE_API_KEY="AIzaSyTestKey123"',
      VITE_FIREBASE_PROJECT_ID: 'VITE_FIREBASE_PROJECT_ID=hosthub-d6c1a',
      VITE_FIREBASE_APP_ID: "'VITE_FIREBASE_APP_ID=1:999:web:xyz'",
      VITE_FIREBASE_AUTH_DOMAIN: 'VITE_FIREBASE_AUTH_DOMAIN=hosthub-d6c1a.firebaseapp.com',
      VITE_FIREBASE_DATABASE_ID: 'VITE_FIREBASE_DATABASE_ID="(default)"',
    },
    FALLBACK,
  );

  assert.equal(resolved.apiKey, 'AIzaSyTestKey123');
  assert.equal(resolved.projectId, 'hosthub-d6c1a');
  assert.equal(resolved.appId, '1:999:web:xyz');
  assert.equal(resolved.authDomain, 'hosthub-d6c1a.firebaseapp.com');
  assert.equal(resolved.firestoreDatabaseId, '(default)');
});

test('resolveFirebaseConfig normalizes bare default or projectId databaseId to (default)', () => {
  const withProjectIdAsDb = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'AIzaSyKey',
      VITE_FIREBASE_PROJECT_ID: 'hosthub-d6c1a',
      VITE_FIREBASE_APP_ID: '1:999:web:xyz',
      VITE_FIREBASE_DATABASE_ID: 'hosthub-d6c1a',
    },
    FALLBACK,
  );
  assert.equal(withProjectIdAsDb.firestoreDatabaseId, '(default)');

  const withBareDefault = resolveFirebaseConfig(
    {
      VITE_FIREBASE_API_KEY: 'AIzaSyKey',
      VITE_FIREBASE_PROJECT_ID: 'hosthub-d6c1a',
      VITE_FIREBASE_APP_ID: '1:999:web:xyz',
      VITE_FIREBASE_DATABASE_ID: 'default',
    },
    FALLBACK,
  );
  assert.equal(withBareDefault.firestoreDatabaseId, '(default)');
});
