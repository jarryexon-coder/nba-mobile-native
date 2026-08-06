import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { Auth, getAuth, initializeAuth } from 'firebase/auth';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;
export const firebaseConfigured = requiredKeys.every(key => Boolean(config[key]));

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
const storage = createAsyncStorage('sports-analytics-auth');

export function getFirebaseAuth() {
  if (!firebaseConfigured) throw new Error('Firebase login is not configured for this build. Add the EXPO_PUBLIC_FIREBASE_* values and restart Expo.');
  if (auth) return auth;
  app = getApps().length ? getApp() : initializeApp(config);
  try {
    // Metro resolves Firebase's React Native entrypoint, while the web-oriented
    // TypeScript declaration does not expose this RN-only helper.
    const reactNativePersistence = (FirebaseAuth as typeof FirebaseAuth & { getReactNativePersistence: (value: typeof storage) => unknown }).getReactNativePersistence;
    auth = initializeAuth(app, { persistence: reactNativePersistence(storage) as never });
  } catch {
    auth = getAuth(app);
  }
  return auth;
}
