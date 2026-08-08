import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ActivityIndicator, Text, View, StyleSheet, Pressable } from 'react-native';
import { Screen } from '../components/Screen';
import { useAuth } from '../contexts/AuthContext';
import { features } from '../data/features';
import { screenBlueprints } from '../data/screenBlueprints';
import { colors } from '../theme';
import { PlayerDataScreen } from './PlayerDataScreen';
import { LiveFeatureScreen } from './LiveFeatureScreen';
import { screenEndpoints } from '../services/liveData';
import { NCAAPlayerScreen } from './NCAAPlayerScreen';
import { MLBDataScreen } from './MLBDataScreen';
import { FantasyHubScreen } from './FantasyHubScreen';
import { DailyPicksScreen } from './DailyPicksScreen';
import { PredictionsOutcomeScreen } from './PredictionsOutcomeScreen';
import { PrizePicksScreen } from './PrizePicksScreen';
import { NFLAnalyticsScreen } from './NFLAnalyticsScreen';
import { AIParlaySuggestionsScreen } from './AIParlaySuggestionsScreen';
import { SameGameParlayScreen } from './SameGameParlayScreen';
import { ParlayArchitectScreen } from './ParlayArchitectScreen';
import { AdvancedAnalyticsScreen } from './AdvancedAnalyticsScreen';
import { SportsWireScreen } from './SportsWireScreen';
import { KalshiPredictionsScreen } from './KalshiPredictionsScreen';
import { SubscriptionScreen } from './SubscriptionScreen';
import { LoginScreen } from './LoginScreen';
import { SettingsScreen } from './SettingsScreen';
import { hasPlanAccess, labelForPlan, planForFeature } from '../services/accessControl';

export function FeatureScreen({ route, navigation }: any) {
  const feature = features.find(item => item.id === route.params.id) ?? features[0];
  const { profile, loading } = useAuth();
  const requiredPlan = planForFeature(feature.id);
  if (loading) return <Screen><ActivityIndicator size="large" color={colors.primary} style={styles.loader}/></Screen>;
  if (requiredPlan && !hasPlanAccess(profile, requiredPlan)) return <Screen><View style={styles.locked}><MaterialIcons name="lock" size={34} color="#F2C56D"/><Text style={styles.lockedTitle}>{labelForPlan(requiredPlan)} required</Text><Text style={styles.lockedText}>This tool is included with the matching subscription package. Choose a plan to unlock access.</Text><Pressable onPress={() => navigation.replace('Feature', { id: 'subscription' })} style={styles.unlockButton}><Text style={styles.unlockText}>View packages</Text></Pressable></View></Screen>;
  if (feature.id.startsWith('ncaaf-player-') || feature.id.startsWith('ncaab-player-')) return <NCAAPlayerScreen route={route}/>;
  if (feature.id.startsWith('mlb-')) return <MLBDataScreen route={route}/>;
  if (feature.id === 'fantasy-hub') return <FantasyHubScreen/>;
  if (feature.id === 'daily-picks') return <DailyPicksScreen/>;
  // Predictions has its own data-rich workflow. Keep LiveFeatureScreen for the
  // remaining migrated screens that still share its generic endpoint renderer.
  if (feature.id === 'predictions' || feature.id === 'prediction-detail') return <PredictionsOutcomeScreen/>;
  if (feature.id === 'prizepicks') return <PrizePicksScreen/>;
  if (feature.id === 'nfl-analytics') return <NFLAnalyticsScreen/>;
  if (feature.id === 'ai-parlay') return <AIParlaySuggestionsScreen/>;
  if (feature.id === 'same-game-parlay') return <SameGameParlayScreen/>;
  if (feature.id === 'parlay-architect') return <ParlayArchitectScreen/>;
  if (feature.id === 'advanced-analytics') return <AdvancedAnalyticsScreen/>;
  if (feature.id === 'sports-wire') return <SportsWireScreen/>;
  if (feature.id === 'kalshi-predictions') return <KalshiPredictionsScreen/>;
  if (feature.id === 'subscription') return <SubscriptionScreen/>;
  if (feature.id === 'login') return <LoginScreen navigation={navigation}/>;
  if (feature.id === 'settings') return <SettingsScreen/>;
  if (['player-props', 'player-stats', 'nfl-rosters-player-stats', 'nfl-projections', 'nfl-player-props', 'nba-rosters-player-stats', 'nba-projections', 'nba-player-props'].includes(feature.id)) return <PlayerDataScreen route={route}/>;
  if (screenEndpoints[feature.id]) return <LiveFeatureScreen route={route}/>;
  const blueprint = screenBlueprints[feature.id];
  return <Screen>
    <View style={[styles.icon, { backgroundColor: feature.accent }]}><MaterialIcons name={feature.icon as never} size={28} color="#fff" /></View>
    <View><Text style={styles.category}>{feature.category.toUpperCase()}</Text><Text style={styles.heading}>{feature.title}</Text><Text style={styles.description}>{feature.description}</Text></View>
    <View style={styles.metrics}><Metric value="82%" label="Confidence"/><Metric value="+6.4" label="Projected edge"/><Metric value="Live" label="Data status"/></View>
    {blueprint ? blueprint.sections.map(section => <View key={section.title} style={styles.group}>
      <Text style={styles.section}>{section.title}</Text>
      <View style={styles.panel}>{section.items.map(item => <View key={item} style={styles.row}><MaterialIcons name="check-circle" size={18} color={feature.accent}/><Text style={styles.rowText}>{item}</Text><MaterialIcons name="chevron-right" size={20} color={colors.muted}/></View>)}</View>
    </View>) : <View style={styles.group}><Text style={styles.section}>Mobile experience</Text><View style={styles.panel}><Text style={styles.panelTitle}>Designed for quick decisions</Text><Text style={styles.panelText}>This native screen is the mobile home for {feature.title}. Connect its cards to the same API endpoints used by the web app, then add feature-specific filters and detail views as you migrate the workflow.</Text></View></View>}
    <Pressable style={[styles.button, { backgroundColor: feature.accent }]}><Text style={styles.buttonText}>{blueprint?.primaryAction ?? 'Refresh data'}</Text></Pressable>
  </Screen>;
}
function Metric({value,label}:{value:string;label:string}) { return <View style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
const styles = StyleSheet.create({
  icon: { height: 58, width: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, category: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 }, heading: { color: colors.text, fontSize: 29, fontWeight: '800', marginTop: 6 }, description: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 7 }, loader: { marginTop: 70 }, locked: { alignItems: 'center', gap: 12, padding: 24, borderRadius: 18, borderWidth: 1, borderColor: '#6E572B', backgroundColor: '#2C2519' }, lockedTitle: { color: '#FFE0A1', fontSize: 22, fontWeight: '800', textAlign: 'center' }, lockedText: { color: '#E1C993', fontSize: 14, lineHeight: 20, textAlign: 'center' }, unlockButton: { marginTop: 4, borderRadius: 11, backgroundColor: '#D69E39', paddingHorizontal: 18, paddingVertical: 12 }, unlockText: { color: '#17120A', fontWeight: '900' },
  metrics: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, borderColor: colors.border, borderWidth: 1 }, metric: { flex: 1, padding: 14, alignItems: 'center', gap: 3 }, metricValue: { color: colors.text, fontWeight: '800', fontSize: 16 }, metricLabel: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  group: { gap: 9 }, section: { color: colors.text, fontSize: 20, fontWeight: '800' }, panel: { backgroundColor: colors.surface, padding: 16, gap: 10, borderRadius: 17, borderColor: colors.border, borderWidth: 1 }, panelTitle: { color: colors.text, fontSize: 17, fontWeight: '800' }, panelText: { color: colors.muted, fontSize: 14, lineHeight: 21 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 }, rowText: { color: colors.text, fontSize: 15, flex: 1 }, button: { borderRadius: 12, padding: 13, alignItems: 'center' }, buttonText: { color: '#fff', fontWeight: '800' },
});
