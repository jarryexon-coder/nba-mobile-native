import { authenticatedFetch, PROPS_API_BASE, PYTHON_API_BASE } from './apiConfig';

export type Player = {
  id: string;
  name: string;
  team: string;
  position: string;
  projection?: number;
  fantasyPoints?: number;
  stats: Record<string, number>;
};

export type PlayerProp = {
  id: string;
  player: string;
  team: string;
  market: string;
  line: number;
  projection?: number;
  odds?: number;
  game?: string;
  opponent?: string;
  edge?: number;
  providerConfidence?: number;
  providerSide?: 'Over' | 'Under';
};

const numberValue = (value: unknown): number | undefined => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const objectValue = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

const playerStats = (player: Record<string, unknown>) => {
  const stats = objectValue(player.stats);
  const get = (...keys: string[]) => {
    for (const key of keys) {
      const value = numberValue(stats[key] ?? player[key]);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  return {
    points: get('points', 'pts', 'ppg'), rebounds: get('rebounds', 'reb', 'rpg'), assists: get('assists', 'ast', 'apg'),
    passingYards: get('passing_yards', 'pass_yds'), rushingYards: get('rushing_yards', 'rush_yds'), receivingYards: get('receiving_yards', 'rec_yds'),
  };
};

export async function getPlayers(sport = 'nba'): Promise<Player[]> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/fantasy/players?sport=${sport}&limit=30&realtime=true`);
  if (!response.ok) throw new Error(`Player data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload : payload.players ?? payload.data ?? [];
  if (!Array.isArray(rows)) return [];
  return rows.map((item: unknown, index: number) => {
    const source = objectValue(item);
    const stats = playerStats(source);
    return {
      id: String(source.id ?? source.player_id ?? index),
      name: String(source.name ?? source.player ?? source.player_name ?? 'Unknown player'),
      team: String(source.team ?? source.team_name ?? '—'),
      position: String(source.position ?? source.pos ?? ''),
      projection: numberValue(source.projection ?? source.projFP ?? source.projected_points),
      fantasyPoints: numberValue(source.fantasy_points ?? source.fantasyPoints ?? source.avg_fantasy_points),
      stats: Object.fromEntries(Object.entries(stats).filter(([, value]) => value !== undefined)) as Record<string, number>,
    };
  });
}

export async function getNFLRosterPlayers(): Promise<Player[]> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/nfl/players/active?limit=5000&_t=${Date.now()}`);
  if (!response.ok) throw new Error(`NFL roster data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows.map((item: unknown, index: number) => {
    const source = objectValue(item);
    return {
      id: String(source.id ?? index),
      name: String(source.name ?? 'Unknown player'),
      team: String(source.team ?? '—'),
      position: String(source.position ?? '—'),
      stats: {},
    };
  });
}

export async function getPlayerProps(sport = 'nba'): Promise<PlayerProp[]> {
  const response = await fetch(`${PROPS_API_BASE}/api/prizepicks/selections?sport=${sport}&_t=${Date.now()}`);
  if (!response.ok) throw new Error(`Prop data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = payload.selections ?? payload.props ?? payload.data ?? [];
  if (!Array.isArray(rows)) return [];
  return rows.map((item: unknown, index: number) => {
    const source = objectValue(item);
    const line = numberValue(source.line ?? source.value) ?? 0;
    const projection = numberValue(source.projection ?? source.projected_value);
    const edge = numberValue(source.edge ?? source.projection_edge ?? source.projectionEdge);
    const providerSide = String(source.type ?? source.value_side ?? source.recommended_side ?? '').toLowerCase();
    const normalizedProviderSide: PlayerProp['providerSide'] = providerSide === 'over' ? 'Over' : providerSide === 'under' ? 'Under' : undefined;
    return {
      id: String(source.id ?? `prop-${index}`),
      player: String(source.player ?? source.player_name ?? 'Unknown player'),
      team: String(source.team ?? source.team_name ?? '—'),
      market: String(source.stat ?? source.market ?? 'Points'),
      line,
      projection,
      odds: numberValue(source.odds ?? source.over_odds),
      game: typeof source.game === 'string' ? source.game : undefined,
      opponent: typeof source.opponent === 'string' ? source.opponent : typeof source.opponent_team === 'string' ? source.opponent_team : undefined,
      edge: edge === undefined ? (projection === undefined || !line ? undefined : ((projection - line) / line) * 100) : (Math.abs(edge) <= 1 ? edge * 100 : edge),
      providerConfidence: numberValue(source.confidence),
      providerSide: normalizedProviderSide,
    };
  }).filter(prop => prop.line > 0);
}
