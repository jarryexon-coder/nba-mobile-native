import { authenticatedFetch, PYTHON_API_BASE } from './apiConfig';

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
  overOdds?: number;
  underOdds?: number;
  game?: string;
  opponent?: string;
  edge?: number;
  providerConfidence?: number;
  providerSide?: 'Over' | 'Under';
  bookmaker?: string;
  providerUpdatedAt?: string;
  projectionAvailable?: boolean;
  marketConsensus?: boolean;
  fairProbabilityOver?: number;
  bookCount?: number;
  consensusBookmakers?: string[];
  consensusTakenAt?: string;
  referenceBookmaker?: string;
  projectionSampleGames?: number;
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
  const month = new Date().getUTCMonth();
  if (sport === 'nba' && month >= 4 && month <= 8) return [];
  if (sport === 'nfl') return getNFLDraftPlayers();
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/fantasy/players?sport=${sport}&limit=30&realtime=true`);
  if (!response.ok) throw new Error(`Player data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload : payload.players ?? payload.data ?? [];
  if (!Array.isArray(rows)) return [];
  return rows.map((item: unknown, index: number): Player => {
    const source = objectValue(item);
    const stats = playerStats(source);
    return {
      id: String(source.id ?? source.player_id ?? index),
      name: String(source.name ?? source.player ?? source.player_name ?? 'Unknown player'),
      team: String(source.team ?? source.team_name ?? '—'),
      position: String(source.position ?? source.pos ?? ''),
      projection: numberValue(source.projection ?? source.projFP ?? source.projected_points ?? source.projectedPoints),
      fantasyPoints: numberValue(source.fantasy_points ?? source.fantasyPoints ?? source.avg_fantasy_points),
      stats: Object.fromEntries(Object.entries(stats).filter(([, value]) => value !== undefined)) as Record<string, number>,
    };
  });
}

async function getNFLDraftPlayers(): Promise<Player[]> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/draft/board?sport=nfl&limit=80&_t=${Date.now()}`);
  if (!response.ok) throw new Error(`NFL player data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = Array.isArray(payload.data) ? payload.data : Array.isArray(payload.players) ? payload.players : [];
  if (!Array.isArray(rows)) return [];
  return rows.map((item: unknown, index: number): Player => {
    const source = objectValue(item);
    const stats = playerStats(source);
    const projected = numberValue(source.projectedPoints ?? source.projected_points ?? source.projection);
    return {
      id: String(source.id ?? source.player_id ?? source.name ?? index),
      name: String(source.name ?? source.player_name ?? 'Unknown player'),
      team: String(source.team ?? '—'),
      position: String(source.position ?? source.pos ?? ''),
      projection: projected,
      fantasyPoints: projected,
      stats: Object.fromEntries(Object.entries(stats).filter(([, value]) => value !== undefined)) as Record<string, number>,
    };
  }).filter(player => player.name !== 'Unknown player');
}

export async function getNFLRosterPlayers(): Promise<Player[]> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/nfl/players/active?limit=5000&_t=${Date.now()}`);
  if (!response.ok) throw new Error(`NFL roster data is unavailable (${response.status})`);
  const payload = await response.json();
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows.map((item: unknown, index: number): Player => {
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

export async function getPlayerProps(sport = 'nba', force = false): Promise<PlayerProp[]> {
  if (sport === 'mlb') {
    const consensus = await getSavedMlbMarketConsensus();
    if (consensus.length) return consensus;
  }
  const endpoint = `${PYTHON_API_BASE}/api/live-props?sport=${sport}&force=${force ? 'true' : 'false'}&_t=${Date.now()}`;
  const response = await authenticatedFetch(endpoint);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `Live prop data is unavailable (${response.status})`);
  }
  const payload = await response.json();
  if (!payload.success) throw new Error(payload.error || 'Live prop data is unavailable.');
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
      player: String(source.player ?? source.player_name ?? source.name ?? 'Unknown player'),
      team: String(source.team ?? source.team_name ?? '—'),
      market: String(source.stat ?? source.market ?? 'Points'),
      line,
      projection,
      odds: numberValue(source.odds ?? source.over_odds),
      overOdds: numberValue(source.over_odds),
      underOdds: numberValue(source.under_odds),
      game: typeof source.game === 'string' ? source.game : undefined,
      opponent: typeof source.opponent === 'string' ? source.opponent : typeof source.opponent_team === 'string' ? source.opponent_team : undefined,
      edge: edge === undefined ? (projection === undefined || !line ? undefined : ((projection - line) / line) * 100) : (Math.abs(edge) <= 1 ? edge * 100 : edge),
      providerConfidence: numberValue(source.confidence),
      providerSide: normalizedProviderSide,
      bookmaker: typeof source.bookmaker === 'string' ? source.bookmaker : undefined,
      providerUpdatedAt: typeof source.provider_updated_at === 'string' ? source.provider_updated_at : undefined,
      projectionAvailable: source.projection_available === undefined ? projection !== undefined : Boolean(source.projection_available),
    };
  }).filter((prop: PlayerProp) => prop.line > 0 && !/^unknown player$/i.test(prop.player));
}

/**
 * Read the coherent pregame board captured by the server before first pitch.
 * It deliberately exposes market facts only—no generated edge or pick.
 */
async function getSavedMlbMarketConsensus(): Promise<PlayerProp[]> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/prediction-ledger/market-consensus/mlb?limit=300&_t=${Date.now()}`);
  if (!response.ok) return [];
  const payload = await response.json().catch(() => ({}));
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows.map((item: unknown, index: number): PlayerProp => {
    const source = objectValue(item);
    const fairProbabilityOver = numberValue(source.fair_probability_over);
    const game = typeof source.game === 'string' ? source.game : undefined;
    return {
      id: String(source.id ?? `mlb-consensus-${index}`),
      player: String(source.player ?? 'Unknown player'),
      // The snapshot is player-prop market data and does not assume a roster
      // mapping.  Keep the actual matchup visible instead of inventing a team.
      team: 'Pregame market',
      market: String(source.market ?? 'Player prop'),
      line: numberValue(source.line) ?? 0,
      projection: numberValue(source.projection),
      overOdds: numberValue(source.over_odds),
      underOdds: numberValue(source.under_odds),
      game,
      marketConsensus: true,
      fairProbabilityOver,
      bookCount: numberValue(source.book_count),
      consensusBookmakers: Array.isArray(source.bookmakers) ? source.bookmakers.filter((value): value is string => typeof value === 'string') : [],
      consensusTakenAt: typeof source.taken_at === 'string' ? source.taken_at : undefined,
      referenceBookmaker: typeof source.reference_bookmaker === 'string' ? source.reference_bookmaker : undefined,
      projectionSampleGames: numberValue(source.projection_sample_games),
      projectionAvailable: numberValue(source.projection) !== undefined,
    };
  }).filter((prop: PlayerProp) => prop.line > 0 && !/^unknown player$/i.test(prop.player));
}
