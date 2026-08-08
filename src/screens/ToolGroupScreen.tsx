import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FeatureCard } from '../components/FeatureCard';
import { Screen } from '../components/Screen';
import { useAuth } from '../contexts/AuthContext';
import { features } from '../data/features';
import { tabGroups, TabGroup } from '../data/tabGroups';
import { hasPlanAccess, labelForPlan, planForFeature } from '../services/accessControl';
import { colors } from '../theme';

export function ToolGroupScreen({ navigation, groupId }: { navigation: any; groupId: TabGroup['id'] }) {
  const group = tabGroups[groupId];
  const groupFeatures = group.featureIds.map(id => features.find(feature => feature.id === id)).filter(Boolean);
  const { profile, loading } = useAuth();
  const plan = groupFeatures.length ? planForFeature(groupFeatures[0]!.id) : null;
  const locked = !hasPlanAccess(profile, plan);
  if (loading) return <Screen><ActivityIndicator size="large" color={colors.primary} style={styles.loader}/></Screen>;
  return <Screen>
    <View style={styles.header}><View style={styles.icon}><MaterialIcons name={group.icon as never} size={25} color="#fff"/></View><View style={styles.copy}><Text style={styles.heading}>{group.title}</Text><Text style={styles.subheading}>{group.subtitle}</Text></View></View>
    {plan && locked ? <View style={styles.paywall}><MaterialIcons name="lock" size={19} color="#F2C56D"/><View style={styles.paywallCopy}><Text style={styles.paywallTitle}>{labelForPlan(plan)} required</Text><Text style={styles.paywallText}>Choose this package to unlock these tools.</Text></View></View> : null}
    <Text style={styles.count}>{groupFeatures.length} TOOLS</Text>
    <View style={styles.list}>{groupFeatures.map(feature => <FeatureCard key={feature!.id} feature={feature!} locked={locked} onPress={() => navigation.navigate('Feature', { id: locked ? 'subscription' : feature!.id })}/>)}</View>
  </Screen>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 13, alignItems: 'center' }, icon: { width: 48, height: 48, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: 4 }, heading: { color: colors.text, fontSize: 27, fontWeight: '800' }, subheading: { color: colors.muted, fontSize: 13, lineHeight: 19 }, paywall: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 13, borderRadius: 13, borderWidth: 1, borderColor: '#6E572B', backgroundColor: '#2C2519' }, paywallCopy: { flex: 1, gap: 2 }, paywallTitle: { color: '#FFE0A1', fontWeight: '800', fontSize: 13 }, paywallText: { color: '#E1C993', fontSize: 11 }, count: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 }, list: { gap: 11 }, loader: { marginTop: 70 },
});
