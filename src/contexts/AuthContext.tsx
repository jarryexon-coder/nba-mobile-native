import { PropsWithChildren, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User, createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { PYTHON_API_BASE } from '../services/apiConfig';
import { firebaseConfigured, getFirebaseAuth } from '../services/firebase';

type Profile = { email: string; displayName?: string; plan?: string; activePackages?: string[]; subscription_status?: string; isAdmin: boolean };
type AuthValue = { user: User | null; token: string | null; profile: Profile | null; loading: boolean; configured: boolean; signIn: (email: string, password: string) => Promise<void>; signUp: (email: string, password: string) => Promise<void>; syncPackageAccess: (packages: string[]) => void; logout: () => Promise<void>; deleteAccount: () => Promise<void> };
const AuthContext = createContext<AuthValue | undefined>(undefined);

async function loadProfile(token: string, email: string | null): Promise<Profile> {
  const profile: Profile = { email: email ?? '', isAdmin: false };
  try {
    const response = await fetch(`${PYTHON_API_BASE}/api/user/profile`, { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) {
      const data = await response.json() as Record<string, unknown>;
      profile.displayName = typeof data.displayName === 'string' ? data.displayName : undefined;
      profile.plan = typeof data.plan === 'string' ? data.plan : undefined;
      profile.activePackages = Array.isArray(data.active_packages) ? data.active_packages.filter((item): item is string => typeof item === 'string') : undefined;
      profile.subscription_status = typeof data.subscription_status === 'string' ? data.subscription_status : undefined;
    }
  } catch { /* The Firebase identity remains valid if profile refresh is unavailable. */ }
  try {
    const adminResponse = await fetch(`${PYTHON_API_BASE}/api/admin/status`, { headers: { Authorization: `Bearer ${token}` } });
    profile.isAdmin = adminResponse.ok;
  } catch { /* A regular signed-in account remains usable if the admin check is unavailable. */ }
  return profile;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);

  useEffect(() => {
    if (!firebaseConfigured) { setLoading(false); return; }
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), async current => {
      setUser(current);
      if (!current) { setToken(null); setProfile(null); setLoading(false); return; }
      const nextToken = await current.getIdToken();
      setToken(nextToken);
      setProfile(await loadProfile(nextToken, current.email));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const value = useMemo<AuthValue>(() => ({
    user, token, profile, loading, configured: firebaseConfigured,
    signIn: async (email, password) => { await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password); },
    signUp: async (email, password) => { await createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password); },
    syncPackageAccess: packages => {
      const activePackages = [...new Set(packages.map(item => item.trim().toLowerCase()).filter(Boolean))];
      setProfile(current => ({
        email: current?.email ?? user?.email ?? '',
        isAdmin: current?.isAdmin ?? false,
        ...current,
        plan: activePackages.length === 1 ? activePackages[0] : activePackages.length ? 'multi' : 'free',
        activePackages,
        subscription_status: activePackages.length ? 'active' : 'inactive',
      }));
    },
    logout: async () => { await signOut(getFirebaseAuth()); },
    deleteAccount: async () => {
      if (!token) throw new Error('Sign in again before deleting your account.');
      const response = await fetch(`${PYTHON_API_BASE}/api/user/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Unable to delete your account.');
      await signOut(getFirebaseAuth()).catch(() => undefined);
    },
  }), [loading, profile, token, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
