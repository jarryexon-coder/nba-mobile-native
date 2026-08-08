import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../theme';

export function LoginScreen({ navigation }: { navigation?: { replace: (screen: string) => void } }) {
  const { user, profile, loading, configured, signIn, signUp, logout, deleteAccount } = useAuth();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [confirmPassword, setConfirmPassword] = useState(''); const [error, setError] = useState<string>(); const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    setError(undefined);
    if (mode === 'signUp' && password.length < 6) { setError('Use a password with at least 6 characters.'); return; }
    if (mode === 'signUp' && password !== confirmPassword) { setError('Passwords do not match.'); return; }
    setSubmitting(true);
    try {
      if (mode === 'signUp') await signUp(email, password); else await signIn(email, password);
      navigation?.replace('Main');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.replace('Firebase: ', '') : 'Unable to continue.');
    } finally { setSubmitting(false); }
  };
  const switchMode = (nextMode: 'signIn' | 'signUp') => { setMode(nextMode); setError(undefined); setPassword(''); setConfirmPassword(''); };
  if (!configured) return <Screen><View style={styles.state}><MaterialIcons name="settings" size={30} color="#FFB36E"/><Text style={styles.stateTitle}>Login needs Firebase configuration</Text><Text style={styles.stateText}>Add the EXPO_PUBLIC_FIREBASE_* values from your Firebase web app configuration, then restart Expo.</Text></View></Screen>;
  if (loading) return <Screen><ActivityIndicator size="large" color={colors.primary} style={styles.loader}/></Screen>;
  const confirmAccountDeletion = () => {
    Alert.alert(
      'Delete account?',
      'This permanently removes your app profile and sign-in. Apple subscriptions are managed separately in your Apple Account.',
      [
        { text: 'Keep account', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => {
            deleteAccount().catch(cause => setError(cause instanceof Error ? cause.message : 'Unable to delete your account.'));
          },
        },
      ],
    );
  };
  const packageSummary = profile?.activePackages?.length ? profile.activePackages.map(item => item.toUpperCase()).join(' · ') : (profile?.plan ?? 'Free').toUpperCase();
  if (user) return <Screen><View style={styles.hero}><MaterialIcons name={profile?.isAdmin ? 'admin-panel-settings' : 'verified-user'} size={29} color="#BFD4FF"/><Text style={styles.eyebrow}>{profile?.isAdmin ? 'ADMINISTRATOR ACCESS' : 'SIGNED IN'}</Text><Text style={styles.heading}>{profile?.isAdmin ? 'Complete access enabled' : 'Welcome back'}</Text><Text style={styles.description}>{profile?.email || user.email}</Text></View><View style={styles.card}><Text style={styles.label}>Account access</Text><Text style={styles.note}>{profile?.isAdmin ? 'Your server-authorized administrator role applies to protected account, subscription, promo, and management endpoints.' : `Active packages: ${packageSummary}`}</Text>{error ? <Text style={styles.error}>{error}</Text> : null}<Pressable onPress={() => navigation?.replace('Main')} style={styles.openApp}><MaterialIcons name="analytics" size={18} color="#fff"/><Text style={styles.openAppText}>Open analytics</Text></Pressable><Pressable onPress={() => { logout().catch(cause => setError(cause instanceof Error ? cause.message : 'Unable to sign out.')); }} style={styles.logout}><Text style={styles.logoutText}>Sign out</Text></Pressable><Pressable onPress={confirmAccountDeletion} style={styles.delete}><Text style={styles.deleteText}>Delete account</Text></Pressable></View></Screen>;
  const creatingAccount = mode === 'signUp';
  const actionDisabled = submitting || !email.trim() || !password || (creatingAccount && !confirmPassword);
  return <Screen><View style={styles.hero}><MaterialIcons name={creatingAccount ? 'person-add' : 'lock'} size={29} color="#BFD4FF"/><Text style={styles.eyebrow}>SECURE ACCOUNT ACCESS</Text><Text style={styles.heading}>{creatingAccount ? 'Create account' : 'Sign in'}</Text><Text style={styles.description}>{creatingAccount ? 'Create your account to save subscriptions and access your analytics package.' : 'Use the same Firebase email and password as the web app to manage packages and protected tools.'}</Text></View><View style={styles.modeSwitch}><Pressable onPress={() => switchMode('signIn')} style={[styles.modeButton, mode === 'signIn' && styles.modeActive]}><Text style={[styles.modeText, mode === 'signIn' && styles.modeTextActive]}>Sign in</Text></Pressable><Pressable onPress={() => switchMode('signUp')} style={[styles.modeButton, mode === 'signUp' && styles.modeActive]}><Text style={[styles.modeText, mode === 'signUp' && styles.modeTextActive]}>Create account</Text></Pressable></View><View style={styles.form}><Text style={styles.label}>EMAIL</Text><TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.muted} style={styles.input}/><Text style={styles.label}>PASSWORD</Text><TextInput autoCapitalize="none" autoComplete={creatingAccount ? 'new-password' : 'password'} secureTextEntry value={password} onChangeText={setPassword} placeholder={creatingAccount ? 'At least 6 characters' : 'Your password'} placeholderTextColor={colors.muted} style={styles.input}/>{creatingAccount ? <><Text style={styles.label}>CONFIRM PASSWORD</Text><TextInput autoCapitalize="none" autoComplete="new-password" secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter your password" placeholderTextColor={colors.muted} style={styles.input}/><Text style={styles.legal}>By creating an account, you agree to use the app responsibly. Purchases are managed through your Apple Account.</Text></> : null}{error ? <Text style={styles.error}>{error}</Text> : null}<Pressable disabled={actionDisabled} onPress={submit} style={[styles.submit, actionDisabled ? styles.disabled : undefined]}>{submitting ? <ActivityIndicator color="#fff"/> : <><MaterialIcons name={creatingAccount ? 'person-add' : 'login'} size={20} color="#fff"/><Text style={styles.submitText}>{creatingAccount ? 'Create account' : 'Sign in securely'}</Text></>}</Pressable></View></Screen>;
}

const styles = StyleSheet.create({ hero: { gap: 7, padding: 18, borderRadius: 18, backgroundColor: '#253A69' }, eyebrow: { color: '#BFD4FF', fontSize: 10, letterSpacing: .8, fontWeight: '800' }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#D5E2FF', fontSize: 13, lineHeight: 19 }, modeSwitch: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 12, backgroundColor: '#111A2E', borderWidth: 1, borderColor: colors.border }, modeButton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 }, modeActive: { backgroundColor: '#2C477D' }, modeText: { color: colors.muted, fontWeight: '800', fontSize: 13 }, modeTextActive: { color: '#fff' }, form: { gap: 8, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 17, backgroundColor: colors.surface }, label: { color: colors.muted, fontSize: 10, letterSpacing: .7, fontWeight: '800' }, input: { color: colors.text, paddingHorizontal: 12, paddingVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: '#111A2E', fontSize: 15 }, legal: { color: colors.muted, fontSize: 11, lineHeight: 16 }, submit: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, paddingVertical: 13, borderRadius: 11, backgroundColor: '#4F7EEB' }, disabled: { opacity: .5 }, submitText: { color: '#fff', fontWeight: '800' }, error: { color: colors.danger, fontSize: 12, lineHeight: 17 }, loader: { marginTop: 70 }, state: { alignItems: 'center', gap: 10, padding: 25, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, stateTitle: { color: colors.text, fontSize: 17, fontWeight: '800' }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 19 }, card: { gap: 7, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, note: { color: colors.muted, fontSize: 13, lineHeight: 19 }, openApp: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.primary }, openAppText: { color: '#fff', fontWeight: '800' }, logout: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#744655', borderRadius: 9 }, logoutText: { color: '#FFABB7', fontWeight: '800' }, delete: { alignSelf: 'flex-start', paddingHorizontal: 4, paddingVertical: 8 }, deleteText: { color: '#FF8F9E', fontWeight: '700', fontSize: 12, textDecorationLine: 'underline' },
});
