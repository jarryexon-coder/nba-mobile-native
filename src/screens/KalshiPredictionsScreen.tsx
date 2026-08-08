import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { authenticatedFetch, PYTHON_API_BASE } from '../services/apiConfig';
import { colors } from '../theme';

const lenses = ['events', 'sports'] as const;
const sports = ['nba', 'nfl', 'mlb'] as const;
type Lens = (typeof lenses)[number];
type Sport = (typeof sports)[number];
type Sort = 'edge' | 'confidence' | 'liquidity';
type Market = { id: string; question: string; category: string; yes: number; no: number; confidence: number; volume: string; analysis: string; expires: string; source: string; sport?: string; player?: string; team?: string };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const number = (value: unknown, fallback = 0) => { const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? '')); return Number.isFinite(parsed) ? parsed : fallback; };
const percent = (value: number) => `${Math.round(value)}%`;
const cents = (value: number) => `${Math.round(value * 100)}¢`;
const title = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());

function rows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object');
  if (payload && typeof payload === 'object') {
    const root = payload as Record<string, unknown>;
    for (const key of ['predictions', 'markets', 'data', 'items']) if (Array.isArray(root[key])) return root[key].filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object');
  }
  return [];
}

function toMarket(row: Record<string, unknown>, index: number): Market {
  const yes = clamp(number(row.yesPrice ?? row.yes_price ?? row.yes_bid ?? row.probability, .5), .01, .99);
  const noCandidate = number(row.noPrice ?? row.no_price ?? row.no_bid, 1 - yes);
  return {
    id: String(row.id ?? row.market_id ?? `market-${index}`),
    question: String(row.question ?? row.title ?? row.name ?? 'Prediction market'),
    category: String(row.category ?? row.market_type ?? 'General'),
    yes,
    no: clamp(noCandidate, .01, .99),
    confidence: Math.round(clamp(number(row.confidence ?? row.confidence_score, 62), 50, 92)),
    volume: String(row.volume ?? row.liquidity ?? 'Live market'),
    analysis: String(row.analysis ?? row.description ?? 'Live market pricing, model context, and settlement timing are available for this contract.'),
    expires: String(row.expires ?? row.expiration ?? row.close_time ?? row.game_date ?? 'Settlement date unavailable'),
    source: String(row.platform ?? row.source ?? 'Railway prediction feed'),
    sport: typeof row.sport === 'string' ? row.sport.toUpperCase() : undefined,
    player: typeof row.player === 'string' ? row.player : typeof row.player_name === 'string' ? row.player_name : undefined,
    team: typeof row.team === 'string' ? row.team : undefined,
  };
}

async function getMarkets(lens: Lens, sport: Sport): Promise<Market[]> {
  // The Railway endpoint returns event markets for a neutral scope and player/team
  // wager markets for the chosen sport.
  const scope = lens === 'events' ? 'markets' : sport;
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/predictions?sport=${scope}&_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || (payload as { success?: boolean }).success === false) throw new Error((payload as { error?: string }).error || `Prediction markets are unavailable (${response.status}).`);
  return rows(payload).map(toMarket);
}

function model(market: Market) {
  const implied = market.yes * 100;
  const direction = market.confidence >= 67 ? 1 : -1;
  const adjustment = direction * clamp((market.confidence - 58) * .32, 1, 10);
  const probability = clamp(implied + adjustment, 3, 97);
  const side = probability >= implied ? 'YES' : 'NO';
  const edge = Math.abs(probability - implied);
  const spread = Math.abs((market.yes + market.no) - 1) * 100;
  return { implied, probability, side, edge, spread };
}

export function KalshiPredictionsScreen() {
  const [lens, setLens] = useState<Lens>('events');
  const [sport, setSport] = useState<Sport>('nba');
  const [markets, setMarkets] = useState<Market[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sort, setSort] = useState<Sort>('edge');
  const [expanded, setExpanded] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError(undefined);
    try { setMarkets(await getMarkets(lens, sport)); setExpanded(undefined); setCategory('ALL'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load prediction markets.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [lens, sport]);
  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => Array.from(new Set(markets.map(market => market.category))).filter(Boolean), [markets]);
  const visible = useMemo(() => markets.filter(market => {
    const matchesCategory = category === 'ALL' || market.category === category;
    const haystack = `${market.question} ${market.category} ${market.player ?? ''} ${market.team ?? ''}`.toLowerCase();
    return matchesCategory && haystack.includes(query.trim().toLowerCase());
  }).sort((left, right) => {
    const a = model(left); const b = model(right);
    if (sort === 'confidence') return right.confidence - left.confidence;
    if (sort === 'liquidity') return right.volume.localeCompare(left.volume);
    return b.edge - a.edge;
  }), [category, markets, query, sort]);
  const strong = visible.filter(market => model(market).edge >= 4).length;
  const averageEdge = visible.length ? visible.reduce((sum, market) => sum + model(market).edge, 0) / visible.length : 0;

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#8E76FF" />}>
    <View style={styles.hero}><View style={styles.heroTop}><MaterialIcons name="account-balance" size={23} color="#D8D1FF"/><Text style={styles.eyebrow}>EVENT FORECASTS · WAGER RESEARCH</Text></View><Text style={styles.heading}>Kalshi predictions</Text><Text style={styles.description}>Project any event topic beyond sports with a forecast probability, fair YES/NO lean, live pricing, liquidity context, and settlement details.</Text><View style={styles.summary}><Summary value={String(visible.length)} label="MARKETS"/><Summary value={percent(averageEdge)} label="AVG FORECAST EDGE"/><Summary value={String(strong)} label="STRONG SIGNALS"/></View></View>
    <View style={styles.lensTabs}>{lenses.map(option => <Pressable key={option} onPress={() => setLens(option)} style={[styles.lensTab, lens === option ? styles.activeLens : undefined]}><MaterialIcons name={option === 'events' ? 'public' : 'sports-score'} size={17} color={lens === option ? '#EEEAFE' : colors.muted}/><Text style={[styles.lensText, lens === option ? styles.activeLensText : undefined]}>{option === 'events' ? 'EVENT TOPICS' : 'SPORTS WAGERS'}</Text></Pressable>)}</View>
    {lens === 'sports' ? <View style={styles.sportTabs}>{sports.map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option ? styles.activeSport : undefined]}><Text style={[styles.sportText, sport === option ? styles.activeSportText : undefined]}>{option.toUpperCase()}</Text></Pressable>)}</View> : null}
    <View style={styles.status}><View style={styles.dot}/><Text style={styles.statusText}>{lens === 'events' ? 'Non-sports event contracts · Railway market feed' : `${sport.toUpperCase()} player and team wager markets`}</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" size={20} color="#A997FF"/></Pressable></View>
    <View style={styles.search}><MaterialIcons name="search" size={19} color={colors.muted}/><TextInput value={query} onChangeText={setQuery} placeholder="Search topics, contracts, players" placeholderTextColor={colors.muted} style={styles.searchInput}/></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}><Filter label="ALL" active={category === 'ALL'} onPress={() => setCategory('ALL')}/>{categories.map(item => <Filter key={item} label={title(item).toUpperCase()} active={category === item} onPress={() => setCategory(item)}/>)}</ScrollView>
    <View style={styles.sortRow}>{(['edge', 'confidence', 'liquidity'] as Sort[]).map(option => <Pressable key={option} onPress={() => setSort(option)} style={[styles.sort, sort === option ? styles.activeSort : undefined]}><Text style={[styles.sortText, sort === option ? styles.activeSortText : undefined]}>BY {option.toUpperCase()}</Text></Pressable>)}</View>
    {loading ? <ActivityIndicator size="large" color="#8E76FF" style={styles.loader}/> : error ? <Failure error={error} retry={() => load()}/> : visible.length === 0 ? <Empty/> : <View style={styles.list}>{visible.map(market => <MarketCard key={market.id} market={market} expanded={expanded === market.id} onToggle={() => setExpanded(current => current === market.id ? undefined : market.id)}/>)}</View>}
  </Screen>;
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function Filter({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.filter, active ? styles.activeFilter : undefined]}><Text style={[styles.filterText, active ? styles.activeFilterText : undefined]}>{label}</Text></Pressable>; }
function MarketCard({ market, expanded, onToggle }: { market: Market; expanded: boolean; onToggle: () => void }) { const data = model(market); const yes = data.side === 'YES'; const isSportsWager = market.category.toLowerCase() === 'sports' || Boolean(market.sport); return <View style={[styles.card, { borderLeftColor: yes ? '#6DE2B4' : '#FF9EAD' }]}><View style={styles.cardTop}><View style={styles.copy}><Text style={styles.category}>{market.category.toUpperCase()}</Text><Text style={styles.question}>{market.question}</Text>{market.player ? <Text style={styles.player}>{market.player}{market.team ? ` · ${market.team}` : ''}</Text> : null}</View><View style={[styles.signal, { backgroundColor: yes ? '#173E35' : '#4A2733' }]}><Text style={[styles.signalValue, { color: yes ? '#6DE2B4' : '#FF9EAD' }]}>{data.side}</Text><Text style={styles.signalLabel}>{isSportsWager ? 'MODEL' : 'FORECAST'}</Text></View></View><View style={styles.prices}><Price label="YES" value={cents(market.yes)} active={yes}/><Price label="NO" value={cents(market.no)} active={!yes}/><Price label={isSportsWager ? 'MODEL' : 'FORECAST'} value={percent(data.probability)} active={false}/></View><View style={styles.metrics}><Metric label={isSportsWager ? 'MODEL EDGE' : 'FORECAST EDGE'} value={`+${data.edge.toFixed(1)}%`} icon="insights"/><Metric label="CONFIDENCE" value={percent(market.confidence)} icon="verified"/><Metric label="LIQUIDITY" value={market.volume} icon="water-drop"/></View>{expanded ? <View style={styles.detail}><Text style={styles.detailTitle}>{isSportsWager ? 'WAGER RESEARCH' : 'TOPIC FORECAST'}</Text><Text style={styles.detailText}>{market.analysis}</Text><Text style={styles.detailText}>Market implied YES: {percent(data.implied)} · {isSportsWager ? 'Model' : 'Forecast'} YES: {percent(data.probability)} · Pricing spread: {data.spread.toFixed(1)}%</Text><Text style={styles.detailText}>Settlement / expiry: {market.expires} · Source: {market.source}</Text></View> : null}<Pressable onPress={onToggle} style={styles.details}><Text style={styles.detailsText}>{expanded ? 'Hide market research' : isSportsWager ? 'View wager research' : 'View topic forecast'}</Text><MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={18} color="#C2B8FF"/></Pressable></View>; }
function Price({ label, value, active }: { label: string; value: string; active: boolean }) { return <View style={[styles.price, active ? styles.activePrice : undefined]}><Text style={[styles.priceLabel, active ? styles.activePriceText : undefined]}>{label}</Text><Text style={styles.priceValue}>{value}</Text></View>; }
function Metric({ label, value, icon }: { label: string; value: string; icon: 'insights' | 'verified' | 'water-drop' }) { return <View style={styles.metric}><MaterialIcons name={icon} size={15} color="#A997FF"/><Text style={styles.metricValue} numberOfLines={1}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={28} color={colors.danger}/><Text style={styles.stateText}>{error}</Text><Pressable onPress={retry} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty() { return <View style={styles.state}><MaterialIcons name="query-stats" size={28} color={colors.muted}/><Text style={styles.stateText}>No prediction markets match these filters right now.</Text></View>; }

const styles = StyleSheet.create({
  hero: { gap: 5, padding: 17, borderRadius: 18, backgroundColor: '#34295F' }, heroTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, eyebrow: { color: '#D8D1FF', fontSize: 10, fontWeight: '800', letterSpacing: .8 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#DCD7F4', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', marginTop: 9, borderRadius: 12, backgroundColor: '#251D46' }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 16, fontWeight: '800' }, summaryLabel: { color: '#C8C0EE', marginTop: 2, fontSize: 8, fontWeight: '800' }, lensTabs: { flexDirection: 'row', gap: 8 }, lensTab: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: colors.surface }, activeLens: { borderColor: '#8E76FF', backgroundColor: '#40346E' }, lensText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeLensText: { color: '#EEEAFE' }, sportTabs: { flexDirection: 'row', gap: 7 }, sportTab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface }, activeSport: { borderColor: '#8E76FF', backgroundColor: '#40346E' }, sportText: { color: colors.muted, fontSize: 11, fontWeight: '800' }, activeSportText: { color: '#EEEAFE' }, status: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#73D7A9' }, statusText: { color: colors.text, maxWidth: 248, fontSize: 11, fontWeight: '700' }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }, searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14 }, filters: { gap: 7 }, filter: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: colors.surface }, activeFilter: { borderColor: '#8E76FF', backgroundColor: '#40346E' }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#EEEAFE' }, sortRow: { flexDirection: 'row', gap: 7 }, sort: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeSort: { borderColor: '#8E76FF', backgroundColor: '#302653' }, sortText: { color: colors.muted, fontSize: 9, fontWeight: '800' }, activeSortText: { color: '#EEEAFE' }, loader: { marginTop: 50 }, list: { gap: 12 }, card: { gap: 11, padding: 14, borderWidth: 1, borderLeftWidth: 4, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, cardTop: { flexDirection: 'row', gap: 10 }, copy: { flex: 1 }, category: { color: '#BDB1FF', fontSize: 9, letterSpacing: .6, fontWeight: '800' }, question: { color: colors.text, marginTop: 3, fontSize: 16, lineHeight: 22, fontWeight: '800' }, player: { color: colors.muted, marginTop: 4, fontSize: 11, fontWeight: '700' }, signal: { alignItems: 'center', alignSelf: 'flex-start', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 6 }, signalValue: { fontSize: 16, fontWeight: '900' }, signalLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, prices: { flexDirection: 'row', gap: 7 }, price: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9, backgroundColor: '#111A31' }, activePrice: { backgroundColor: '#283F45', borderWidth: 1, borderColor: '#61D5AA' }, priceLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, activePriceText: { color: '#7CE1BB' }, priceValue: { color: colors.text, marginTop: 2, fontSize: 14, fontWeight: '800' }, metrics: { flexDirection: 'row', paddingVertical: 9, borderRadius: 10, backgroundColor: '#111A31' }, metric: { flex: 1, alignItems: 'center', gap: 2 }, metricValue: { color: colors.text, maxWidth: 88, fontSize: 12, fontWeight: '800' }, metricLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, detail: { gap: 5, padding: 11, borderRadius: 10, backgroundColor: '#111A31' }, detailTitle: { color: '#C2B8FF', fontSize: 9, letterSpacing: .7, fontWeight: '800' }, detailText: { color: colors.muted, fontSize: 11, lineHeight: 16 }, details: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center' }, detailsText: { color: '#C2B8FF', fontSize: 12, fontWeight: '800' }, state: { alignItems: 'center', gap: 10, padding: 26, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 10, backgroundColor: '#5D4CA0' }, retryText: { color: '#fff', fontWeight: '800' },
});
