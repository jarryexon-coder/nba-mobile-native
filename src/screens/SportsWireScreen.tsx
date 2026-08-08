import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen } from '../components/Screen';
import { authenticatedFetch, PYTHON_API_BASE } from '../services/apiConfig';
import { colors } from '../theme';

// Keep this screen on one provider path while we isolate its native render warning.
const sports = ['nfl', 'nba', 'mlb'] as const;
type Sport = (typeof sports)[number];
type Feed = 'latest' | 'injuries';
type Article = { id: string; title: string; description: string; url?: string; image?: string; reportedAt?: string; sport: string; injury: boolean; severity: 'high' | 'medium' | 'low' };
const injuryWords = /\b(injur(?:y|ed)|out\b|doubtful|questionable|did not practice|miss(?:es|ed)?|mri|surgery|il\b|injured list|strain|sprain|knee|ankle|shoulder|hamstring|calf|groin|concussion|rehab|sidelined|return to practice|day-to-day)\b/i;
const highSeverity = /\b(out\b|surgery|mri|injured list|60-day|season[- ]ending|miss \d|fracture|concussion)\b/i;
const mediumSeverity = /\b(doubtful|questionable|strain|sprain|knee|ankle|shoulder|hamstring|calf|groin|did not practice|day-to-day)\b/i;

function classify(title: string, description: string): Pick<Article, 'injury' | 'severity'> { const combined = `${title} ${description}`; const injury = injuryWords.test(combined); return { injury, severity: highSeverity.test(combined) ? 'high' : mediumSeverity.test(combined) ? 'medium' : 'low' }; }
function asRows(payload: unknown) { if (Array.isArray(payload)) return payload; if (payload && typeof payload === 'object') { const root = payload as Record<string, unknown>; for (const key of ['data', 'news', 'articles', 'items']) if (Array.isArray(root[key])) return root[key] as unknown[]; } return []; }
function reportDate(value?: string) { if (!value) return 'Reported date unavailable'; const parsed = new Date(value); return Number.isNaN(parsed.valueOf()) ? `Reported ${value}` : `Reported ${parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`; }

async function getWire(sport: Sport): Promise<Article[]> {
  const path = sport === 'mlb' ? '/api/mlb/news' : `/api/tank/news/${sport}`;
  const response = await authenticatedFetch(`${PYTHON_API_BASE}${path}?_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || (payload as { success?: boolean }).success === false) throw new Error((payload as { error?: string }).error || `SportsWire is unavailable (${response.status}).`);
  return asRows(payload).map((item, index): Article => { const row = item && typeof item === 'object' ? item as Record<string, unknown> : {}; const title = String(row.title ?? row.headline ?? 'Sports update'); const description = String(row.description ?? row.summary ?? 'Tank01 sports news'); const reportedAt = row.reported_at ?? row.published_at ?? row.publishedAt ?? row.date ?? row.timestamp; return { id: String(row.id ?? row.url ?? `news-${index}`), title, description, url: typeof row.url === 'string' ? row.url : undefined, image: typeof row.image === 'string' && row.image ? row.image : undefined, reportedAt: typeof reportedAt === 'string' ? reportedAt : undefined, sport: String(row.sport ?? sport).toUpperCase(), ...classify(title, description) }; }).filter(article => article.title !== 'Sports update');
}

export function SportsWireScreen() {
  const [sport, setSport] = useState<Sport>('nfl');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const [feed, setFeed] = useState<Feed>('latest');
  const [search, setSearch] = useState('');
  const [saved, setSaved] = useState<string[]>([]);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(undefined);
    try {
      setArticles(await getWire(sport));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load SportsWire.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sport]);

  useEffect(() => {
    load();
  }, [load]);

  const injuries = useMemo(() => articles.filter(article => article.injury), [articles]);
  const urgent = useMemo(() => injuries.filter(article => article.severity === 'high').length, [injuries]);
  const visible = useMemo(() => {
    const feedArticles = feed === 'injuries' ? injuries : articles;
    const query = search.trim().toLowerCase();
    return query ? feedArticles.filter(article => `${article.title} ${article.description}`.toLowerCase().includes(query)) : feedArticles;
  }, [articles, feed, injuries, search]);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <MaterialIcons name="newspaper" size={24} color="#FFD8B6" />
          <Text style={styles.eyebrow}>LIVE PROVIDER FEED</Text>
        </View>
        <Text style={styles.heading}>SportsWire</Text>
        <Text style={styles.description}>Current headlines, practice notes, and injury signals from the live news feed.</Text>
        <View style={styles.summary}>
          <Summary value={String(articles.length)} label="LATEST UPDATES" />
          <Summary value={String(injuries.length)} label="INJURY SIGNALS" />
          <Summary value={String(urgent)} label="HIGH IMPACT" />
        </View>
      </View>
      <View style={styles.sportTabs}>
        {sports.map(option => (
          <Pressable key={option} onPress={() => setSport(option)} style={[styles.sportTab, sport === option ? styles.activeSport : undefined]}>
            <Text style={[styles.sportText, sport === option ? styles.activeSportText : undefined]}>{option.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.status}>
        <View style={styles.dot} />
        <Text style={styles.statusText}>Tank01 live news · pull down or tap refresh for updates</Text>
        <Pressable onPress={() => load(true)} hitSlop={10}>
          <MaterialIcons name="refresh" size={20} color="#F46F48" />
        </Pressable>
      </View>
      <View style={styles.feedTabs}>
        <Pressable onPress={() => setFeed('latest')} style={[styles.feedTab, feed === 'latest' ? styles.activeFeed : undefined]}>
          <Text style={[styles.feedText, feed === 'latest' ? styles.activeFeedText : undefined]}>LATEST</Text>
        </Pressable>
        <Pressable onPress={() => setFeed('injuries')} style={[styles.feedTab, feed === 'injuries' ? styles.activeFeed : undefined]}>
          <Text style={[styles.feedText, feed === 'injuries' ? styles.activeFeedText : undefined]}>INJURIES ({injuries.length})</Text>
        </Pressable>
      </View>
      <View style={styles.search}>
        <MaterialIcons name="search" size={19} color={colors.muted} />
        <TextInput value={search} onChangeText={setSearch} placeholder="Search headlines or players" placeholderTextColor={colors.muted} style={styles.searchInput} />
      </View>
      {loading ? (
        <ActivityIndicator size="large" color="#F46F48" style={styles.loader} />
      ) : error ? (
        <Failure error={error} retry={load} />
      ) : (
        <>
          {feed === 'latest' ? <InjuryRail articles={injuries.slice(0, 4)} onOpen={() => undefined} /> : null}
          {visible.length > 0 ? (
            <View style={styles.list}>
              {visible.map(article => (
                <ArticleCard key={article.id} article={article} saved={saved.includes(article.id)} onToggleSave={() => setSaved(current => current.includes(article.id) ? current.filter(id => id !== article.id) : [...current, article.id])} />
              ))}
            </View>
          ) : <Empty injuries={feed === 'injuries'} />}
        </>
      )}
    </Screen>
  );
}

function Summary({ value, label }: { value: string; label: string }) { return <View style={styles.summaryItem}><Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function InjuryRail({ articles, onOpen }: { articles: Article[]; onOpen: (article: Article) => void }) { return <View style={styles.injuryRail}><View style={styles.railHead}><View style={styles.railTitle}><MaterialIcons name="local-hospital" size={18} color="#FF9BA7"/><Text style={styles.railTitleText}>LATE-BREAKING INJURY REPORTS</Text></View><Text style={styles.railLive}>LIVE</Text></View>{articles.length > 0 ? articles.map(article => <Pressable key={article.id} onPress={() => onOpen(article)} style={styles.railItem}><Severity severity={article.severity}/><Text style={styles.railItemText} numberOfLines={2}>{article.title}</Text><MaterialIcons name="open-in-new" size={16} color={colors.muted}/></Pressable>) : <Text style={styles.noInjuries}>No injury-related reports were returned by the live feed for this sport. Refresh for the newest provider update.</Text>}</View>; }
function ArticleCard({ article, saved, onToggleSave }: { article: Article; saved: boolean; onToggleSave: () => void }) { return <View style={[styles.article, article.injury ? styles.injuryArticle : undefined]}><View style={styles.articleTop}><View style={styles.badges}><Text style={styles.sportBadge}>{article.sport}</Text>{article.injury ? <View style={styles.injuryBadge}><MaterialIcons name="local-hospital" size={12} color="#FFB5BD"/><Text style={styles.injuryBadgeText}>INJURY</Text></View> : null}</View><Pressable onPress={onToggleSave} hitSlop={10}><MaterialIcons name={saved ? 'bookmark' : 'bookmark-border'} size={21} color={saved ? '#FFB36E' : colors.muted}/></Pressable></View><Text style={styles.articleTitle}>{article.title}</Text><Text style={styles.articleDescription} numberOfLines={3}>{article.description}</Text><View style={styles.articleFooter}><View><View style={styles.source}><MaterialIcons name="bolt" size={14} color="#FFB36E"/><Text style={styles.sourceText}>Tank01 live news</Text></View><Text style={styles.reported}>{reportDate(article.reportedAt)}</Text></View>{article.url ? <Pressable onPress={() => { Linking.openURL(article.url as string).catch(() => undefined); }} style={styles.open}><Text style={styles.openText}>Open source</Text><MaterialIcons name="open-in-new" size={14} color="#FFB36E"/></Pressable> : null}</View></View>; }
function Severity({ severity }: { severity: Article['severity'] }) { return <View style={[styles.severity, severity === 'high' ? styles.high : severity === 'medium' ? styles.medium : styles.low]}/>; }
function Failure({ error, retry }: { error: string; retry: () => void }) { return <View style={styles.state}><MaterialIcons name="cloud-off" size={27} color={colors.danger}/><Text style={styles.stateText}>{error}</Text><Pressable onPress={retry} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>; }
function Empty({ injuries }: { injuries: boolean }) { return <View style={styles.state}><MaterialIcons name={injuries ? 'health-and-safety' : 'search-off'} size={28} color={colors.muted}/><Text style={styles.stateText}>{injuries ? 'No injury reports match the current live feed. Pull to refresh for late-breaking updates.' : 'No live stories match this search.'}</Text></View>; }

const styles = StyleSheet.create({
  hero: { gap: 5, padding: 17, borderRadius: 18, backgroundColor: '#56301C' }, heroTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, eyebrow: { color: '#FFD1AA', fontSize: 10, fontWeight: '800', letterSpacing: .8 }, heading: { color: '#fff', fontSize: 28, fontWeight: '800' }, description: { color: '#F1D5BD', fontSize: 12, lineHeight: 18 }, summary: { flexDirection: 'row', borderRadius: 12, marginTop: 9, backgroundColor: '#3C2114' }, summaryItem: { flex: 1, alignItems: 'center', paddingVertical: 10 }, summaryValue: { color: '#fff', fontSize: 16, fontWeight: '800' }, summaryLabel: { color: '#FFD1AA', marginTop: 2, fontSize: 8, fontWeight: '800' }, sportTabs: { flexDirection: 'row', gap: 8 }, sportTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 11, backgroundColor: colors.surface }, activeSport: { backgroundColor: '#BE5B38', borderColor: '#F46F48' }, sportText: { color: colors.muted, fontSize: 12, fontWeight: '800' }, activeSportText: { color: '#fff' }, status: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#3BCB93' }, statusText: { color: colors.text, maxWidth: 260, fontSize: 11, fontWeight: '700' }, feedTabs: { flexDirection: 'row', overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderRadius: 11 }, feedTab: { flex: 1, alignItems: 'center', paddingVertical: 10 }, activeFeed: { backgroundColor: '#51301F' }, feedText: { color: colors.muted, fontSize: 11, fontWeight: '800' }, activeFeedText: { color: '#FFD7BA' }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }, searchInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14 }, loader: { marginTop: 50 }, injuryRail: { gap: 8, padding: 13, borderWidth: 1, borderColor: '#6A3B43', borderRadius: 15, backgroundColor: '#291C26' }, railHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, railTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 }, railTitleText: { color: '#FFC3CB', fontSize: 10, letterSpacing: .5, fontWeight: '800' }, railLive: { color: '#FF9BA7', fontSize: 9, fontWeight: '800' }, railItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }, severity: { height: 8, width: 8, borderRadius: 4 }, high: { backgroundColor: '#FF5C6D' }, medium: { backgroundColor: '#FFBA62' }, low: { backgroundColor: '#8FB9FF' }, railItemText: { flex: 1, color: '#F1D7DC', fontSize: 12, lineHeight: 17 }, noInjuries: { color: '#C9A8B0', fontSize: 12, lineHeight: 18 }, list: { gap: 11 }, article: { gap: 9, padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface }, injuryArticle: { borderLeftWidth: 4, borderLeftColor: '#F46F48' }, articleTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, badges: { flexDirection: 'row', alignItems: 'center', gap: 6 }, sportBadge: { color: '#FFCCA4', backgroundColor: '#50311F', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, fontSize: 9, fontWeight: '800' }, injuryBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#4B2830', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4 }, injuryBadgeText: { color: '#FFB5BD', fontSize: 9, fontWeight: '800' }, articleTitle: { color: colors.text, fontSize: 16, fontWeight: '800', lineHeight: 22 }, articleDescription: { color: colors.muted, fontSize: 12, lineHeight: 18 }, articleFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, source: { flexDirection: 'row', alignItems: 'center', gap: 5 }, sourceText: { color: colors.muted, fontSize: 10, fontWeight: '700' }, reported: { color: colors.muted, marginTop: 2, fontSize: 9 }, open: { flexDirection: 'row', alignItems: 'center', gap: 4 }, openText: { color: '#FFB36E', fontSize: 10, fontWeight: '800' }, state: { alignItems: 'center', gap: 10, padding: 26, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, stateText: { color: colors.muted, textAlign: 'center', lineHeight: 20 }, retry: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 10, backgroundColor: '#BE5B38' }, retryText: { color: '#fff', fontWeight: '800' },
});
