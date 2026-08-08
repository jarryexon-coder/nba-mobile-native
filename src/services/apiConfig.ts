const defaultPythonApi = 'https://pleasing-determination-production.up.railway.app';
const defaultPropsApi = 'https://prizepicks-production.up.railway.app';

function asUrl(value: string | undefined, fallback: string) {
  const candidate = value?.trim() || fallback;
  return /^https?:\/\//i.test(candidate) ? candidate.replace(/\/$/, '') : `https://${candidate.replace(/\/$/, '')}`;
}

// API_URL is supported for existing Expo configurations; API_BASE remains the
// preferred name. Provider secrets must never be exposed through EXPO_PUBLIC_.
export const PYTHON_API_BASE = asUrl(
  process.env.EXPO_PUBLIC_API_BASE || process.env.EXPO_PUBLIC_API_URL,
  defaultPythonApi,
);

export const PROPS_API_BASE = asUrl(process.env.EXPO_PUBLIC_PROPS_API_BASE, defaultPropsApi);

/** Attach the signed-in Firebase identity to requests sent to Railway. */
export async function authenticatedFetch(input: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (firebaseConfigured) {
    const user = getFirebaseAuth().currentUser;
    if (user) headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
  }
  return fetch(input, { ...init, headers });
}
import { firebaseConfigured, getFirebaseAuth } from './firebase';
