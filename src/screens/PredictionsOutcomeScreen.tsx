import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { ProjectionBars, SignalSplit } from '../components/DataVisuals';
import { getPlayerProps, PlayerProp } from '../services/playerData';
import { Calibration, getPredictionCalibration, recordPredictionLedger } from '../services/predictionLedger';
import { colors } from '../theme';

const sports = ['nba', 'nfl', 'mlb'] as const;
type Sport = (typeof sports)[number];
type Filter = 'all' | 'pending' | 'tracked';
type Prediction = { id: string; player: string; team: string; sport: string; sportKey: Sport; stat: string; line: number; projection?: number; confidence: number; edge?: number; type: 'Over' | 'Under'; analysis: string; source: string; game?: string; odds?: number; position?: string; marketConsensus?: boolean; fairProbabilityOver?: number; bookCount?: number; overOdds?: number; underOdds?: number; referenceBookmaker?: string; capturedAt?: string };

const number = (value?: number, suffix = '') => value === undefined || !Number.isFinite(value)
  ? '—' : `${Math.abs(value % 1) < .001 ? value.toFixed(0) : value.toFixed(1)}${suffix}`;
const capturedTime = (value?: string) => {
  const date = value ? new Date(value) : undefined;
  return !date || Number.isNaN(date.getTime()) ? 'Saved multi-book pregame consensus' : `Captured ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
};
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));
const impliedProbability = (odds?: number) => odds === undefined ? .5 : odds > 0 ? 100 / (odds + 100) : Math.abs(odds) / (Math.abs(odds) + 100);
const marketScale = (sport: Sport, value: string) => {
  const market = value.toLowerCase();
  if (sport === 'mlb') return market.includes('home run') ? .18 : market.includes('strikeout') ? 1.2 : market.includes('total base') ? .7 : .45;
  if (sport === 'nfl') return market.includes('yard') ? 18 : market.includes('reception') ? 1.4 : 1.5;
  return market.includes('point') ? 4.5 : market.includes('rebound') ? 2.2 : market.includes('assist') ? 1.8 : 1.5;
};
const normalizedMarket = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const asPrediction = (prop: PlayerProp, sport: Sport): Prediction => {
  if (prop.marketConsensus) {
    const fairOver = prop.fairProbabilityOver ?? 50;
    return {
      id: prop.id, player: prop.player, team: prop.team || 'Pregame market', sport: sport.toUpperCase(), sportKey: sport,
      stat: prop.market, line: prop.line, projection: prop.projection, confidence: Math.round(fairOver),
      type: fairOver >= 50 ? 'Over' : 'Under', game: prop.game, marketConsensus: true,
      fairProbabilityOver: fairOver, bookCount: prop.bookCount, overOdds: prop.overOdds, underOdds: prop.underOdds,
      referenceBookmaker: prop.referenceBookmaker, capturedAt: prop.consensusTakenAt,
      analysis: `${prop.bookCount ?? 0} sportsbooks were included in the saved no-vig consensus. The provider projection is shown only as context; this card does not rank or recommend a side.`,
      source: 'Saved multi-book pregame market consensus',
    };
  }
  const providerProjection = prop.projection!;
  const projection = prop.line + (providerProjection - prop.line) * .86;
  const rawEdge = prop.edge ?? ((providerProjection - prop.line) / prop.line) * 100;
  const projectionSignal = 11 * Math.tanh(((projection - prop.line) / marketScale(sport, prop.market)) * .32);
  const providerSignal = 7 * Math.tanh(rawEdge / 28);
  const edge = clamp(projectionSignal * .72 + providerSignal * .28, -16, 16);
  const type: 'Over' | 'Under' = edge >= 0 ? 'Over' : 'Under';
  const selectedOdds = type === 'Over' ? prop.overOdds ?? prop.odds : prop.underOdds ?? prop.odds;
  const priceSignal = clamp((impliedProbability(selectedOdds) - .5) * 12, -3, 4);
  const confidence = Math.round(clamp(51 + Math.abs(edge) * 1.45 + priceSignal, 52, 90));
  return {
    id: prop.id, player: prop.player, team: prop.team || prop.game || '—', sport: sport.toUpperCase(), sportKey: sport, stat: prop.market,
    line: prop.line, projection, confidence, edge, type,
    game: prop.game, odds: selectedOdds,
    analysis: `Calibrated projection ${projection.toFixed(1)} compared with the posted ${prop.line.toFixed(1)} line and selected-side price.`,
    source: sport === 'mlb' ? 'The Odds API line + BallDontLie projection' : 'The Odds API line + Tank01 projection',
  };
};

export function PredictionsOutcomeScreen() {
  const [sport, setSport] = useState<Sport>('nba');
  const [picks, setPicks] = useState<Prediction[]>([]);
  const [date, setDate] = useState<string>();
  const [source, setSource] = useState('Live line comparison');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [tracked, setTracked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const [calibration, setCalibration] = useState<Calibration>();

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(undefined);
    try {
      const rows = await getPlayerProps(sport, refresh);
      const unique = new Map<string, Prediction>();
      rows.filter(prop => prop.projection !== undefined || prop.marketConsensus).map(prop => asPrediction(prop, sport)).forEach(pick => {
        const key = `${pick.player.toLowerCase()}|${pick.stat.toLowerCase()}|${pick.team.toLowerCase()}`;
        const existing = unique.get(key);
        if (!existing || Math.abs(pick.edge ?? 0) > Math.abs(existing.edge ?? 0)) unique.set(key, pick);
      });
      const rawPredictions = [...unique.values()];
      const marketBoard = sport === 'mlb' && rawPredictions.some(pick => pick.marketConsensus);
      const latestCalibration = marketBoard ? undefined : await getPredictionCalibration(sport).catch(() => undefined);
      const predictions = rawPredictions.map(pick => {
        const market = Object.entries(latestCalibration?.markets ?? {}).find(([name]) => normalizedMarket(name) === normalizedMarket(pick.stat))?.[1];
        return market?.calibrated && market.shrunk_hit_rate !== null
          ? { ...pick, confidence: Math.round(clamp(market.shrunk_hit_rate, 50, 92)) }
          : pick;
      });
      setPicks(predictions);
      if (!marketBoard) void recordPredictionLedger(predictions.map(pick => ({
        id: pick.id, sport: pick.sportKey, player: pick.player, team: pick.team, market: pick.stat,
        game: pick.game, line: pick.line, projection: pick.projection ?? pick.line, confidence: pick.confidence,
        edge: pick.edge ?? 0, side: pick.type, odds: pick.odds, source: pick.source,
      }))).catch(() => undefined);
      setCalibration(latestCalibration);
      setDate(new Date().toISOString().slice(0, 10));
      setSource(marketBoard ? 'Saved multi-book pregame consensus' : sport === 'mlb' ? 'The Odds API lines + BallDontLie projections' : 'The Odds API lines + Tank01 projections');
      setExpanded(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load prediction outcomes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sport]);

  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => picks.filter(pick => {
    const matchesSearch = `${pick.player} ${pick.team} ${pick.stat}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (filter !== 'tracked' || tracked.includes(pick.id));
  }).sort((left, right) => right.confidence - left.confidence || (right.edge ?? 0) - (left.edge ?? 0)), [filter, picks, search, tracked]);
  const averageConfidence = picks.length ? Math.round(picks.reduce((sum, pick) => sum + pick.confidence, 0) / picks.length) : 0;
  const positiveEdges = picks.filter(pick => (pick.edge ?? 0) > 0).length;
  const marketBoard = picks.some(pick => pick.marketConsensus);
  const averageBooks = picks.length ? (picks.reduce((sum, pick) => sum + (pick.bookCount ?? 0), 0) / picks.length).toFixed(1) : '—';
  const consensusTakenAt = picks.find(pick => pick.marketConsensus)?.capturedAt;
  const displayDate = date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Today';
  const calibrationText = calibration?.overall.calibrated
    ? `${calibration.overall.hit_rate}% observed across ${calibration.overall.settled_count} settled ${sport.toUpperCase()} predictions`
    : `Tracking results · ${calibration?.overall.settled_count ?? 0}/${calibration?.minimum_sample ?? 30} settled predictions needed before confidence is calibrated`;
  const toggleTracked = (id: string) => setTracked(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}>
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>{marketBoard ? 'MLB PREGAME MARKET CONSENSUS' : `PREDICTION OUTCOMES · ${displayDate.toUpperCase()}`}</Text>
      <Text style={styles.heading}>{marketBoard ? 'Market consensus' : 'Model predictions'}</Text>
      <Text style={styles.description}>{marketBoard ? 'Saved multi-book lines and fair probabilities. Provider projections are context only; no model edge or recommendation is being shown.' : `Live projection signals and market lines. ${calibrationText}`}</Text>
      <View style={styles.summary}>
        <Summary value={String(picks.length)} label="ACTIVE" />
        <Summary value={`${averageConfidence}%`} label={marketBoard ? 'AVG NO-VIG OVER' : 'AVG CONF.'} />
        <Summary value={marketBoard ? averageBooks : String(positiveEdges)} label={marketBoard ? 'AVG BOOKS' : 'OVER LEANS'} />
      </View>
    </View>

    <View style={styles.tabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.tab, sport === option && styles.activeTab]}><Text style={[styles.tabText, sport === option && styles.activeTabText]}>{option.toUpperCase()}</Text></Pressable>)}</View>
    <View style={styles.freshness}><View style={styles.dot} /><Text style={styles.freshnessText}>{marketBoard ? capturedTime(consensusTakenAt) : `${source} · ${calibration?.overall.calibrated ? 'MEASURED' : 'TRACKING'}`}</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" color={colors.primary} size={20} /></Pressable></View>
    {!marketBoard && !!picks.length && <SignalSplit over={positiveEdges} under={picks.length - positiveEdges} />}
    <View style={styles.search}><MaterialIcons name="search" size={19} color={colors.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Search player, team, or market" placeholderTextColor={colors.muted} style={styles.searchInput} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{(['all', 'pending', 'tracked'] as Filter[]).map(option => <Pressable key={option} onPress={() => setFilter(option)} style={[styles.filter, filter === option && styles.activeFilter]}><Text style={[styles.filterText, filter === option && styles.activeFilterText]}>{option === 'all' ? 'ALL PREDICTIONS' : option.toUpperCase()}</Text></Pressable>)}</ScrollView>

    {loading ? <ActivityIndicator color={colors.primary} size="large" style={styles.loader} /> : error ? <Failure error={error} retry={() => load()} /> : !shown.length ? <Empty tracked={filter === 'tracked'} /> : <View style={styles.list}>{shown.map(pick => <PredictionCard key={pick.id} pick={pick} calibrated={Boolean(Object.entries(calibration?.markets ?? {}).find(([name, value]) => normalizedMarket(name) === normalizedMarket(pick.stat))?.[1].calibrated)} tracked={tracked.includes(pick.id)} expanded={expanded === pick.id} onToggleTrack={() => toggleTracked(pick.id)} onToggleDetail={() => setExpanded(current => current === pick.id ? undefined : pick.id)} />)}</View>}
  </Screen>;
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }

function PredictionCard({ pick, calibrated, tracked, expanded, onToggleTrack, onToggleDetail }: { pick: Prediction; calibrated: boolean; tracked: boolean; expanded: boolean; onToggleTrack: () => void; onToggleDetail: () => void }) {
  const consensus = Boolean(pick.marketConsensus);
  const positive = consensus ? pick.type === 'Over' : (pick.edge ?? 0) >= 0;
  const selection = pick.type ?? (positive ? 'Over' : 'Under');
  const overOdds = pick.overOdds === undefined ? '—' : `${pick.overOdds > 0 ? '+' : ''}${pick.overOdds}`;
  const underOdds = pick.underOdds === undefined ? '—' : `${pick.underOdds > 0 ? '+' : ''}${pick.underOdds}`;
  return <View style={[styles.card, { borderLeftColor: consensus ? '#6C8CFF' : positive ? '#52D5A1' : '#FF8190' }]}>
    <View style={styles.cardTop}><View style={styles.playerCopy}><Text style={styles.player}>{pick.player}{pick.position ? ` · ${pick.position}` : ''}</Text><Text style={styles.team}>{pick.game ?? pick.team} · {pick.sport}</Text></View><View style={[styles.confidence, { backgroundColor: consensus ? '#173967' : pick.confidence >= 80 ? '#173E35' : '#173967' }]}><Text style={[styles.confidenceValue, { color: consensus ? '#9BC8FF' : pick.confidence >= 80 ? '#65E4B8' : '#9BC8FF' }]}>{pick.confidence}%</Text><Text style={styles.confidenceLabel}>{consensus ? 'NO-VIG OVER' : calibrated ? 'MEASURED' : 'MODEL'}</Text></View></View>
    <Text style={styles.market}>{pick.stat} <Text style={[styles.selection, consensus && { color: '#9BC8FF' }, !positive && !consensus && styles.under]}>{consensus ? `LINE ${number(pick.line)}` : `${selection} ${number(pick.line)}`}</Text></Text>
    <View style={styles.metrics}>{consensus ? <><Metric label="SEASON PROJ." value={number(pick.projection)} icon="insights" /><Metric label="NO-VIG OVER" value={`${pick.confidence}%`} icon="timeline" accent="#9BC8FF" /><Metric label="CONSENSUS LINE" value={number(pick.line)} icon="timeline" /></> : <><Metric label="PROJECTED" value={number(pick.projection)} icon="insights" /><Metric label="MODEL EDGE" value={pick.edge === undefined ? '—' : `${positive ? '+' : ''}${number(pick.edge, '%')}`} icon="trending-up" accent={positive ? '#65E4B8' : '#FF9BA7'} /><Metric label="MARKET LINE" value={number(pick.line)} icon="timeline" /></>}</View>
    {pick.projection !== undefined && <ProjectionBars line={pick.line} projection={pick.projection} />}
    {consensus && <Text style={styles.detailSource}>CONSENSUS PRICES · OVER {overOdds} · UNDER {underOdds}{pick.bookCount ? ` · ${pick.bookCount} BOOKS` : ''}</Text>}
    <Text style={styles.analysis}>{consensus && (pick.bookCount ?? 0) < 3 ? `${pick.analysis} Limited consensus: fewer than three books were available.` : pick.analysis}</Text>
    {expanded && <View style={styles.detail}><Text style={styles.detailTitle}>{consensus ? 'MARKET DETAILS' : 'MODEL DETAILS'}</Text><Text style={styles.detailText}>{consensus ? 'This card reports a saved, multi-book no-vig probability and the actual two-sided prices captured before the game. It does not select a side or assert a model edge.' : 'This pending prediction compares the current projection with the displayed line. It is added to the results ledger and is only used for confidence calibration after a verified final stat is recorded.'}</Text><Text style={styles.detailSource}>SOURCE · {pick.source ?? 'Current data model'}</Text></View>}
    <View style={styles.footer}><Pressable onPress={onToggleDetail} style={styles.textButton}><Text style={styles.textButtonLabel}>{expanded ? 'Hide details' : 'View details'}</Text><MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={18} color={colors.primary} /></Pressable>{!consensus && <Pressable onPress={onToggleTrack} style={[styles.track, tracked && styles.tracked]}><MaterialIcons name={tracked ? 'bookmark' : 'bookmark-border'} size={16} color="#fff" /><Text style={styles.trackText}>{tracked ? 'Tracked' : 'Track'}</Text></Pressable>}</View>
  </View>;
}

function Metric({ label, value, icon, accent }: { label: string; value: string; icon: 'insights' | 'trending-up' | 'timeline'; accent?: string }) { return <View style={styles.metric}><MaterialIcons name={icon} size={16} color={accent ?? colors.primary} /><Text style={[styles.metricValue, accent ? { color: accent } : undefined]}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={27} color={colors.danger} /><Text style={styles.stateText}>{error}</Text><Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty({ tracked }: { tracked: boolean }) { return <View style={styles.state}><MaterialIcons name={tracked ? 'bookmark-border' : 'hourglass-empty'} size={27} color={colors.muted} /><Text style={styles.stateText}>{tracked ? 'No predictions are being tracked yet.' : 'No active predictions match these filters right now.'}</Text></View>; }

const styles = StyleSheet.create({
  hero: { backgroundColor: '#173A67', borderRadius: 18, padding: 17, gap: 5 }, eyebrow: { color: '#A7C8FF', fontSize: 10, fontWeight: '800', letterSpacing: .9 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#C9D9F1', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', marginTop: 9, backgroundColor: '#102B50', borderRadius: 12 }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 17, fontWeight: '800' }, summaryLabel: { color: '#9BBEFF', fontSize: 8, fontWeight: '800', marginTop: 2 }, tabs: { flexDirection: 'row', gap: 8 }, tab: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingVertical: 10, borderRadius: 11 }, activeTab: { backgroundColor: colors.primary, borderColor: colors.primary }, tabText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, activeTabText: { color: '#fff' }, freshness: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16 }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, freshnessText: { color: colors.text, fontSize: 11, fontWeight: '700', maxWidth: 255 }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12 }, searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14 }, filters: { gap: 7 }, filter: { paddingHorizontal: 11, paddingVertical: 8, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 9 }, activeFilter: { backgroundColor: '#1C3E6F', borderColor: colors.primary }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#E4EFFF' }, loader: { marginTop: 48 }, list: { gap: 12 }, card: { gap: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, padding: 14, borderRadius: 16 }, cardTop: { flexDirection: 'row', gap: 10 }, playerCopy: { flex: 1 }, player: { color: colors.text, fontSize: 17, fontWeight: '800' }, team: { color: colors.muted, fontSize: 12, marginTop: 2 }, confidence: { borderRadius: 9, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5 }, confidenceValue: { fontSize: 16, fontWeight: '800' }, confidenceLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, market: { color: colors.muted, fontWeight: '700', fontSize: 14 }, selection: { color: '#FFD266', fontWeight: '800' }, under: { color: '#FF9BA7' }, metrics: { flexDirection: 'row', backgroundColor: '#101B30', borderRadius: 11, paddingVertical: 10 }, metric: { flex: 1, gap: 2, alignItems: 'center' }, metricValue: { color: colors.text, fontSize: 14, fontWeight: '800' }, metricLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, analysis: { color: colors.muted, fontSize: 12, lineHeight: 18 }, detail: { gap: 5, padding: 11, borderRadius: 10, backgroundColor: '#101B30' }, detailTitle: { color: '#9BBEFF', fontSize: 9, fontWeight: '800', letterSpacing: .7 }, detailText: { color: colors.muted, fontSize: 11, lineHeight: 16 }, detailSource: { color: '#83A9D7', fontSize: 10, fontWeight: '700' }, footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, textButton: { flexDirection: 'row', alignItems: 'center' }, textButtonLabel: { color: colors.primary, fontSize: 12, fontWeight: '800' }, track: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9, backgroundColor: colors.primary }, tracked: { backgroundColor: '#2B8465' }, trackText: { color: '#fff', fontSize: 11, fontWeight: '800' }, state: { alignItems: 'center', gap: 10, padding: 25, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { paddingHorizontal: 15, paddingVertical: 9, backgroundColor: colors.primary, borderRadius: 10 }, retryText: { color: '#fff', fontWeight: '800' },
});
