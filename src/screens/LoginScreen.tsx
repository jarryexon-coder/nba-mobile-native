import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../theme';

export function LoginScreen({ navigation }: { navigation?: { replace: (screen: string) => void } }) {
  const { user, profile, loading, configured, signIn, logout, deleteAccount } = useAuth();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState<string>(); const [submitting, setSubmitting] = useState(false);
  const submit = async () => { setError(undefined); setSubmitting(true); try { await signIn(email, password); navigation?.replace('Main'); } catch (cause) { setError(cause instanceof Error ? cause.message.replace('Firebase: ', '') : 'Unable to sign in.'); } finally { setSubmitting(false); } };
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
  return <Screen><View style={styles.hero}><MaterialIcons name="lock" size={29} color="#BFD4FF"/><Text style={styles.eyebrow}>SECURE ACCOUNT ACCESS</Text><Text style={styles.heading}>Sign in</Text><Text style={styles.description}>Use the same Firebase email and password as the web app to manage packages and protected tools.</Text></View><View style={styles.form}><Text style={styles.label}>EMAIL</Text><TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.muted} style={styles.input}/><Text style={styles.label}>PASSWORD</Text><TextInput autoCapitalize="none" autoComplete="password" secureTextEntry value={password} onChangeText={setPassword} placeholder="Your password" placeholderTextColor={colors.muted} style={styles.input}/>{error ? <Text style={styles.error}>{error}</Text> : null}<Pressable disabled={submitting || !email.trim() || !password} onPress={submit} style={[styles.submit, submitting || !email.trim() || !password ? styles.disabled : undefined]}>{submitting ? <ActivityIndicator color="#fff"/> : <><MaterialIcons name="login" size={20} color="#fff"/><Text style={styles.submitText}>Sign in securely</Text></>}</Pressable></View></Screen>;
}

const styles = StyleSheet.create({ hero: { gap: 7, padding: 18, borderRadius: 18, backgroundColor: '#253A69' }, eyebrow: { color: '#BFD4FF', fontSize: 10, letterSpacing: .8, fontWeight: '800' }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#D5E2FF', fontSize: 13, lineHeight: 19 }, form: { gap: 8, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 17, backgroundColor: colors.surface }, label: { color: colors.muted, fontSize: 10, letterSpacing: .7, fontWeight: '800' }, input: { color: colors.text, paddingHorizontal: 12, paddingVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: '#111A2E', fontSize: 15 }, submit: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, paddingVertical: 13, borderRadius: 11, backgroundColor: '#4F7EEB' }, disabled: { opacity: .5 }, submitText: { color: '#fff', fontWeight: '800' }, error: { color: colors.danger, fontSize: 12, lineHeight: 17 }, loader: { marginTop: 70 }, state: { alignItems: 'center', gap: 10, padding: 25, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, stateTitle: { color: colors.text, fontSize: 17, fontWeight: '800' }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 19 }, card: { gap: 7, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, note: { color: colors.muted, fontSize: 13, lineHeight: 19 }, openApp: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.primary }, openAppText: { color: '#fff', fontWeight: '800' }, logout: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#744655', borderRadius: 9 }, logoutText: { color: '#FFABB7', fontWeight: '800' }, delete: { alignSelf: 'flex-start', paddingHorizontal: 4, paddingVertical: 8 }, deleteText: { color: '#FF8F9E', fontWeight: '700', fontSize: 12, textDecorationLine: 'underline' },
});
