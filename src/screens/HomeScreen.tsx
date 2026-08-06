import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Text, View, StyleSheet, Pressable } from 'react-native';
import { Screen } from '../components/Screen';
import { FeatureCard } from '../components/FeatureCard';
import { featuredIds, features } from '../data/features';
import { colors } from '../theme';

export function HomeScreen({ navigation }: any) {
  const featured = featuredIds.map(id => features.find(item => item.id === id)!).filter(Boolean);
  return <Screen>
    <View style={styles.hero}>
      <View style={styles.brand}><MaterialIcons name="bolt" color="#fff" size={22} /><Text style={styles.brandText}>SPORTS ANALYTICS</Text></View>
      <Text style={styles.heading}>Your edge,{'\n'}in your pocket.</Text>
      <Text style={styles.subheading}>Live data, player props, and AI-powered insights designed for quick decisions.</Text>
      <Pressable style={styles.cta} onPress={() => navigation.navigate('Feature', { id: 'daily-picks' })}><Text style={styles.ctaText}>View daily picks</Text><MaterialIcons name="arrow-forward" size={18} color="#10172A" /></Pressable>
    </View>
    <View style={styles.stats}><Stat value="24" label="Live games"/><Stat value="87%" label="Top confidence"/><Stat value="12" label="New insights"/></View>
    <Text style={styles.section}>Popular tools</Text>
    {featured.map(feature => <FeatureCard key={feature.id} feature={feature} onPress={() => navigation.navigate('Feature', { id: feature.id })} />)}
  </Screen>;
}
function Stat({ value, label }: { value: string; label: string }) { return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
const styles = StyleSheet.create({
  hero: { backgroundColor: '#1B2B5A', borderRadius: 24, padding: 21, gap: 13 }, brand: { flexDirection: 'row', alignItems: 'center', gap: 7 }, brandText: { color: '#D8E0FF', fontSize: 12, letterSpacing: 1.1, fontWeight: '800' },
  heading: { color: '#fff', fontSize: 31, lineHeight: 37, fontWeight: '800' }, subheading: { color: '#D6DEFA', lineHeight: 20, fontSize: 14 },
  cta: { marginTop: 5, backgroundColor: '#E4ECFF', alignSelf: 'flex-start', paddingVertical: 11, paddingHorizontal: 15, borderRadius: 12, flexDirection: 'row', gap: 8, alignItems: 'center' }, ctaText: { color: '#10172A', fontSize: 14, fontWeight: '800' },
  stats: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border }, stat: { flex: 1, paddingVertical: 15, alignItems: 'center', gap: 3 }, statValue: { color: colors.text, fontWeight: '800', fontSize: 19 }, statLabel: { color: colors.muted, fontSize: 11 },
  section: { color: colors.text, fontWeight: '800', fontSize: 20, marginTop: 5 },
});
