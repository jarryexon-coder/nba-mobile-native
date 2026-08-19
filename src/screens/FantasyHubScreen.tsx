import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { MiniBarChart } from '../components/DataVisuals';
import { DraftPick, FantasySport, getDraftRankings, getFantasyHubPlayers, getSleeperLeague, SleeperLeague } from '../services/fantasyHub';
import { Player } from '../services/playerData';
import { colors } from '../theme';

const sports: { id: FantasySport; label: string; icon: 'sports-basketball' | 'sports-baseball' | 'sports-football' }[] = [
  { id: 'nba', label: 'NBA', icon: 'sports-basketball' }, { id: 'mlb', label: 'MLB', icon: 'sports-baseball' }, { id: 'nfl', label: 'NFL', icon: 'sports-football' },
];
const number = (value?: number) => value === undefined ? '—' : value % 1 ? value.toFixed(1) : String(value);
const valueScore = (player: DraftPick) => player.value ?? ((player.projection ?? 0) / Math.max(player.salary ?? 1, 1));
const playerKey = (player: Pick<Player, 'name' | 'team'>) => `${player.name.trim().toLowerCase()}|${player.team.trim().toLowerCase()}`;

export function FantasyHubScreen() {
  const [sport, setSport] = useState<FantasySport>('nba');
  const [players, setPlayers] = useState<Player[]>([]); const [draft, setDraft] = useState<DraftPick[]>([]); const [league, setLeague] = useState<SleeperLeague>();
  const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string>(); const [draftError, setDraftError] = useState<string>();
  const [draftMode, setDraftMode] = useState<'snake' | 'turn'>('snake'); const [pickNumber, setPickNumber] = useState('1'); const [draftPosition, setDraftPosition] = useState('ALL');

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true); setError(undefined); setLeague(undefined);
    try {
      const [pool, sleeperLeague] = await Promise.all([getFantasyHubPlayers(sport), getSleeperLeague(sport).catch(() => undefined)]);
      setPlayers(pool); setLeague(sleeperLeague); setDraft([]); setDraftPosition('ALL');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load fantasy data.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [sport]);
  useEffect(() => { load(); }, [load]);
  const openDraft = async () => {
    setDrafting(true); setDraftError(undefined);
    try {
      const [rankings, sleeperLeague] = await Promise.all([getDraftRankings(sport), getSleeperLeague(sport).catch(() => undefined)]);
      setDraft(rankings); if (sleeperLeague) setLeague(sleeperLeague);
    } catch (cause) { setDraftError(cause instanceof Error ? cause.message : 'Unable to load draft recommendations.'); }
    finally { setDrafting(false); }
  };
  const top = players.reduce((best, player) => (player.projection ?? 0) > (best?.projection ?? 0) ? player : best, players[0]);
  const positions = useMemo(() => Array.from(new Set(draft.map(player => player.position).filter(position => position && position !== '—'))).sort(), [draft]);
  const pool = useMemo(() => draft.filter(player => draftPosition === 'ALL' || player.position === draftPosition), [draft, draftPosition]);
  const topProjections = useMemo(() => [...pool].sort((a, b) => (b.projection ?? 0) - (a.projection ?? 0)).slice(0, 5), [pool]);
  const bestValues = useMemo(() => {
    const projectedKeys = new Set(topProjections.map(playerKey));
    return [...pool].filter(player => !projectedKeys.has(playerKey(player))).sort((a, b) => valueScore(b) - valueScore(a)).slice(0, 5);
  }, [pool, topProjections]);
  const normalizedPick = Math.max(1, Number.parseInt(pickNumber, 10) || 1);

  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}>
    <View style={styles.header}><Text style={styles.eyebrow}>FANTASY HUB · LIVE DATA</Text><Text style={styles.heading}>Build smarter lineups</Text><Text style={styles.description}>Live player production, projection research, and draft rankings for NBA, MLB, and NFL.</Text></View>
    <View style={styles.tabs}>{sports.map(option => <Pressable key={option.id} onPress={() => setSport(option.id)} style={[styles.tab, sport === option.id && styles.activeTab]}><MaterialIcons name={option.icon} size={18} color={sport === option.id ? '#fff' : colors.muted} /><Text style={[styles.tabText, sport === option.id && styles.activeTabText]}>{option.label}</Text></Pressable>)}</View>
    <View style={styles.status}><View style={styles.dot} /><Text style={styles.statusText}>Live {sport.toUpperCase()} fantasy feed</Text><Pressable onPress={() => load(true)}><MaterialIcons name="refresh" size={22} color={colors.primary} /></Pressable></View>
    {league && <View style={styles.leagueCard}><MaterialIcons name="groups" size={20} color={colors.primary} /><View style={styles.copy}><Text style={styles.leagueTitle}>{league.name}</Text><Text style={styles.meta}>{league.totalRosters} teams · {league.memberCount} members · {league.season ?? 'Current season'}</Text></View></View>}
    <Pressable style={styles.draftButton} onPress={openDraft} disabled={drafting}><MaterialIcons name="how-to-vote" size={18} color="#fff" /><Text style={styles.draftButtonText}>{drafting ? 'Loading draft board…' : `Open ${sport.toUpperCase()} Draft Center`}</Text></Pressable>
    {loading ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : error ? <State message={error} retry={() => load()} /> : <>
      <View style={styles.highlight}><Text style={styles.highlightLabel}>TOP PROJECTION</Text><Text style={styles.highlightName}>{top?.name ?? '—'}</Text><Text style={styles.highlightValue}>{number(top?.projection)} <Text style={styles.unit}>projected</Text></Text></View>
      {draftError && <Text style={styles.error}>{draftError}</Text>}
      {!!draft.length && <View style={styles.section}>
        <Text style={styles.sectionTitle}>DRAFT ASSISTANT</Text>
        <View style={styles.modeRow}>{(['snake', 'turn'] as const).map(mode => <Pressable key={mode} onPress={() => setDraftMode(mode)} style={[styles.mode, draftMode === mode && styles.activeMode]}><Text style={[styles.modeText, draftMode === mode && styles.activeModeText]}>{mode === 'snake' ? '🐍 Snake' : '🔄 Turn'}</Text></Pressable>)}<View style={styles.pickBox}><Text style={styles.pickLabel}>PICK</Text><TextInput value={pickNumber} onChangeText={setPickNumber} keyboardType="number-pad" maxLength={3} style={styles.pickInput} /></View></View>
        <Text style={styles.draftContext}>{draftMode === 'snake' ? 'Snake draft' : 'Turn draft'} · Pick #{normalizedPick} · Distinct targets are shown only once across recommendations.</Text>
        <View style={styles.positionRow}><Pressable onPress={() => setDraftPosition('ALL')} style={[styles.position, draftPosition === 'ALL' && styles.activePosition]}><Text style={[styles.positionText, draftPosition === 'ALL' && styles.activePositionText]}>ALL</Text></Pressable>{positions.map(position => <Pressable key={position} onPress={() => setDraftPosition(position)} style={[styles.position, draftPosition === position && styles.activePosition]}><Text style={[styles.positionText, draftPosition === position && styles.activePositionText]}>{position}</Text></Pressable>)}</View>
        <DraftList title={`TOP 5 PROJECTED · ${draftPosition}`} players={topProjections} metric="projection" />
        <DraftList title={`TOP 5 VALUE · ${draftPosition}`} players={bestValues} metric="value" />
        <MiniBarChart title={`PROJECTION COMPARISON · ${draftPosition}`} data={topProjections.map(player => ({ label: player.name.split(' ').at(-1) ?? player.name, value: player.projection ?? 0, valueLabel: `${number(player.projection)} proj` }))} />
      </View>}
      {league && <View style={styles.section}><Text style={styles.sectionTitle}>LEAGUE ROSTERS</Text>{league.rosters.map(roster => <View key={roster.id} style={styles.draftRow}><Text style={styles.rank}>{roster.playerCount}</Text><View style={styles.copy}><Text style={styles.name}>{roster.owner}</Text><Text style={styles.meta}>{roster.starterCount} starters · {roster.wins}-{roster.losses} record</Text></View></View>)}</View>}
      <View style={styles.section}><Text style={styles.sectionTitle}>PLAYER POOL</Text>{players.slice(0, 30).map(player => <View key={player.id} style={styles.player}><View style={styles.copy}><Text style={styles.name}>{player.name}</Text><Text style={styles.meta}>{player.team} · {player.position}</Text><Text style={styles.stats}>{Object.entries(player.stats).slice(0, 3).map(([key, value]) => `${key.replace(/_/g, ' ').toUpperCase()} ${number(value)}`).join(' · ') || 'Season data loading'}</Text></View><Text style={styles.value}>{number(player.projection ?? player.fantasyPoints)}<Text style={styles.unit}> PROJ</Text></Text></View>)}</View>
    </>}
  </Screen>;
}

function DraftList({ title, players, metric }: { title: string; players: DraftPick[]; metric: 'projection' | 'value' }) {
  return <View style={styles.draftList}><Text style={styles.listTitle}>{title}</Text>{players.map((player, index) => <View key={player.id} style={styles.draftRow}><Text style={styles.rank}>#{index + 1}</Text><View style={styles.copy}><Text style={styles.name}>{player.name}</Text><Text style={styles.meta}>{player.team} · {player.position}{player.depthPosition ? ` · ${player.depthPosition}` : ''}{player.salary ? ` · $${player.salary.toLocaleString()}` : ''}</Text><Text style={styles.draftSource}>{player.projectionSource ?? player.salarySource ?? ''}</Text></View><Text style={styles.value}>{metric === 'projection' ? player.projection !== undefined ? `${number(player.projection)} proj` : player.adp !== undefined ? `ADP ${number(player.adp)}` : '—' : `${number(valueScore(player))} value`}</Text></View>)}</View>;
}
function State({ message, retry }: { message: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={28} color={colors.danger} /><Text style={styles.stateText}>{message}</Text><Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
const styles = StyleSheet.create({
  header: { gap: 6 }, eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }, heading: { color: colors.text, fontSize: 29, fontWeight: '800' }, description: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  tabs: { flexDirection: 'row', gap: 8 }, tab: { flex: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingVertical: 10 }, activeTab: { backgroundColor: colors.primary, borderColor: colors.primary }, tabText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, activeTabText: { color: '#fff' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, alignSelf: 'flex-start', paddingVertical: 7, paddingLeft: 10, paddingRight: 12 }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { flex: 1, color: colors.text, fontSize: 12, fontWeight: '700' },
  leagueCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 13, padding: 12 }, leagueTitle: { color: colors.text, fontSize: 14, fontWeight: '800' }, draftButton: { backgroundColor: '#6158D9', borderRadius: 12, padding: 12, flexDirection: 'row', justifyContent: 'center', gap: 8, alignItems: 'center' }, draftButtonText: { color: '#fff', fontWeight: '800' }, loader: { marginTop: 50 },
  highlight: { backgroundColor: '#173A67', borderRadius: 18, padding: 17, gap: 3 }, highlightLabel: { color: '#BFD6FF', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, highlightName: { color: '#fff', fontSize: 20, fontWeight: '800' }, highlightValue: { color: '#8CC3FF', fontSize: 27, fontWeight: '800' }, unit: { color: colors.muted, fontSize: 10 }, section: { gap: 9 }, sectionTitle: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  modeRow: { flexDirection: 'row', gap: 7, alignItems: 'stretch' }, mode: { justifyContent: 'center', paddingHorizontal: 11, borderColor: colors.border, borderWidth: 1, borderRadius: 9 }, activeMode: { backgroundColor: colors.primary, borderColor: colors.primary }, modeText: { color: colors.muted, fontWeight: '800', fontSize: 12 }, activeModeText: { color: '#fff' }, pickBox: { flex: 1, minWidth: 76, borderColor: colors.border, borderWidth: 1, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4 }, pickLabel: { color: colors.muted, fontSize: 9, fontWeight: '800' }, pickInput: { color: colors.text, fontSize: 16, fontWeight: '800', padding: 0 }, draftContext: { color: colors.muted, fontSize: 12 },
  positionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, position: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 }, activePosition: { borderColor: colors.primary, backgroundColor: '#173A67' }, positionText: { color: colors.muted, fontWeight: '800', fontSize: 11 }, activePositionText: { color: '#BFD6FF' }, draftList: { gap: 7, marginTop: 5 }, listTitle: { color: colors.text, fontSize: 12, fontWeight: '800' },
  player: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 8 }, draftRow: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 10 }, rank: { color: colors.primary, fontWeight: '800', width: 28 }, copy: { flex: 1 }, name: { color: colors.text, fontSize: 15, fontWeight: '800' }, meta: { color: colors.muted, fontSize: 11, marginTop: 2 }, draftSource: { color: colors.muted, fontSize: 9, marginTop: 3 }, stats: { color: colors.muted, fontSize: 9, marginTop: 6 }, value: { color: colors.primary, fontSize: 15, fontWeight: '800' }, error: { color: colors.danger, fontSize: 12 }, state: { alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, padding: 24, borderRadius: 16 }, stateText: { color: colors.muted, textAlign: 'center' }, retry: { backgroundColor: colors.primary, paddingHorizontal: 15, paddingVertical: 9, borderRadius: 9 }, retryText: { color: '#fff', fontWeight: '800' },
});
