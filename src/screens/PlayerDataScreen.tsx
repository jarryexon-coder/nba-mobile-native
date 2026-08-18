import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { getNFLRosterPlayers, getPlayerProps, getPlayers, Player, PlayerProp } from '../services/playerData';
import { generateInsights, GeneratedInsight } from '../services/generator';
import { colors } from '../theme';

type Mode = 'stats' | 'props' | 'fantasy';
const titles: Record<Mode, { eyebrow: string; title: string; description: string }> = {
  stats: { eyebrow: 'LIVE PLAYER DATA', title: 'Player statistics', description: 'Current performance and model projections from the web data service.' },
  props: { eyebrow: 'PROP BOARD', title: 'Player props', description: 'Verified live lines. Projections appear only when a current projection provider is available.' },
  fantasy: { eyebrow: 'FANTASY HUB', title: 'Projections', description: 'Live player performance and projected fantasy output.' },
};
const display = (value?: number, suffix = '') => value === undefined ? '—' : `${value % 1 ? value.toFixed(1) : value}${suffix}`;
const marketName = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
const updatedLabel = (value?: string) => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : `Provider updated ${date.toLocaleString()}`;
};

export function PlayerDataScreen({ route }: any) {
  const id = route.params.id as string;
  const mode: Mode = id === 'player-props' || id === 'prizepicks' || id === 'nfl-player-props' || id === 'nba-player-props' ? 'props' : id === 'fantasy-hub' || id === 'nfl-projections' || id === 'nba-projections' ? 'fantasy' : 'stats';
  const sportLocked = id.startsWith('nfl-') || id.startsWith('nba-');
  const [sport, setSport] = useState<'nba' | 'nfl'>(id.startsWith('nfl-') ? 'nfl' : 'nba');
  const [players, setPlayers] = useState<Player[]>([]);
  const [props, setProps] = useState<PlayerProp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const [generated, setGenerated] = useState<GeneratedInsight[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string>();
  const copy = titles[mode];

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(undefined);
    try {
      if (mode === 'props') setProps(await getPlayerProps(sport, refresh));
      else if (id === 'nfl-rosters-player-stats') setPlayers(await getNFLRosterPlayers());
      else setPlayers(await getPlayers(sport));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load live data.');
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, [mode, sport]);
  useEffect(() => { load(); }, [load]);
  const generatorSurface = mode === 'fantasy' ? 'fantasy' : mode === 'props' ? 'prizepicks' : undefined;
  const generate = async () => { if (!generatorSurface) return; setGenerating(true); setGenerationError(undefined); try { setGenerated(await generateInsights(generatorSurface, sport)); } catch (cause) { setGenerationError(cause instanceof Error ? cause.message : 'Unable to generate insights.'); } finally { setGenerating(false); } };

  const topProjection = players.reduce((top, player) => (player.projection ?? 0) > (top?.projection ?? 0) ? player : top, players[0]);
  return <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}>
    <View style={styles.header}><Text style={styles.eyebrow}>{copy.eyebrow}</Text><Text style={styles.heading}>{copy.title}</Text><Text style={styles.description}>{copy.description}</Text></View>
    {!sportLocked && <View style={styles.sportTabs}>{(['nba', 'nfl'] as const).map(option => <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option && styles.sportTabSelected]}><Text style={[styles.sportTabText, sport === option && styles.sportTabTextSelected]}>{option.toUpperCase()}</Text></Pressable>)}</View>}
    <View style={styles.status}><View style={styles.liveDot}/><Text style={styles.statusText}>{mode === 'props' ? 'Verified provider line feed · tap to refresh' : 'Live API feed'}</Text><Pressable onPress={() => load(true)} hitSlop={10}><MaterialIcons name="refresh" color={colors.primary} size={22}/></Pressable></View>
    {generatorSurface && <Pressable style={styles.generate} onPress={generate} disabled={generating}><MaterialIcons name="auto-awesome" size={18} color="#fff"/><Text style={styles.generateText}>{generating ? 'Generating…' : 'Generate new insights'}</Text></Pressable>}
    {generationError && <Text style={styles.generationError}>{generationError}</Text>}
    {!!generated.length && <View style={styles.generated}><Text style={styles.generatedTitle}>GENERATED FROM CURRENT SEASON DATA</Text>{generated.map(item => <View key={item.id} style={styles.generatedCard}><View><Text style={styles.playerName}>{item.player}</Text><Text style={styles.team}>{item.team} · {marketName(item.market)}</Text></View><View style={styles.generatedValues}><Text style={styles.projected}>{display(item.projection)}</Text><Text style={styles.team}>Line {display(item.line)} · {item.confidence}%</Text></View></View>)}</View>}
    {mode !== 'props' && topProjection && <View style={styles.highlight}><Text style={styles.highlightLabel}>TOP PROJECTION</Text><Text style={styles.highlightName}>{topProjection.name}</Text><Text style={styles.highlightValue}>{display(topProjection.projection)} <Text style={styles.highlightUnit}>projected</Text></Text></View>}
    {loading ? <ActivityIndicator color={colors.primary} size="large" style={styles.loader}/> : error ? <View style={styles.error}><MaterialIcons name="cloud-off" size={24} color={colors.danger}/><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => load()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : mode === 'props' ? <PropCards props={props}/> : <PlayerCards players={players} fantasy={mode === 'fantasy'} sport={sport}/>} 
  </Screen>;
}

function PlayerCards({ players, fantasy, sport }: { players: Player[]; fantasy: boolean; sport: 'nba' | 'nfl' }) {
  if (!players.length) return <Empty label={sport === 'nba' ? 'NBA regular-season data is not active right now. Current player projections return when the next NBA slate is posted.' : 'No NFL player data is available right now.'}/>;
  return <View style={styles.list}>{players.slice(0, 12).map(player => <View key={player.id} style={styles.playerCard}>
    <View style={styles.avatar}><Text style={styles.avatarText}>{player.name.slice(0, 1)}</Text></View><View style={styles.playerCopy}><Text style={styles.playerName}>{player.name}</Text><Text style={styles.team}>{player.team}{player.position ? ` · ${player.position}` : ''}</Text><View style={styles.statRow}>{sport === 'nfl' ? <><Stat label="PASS" value={display(player.stats.passingYards)}/><Stat label="RUSH" value={display(player.stats.rushingYards)}/><Stat label="REC" value={display(player.stats.receivingYards)}/></> : <><Stat label="PTS" value={display(player.stats.points)}/><Stat label="REB" value={display(player.stats.rebounds)}/><Stat label="AST" value={display(player.stats.assists)}/></>}</View></View>
    <View style={styles.projection}><Text style={styles.projectionValue}>{display(fantasy ? player.fantasyPoints ?? player.projection : player.projection)}</Text><Text style={styles.projectionLabel}>{fantasy ? 'FPTS' : 'PROJ'}</Text></View>
  </View>)}</View>;
}
function PropCards({ props }: { props: PlayerProp[] }) {
  if (!props.length) return <Empty label="No player props are available right now."/>;
  return <View style={styles.list}>{props.slice(0, 20).map(prop => <View key={prop.id} style={styles.propCard}>
    <View style={styles.propTop}><View><Text style={styles.playerName}>{prop.player}</Text><Text style={styles.team}>{prop.team}{prop.game ? ` · ${prop.game}` : ''}</Text></View>{prop.edge !== undefined && <View style={styles.edge}><Text style={styles.edgeText}>{prop.edge >= 0 ? '+' : ''}{prop.edge.toFixed(1)}% edge</Text></View>}</View>
    <Text style={styles.market}>{marketName(prop.market)}{prop.bookmaker ? ` · ${prop.bookmaker}` : ''}</Text><View style={styles.propNumbers}><View><Text style={styles.numberLabel}>LINE</Text><Text style={styles.line}>{display(prop.line)}</Text></View><MaterialIcons name="trending-up" color={colors.primary} size={23}/><View><Text style={styles.numberLabel}>PROJECTION</Text><Text style={styles.projected}>{prop.projectionAvailable === false ? '—' : display(prop.projection)}</Text></View>{prop.odds !== undefined && <Text style={styles.odds}>{prop.odds > 0 ? '+' : ''}{prop.odds}</Text>}</View>{updatedLabel(prop.providerUpdatedAt) && <Text style={styles.team}>{updatedLabel(prop.providerUpdatedAt)}</Text>}
  </View>)}</View>;
}
function Stat({ label, value }: { label: string; value: string }) { return <View><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
function Empty({ label }: { label: string }) { return <View style={styles.empty}><MaterialIcons name="insights" color={colors.muted} size={28}/><Text style={styles.emptyText}>{label}</Text></View>; }

const styles = StyleSheet.create({
  header: { gap: 6 }, eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 }, heading: { color: colors.text, fontSize: 30, fontWeight: '800' }, description: { color: colors.muted, fontSize: 14, lineHeight: 20 }, sportTabs: { flexDirection: 'row', gap: 8 }, sportTab: { flex: 1, alignItems: 'center', borderColor: colors.border, borderWidth: 1, borderRadius: 11, backgroundColor: colors.surface, paddingVertical: 9 }, sportTabSelected: { backgroundColor: '#224A7E', borderColor: colors.primary }, sportTabText: { color: colors.muted, fontWeight: '800', fontSize: 12 }, sportTabTextSelected: { color: '#fff' },
  status: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 7, paddingLeft: 10, paddingRight: 12 }, liveDot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }, generate: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 11 }, generateText: { color: '#fff', fontWeight: '800', fontSize: 13 }, generationError: { color: colors.danger, fontSize: 12 }, generated: { gap: 9 }, generatedTitle: { color: colors.primary, fontSize: 11, letterSpacing: .8, fontWeight: '800', marginTop: 3 }, generatedCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 12 }, generatedValues: { alignItems: 'flex-end', gap: 2 },
  highlight: { backgroundColor: '#173A67', borderRadius: 18, padding: 17, gap: 3 }, highlightLabel: { color: '#BFD6FF', fontSize: 11, letterSpacing: .8, fontWeight: '800' }, highlightName: { color: '#fff', fontSize: 20, fontWeight: '800' }, highlightValue: { color: '#8CC3FF', fontSize: 27, fontWeight: '800' }, highlightUnit: { color: '#BFD6FF', fontSize: 13 }, loader: { marginTop: 50 }, error: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 24, gap: 10 }, errorText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 }, retryText: { color: '#fff', fontWeight: '800' },
  list: { gap: 11 }, playerCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 17, padding: 13 }, avatar: { width: 40, height: 40, backgroundColor: '#284B7E', alignItems: 'center', justifyContent: 'center', borderRadius: 20 }, avatarText: { color: '#fff', fontSize: 16, fontWeight: '800' }, playerCopy: { flex: 1, gap: 3 }, playerName: { color: colors.text, fontWeight: '800', fontSize: 16 }, team: { color: colors.muted, fontSize: 12 }, statRow: { flexDirection: 'row', gap: 15, marginTop: 5 }, statValue: { color: colors.text, fontWeight: '800', fontSize: 13 }, statLabel: { color: colors.muted, fontSize: 9, fontWeight: '800', marginTop: 1 }, projection: { alignItems: 'flex-end' }, projectionValue: { color: colors.primary, fontSize: 18, fontWeight: '800' }, projectionLabel: { color: colors.muted, fontSize: 9, fontWeight: '800' },
  propCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 17, padding: 15, gap: 12 }, propTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, edge: { backgroundColor: '#173E35', borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5, alignSelf: 'flex-start' }, edgeText: { color: '#5DE2B5', fontSize: 11, fontWeight: '800' }, market: { color: colors.muted, fontSize: 13, fontWeight: '700' }, propNumbers: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 }, numberLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', marginBottom: 2 }, line: { color: colors.text, fontSize: 21, fontWeight: '800' }, projected: { color: colors.primary, fontSize: 21, fontWeight: '800' }, odds: { marginLeft: 'auto', color: colors.muted, fontSize: 13, fontWeight: '700', paddingBottom: 3 },
  empty: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 28, alignItems: 'center', gap: 10 }, emptyText: { color: colors.muted, textAlign: 'center' },
});
