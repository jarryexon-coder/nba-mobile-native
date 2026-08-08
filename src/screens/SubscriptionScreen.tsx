import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { useAuth } from '../contexts/AuthContext';
import { SubscriptionInterval, SubscriptionPlanId, loadSubscriptionPackages, manageSubscriptions, packageFor, plansFromCustomerInfo, purchaseSubscription, restoreSubscriptions, revenueCatConfigured } from '../services/subscriptions';
import { colors } from '../theme';

type Plan = { id: SubscriptionPlanId; title: string; sport: string; icon: 'sports-baseball' | 'sports-football' | 'sports-basketball' | 'school' | 'auto-awesome'; color: string; features: string[] };
const plans: Plan[] = [
  { id: 'mlb', title: 'MLB Analytics', sport: 'MAJOR LEAGUE BASEBALL', icon: 'sports-baseball', color: '#DB5C48', features: ['Player statistics, rosters, and team metrics', 'Daily matchups and player projections', 'Live props, news, and injury context'] },
  { id: 'nfl', title: 'NFL Analytics', sport: 'NATIONAL FOOTBALL LEAGUE', icon: 'sports-football', color: '#4E8CFF', features: ['Roster intelligence and player statistics', 'Matchups, projections, and fantasy research', 'NFL props, analytics, and SportsWire'] },
  { id: 'nba', title: 'NBA Analytics', sport: 'NATIONAL BASKETBALL ASSOCIATION', icon: 'sports-basketball', color: '#EF6C72', features: ['Player and team performance research', 'Game projections, dashboards, and prop analysis', 'Daily picks and advanced analytics tools'] },
  { id: 'ncaa', title: 'NCAA Analytics', sport: 'DIVISION I FOOTBALL & BASKETBALL', icon: 'school', color: '#C66A44', features: ['NCAAF and NCAAB player research', 'Division I projections, props, and statistics', 'Team context and opponent-strength data'] },
  { id: 'superstats', title: 'SuperStats Projections', sport: 'ALL-SPORTS PROJECTION TOOLS', icon: 'auto-awesome', color: '#8C62E8', features: ['Premium projection and model research', 'Advanced analytics, Daily Picks, and AI tools', 'Cross-sport parlay and matchup intelligence'] },
];

export function SubscriptionScreen() {
  const { user, syncPackageAccess } = useAuth();
  const [interval, setInterval] = useState<SubscriptionInterval>('month');
  const [selected, setSelected] = useState<SubscriptionPlanId>('nba');
  const [packages, setPackages] = useState<Awaited<ReturnType<typeof loadSubscriptionPackages>>>([]);
  const [loading, setLoading] = useState(false); const [purchasing, setPurchasing] = useState(false); const [message, setMessage] = useState<string>(); const [error, setError] = useState<string>();
  const plan = useMemo(() => plans.find(item => item.id === selected) ?? plans[0], [selected]);
  const selectedPackage = useMemo(() => packageFor(packages, selected, interval), [packages, selected, interval]);

  const refresh = useCallback(async () => {
    if (!user || !revenueCatConfigured) return;
    setLoading(true); setError(undefined);
    try { setPackages(await loadSubscriptionPackages(user.uid)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load App Store subscriptions.'); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { refresh().catch(() => undefined); }, [refresh]);

  const purchase = async () => {
    if (!user) { setError('Sign in from Settings before purchasing a package.'); return; }
    if (!selectedPackage) { setError('This App Store product is not available yet. Confirm the RevenueCat offering and product IDs.'); return; }
    setPurchasing(true); setMessage(undefined); setError(undefined);
    try { const customerInfo = await purchaseSubscription(selectedPackage); syncPackageAccess(plansFromCustomerInfo(customerInfo)); setMessage('Purchase confirmed. Your package is now unlocked.'); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Purchase could not be completed.'); }
    finally { setPurchasing(false); }
  };
  const restore = async () => { setPurchasing(true); setError(undefined); try { const customerInfo = await restoreSubscriptions(); syncPackageAccess(plansFromCustomerInfo(customerInfo)); setMessage('Purchases restored.'); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to restore purchases.'); } finally { setPurchasing(false); } };

  const price = selectedPackage?.product.priceString ?? 'App Store price';
  return <Screen>
    <View style={styles.hero}><View style={styles.heroTop}><MaterialIcons name="workspace-premium" size={24} color="#FFE4A8"/><Text style={styles.eyebrow}>APP STORE SUBSCRIPTIONS</Text></View><Text style={styles.heading}>Choose your package</Text><Text style={styles.description}>You can hold multiple packages. Subscriptions are purchased securely through Apple and renew until canceled in your Apple Account settings.</Text></View>
    <View style={styles.interval}><Pressable onPress={() => setInterval('week')} style={[styles.intervalOption, interval === 'week' ? styles.activeInterval : undefined]}><Text style={[styles.intervalText, interval === 'week' ? styles.activeIntervalText : undefined]}>WEEKLY</Text></Pressable><Pressable onPress={() => setInterval('month')} style={[styles.intervalOption, interval === 'month' ? styles.activeInterval : undefined]}><Text style={[styles.intervalText, interval === 'month' ? styles.activeIntervalText : undefined]}>MONTHLY</Text></Pressable></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.planStrip}>{plans.map(item => <Pressable key={item.id} onPress={() => setSelected(item.id)} style={[styles.planTab, selected === item.id ? { borderColor: item.color, backgroundColor: `${item.color}33` } : undefined]}><MaterialIcons name={item.icon} size={18} color={selected === item.id ? '#fff' : colors.muted}/><Text style={[styles.planTabText, selected === item.id ? styles.activePlanTabText : undefined]}>{item.id.toUpperCase()}</Text></Pressable>)}</ScrollView>
    <View style={[styles.planCard, { borderColor: plan.color }]}><View style={styles.planTitle}><View style={[styles.icon, { backgroundColor: plan.color }]}><MaterialIcons name={plan.icon} size={28} color="#fff"/></View><View style={styles.copy}><Text style={styles.planSport}>{plan.sport}</Text><Text style={styles.planName}>{plan.title} Package</Text></View></View><View style={styles.priceRow}><View><Text style={styles.price}>{price}</Text><Text style={styles.period}>Auto-renewing · per {interval}</Text></View><View style={styles.access}><MaterialIcons name="lock-open" size={16} color="#FFE0A1"/><Text style={styles.accessText}>FULL ACCESS</Text></View></View><View style={styles.features}>{plan.features.map(feature => <View key={feature} style={styles.feature}><MaterialIcons name="check-circle" size={17} color={plan.color}/><Text style={styles.featureText}>{feature}</Text></View>)}</View>
      {!user ? <Text style={styles.notice}>Sign in from Settings to purchase or restore subscriptions.</Text> : null}
      {!revenueCatConfigured ? <Text style={styles.notice}>In-app purchase setup is available in the App Store build after RevenueCat configuration.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}{message ? <Text style={styles.success}>{message}</Text> : null}
      <Pressable disabled={!user || !revenueCatConfigured || !selectedPackage || purchasing || loading} onPress={() => { purchase().catch(() => undefined); }} style={[styles.checkout, { backgroundColor: plan.color }, (!user || !revenueCatConfigured || !selectedPackage || purchasing || loading) && styles.disabled]}>{purchasing || loading ? <ActivityIndicator color="#fff"/> : <><MaterialIcons name="shopping-cart-checkout" size={19} color="#fff"/><Text style={styles.checkoutText}>Subscribe with Apple</Text></>}</Pressable>
      <View style={styles.actionRow}><Pressable disabled={!user || purchasing} onPress={() => { restore().catch(() => undefined); }}><Text style={styles.action}>Restore purchases</Text></Pressable><Pressable disabled={!user || purchasing} onPress={() => { manageSubscriptions().catch(() => undefined); }}><Text style={styles.action}>Manage subscriptions</Text></Pressable></View>
      <Text style={styles.note}>Payment is charged to your Apple Account at confirmation. Your subscription renews automatically unless canceled at least 24 hours before the end of the current period.</Text>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({ hero: { gap: 6, padding: 18, borderRadius: 18, backgroundColor: '#4B3520' }, heroTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, eyebrow: { color: '#FFE0A1', letterSpacing: .8, fontSize: 10, fontWeight: '800' }, heading: { color: '#fff', fontSize: 27, fontWeight: '800' }, description: { color: '#F1DCC0', fontSize: 13, lineHeight: 19 }, interval: { flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' }, intervalOption: { flex: 1, alignItems: 'center', paddingVertical: 11, backgroundColor: colors.surface }, activeInterval: { backgroundColor: '#59401F' }, intervalText: { color: colors.muted, fontSize: 11, fontWeight: '800' }, activeIntervalText: { color: '#FFE0A1' }, planStrip: { gap: 8 }, planTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface }, planTabText: { color: colors.muted, fontSize: 11, fontWeight: '800' }, activePlanTabText: { color: '#fff' }, planCard: { gap: 16, padding: 16, borderWidth: 1.5, borderRadius: 18, backgroundColor: colors.surface }, planTitle: { flexDirection: 'row', alignItems: 'center', gap: 11 }, icon: { height: 52, width: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 15 }, copy: { flex: 1 }, planSport: { color: colors.muted, fontSize: 9, letterSpacing: .5, fontWeight: '800' }, planName: { color: colors.text, marginTop: 3, fontSize: 20, fontWeight: '800' }, priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 13, borderRadius: 13, backgroundColor: '#121B31' }, price: { color: '#fff', fontSize: 27, fontWeight: '900' }, period: { color: colors.muted, marginTop: 1, fontSize: 11 }, access: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: '#49351E' }, accessText: { color: '#FFE0A1', fontSize: 9, fontWeight: '900' }, features: { gap: 10 }, feature: { flexDirection: 'row', alignItems: 'center', gap: 9 }, featureText: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18 }, checkout: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 13, borderRadius: 12 }, disabled: { opacity: .45 }, checkoutText: { color: '#fff', fontSize: 14, fontWeight: '800' }, actionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 }, action: { color: '#AFC9FF', fontSize: 12, fontWeight: '800' }, note: { color: colors.muted, textAlign: 'center', fontSize: 10, lineHeight: 15 }, notice: { color: '#F6D6A6', fontSize: 12, lineHeight: 17, textAlign: 'center' }, error: { color: colors.danger, fontSize: 12, lineHeight: 17, textAlign: 'center' }, success: { color: '#65E4B8', fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
