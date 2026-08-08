import { authenticatedFetch, PROPS_API_BASE, PYTHON_API_BASE } from './apiConfig';

export type LiveItem = Record<string, unknown> & { id: string; title: string; subtitle: string; primary?: string; secondary?: string; badge?: string; stats: { label: string; value: string }[] };
export type LiveFeed = { items: LiveItem[]; summary: { label: string; value: string }[]; source: string };

const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const asArray = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  const source = asRecord(payload);
  for (const key of ['data', 'items', 'games', 'players', 'picks', 'predictions', 'articles', 'news', 'teams', 'results', 'suggestions', 'selections', 'props']) if (Array.isArray(source[key])) return source[key] as unknown[];
  return [];
};
const value = (source: Record<string, unknown>, ...keys: string[]) => { for (const key of keys) if (source[key] !== undefined && source[key] !== null && source[key] !== '') return String(source[key]); return undefined; };
const label = (raw?: string) => raw ? raw.replace(/_/g, ' ').replace(/\b\w/g, character => character.toUpperCase()) : 'Update';
const metrics = (source: Record<string, unknown>): { label: string; value: string }[] => {
  const candidates: [string, string | undefined][] = [['Projection', value(source, 'projection', 'projected_value', 'projFP')], ['Confidence', value(source, 'confidence', 'confidence_score')], ['Edge', value(source, 'edge', 'projection_edge', 'projectionEdge')], ['Opp. strength', value(source, 'opponent_strength')], ['Win %', value(source, 'win_percentage')], ['Line', value(source, 'line', 'value')]];
  return candidates.flatMap(([metricLabel, metricValue]) => metricValue === undefined ? [] : [{ label: metricLabel, value: metricLabel === 'Edge' && Number(metricValue) > 0 && Number(metricValue) <= 1 ? `+${(Number(metricValue) * 100).toFixed(1)}%` : metricValue }]).slice(0, 3);
};

export const screenEndpoints: Record<string, { endpoint: (sport: string) => string; base?: 'props'; kind: 'games' | 'news' | 'players' | 'teams' | 'picks' | 'predictions' | 'analysis' | 'markets' }> = {
  'live-games': { endpoint: sport => `/api/odds/games?sport=${sport}`, kind: 'games' },
  'daily-picks': { endpoint: sport => `/api/picks?sport=${sport}`, kind: 'picks' },
  'analytics-dashboard': { endpoint: sport => `/api/analytics?sport=${sport}`, kind: 'analysis' },
  'historical-analytics': { endpoint: sport => `/api/analytics?sport=${sport}`, kind: 'analysis' },
  'nba-dashboard': { endpoint: sport => `/api/fantasy/players?sport=${sport}&limit=20&realtime=true`, kind: 'players' },
  'nfl-dashboard': { endpoint: sport => sport === 'nfl' ? '/api/insights/nfl/player-stats?limit=50' : `/api/fantasy/players?sport=${sport}&limit=20&realtime=true`, kind: 'players' },
  'nfl-daily-matchups': { endpoint: () => '/api/nfl/games', kind: 'games' },
  'nfl-team-stats': { endpoint: () => '/api/nfl/standings', kind: 'teams' },
  'nba-daily-matchups': { endpoint: () => '/api/odds/games?sport=nba', kind: 'games' },
  'nba-team-stats': { endpoint: () => '/api/analytics?sport=nba', kind: 'teams' },
  'newsdesk': { endpoint: sport => sport === 'mlb' ? '/api/mlb/news' : `/api/tank/news/${sport}`, kind: 'news' },
  'team-rosters': { endpoint: sport => `/api/fantasy/players?sport=${sport}&realtime=true&limit=50`, kind: 'players' },
  'match-analytics': { endpoint: sport => ['nfl', 'ncaaf', 'ncaab'].includes(sport) ? `/api/insights/${sport}/opponent-strength` : `/api/prizepicks/selections?sport=${sport}`, kind: 'analysis' },
  'season-stats': { endpoint: sport => sport === 'nfl' ? '/api/insights/nfl/player-stats?limit=50' : `/api/fantasy/players?sport=${sport}&realtime=false&limit=50`, kind: 'players' },
  'ai-generators': { endpoint: sport => `/api/parlay/suggestions?sport=${sport}&limit=20`, kind: 'picks' },
  'parlay-analytics': { endpoint: sport => `/api/parlay/suggestions?sport=${sport}&limit=20`, kind: 'analysis' },
  'ncaab': { endpoint: () => '/api/ncaab/teams', kind: 'teams' },
};

export async function getLiveFeed(screen: string, sport = 'nba'): Promise<LiveFeed> {
  const config = screenEndpoints[screen];
  if (!config) throw new Error('This live data source is not configured.');
  const base = config.base === 'props' ? PROPS_API_BASE : PYTHON_API_BASE;
  const endpoint = config.endpoint(sport);
  const response = await authenticatedFetch(`${base}${endpoint}${endpoint.includes('?') ? '&' : '?'}_t=${Date.now()}`);
  if (!response.ok) throw new Error(`Live data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = asArray(payload);
  const items = rows.map((row, index) => toLiveItem(asRecord(row), index, config.kind));
  const root = asRecord(payload);
  return { items, source: String(root.source ?? 'Railway API'), summary: summaryFor(config.kind, items) };
}

function toLiveItem(source: Record<string, unknown>, index: number, kind: string): LiveItem {
  const player = value(source, 'player', 'player_name', 'name', 'team');
  const team = value(source, 'team', 'team_name', 'home_team');
  const market = value(source, 'market', 'stat', 'type');
  if (kind === 'games') {
    const away = value(source, 'away_team', 'awayTeam', 'visitor_team'); const home = value(source, 'home_team', 'homeTeam');
    return { id: value(source, 'id', 'game_id') ?? `game-${index}`, title: away && home ? `${away} @ ${home}` : value(source, 'name', 'title') ?? 'Game matchup', subtitle: value(source, 'commence_time', 'start_time', 'status') ?? 'Upcoming', primary: value(source, 'home_score', 'score') ?? '—', secondary: away ? `${away} vs ${home ?? ''}` : undefined, badge: value(source, 'status'), stats: metrics(source) };
  }
  if (kind === 'news') return { id: value(source, 'id', 'url') ?? `news-${index}`, title: value(source, 'title', 'headline') ?? 'Latest sports update', subtitle: value(source, 'description', 'summary', 'published_at', 'date') ?? 'SportsWire', badge: value(source, 'category', 'sport'), stats: [] };
  if (kind === 'teams') return { id: value(source, 'id', 'team_id') ?? `team-${index}`, title: value(source, 'name', 'team_name', 'displayName') ?? 'Team', subtitle: value(source, 'conference', 'division', 'city') ?? 'NCAAB', primary: value(source, 'record', 'rank'), stats: metrics(source) };
  if (kind === 'players') return { id: value(source, 'id', 'player_id') ?? `player-${index}`, title: player ?? 'Player', subtitle: [team, value(source, 'position', 'pos')].filter(Boolean).join(' · ') || 'Player data', primary: value(source, 'projection', 'projFP', 'fantasy_points'), badge: value(source, 'trend', 'status'), stats: metrics(source) };
  if (kind === 'markets') return { id: value(source, 'id', 'market_id') ?? `market-${index}`, title: value(source, 'title', 'question', 'name') ?? 'Prediction market', subtitle: value(source, 'description', 'category') ?? 'Market update', primary: value(source, 'probability', 'price', 'yes_price'), badge: value(source, 'status'), stats: metrics(source) };
  return { id: value(source, 'id') ?? `item-${index}`, title: player ?? value(source, 'title', 'name', 'label') ?? 'Analysis opportunity', subtitle: ([team, market && label(market)].filter(Boolean).join(' · ') || value(source, 'reasoning', 'description', 'game') || 'Live analysis'), primary: value(source, 'projection', 'line', 'confidence', 'probability'), secondary: value(source, 'recommendation', 'pick', 'outcome'), badge: value(source, 'sport', 'status'), stats: metrics(source) };
}
function summaryFor(kind: string, items: LiveItem[]) { const projected = items.filter(item => item.stats.some(stat => stat.label === 'Projection')).length; return [{ label: kind === 'games' ? 'Games' : 'Live items', value: String(items.length) }, { label: 'Projected', value: String(projected) }, { label: 'Status', value: 'Live' }]; }
