import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { authenticatedFetch, PYTHON_API_BASE } from '../services/apiConfig';
import { colors } from '../theme';

type ViewMode = 'overview' | 'leaders' | 'strength';
type DraftPlayer = { id: string; name: string; team: string; position: string; projection: number; adp?: number; value?: number; depth?: string };
type TeamStrength = { id: string; team: string; strength: number; label: string; record?: string; winRate?: number; sampled?: number };
type Game = { id: string; away: string; home: string; status: string; kickoff?: string; awayScore?: string; homeScore?: string };

const format = (value?: number, digits = 1) => value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(digits);
const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const asRows = (payload: unknown, keys: string[]) => { if (Array.isArray(payload)) return payload; const root = asRecord(payload); for (const key of keys) if (Array.isArray(root[key])) return root[key] as unknown[]; return []; };
const numeric = (value: unknown) => { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : undefined; };

async function fetchPayload(path: string) {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}${path}${path.includes('?') ? '&' : '?'}_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || asRecord(payload).success === false) throw new Error(String(asRecord(payload).error ?? `NFL data is unavailable (${response.status}).`));
  return payload;
}

async function loadNFLData() {
  const boardPayload = await fetchPayload('/api/draft/board?sport=nfl');
  const [strengthResult, gamesResult] = await Promise.allSettled([
    fetchPayload('/api/insights/nfl/opponent-strength'),
    fetchPayload('/api/odds/games?sport=nfl'),
  ]);
  const players = asRows(boardPayload, ['data', 'players']).map((value, index): DraftPlayer => {
    const row = asRecord(value);
    return { id: String(row.playerId ?? row.id ?? index), name: String(row.name ?? 'NFL player'), team: String(row.team ?? '—'), position: String(row.position ?? '—'), projection: numeric(row.projectedPoints ?? row.projection) ?? 0, adp: numeric(row.adp), value: numeric(row.valueScore), depth: typeof row.depthPosition === 'string' ? row.depthPosition : undefined };
  }).filter(player => player.name !== 'NFL player');
  const strengthPayload = strengthResult.status === 'fulfilled' ? strengthResult.value : {};
  const strengths = asRows(strengthPayload, ['data', 'teams']).map((value, index): TeamStrength => {
    const row = asRecord(value);
    return { id: String(row.team_id ?? row.id ?? index), team: String(row.team ?? row.name ?? 'NFL team'), strength: numeric(row.opponent_strength ?? row.strength) ?? 0, label: String(row.opponent_strength_label ?? 'Average'), record: typeof row.record === 'string' ? row.record : undefined, winRate: numeric(row.win_percentage), sampled: numeric(row.games_sampled) };
  }).filter(team => team.team !== 'NFL team');
  const gamesPayload = gamesResult.status === 'fulfilled' ? gamesResult.value : {};
  const games = asRows(gamesPayload, ['games', 'data']).map((value, index): Game => {
    const row = asRecord(value);
    return { id: String(row.id ?? row.game_id ?? index), away: String(row.away_team ?? row.awayTeam ?? row.visitor_team ?? 'Away'), home: String(row.home_team ?? row.homeTeam ?? 'Home'), status: String(row.status ?? 'Scheduled'), kickoff: typeof (row.commence_time ?? row.start_time) === 'string' ? String(row.commence_time ?? row.start_time) : undefined, awayScore: row.away_score === undefined ? undefined : String(row.away_score), homeScore: row.home_score === undefined ? undefined : String(row.home_score) };
  });
  return { players, strengths: strengths.sort((left, right) => right.strength - left.strength), games };
}

export function NFLAnalyticsScreen() {
  const [view, setView] = useState<ViewMode>('overview');
  const [players, setPlayers] = useState<DraftPlayer[]>([]);
  const [strengths, setStrengths] = useState<TeamStrength[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true); setError(undefined);
    try { const data = await loadNFLData(); setPlayers(data.players); setStrengths(data.strengths); setGames(data.games); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load NFL analytics.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const positions = useMemo(() => Array.from(new Set(players.map(player => player.position))).filter(Boolean), [players]);
  const filteredPlayers = useMemo(() => players.filter(player => (position === 'ALL' || player.position === position) && `${player.name} ${player.team}`.toLowerCase().includes(search.toLowerCase())).sort((left, right) => right.projection - left.projection), [players, position, search]);
  const filteredStrengths = useMemo(() => strengths.filter(team => team.team.toLowerCase().includes(search.toLowerCase())), [search, strengths]);
  const averageProjection = players.length ? players.reduce((sum, player) => sum + player.projection, 0) / players.length : 0;

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary}/>}> 
    <View style={styles.hero}><Text style={styles.eyebrow}>NFL · ADVANCED ANALYTICS</Text><Text style={styles.heading}>Football command center</Text><Text style={styles.description}>Tank01 projection leaders paired with opponent-strength context and the current NFL game slate.</Text><View style={styles.summary}><Summary value={String(players.length)} label="RANKED PLAYERS"/><Summary value={format(averageProjection)} label="AVG FPTS"/><Summary value={String(strengths.length)} label="TEAM CONTEXT"/></View></View>
    <View style={styles.status}><View style={styles.dot}/><Text style={styles.statusText}>Tank01 projections · BallDontLie opponent strength</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" size={20} color={colors.primary}/></Pressable></View>
    <View style={styles.tabs}>{([{ key: 'overview', label: 'OVERVIEW' }, { key: 'leaders', label: 'LEADERS' }, { key: 'strength', label: 'TEAM CONTEXT' }] as { key: ViewMode; label: string }[]).map(item => <Pressable key={item.key} onPress={() => setView(item.key)} style={[styles.tab, view === item.key && styles.activeTab]}><Text style={[styles.tabText, view === item.key && styles.activeTabText]}>{item.label}</Text></Pressable>)}</View>
    {(view === 'leaders' || view === 'strength') && <View style={styles.search}><MaterialIcons name="search" size={19} color={colors.muted}/><TextInput value={search} onChangeText={setSearch} placeholder={view === 'leaders' ? 'Search player or team' : 'Search team'} placeholderTextColor={colors.muted} style={styles.searchInput}/></View>}
    {view === 'leaders' && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}><Pressable onPress={() => setPosition('ALL')} style={[styles.filter, position === 'ALL' && styles.activeFilter]}><Text style={[styles.filterText, position === 'ALL' && styles.activeFilterText]}>ALL POSITIONS</Text></Pressable>{positions.map(item => <Pressable key={item} onPress={() => setPosition(item)} style={[styles.filter, position === item && styles.activeFilter]}><Text style={[styles.filterText, position === item && styles.activeFilterText]}>{item}</Text></Pressable>)}</ScrollView>}
    {loading ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader}/> : error ? <Failure error={error} retry={() => load()}/> : view === 'overview' ? <Overview games={games} players={players} strengths={strengths}/> : view === 'leaders' ? <LeaderList players={filteredPlayers}/> : <StrengthList strengths={filteredStrengths}/>} 
  </Screen>;
}

function Overview({ games, players, strengths }: { games: Game[]; players: DraftPlayer[]; strengths: TeamStrength[] }) { return <View style={styles.stack}><Section title="CURRENT SLATE" icon="sports-football"/>{games.length ? games.slice(0, 4).map(game => <GameCard key={game.id} game={game}/>) : <View style={styles.notice}><MaterialIcons name="event-available" size={21} color="#9BBEFF"/><Text style={styles.noticeText}>No NFL games are currently active. Projection and team-context data remain available between slates.</Text></View>}<Section title="PROJECTION LEADERS" icon="emoji-events"/>{players.slice(0, 5).map((player, index) => <LeaderCard key={player.id} player={player} rank={index + 1}/>)}<Section title="TOUGHEST UPCOMING CONTEXT" icon="timeline"/>{strengths.slice(0, 4).map(team => <StrengthCard key={team.id} team={team}/>)}</View>; }
function LeaderList({ players }: { players: DraftPlayer[] }) { return <View style={styles.stack}>{players.length ? players.slice(0, 30).map((player, index) => <LeaderCard key={player.id} player={player} rank={index + 1}/>) : <Empty text="No projection leaders match these filters."/>}</View>; }
function StrengthList({ strengths }: { strengths: TeamStrength[] }) { return <View style={styles.stack}>{strengths.length ? strengths.map(team => <StrengthCard key={team.id} team={team}/>) : <Empty text="No teams match this search."/>}</View>; }
function Section({ title, icon }: { title: string; icon: 'sports-football' | 'emoji-events' | 'timeline' }) { return <View style={styles.section}><MaterialIcons name={icon} size={18} color={colors.primary}/><Text style={styles.sectionText}>{title}</Text></View>; }
function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function GameCard({ game }: { game: Game }) { const date = game.kickoff ? new Date(game.kickoff).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : game.status; return <View style={styles.game}><View><Text style={styles.gameTeams}>{game.away} <Text style={styles.at}>@</Text> {game.home}</Text><Text style={styles.gameMeta}>{date}</Text></View><Text style={styles.gameScore}>{game.awayScore !== undefined || game.homeScore !== undefined ? `${game.awayScore ?? '—'} · ${game.homeScore ?? '—'}` : game.status.toUpperCase()}</Text></View>; }
function LeaderCard({ player, rank }: { player: DraftPlayer; rank: number }) { return <View style={styles.card}><Text style={styles.rank}>{rank}</Text><View style={styles.playerCopy}><Text style={styles.player}>{player.name}</Text><Text style={styles.team}>{player.team} · {player.position}{player.depth ? ` · ${player.depth}` : ''}</Text><View style={styles.miniStats}><Mini label="ADP" value={format(player.adp)}/><Mini label="VALUE" value={format(player.value, 2)}/></View></View><View style={styles.projection}><Text style={styles.projectionValue}>{format(player.projection)}</Text><Text style={styles.projectionLabel}>FPTS</Text></View></View>; }
function StrengthCard({ team }: { team: TeamStrength }) { const percentage = Math.round(team.strength * 100); return <View style={styles.strengthCard}><View style={styles.strengthTop}><View><Text style={styles.player}>{team.team}</Text><Text style={styles.team}>{team.record ? `${team.record} record` : 'Opponent context'}{team.sampled ? ` · ${team.sampled} games` : ''}</Text></View><Text style={[styles.strengthLabel, team.label === 'Favorable' ? styles.favorable : team.label === 'Tough' ? styles.tough : undefined]}>{team.label.toUpperCase()}</Text></View><View style={styles.barTrack}><View style={[styles.bar, { width: `${Math.max(4, percentage)}%`, backgroundColor: team.label === 'Favorable' ? '#52D5A1' : team.label === 'Tough' ? '#FF9AA6' : '#83B5FF' }]}/></View><View style={styles.strengthFooter}><Text style={styles.team}>Opponent strength</Text><Text style={styles.strengthValue}>{percentage}%</Text></View></View>; }
function Mini({ label, value }: { label: string; value: string }) { return <View><Text style={styles.miniValue}>{value}</Text><Text style={styles.miniLabel}>{label}</Text></View>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={28} color={colors.danger}/><Text style={styles.stateText}>{error}</Text><Pressable onPress={retry} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty({ text }: { text: string }) { return <View style={styles.state}><MaterialIcons name="filter-list" size={28} color={colors.muted}/><Text style={styles.stateText}>{text}</Text></View>; }

const styles = StyleSheet.create({
  hero: { gap: 5, padding: 17, borderRadius: 18, backgroundColor: '#15365D' }, eyebrow: { color: '#A8CDFF', fontSize: 10, fontWeight: '800', letterSpacing: .9 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#C9DCF6', lineHeight: 18, fontSize: 12 }, summary: { flexDirection: 'row', marginTop: 9, borderRadius: 12, backgroundColor: '#0D2848' }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 17, fontWeight: '800' }, summaryLabel: { color: '#9FC5F4', fontWeight: '800', fontSize: 8, marginTop: 2 }, status: { alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { maxWidth: 255, flex: 1, color: colors.text, fontSize: 11, fontWeight: '700' }, tabs: { flexDirection: 'row', gap: 6 }, tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeTab: { borderColor: '#4E8CFF', backgroundColor: '#193B6A' }, tabText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeTabText: { color: '#DCEBFF' }, search: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14 }, filters: { gap: 6 }, filter: { paddingVertical: 7, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, activeFilter: { borderColor: '#4E8CFF', backgroundColor: '#193B6A' }, filterText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, activeFilterText: { color: '#DCEBFF' }, loader: { marginTop: 50 }, stack: { gap: 10 }, section: { flexDirection: 'row', gap: 7, alignItems: 'center', marginTop: 3 }, sectionText: { color: colors.text, fontSize: 14, fontWeight: '800', letterSpacing: .3 }, notice: { flexDirection: 'row', gap: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: '#152942', padding: 13 }, noticeText: { flex: 1, color: '#BFD6FF', fontSize: 12, lineHeight: 18 }, game: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 13 }, gameTeams: { color: colors.text, fontSize: 15, fontWeight: '800' }, at: { color: colors.muted }, gameMeta: { color: colors.muted, fontSize: 11, marginTop: 3 }, gameScore: { color: '#9BC8FF', fontWeight: '800', fontSize: 12 }, card: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, rank: { width: 24, color: '#83B5FF', textAlign: 'center', fontSize: 16, fontWeight: '800' }, playerCopy: { flex: 1 }, player: { color: colors.text, fontSize: 16, fontWeight: '800' }, team: { color: colors.muted, fontSize: 11, marginTop: 2 }, miniStats: { flexDirection: 'row', gap: 14, marginTop: 7 }, miniValue: { color: colors.text, fontSize: 11, fontWeight: '800' }, miniLabel: { color: colors.muted, fontSize: 8, fontWeight: '800', marginTop: 1 }, projection: { alignItems: 'flex-end' }, projectionValue: { color: '#83B5FF', fontSize: 19, fontWeight: '800' }, projectionLabel: { color: colors.muted, fontSize: 8, fontWeight: '800' }, strengthCard: { gap: 9, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 13 }, strengthTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, strengthLabel: { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: '#173967', color: '#9BC8FF', paddingHorizontal: 7, paddingVertical: 4, fontSize: 9, fontWeight: '800' }, favorable: { backgroundColor: '#173E35', color: '#65E4B8' }, tough: { backgroundColor: '#4B2830', color: '#FF9DA8' }, barTrack: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: '#101B30' }, bar: { height: '100%', borderRadius: 4 }, strengthFooter: { flexDirection: 'row', justifyContent: 'space-between' }, strengthValue: { color: colors.text, fontSize: 12, fontWeight: '800' }, state: { alignItems: 'center', gap: 10, padding: 26, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, stateText: { color: colors.muted, lineHeight: 20, textAlign: 'center' }, retry: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 15, paddingVertical: 9 }, retryText: { color: '#fff', fontWeight: '800' },
});
