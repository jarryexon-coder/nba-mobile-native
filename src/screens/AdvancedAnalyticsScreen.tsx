import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { ProjectionBars, SignalSplit } from '../components/DataVisuals';
import { getPlayerProps, PlayerProp } from '../services/playerData';
import { colors } from '../theme';

const sports = ['nba', 'nfl', 'mlb'] as const;
type Sport = (typeof sports)[number];
type ViewFilter = 'all' | 'strongest' | 'over' | 'under';
type Analysis = PlayerProp & { projection: number; side: 'Over' | 'Under'; probability: number; precisionEdge: number; confidence: number; scale: number; providerSignal: number };

const format = (value?: number, suffix = '') => value === undefined || !Number.isFinite(value) ? '—' : `${Math.abs(value % 1) < .001 ? value.toFixed(0) : value.toFixed(1)}${suffix}`;
const title = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const logistic = (value: number) => 1 / (1 + Math.exp(-value));

function volatility(sport: Sport, market: string) {
  const stat = market.toLowerCase();
  if (sport === 'mlb') { if (stat.includes('home run')) return .2; if (stat.includes('strike')) return 1.4; if (stat.includes('total base')) return .75; return .48; }
  if (sport === 'nfl') { if (stat.includes('fantasy')) return 4.5; if (stat.includes('yard')) return 20; if (stat.includes('reception')) return 1.5; if (stat.includes('touchdown')) return .4; return 1.4; }
  if (stat.includes('point')) return 4.8; if (stat.includes('rebound')) return 2.4; if (stat.includes('assist')) return 1.9; if (stat.includes('three') || stat.includes('3pt')) return 1.15; return 1.6;
}

function impliedProbability(odds?: number) { const price = odds ?? -110; return price > 0 ? 100 / (price + 100) : Math.abs(price) / (Math.abs(price) + 100); }

// Precision score: a calibrated projection z-score, a bounded provider signal,
// and source confidence are blended before calculating probability vs. live odds.
// It deliberately does not reuse Daily Picks or PrizePicks calibration.
function analyze(prop: PlayerProp, sport: Sport): Analysis {
  const projection = prop.projection!;
  const scale = volatility(sport, prop.market);
  const projectionZ = (projection - prop.line) / scale;
  const suppliedDirection = prop.providerSide === 'Under' ? -1 : prop.providerSide === 'Over' ? 1 : Math.sign(projectionZ || prop.edge || 1);
  const providerSignal = suppliedDirection * Math.min(1.15, Math.abs(prop.edge ?? 0) / 10);
  const providerConfidence = prop.providerConfidence === undefined ? 0 : clamp((prop.providerConfidence - 60) / 25, -.4, 1);
  const signal = projectionZ * .68 + providerSignal * .22 + providerConfidence * .10;
  const probability = logistic(signal);
  // The feed's side is an explicit market direction. Preserve it when it is
  // present; use the precision probability only when the provider has none.
  const side: 'Over' | 'Under' = prop.providerSide ?? (probability >= .5 ? 'Over' : 'Under');
  const selectedProbability = side === 'Over' ? probability : 1 - probability;
  const precisionEdge = clamp((selectedProbability - impliedProbability(prop.odds)) * 100, -16, 16);
  const confidence = Math.round(clamp(52 + (selectedProbability - .5) * 82 + Math.max(0, providerConfidence) * 5, 52, 91));
  return { ...prop, projection, side, probability, precisionEdge, confidence, scale, providerSignal };
}

export function AdvancedAnalyticsScreen() {
  const [sport, setSport] = useState<Sport>('nba'); const [rows, setRows] = useState<Analysis[]>([]); const [view, setView] = useState<ViewFilter>('all'); const [search, setSearch] = useState(''); const [stat, setStat] = useState('ALL'); const [minimumConfidence, setMinimumConfidence] = useState(0); const [expanded, setExpanded] = useState<string>(); const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState<string>();
  const load = useCallback(async (refresh = false) => { refresh ? setRefreshing(true) : setLoading(true); setError(undefined); try { setRows((await getPlayerProps(sport, refresh)).filter(prop => prop.projection !== undefined).map(prop => analyze(prop, sport))); setExpanded(undefined); setStat('ALL'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load advanced analytics.'); } finally { setLoading(false); setRefreshing(false); } }, [sport]);
  useEffect(() => { load(); }, [load]);
  const stats = useMemo(() => Array.from(new Set(rows.map(row => row.market))).filter(Boolean), [rows]);
  const shown = useMemo(() => balanceSides(rows.filter(row => {
    const viewMatch = view === 'all' || (view === 'strongest' && row.confidence >= 68) || (view === 'over' && row.side === 'Over') || (view === 'under' && row.side === 'Under');
    return viewMatch && row.confidence >= minimumConfidence && (stat === 'ALL' || row.market === stat) && `${row.player} ${row.team} ${row.market}`.toLowerCase().includes(search.toLowerCase());
  })), [minimumConfidence, rows, search, stat, view]);
  const averageEdge = shown.length ? shown.reduce((sum, row) => sum + row.precisionEdge, 0) / shown.length : 0;
  const overCount = rows.filter(row => row.side === 'Over').length;
  if (sport === 'mlb') return <Screen><View style={styles.hero}><View style={styles.heroTop}><MaterialIcons name="analytics" color="#BDD1FF" size={24}/><Text style={styles.eyebrow}>MLB MARKET RESEARCH</Text></View><Text style={styles.heading}>Advanced analytics</Text><Text style={styles.description}>MLB currently has saved consensus probabilities and season context, but no validated app model edge.</Text></View><View style={styles.sportTabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option && styles.activeSport]}><Text style={[styles.sportText, sport === option && styles.activeSportText]}>{option.toUpperCase()}</Text></Pressable>)}</View><View style={styles.state}><MaterialIcons name="science" color={colors.muted} size={27}/><Text style={styles.stateText}>Advanced MLB edge scores are paused while the market-consensus research is being validated. Use PrizePicks, Predictions Outcome, or MLB Player Props to review saved lines and no-vig probabilities.</Text></View></Screen>;
  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary}/>}> 
    <View style={styles.hero}><View style={styles.heroTop}><MaterialIcons name="analytics" color="#BDD1FF" size={24}/><Text style={styles.eyebrow}>PRECISION MODEL · LIVE LINES</Text></View><Text style={styles.heading}>Advanced analytics</Text><Text style={styles.description}>A stat-aware probability model blends the projection gap, provider signal, source confidence, and implied odds for each live market.</Text><View style={styles.summary}><Summary value={String(rows.length)} label="ANALYZED"/><Summary value={`${format(averageEdge, '%')}`} label="AVG PRECISION EDGE"/><Summary value={`${overCount}/${rows.length || 0}`} label="OVER SIGNALS"/></View></View>
    <View style={styles.sportTabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option && styles.activeSport]}><Text style={[styles.sportText, sport === option && styles.activeSportText]}>{option.toUpperCase()}</Text></Pressable>)}</View>
    <View style={styles.status}><View style={styles.dot}/><Text style={styles.statusText}>Live prop data · stat-aware probability calibration</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" color="#6C8CFF" size={20}/></Pressable></View>
    {!!rows.length && <SignalSplit over={overCount} under={rows.length - overCount} />}
    <View style={styles.viewTabs}>{([{ key: 'all', label: 'ALL' }, { key: 'strongest', label: 'STRONGEST' }, { key: 'over', label: 'OVERS' }, { key: 'under', label: 'UNDERS' }] as { key: ViewFilter; label: string }[]).map(item => <Pressable key={item.key} onPress={() => setView(item.key)} style={[styles.viewTab, view === item.key && styles.activeView]}><Text style={[styles.viewText, view === item.key && styles.activeViewText]}>{item.label}</Text></Pressable>)}</View>
    <View style={styles.search}><MaterialIcons name="search" color={colors.muted} size={19}/><TextInput value={search} onChangeText={setSearch} placeholder="Search player, team, or stat" placeholderTextColor={colors.muted} style={styles.searchInput}/></View>
    <View style={styles.filterSection}><Text style={styles.filterLabel}>MINIMUM MODEL CONFIDENCE</Text><View style={styles.filterRow}>{[0, 60, 70, 80].map(value => <Pressable key={value} onPress={() => setMinimumConfidence(value)} style={[styles.filter, minimumConfidence === value && styles.activeFilter]}><Text style={[styles.filterText, minimumConfidence === value && styles.activeFilterText]}>{value ? `${value}%+` : 'ALL'}</Text></Pressable>)}</View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stats}><Pressable onPress={() => setStat('ALL')} style={[styles.filter, stat === 'ALL' && styles.activeFilter]}><Text style={[styles.filterText, stat === 'ALL' && styles.activeFilterText]}>ALL STATS</Text></Pressable>{stats.map(item => <Pressable key={item} onPress={() => setStat(item)} style={[styles.filter, stat === item && styles.activeFilter]}><Text style={[styles.filterText, stat === item && styles.activeFilterText]}>{title(item).toUpperCase()}</Text></Pressable>)}</ScrollView></View>
    {loading ? <ActivityIndicator size="large" color="#6C8CFF" style={styles.loader}/> : error ? <Failure error={error} retry={() => load()}/> : !shown.length ? <Empty/> : <View style={styles.list}>{shown.map(row => <AnalysisCard key={row.id} row={row} expanded={expanded === row.id} onToggle={() => setExpanded(current => current === row.id ? undefined : row.id)}/>)}</View>}
  </Screen>;
}

// Provider responses can be ordered by one side. Interleave the ranked,
// already-real entries so the initial all-market view represents both signals.
function balanceSides(rows: Analysis[]) {
  const sorted = [...rows].sort((left, right) => right.confidence - left.confidence || right.precisionEdge - left.precisionEdge);
  const overs = sorted.filter(row => row.side === 'Over');
  const unders = sorted.filter(row => row.side === 'Under');
  const result: Analysis[] = []; let overIndex = 0; let underIndex = 0;
  let useOver = (overs[0]?.confidence ?? 0) >= (unders[0]?.confidence ?? 0);
  while (overIndex < overs.length || underIndex < unders.length) {
    if ((useOver && overIndex < overs.length) || underIndex >= unders.length) result.push(overs[overIndex++]);
    else result.push(unders[underIndex++]);
    useOver = !useOver;
  }
  return result;
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function AnalysisCard({ row, expanded, onToggle }: { row: Analysis; expanded: boolean; onToggle: () => void }) { const over = row.side === 'Over'; const probability = (over ? row.probability : 1 - row.probability) * 100; const matchup = row.team ? `${row.team}${row.opponent ? ` vs ${row.opponent}` : ''}` : row.game ?? 'Current matchup'; return <View style={[styles.card, { borderLeftColor: over ? '#52D5A1' : '#FF8795' }]}><View style={styles.cardTop}><View style={styles.copy}><Text style={styles.player}>{row.player}</Text><Text style={styles.team}>{matchup}</Text></View><View style={[styles.confidence, { backgroundColor: row.confidence >= 72 ? '#173E35' : '#19385F' }]}><Text style={[styles.confidenceValue, { color: row.confidence >= 72 ? '#65E4B8' : '#A2CCFF' }]}>{row.confidence}%</Text><Text style={styles.confidenceLabel}>MODEL</Text></View></View><Text style={styles.market}>{title(row.market)} · <Text style={[styles.side, !over && styles.under]}>{row.side} {format(row.line)}</Text></Text><View style={styles.metrics}><Metric label="MODEL PROJ." value={format(row.projection)} icon="insights"/><Metric label="PRECISION EDGE" value={`${row.precisionEdge >= 0 ? '+' : ''}${format(row.precisionEdge, '%')}`} icon="trending-up" accent={row.precisionEdge >= 0 ? '#65E4B8' : '#FF9DA8'}/><Metric label="WIN PROB." value={`${format(probability, '%')}`} icon="percent"/></View><ProjectionBars line={row.line} projection={row.projection}/>{expanded && <View style={styles.detail}><Text style={styles.detailTitle}>MODEL BREAKDOWN</Text><Text style={styles.detailText}>Projection gap: {format(row.projection - row.line)} · Volatility scale: {format(row.scale)} · Provider signal: {format(row.providerSignal)}</Text><Text style={styles.detailText}>Precision edge compares the model probability with the implied probability from the live odds.</Text></View>}<Pressable onPress={onToggle} style={styles.details}><Text style={styles.detailsText}>{expanded ? 'Hide model details' : 'View model details'}</Text><MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={18} color="#A8C2FF"/></Pressable></View>; }
function Metric({ label, value, icon, accent }: { label: string; value: string; icon: 'insights' | 'trending-up' | 'percent'; accent?: string }) { return <View style={styles.metric}><MaterialIcons name={icon} color={accent ?? '#7BA8FF'} size={16}/><Text style={[styles.metricValue, accent ? { color: accent } : undefined]}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" color={colors.danger} size={27}/><Text style={styles.stateText}>{error}</Text><Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty() { return <View style={styles.state}><MaterialIcons name="analytics" color={colors.muted} size={27}/><Text style={styles.stateText}>No markets match these advanced-analysis filters right now.</Text></View>; }

const styles = StyleSheet.create({
  hero: { gap: 5, padding: 17, borderRadius: 18, backgroundColor: '#1C315B' }, heroTop: { flexDirection: 'row', gap: 7, alignItems: 'center' }, eyebrow: { color: '#B9CEFF', fontSize: 10, fontWeight: '800', letterSpacing: .8 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#CAD9F2', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', marginTop: 9, borderRadius: 12, backgroundColor: '#142544' }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 16, fontWeight: '800' }, summaryLabel: { color: '#AFC8EF', fontSize: 8, fontWeight: '800', marginTop: 2 }, sportTabs: { flexDirection: 'row', gap: 8 }, sportTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeSport: { backgroundColor: '#3C5FA8', borderColor: '#6C8CFF' }, sportText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, activeSportText: { color: '#fff' }, status: { alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { maxWidth: 262, color: colors.text, fontSize: 11, fontWeight: '700' }, viewTabs: { flexDirection: 'row', overflow: 'hidden', borderRadius: 11, borderWidth: 1, borderColor: colors.border }, viewTab: { flex: 1, alignItems: 'center', paddingVertical: 9 }, activeView: { backgroundColor: '#243D72' }, viewText: { color: colors.muted, fontSize: 9, fontWeight: '800' }, activeViewText: { color: '#DCE8FF' }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }, searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14 }, filterSection: { gap: 7 }, filterLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: .7 }, filterRow: { flexDirection: 'row', gap: 6 }, stats: { gap: 6 }, filter: { paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeFilter: { backgroundColor: '#243D72', borderColor: '#6C8CFF' }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#DCE8FF' }, loader: { marginTop: 50 }, list: { gap: 12 }, card: { gap: 11, padding: 14, borderRadius: 16, borderWidth: 1, borderLeftWidth: 4, borderColor: colors.border, backgroundColor: colors.surface }, cardTop: { flexDirection: 'row', gap: 9 }, copy: { flex: 1 }, player: { color: colors.text, fontSize: 17, fontWeight: '800' }, team: { color: colors.muted, marginTop: 2, fontSize: 11 }, confidence: { alignItems: 'center', borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5 }, confidenceValue: { fontSize: 16, fontWeight: '800' }, confidenceLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, market: { color: colors.muted, fontSize: 14, fontWeight: '700' }, side: { color: '#65E4B8', fontWeight: '800' }, under: { color: '#FF9DA8' }, metrics: { flexDirection: 'row', paddingVertical: 10, backgroundColor: '#101B30', borderRadius: 11 }, metric: { flex: 1, gap: 2, alignItems: 'center' }, metricValue: { color: colors.text, fontSize: 13, fontWeight: '800' }, metricLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, detail: { gap: 4, padding: 11, borderRadius: 10, backgroundColor: '#101B30' }, detailTitle: { color: '#A8C2FF', fontSize: 9, letterSpacing: .7, fontWeight: '800' }, detailText: { color: colors.muted, fontSize: 11, lineHeight: 16 }, details: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' }, detailsText: { color: '#A8C2FF', fontSize: 12, fontWeight: '800' }, state: { alignItems: 'center', gap: 10, padding: 26, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { backgroundColor: '#3C5FA8', borderRadius: 10, paddingHorizontal: 15, paddingVertical: 9 }, retryText: { color: '#fff', fontWeight: '800' },
});
