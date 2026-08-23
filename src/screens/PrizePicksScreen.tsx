import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { ProjectionBars, SignalSplit } from '../components/DataVisuals';
import { generateInsights, GeneratedInsight } from '../services/generator';
import { getPlayerProps, PlayerProp } from '../services/playerData';
import { colors } from '../theme';

const sports = ['nba', 'nfl', 'mlb'] as const;
type Sport = (typeof sports)[number];
type ViewMode = 'all' | 'top' | 'generator';
type Side = 'OVER' | 'UNDER';
type ResearchProp = PlayerProp & { modelProjection: number; modelEdge: number; confidence: number; side: Side };

const display = (value?: number, suffix = '') => value === undefined || !Number.isFinite(value) ? '—' : `${Math.abs(value % 1) < .001 ? value.toFixed(0) : value.toFixed(1)}${suffix}`;
const capturedTime = (value?: string) => {
  const date = value ? new Date(value) : undefined;
  return !date || Number.isNaN(date.getTime()) ? 'Saved pregame consensus' : `Captured ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
};
const title = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));
const impliedProbability = (odds?: number) => {
  if (odds === undefined || !Number.isFinite(odds)) return .5;
  return odds > 0 ? 100 / (odds + 100) : Math.abs(odds) / (Math.abs(odds) + 100);
};

function marketScale(sport: Sport, market: string) {
  const label = market.toLowerCase();
  if (sport === 'mlb') {
    if (label.includes('home run')) return .18;
    if (label.includes('strikeout')) return 1.2;
    if (label.includes('total base')) return .7;
    return .45;
  }
  if (sport === 'nfl') {
    if (label.includes('fantasy')) return 4;
    if (label.includes('yard')) return 18;
    if (label.includes('reception')) return 1.4;
    return 1.2;
  }
  if (label.includes('point')) return 4.5;
  if (label.includes('rebound')) return 2.2;
  if (label.includes('assist')) return 1.8;
  if (label.includes('three') || label.includes('3pt')) return 1.1;
  return 1.5;
}

// This research model intentionally has its own calibration from Daily Picks.
// It preserves more of the provider projection, then expresses divergence as a
// bounded market edge rather than reusing the daily-selection score.
function calibrateProp(prop: PlayerProp, sport: Sport): ResearchProp {
  if (prop.marketConsensus) {
    const fairOver = prop.fairProbabilityOver ?? 50;
    return {
      ...prop,
      modelProjection: prop.projection ?? prop.line,
      modelEdge: 0,
      confidence: Math.round(fairOver),
      side: fairOver >= 50 ? 'OVER' : 'UNDER',
    };
  }
  const line = prop.line;
  const providerProjection = prop.projection!;
  const projection = line + (providerProjection - line) * .82;
  const difference = projection - line;
  // Compress raw percentage gaps gradually rather than clipping them at one
  // shared cap. This preserves meaningful differences between two 0.5 lines.
  const projectionEdge = 10 * Math.tanh((difference / marketScale(sport, prop.market)) * .32);
  const rawProviderEdge = prop.edge ?? 0;
  const providerEdge = 7 * Math.tanh(rawProviderEdge / 28);
  const blendedEdge = clamp(projectionEdge * .72 + providerEdge * .28, -16, 16);
  const side: Side = blendedEdge >= 0 ? 'OVER' : 'UNDER';
  const edge = Math.abs(blendedEdge) * (side === 'OVER' ? 1 : -1);
  const selectedOdds = side === 'OVER' ? prop.overOdds ?? prop.odds : prop.underOdds ?? prop.odds;
  const priceSignal = clamp((impliedProbability(selectedOdds) - .5) * 12, -3, 4);
  const providerConfidence = prop.providerConfidence === undefined ? 0 : clamp(prop.providerConfidence, 50, 90) - 50;
  const confidence = Math.round(clamp(51 + Math.abs(edge) * 1.45 + priceSignal + providerConfidence * .14, 52, 84));
  return { ...prop, odds: selectedOdds, modelProjection: projection, modelEdge: edge, confidence, side };
}

function generatedAsProp(item: GeneratedInsight, sport: Sport, index: number): PlayerProp {
  return { id: item.id || `generated-${index}`, player: item.player, team: item.team, market: item.market, line: item.line, projection: item.projection, edge: item.edge, providerConfidence: item.confidence, providerSide: item.edge >= 0 ? 'Over' : 'Under' };
}

export function PrizePicksScreen() {
  const [sport, setSport] = useState<Sport>('nba');
  const [props, setProps] = useState<ResearchProp[]>([]);
  const [generated, setGenerated] = useState<ResearchProp[]>([]);
  const [view, setView] = useState<ViewMode>('all');
  const [search, setSearch] = useState('');
  const [stat, setStat] = useState('ALL');
  const [minimumEdge, setMinimumEdge] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(undefined);
    try {
      const result = await getPlayerProps(sport, refresh);
      setProps(result.filter(prop => prop.projection !== undefined || prop.marketConsensus).map(prop => calibrateProp(prop, sport)));
      setGenerated([]);
      setStat('ALL');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load live prop lines.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sport]);
  useEffect(() => { load(); }, [load]);

  const createProps = async () => {
    if (sport === 'mlb') return;
    setGenerating(true);
    setError(undefined);
    try {
      const result = await generateInsights('prizepicks', sport);
      setGenerated(result.map((item, index) => calibrateProp(generatedAsProp(item, sport, index), sport)));
      setView('generator');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to generate prop research.');
    } finally { setGenerating(false); }
  };

  const statTypes = useMemo(() => Array.from(new Set(props.map(prop => prop.market))).filter(Boolean), [props]);
  const isMarketBoard = sport === 'mlb' && props.some(prop => prop.marketConsensus);
  const allVisible = useMemo(() => props.filter(prop => {
    const matchesSearch = `${prop.player} ${prop.team} ${prop.market}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (stat === 'ALL' || prop.market === stat) && Math.abs(prop.modelEdge) >= minimumEdge;
  }).sort((left, right) => isMarketBoard
    ? `${left.game ?? ''}|${left.market}|${left.player}`.localeCompare(`${right.game ?? ''}|${right.market}|${right.player}`)
    : Math.abs(right.modelEdge) - Math.abs(left.modelEdge) || right.confidence - left.confidence), [isMarketBoard, minimumEdge, props, search, stat]);
  const visible = view === 'generator' ? balancedBySide(generated) : isMarketBoard ? allVisible : view === 'top' ? balancedBySide(allVisible).slice(0, 8) : balancedBySide(allVisible);
  const averageEdge = allVisible.length ? allVisible.reduce((sum, prop) => sum + Math.abs(prop.modelEdge), 0) / allVisible.length : 0;
  const averageFairOver = allVisible.length ? allVisible.reduce((sum, prop) => sum + (prop.fairProbabilityOver ?? 50), 0) / allVisible.length : 0;
  const averageBooks = allVisible.length ? allVisible.reduce((sum, prop) => sum + (prop.bookCount ?? 0), 0) / allVisible.length : 0;
  const consensusTakenAt = props.find(prop => prop.marketConsensus)?.consensusTakenAt;

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}>
    <View style={styles.hero}><Text style={styles.eyebrow}>{isMarketBoard ? 'MLB · SAVED PREGAME CONSENSUS' : 'PROP RESEARCH · LIVE LINES'}</Text><Text style={styles.heading}>{isMarketBoard ? 'Market consensus board' : 'PrizePicks board'}</Text><Text style={styles.description}>{isMarketBoard ? 'Multi-book lines and no-vig market probabilities captured before games. Provider projections are context only—not a model edge or recommendation.' : 'Explore available player lines with a separate, line-aware projection model. These are research signals—not a guarantee or wager recommendation.'}</Text><View style={styles.summary}><Summary value={String(allVisible.length)} label="AVAILABLE"/><Summary value={isMarketBoard ? display(averageFairOver, '%') : display(averageEdge, '%')} label={isMarketBoard ? 'AVG NO-VIG OVER' : 'AVG EDGE'}/><Summary value={isMarketBoard ? display(averageBooks) : String(allVisible.filter(prop => prop.side === 'OVER').length)} label={isMarketBoard ? 'AVG BOOKS' : 'OVER LEANS'}/></View></View>
    <View style={styles.sportTabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option && styles.activeSport]}><Text style={[styles.sportText, sport === option && styles.activeSportText]}>{option.toUpperCase()}</Text></Pressable>)}</View>
    <View style={styles.toolbar}><Pressable onPress={() => load(true)} style={styles.live}><View style={styles.dot}/><Text style={styles.liveText}>{isMarketBoard ? capturedTime(consensusTakenAt) : 'Live prop feed'}</Text><MaterialIcons name="refresh" size={18} color={colors.primary}/></Pressable>{sport !== 'mlb' && <Pressable onPress={createProps} disabled={generating} style={styles.generate}><MaterialIcons name="auto-awesome" size={16} color="#fff"/><Text style={styles.generateText}>{generating ? 'Generating…' : 'Generate'}</Text></Pressable>}</View>
    {!isMarketBoard && !!props.length && <SignalSplit over={props.filter(prop => prop.side === 'OVER').length} under={props.filter(prop => prop.side === 'UNDER').length} />}
    {!isMarketBoard && <View style={styles.viewTabs}>{([{ key: 'all', label: 'ALL LINES' }, { key: 'top', label: 'TOP EDGE' }, { key: 'generator', label: 'GENERATED' }] as { key: ViewMode; label: string }[]).map(item => <Pressable key={item.key} onPress={() => setView(item.key)} style={[styles.viewTab, view === item.key && styles.activeView]}><Text style={[styles.viewText, view === item.key && styles.activeViewText]}>{item.label}</Text></Pressable>)}</View>}
    {(view !== 'generator' || isMarketBoard) && <><View style={styles.search}><MaterialIcons name="search" size={19} color={colors.muted}/><TextInput value={search} onChangeText={setSearch} placeholder="Search player, game, or stat" placeholderTextColor={colors.muted} style={styles.searchInput}/></View>{!isMarketBoard && <><View style={styles.filterLabelRow}><Text style={styles.filterLabel}>MINIMUM MODEL EDGE</Text><Text style={styles.filterValue}>{minimumEdge ? `${minimumEdge}%+` : 'All lines'}</Text></View><View style={styles.filterRow}>{[0, 3, 5, 8].map(value => <Pressable key={value} onPress={() => setMinimumEdge(value)} style={[styles.filter, minimumEdge === value && styles.activeFilter]}><Text style={[styles.filterText, minimumEdge === value && styles.activeFilterText]}>{value ? `${value}%+` : 'ALL'}</Text></Pressable>)}</View></>}<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statRow}><Pressable onPress={() => setStat('ALL')} style={[styles.filter, stat === 'ALL' && styles.activeFilter]}><Text style={[styles.filterText, stat === 'ALL' && styles.activeFilterText]}>ALL STATS</Text></Pressable>{statTypes.map(item => <Pressable key={item} onPress={() => setStat(item)} style={[styles.filter, stat === item && styles.activeFilter]}><Text style={[styles.filterText, stat === item && styles.activeFilterText]}>{title(item).toUpperCase()}</Text></Pressable>)}</ScrollView></>}
    {view === 'generator' && sport === 'mlb' && <View style={styles.notice}><MaterialIcons name="info-outline" size={19} color="#9BBEFF"/><Text style={styles.noticeText}>MLB shows live line research. Custom generation is available for NBA and NFL.</Text></View>}
    {loading ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader}/> : error ? <Failure error={error} retry={() => load()}/> : !visible.length ? <Empty generated={view === 'generator'} /> : <View style={styles.list}>{visible.map(prop => <PropCard key={prop.id} prop={prop}/>)}</View>}
  </Screen>;
}

// The provider groups one side together in its response. Interleaving the
// already-ranked live entries prevents the top of the board from misleadingly
// appearing to contain just one choice type; no direction is changed here.
function balancedBySide(props: ResearchProp[]) {
  const sorted = [...props].sort((left, right) => Math.abs(right.modelEdge) - Math.abs(left.modelEdge) || right.confidence - left.confidence);
  const overs = sorted.filter(prop => prop.side === 'OVER');
  const unders = sorted.filter(prop => prop.side === 'UNDER');
  const result: ResearchProp[] = [];
  let overIndex = 0; let underIndex = 0;
  let useOver = Math.abs(overs[0]?.modelEdge ?? 0) >= Math.abs(unders[0]?.modelEdge ?? 0);
  while (overIndex < overs.length || underIndex < unders.length) {
    if ((useOver && overIndex < overs.length) || underIndex >= unders.length) result.push(overs[overIndex++]);
    else result.push(unders[underIndex++]);
    useOver = !useOver;
  }
  return result;
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function PropCard({ prop }: { prop: ResearchProp }) {
  const over = prop.side === 'OVER';
  const consensus = Boolean(prop.marketConsensus);
  const fairOver = prop.fairProbabilityOver ?? 50;
  const overOdds = prop.overOdds === undefined ? '—' : `${prop.overOdds > 0 ? '+' : ''}${prop.overOdds}`;
  const underOdds = prop.underOdds === undefined ? '—' : `${prop.underOdds > 0 ? '+' : ''}${prop.underOdds}`;
  const consensusNote = `${prop.bookCount ?? 0} books sampled${(prop.bookCount ?? 0) < 3 ? ' · limited consensus' : ''}${prop.referenceBookmaker ? ` · reference price: ${prop.referenceBookmaker}` : ''}.`;
  return <View style={[styles.card, { borderLeftColor: consensus ? '#6C8CFF' : over ? '#52D5A1' : '#FF8493' }]}><View style={styles.cardTop}><View style={styles.playerCopy}><Text style={styles.player}>{prop.player}</Text><Text style={styles.team}>{prop.team}{prop.game ? ` · ${prop.game}` : ''}</Text></View><View style={[styles.confidence, { backgroundColor: consensus ? '#173967' : over ? '#173E35' : '#4B2830' }]}><Text style={[styles.confidenceValue, { color: consensus ? '#9BC8FF' : over ? '#65E4B8' : '#FF9DA8' }]}>{consensus ? `${display(fairOver)}%` : `${prop.confidence}%`}</Text><Text style={styles.confidenceLabel}>{consensus ? 'NO-VIG OVER' : 'MODEL'}</Text></View></View><Text style={styles.market}>{title(prop.market)} · <Text style={[styles.side, consensus && styles.consensusLine, !over && !consensus && styles.under]}>{consensus ? `LINE ${display(prop.line)}` : `${prop.side} ${display(prop.line)}`}</Text></Text><View style={styles.numbers}>{consensus ? <><Metric label="SEASON PROJ." value={prop.projection === undefined ? '—' : display(prop.projection)} icon="insights"/><Metric label="NO-VIG OVER" value={`${display(fairOver)}%`} icon="timeline" accent="#9BC8FF"/><Metric label="CONSENSUS LINE" value={display(prop.line)} icon="timeline"/></> : <><Metric label="MODEL PROJ." value={display(prop.modelProjection)} icon="insights"/><Metric label="LINE EDGE" value={`${prop.modelEdge >= 0 ? '+' : ''}${display(prop.modelEdge, '%')}`} icon="trending-up" accent={over ? '#65E4B8' : '#FF9BA7'}/><Metric label="LIVE LINE" value={display(prop.line)} icon="timeline"/></>}</View>{!consensus || prop.projection !== undefined ? <ProjectionBars line={prop.line} projection={prop.modelProjection}/>: null}{consensus ? <><Text style={styles.odds}>Consensus prices · Over {overOdds} · Under {underOdds}</Text><Text style={styles.note}>{consensusNote} This is market context, not a model edge or recommendation.</Text></> : <><>{prop.odds !== undefined && <Text style={styles.odds}>Selected-side odds {prop.odds > 0 ? '+' : ''}{prop.odds}</Text>}</><Text style={styles.note}>Projection is independently calibrated against the current line, market type, and selected-side price.</Text></>}</View>;
}
function Metric({ label, value, icon, accent }: { label: string; value: string; icon: 'insights' | 'trending-up' | 'timeline'; accent?: string }) { return <View style={styles.metric}><MaterialIcons name={icon} size={16} color={accent ?? colors.primary}/><Text style={[styles.metricValue, accent ? { color: accent } : undefined]}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={28} color={colors.danger}/><Text style={styles.stateText}>{error}</Text><Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty({ generated }: { generated: boolean }) { return <View style={styles.state}><MaterialIcons name={generated ? 'auto-awesome' : 'filter-list'} size={28} color={colors.muted}/><Text style={styles.stateText}>{generated ? 'Generate NBA or NFL research to see a custom set here.' : 'No prop lines match these filters right now.'}</Text></View>; }

const styles = StyleSheet.create({
  hero: { backgroundColor: '#56331B', borderRadius: 18, padding: 17, gap: 5 }, eyebrow: { color: '#FFD2A1', fontSize: 10, fontWeight: '800', letterSpacing: .9 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#F3D7BD', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', marginTop: 9, backgroundColor: '#3D2415', borderRadius: 12 }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 17, fontWeight: '800' }, summaryLabel: { color: '#FFD2A1', fontSize: 8, fontWeight: '800', marginTop: 2 }, sportTabs: { flexDirection: 'row', gap: 8 }, sportTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeSport: { backgroundColor: '#D97A2B', borderColor: '#D97A2B' }, sportText: { color: colors.muted, fontWeight: '800', fontSize: 12 }, activeSportText: { color: '#fff' }, toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 }, live: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, borderColor: colors.border, borderWidth: 1, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.surface }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, liveText: { flex: 1, color: colors.text, fontSize: 11, fontWeight: '700' }, generate: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#D97A2B' }, generateText: { color: '#fff', fontSize: 12, fontWeight: '800' }, viewTabs: { flexDirection: 'row', borderColor: colors.border, borderWidth: 1, borderRadius: 11, overflow: 'hidden' }, viewTab: { flex: 1, alignItems: 'center', paddingVertical: 9 }, activeView: { backgroundColor: '#4D3525' }, viewText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeViewText: { color: '#FFD5AF' }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }, searchInput: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 11 }, filterLabelRow: { flexDirection: 'row', justifyContent: 'space-between' }, filterLabel: { color: colors.muted, fontSize: 10, letterSpacing: .7, fontWeight: '800' }, filterValue: { color: '#FFD5AF', fontSize: 10, fontWeight: '800' }, filterRow: { flexDirection: 'row', gap: 6 }, statRow: { gap: 6 }, filter: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 }, activeFilter: { backgroundColor: '#4D3525', borderColor: '#D97A2B' }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#FFD5AF' }, notice: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#152942', borderColor: colors.border, borderWidth: 1 }, noticeText: { flex: 1, color: '#BFD6FF', fontSize: 12, lineHeight: 16 }, loader: { marginTop: 50 }, list: { gap: 12 }, card: { gap: 11, borderWidth: 1, borderLeftWidth: 4, borderColor: colors.border, borderRadius: 16, padding: 14, backgroundColor: colors.surface }, cardTop: { flexDirection: 'row', gap: 10 }, playerCopy: { flex: 1 }, player: { color: colors.text, fontSize: 17, fontWeight: '800' }, team: { color: colors.muted, fontSize: 12, marginTop: 2 }, confidence: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5, alignItems: 'center' }, confidenceValue: { fontSize: 16, fontWeight: '800' }, confidenceLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, market: { color: colors.muted, fontSize: 14, fontWeight: '700' }, side: { color: '#65E4B8', fontWeight: '800' }, consensusLine: { color: '#9BC8FF', fontWeight: '800' }, under: { color: '#FF9DA8' }, numbers: { flexDirection: 'row', backgroundColor: '#101B30', borderRadius: 11, paddingVertical: 10 }, metric: { flex: 1, alignItems: 'center', gap: 2 }, metricValue: { color: colors.text, fontSize: 14, fontWeight: '800' }, metricLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, odds: { color: '#B8C6DB', fontSize: 11, fontWeight: '700' }, note: { color: colors.muted, fontSize: 11, lineHeight: 16 }, state: { alignItems: 'center', gap: 10, padding: 26, borderRadius: 16, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 15, paddingVertical: 9 }, retryText: { color: '#fff', fontWeight: '800' },
});
