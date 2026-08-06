import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { getPlayerProps, PlayerProp } from '../services/playerData';
import { colors } from '../theme';

const sports = ['nba', 'nfl', 'mlb'] as const;
type Sport = (typeof sports)[number];
type Strategy = 'all' | 'confidence' | 'value';
type Combo = { id: string; name: string; strategy: Exclude<Strategy, 'all'>; legs: PlayerProp[]; confidence: number; edge: number; odds: string; risk: 'Low' | 'Medium'; analysis: string };

const numeric = (value: number | string | undefined) => { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : undefined; };
const text = (value?: number, suffix = '') => value === undefined ? '—' : `${Math.abs(value % 1) < .001 ? value.toFixed(0) : value.toFixed(1)}${suffix}`;
const title = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const confidenceFor = (prop: PlayerProp) => prop.providerConfidence ?? Math.max(55, Math.min(82, 58 + Math.min(18, Math.abs(prop.edge ?? 0) * 1.6)));
const direction = (prop: PlayerProp) => prop.providerSide ?? ((prop.projection ?? prop.line) >= prop.line ? 'Over' : 'Under');

function decimalOdds(odds: number | string | undefined) { const value = numeric(odds) ?? -110; return value > 0 ? 1 + value / 100 : 1 + 100 / Math.abs(value); }
function combinedOdds(legs: PlayerProp[]) { const decimal = legs.reduce((total, leg) => total * decimalOdds(leg.odds), 1); return decimal >= 2 ? `+${Math.round((decimal - 1) * 100)}` : `${Math.round(-100 / (decimal - 1))}`; }
function uniquePlayers(props: PlayerProp[], count = 3) { const seen = new Set<string>(); return props.filter(prop => { const key = `${prop.player}-${prop.market}`; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, count); }

function buildCombos(props: PlayerProp[], sport: Sport): Combo[] {
  const valid = props.filter(prop => prop.player && prop.line > 0 && prop.projection !== undefined);
  const highConfidence = uniquePlayers([...valid].sort((left, right) => confidenceFor(right) - confidenceFor(left)));
  const value = uniquePlayers([...valid].sort((left, right) => Math.abs(right.edge ?? 0) - Math.abs(left.edge ?? 0)));
  const combinations: Combo[] = [];
  const create = (strategy: Exclude<Strategy, 'all'>, name: string, legs: PlayerProp[], analysis: string) => {
    if (legs.length < 2) return;
    const averageConfidence = legs.reduce((sum, leg) => sum + confidenceFor(leg), 0) / legs.length;
    const confidence = Math.round(Math.max(52, Math.min(88, averageConfidence - (legs.length - 1) * 4)));
    const edge = legs.reduce((sum, leg) => sum + Math.abs(leg.edge ?? 0), 0) / legs.length;
    combinations.push({ id: `${sport}-${strategy}-${legs.map(leg => leg.id).join('-')}`, name, strategy, legs, confidence, edge, odds: combinedOdds(legs), risk: confidence >= 72 ? 'Low' : 'Medium', analysis });
  };
  create('confidence', `High-confidence ${sport.toUpperCase()} combo`, highConfidence, 'Built from the highest-confidence live prop signals, with a multi-leg confidence adjustment.');
  create('value', `Value-focused ${sport.toUpperCase()} combo`, value, 'Built from live props with the largest provider-reported edges; review each line before entering.');
  return combinations;
}

export function AIParlaySuggestionsScreen() {
  const [sport, setSport] = useState<Sport>('nba');
  const [props, setProps] = useState<PlayerProp[]>([]);
  const [strategy, setStrategy] = useState<Strategy>('all');
  const [minimumConfidence, setMinimumConfidence] = useState(0);
  const [expanded, setExpanded] = useState<string>();
  const [saved, setSaved] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const load = useCallback(async (refresh = false) => { refresh ? setRefreshing(true) : setLoading(true); setError(undefined); try { setProps(await getPlayerProps(sport)); setExpanded(undefined); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load the live prop board.'); } finally { setLoading(false); setRefreshing(false); } }, [sport]);
  useEffect(() => { load(); }, [load]);
  const combos = useMemo(() => buildCombos(props, sport), [props, sport]);
  const visible = useMemo(() => combos.filter(combo => (strategy === 'all' || combo.strategy === strategy) && combo.confidence >= minimumConfidence).sort((left, right) => right.confidence - left.confidence || right.edge - left.edge), [combos, minimumConfidence, strategy]);
  const averageConfidence = combos.length ? Math.round(combos.reduce((sum, combo) => sum + combo.confidence, 0) / combos.length) : 0;

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary}/>}> 
    <View style={styles.hero}><View style={styles.heroTop}><MaterialIcons name="auto-awesome" size={24} color="#E9D5FF"/><Text style={styles.premium}>AI-ASSISTED</Text></View><Text style={styles.heading}>Parlay suggestions</Text><Text style={styles.description}>Transparent multi-leg combinations built from the live player-prop board. Review lines, availability, and risk before acting.</Text><View style={styles.summary}><Summary value={String(combos.length)} label="COMBOS"/><Summary value={`${averageConfidence}%`} label="AVG CONF."/><Summary value={String(props.length)} label="LIVE PROPS"/></View></View>
    <View style={styles.sportTabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option && styles.activeSport]}><Text style={[styles.sportText, sport === option && styles.activeSportText]}>{option.toUpperCase()}</Text></Pressable>)}</View>
    <View style={styles.status}><View style={styles.dot}/><Text style={styles.statusText}>Live prop board · independent combo scoring</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" size={20} color="#A879FF"/></Pressable></View>
    <View style={styles.strategies}>{([{ key: 'all', label: 'ALL' }, { key: 'confidence', label: 'HIGH CONF.' }, { key: 'value', label: 'VALUE' }] as { key: Strategy; label: string }[]).map(item => <Pressable key={item.key} onPress={() => setStrategy(item.key)} style={[styles.strategy, strategy === item.key && styles.activeStrategy]}><Text style={[styles.strategyText, strategy === item.key && styles.activeStrategyText]}>{item.label}</Text></Pressable>)}</View>
    <View style={styles.filterSection}><Text style={styles.filterLabel}>MINIMUM COMBO CONFIDENCE</Text><View style={styles.filterRow}>{[0, 60, 70, 80].map(value => <Pressable key={value} onPress={() => setMinimumConfidence(value)} style={[styles.filter, minimumConfidence === value && styles.activeFilter]}><Text style={[styles.filterText, minimumConfidence === value && styles.activeFilterText]}>{value ? `${value}%+` : 'ALL'}</Text></Pressable>)}</View></View>
    {loading ? <ActivityIndicator size="large" color="#A879FF" style={styles.loader}/> : error ? <Failure error={error} retry={() => load()}/> : !visible.length ? <Empty/> : <View style={styles.list}>{visible.map(combo => <ComboCard key={combo.id} combo={combo} expanded={expanded === combo.id} saved={saved.includes(combo.id)} onToggleDetails={() => setExpanded(current => current === combo.id ? undefined : combo.id)} onToggleSaved={() => setSaved(current => current.includes(combo.id) ? current.filter(id => id !== combo.id) : [...current, combo.id])}/>)}</View>}
  </Screen>;
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function ComboCard({ combo, expanded, saved, onToggleDetails, onToggleSaved }: { combo: Combo; expanded: boolean; saved: boolean; onToggleDetails: () => void; onToggleSaved: () => void }) { return <View style={styles.card}><View style={styles.cardTop}><View style={styles.cardCopy}><Text style={styles.cardTitle}>{combo.name}</Text><Text style={styles.cardMeta}>{combo.legs.length} legs · {combo.risk} risk</Text></View><Pressable onPress={onToggleSaved} hitSlop={10}><MaterialIcons name={saved ? 'bookmark' : 'bookmark-border'} size={23} color={saved ? '#CBA4FF' : colors.muted}/></Pressable></View><View style={styles.metrics}><Metric label="COMBO CONF." value={`${combo.confidence}%`} color={combo.confidence >= 72 ? '#65E4B8' : '#FFD16B'}/><Metric label="AVG SIGNAL" value={`+${text(combo.edge, '%')}`} color="#CBA4FF"/><Metric label="EST. ODDS" value={combo.odds}/></View><Text style={styles.analysis}>{combo.analysis}</Text>{expanded && <View style={styles.legs}>{combo.legs.map(leg => <View key={leg.id} style={styles.leg}><View style={styles.legNumber}><Text style={styles.legNumberText}>{combo.legs.indexOf(leg) + 1}</Text></View><View style={styles.legCopy}><Text style={styles.legTitle}>{leg.player} · {title(leg.market)}</Text><Text style={styles.legMeta}>{leg.team} · {direction(leg)} {text(leg.line)} · Projection {text(leg.projection)}</Text></View><Text style={styles.legEdge}>{leg.edge === undefined ? '—' : `${leg.edge >= 0 ? '+' : ''}${text(leg.edge, '%')}`}</Text></View>)}</View>}<Pressable onPress={onToggleDetails} style={styles.details}><Text style={styles.detailsText}>{expanded ? 'Hide legs' : 'Review legs'}</Text><MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={19} color="#CBA4FF"/></Pressable></View>; }
function Metric({ label, value, color }: { label: string; value: string; color?: string }) { return <View style={styles.metric}><Text style={[styles.metricValue, color ? { color } : undefined]}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={28} color={colors.danger}/><Text style={styles.stateText}>{error}</Text><Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty() { return <View style={styles.state}><MaterialIcons name="auto-awesome" size={28} color={colors.muted}/><Text style={styles.stateText}>There are not enough live props to build a two-leg suggestion for these filters.</Text></View>; }

const styles = StyleSheet.create({
  hero: { gap: 5, borderRadius: 18, padding: 17, backgroundColor: '#33234B' }, heroTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, premium: { color: '#DCC3FF', fontSize: 10, letterSpacing: .9, fontWeight: '800' }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#DDCCF5', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', marginTop: 9, backgroundColor: '#241837', borderRadius: 12 }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontWeight: '800', fontSize: 17 }, summaryLabel: { color: '#CFB4F4', fontSize: 8, fontWeight: '800', marginTop: 2 }, sportTabs: { flexDirection: 'row', gap: 8 }, sportTab: { flex: 1, alignItems: 'center', borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingVertical: 10, backgroundColor: colors.surface }, activeSport: { backgroundColor: '#7652B5', borderColor: '#A879FF' }, sportText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, activeSportText: { color: '#fff' }, status: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { color: colors.text, fontSize: 11, fontWeight: '700', maxWidth: 260 }, strategies: { flexDirection: 'row', borderColor: colors.border, borderWidth: 1, borderRadius: 11, overflow: 'hidden' }, strategy: { flex: 1, alignItems: 'center', paddingVertical: 9 }, activeStrategy: { backgroundColor: '#3A2857' }, strategyText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeStrategyText: { color: '#E8D9FF' }, filterSection: { gap: 7 }, filterLabel: { color: colors.muted, fontSize: 10, letterSpacing: .7, fontWeight: '800' }, filterRow: { flexDirection: 'row', gap: 6 }, filter: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface }, activeFilter: { backgroundColor: '#3A2857', borderColor: '#A879FF' }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#E8D9FF' }, loader: { marginTop: 50 }, list: { gap: 12 }, card: { gap: 11, padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderLeftColor: '#A879FF', borderRadius: 16 }, cardTop: { flexDirection: 'row', gap: 10 }, cardCopy: { flex: 1 }, cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800' }, cardMeta: { color: colors.muted, marginTop: 3, fontSize: 12 }, metrics: { flexDirection: 'row', paddingVertical: 10, backgroundColor: '#171525', borderRadius: 11 }, metric: { flex: 1, alignItems: 'center', gap: 2 }, metricValue: { color: colors.text, fontSize: 14, fontWeight: '800' }, metricLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, analysis: { color: colors.muted, fontSize: 12, lineHeight: 18 }, legs: { gap: 8, borderRadius: 10, padding: 11, backgroundColor: '#171525' }, leg: { flexDirection: 'row', alignItems: 'center', gap: 8 }, legNumber: { width: 21, height: 21, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#4B3672' }, legNumberText: { color: '#E8D9FF', fontSize: 10, fontWeight: '800' }, legCopy: { flex: 1 }, legTitle: { color: colors.text, fontSize: 12, fontWeight: '800' }, legMeta: { color: colors.muted, fontSize: 10, marginTop: 2 }, legEdge: { color: '#CBA4FF', fontSize: 11, fontWeight: '800' }, details: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' }, detailsText: { color: '#CBA4FF', fontWeight: '800', fontSize: 12 }, state: { gap: 10, alignItems: 'center', padding: 26, borderRadius: 16, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { backgroundColor: '#7652B5', paddingHorizontal: 15, paddingVertical: 9, borderRadius: 10 }, retryText: { color: '#fff', fontWeight: '800' },
});
