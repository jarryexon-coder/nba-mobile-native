import { authenticatedFetch, PYTHON_API_BASE as API_BASE } from './apiConfig';

export type MLBStatMap = Record<string, number | undefined>;
export type MLBPlayer = { id: string; name: string; team: string; position: string; games_played: number; stats: MLBStatMap; projections: MLBStatMap; model?: { version: string; batting_modifier: number; strikeout_modifier: number; statcast_metrics_available: boolean; formula: string } };
export type MLBProp = { id: string; name: string; team: string; market: string; line?: number; projection?: number; fairProbabilityOver?: number; overOdds?: number; underOdds?: number; bookCount?: number; game_id?: string; game?: string; date?: string; takenAt?: string };
export type MLBTeam = { id: string; name: string; team: string; record: string; stats: MLBStatMap };
export type MLBRosterPlayer = { id: string; name: string; position: string; jersey: string; bats_throws: string; games_played: number; stats: MLBStatMap; projections: MLBStatMap };
export type MLBTeamRoster = { id: string; name: string; abbreviation: string; league: string; division: string; players: MLBRosterPlayer[] };
export type MLBMatchupSide = { id: string; name: string; abbreviation: string; projected_runs?: number; players: MLBPlayer[] };
export type MLBMoneylineConsensus = { fair_home_win_probability: number; fair_away_win_probability: number; home_moneyline?: number; away_moneyline?: number; book_count: number; bookmakers: string[]; taken_at: string; source: string };
export type MLBMatchup = { id: string; date?: string; status?: string; venue?: string; away: MLBMatchupSide; home: MLBMatchupSide; moneyline_consensus?: MLBMoneylineConsensus; game_state?: 'final' | 'scheduled_or_live'; final_score?: { away: number; home: number }; season_context_method: string };

async function fetchData(path: string, force = false) {
  const response = await authenticatedFetch(`${API_BASE}${path}${path.includes('?') ? '&' : '?'}force=${force ? 'true' : 'false'}&_t=${Date.now()}`);
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(payload.error || `MLB data is unavailable (${response.status})`);
  return payload;
}

export async function getMLBPlayers(view: 'stats' | 'projections', force = false): Promise<MLBPlayer[]> {
  const payload = await fetchData(`/api/mlb/players?view=${view}&limit=50`, force);
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function getMLBProps(force = false): Promise<{ data: MLBProp[]; message?: string }> {
  const payload = await fetchData('/api/prediction-ledger/market-consensus/mlb?limit=300', force);
  const rows = Array.isArray(payload.data) ? payload.data as Record<string, unknown>[] : [];
  return {
    data: rows.map((row, index) => {
      return {
      id: String(row.id ?? `mlb-prop-${index}`), name: String(row.player ?? row.name ?? 'Unknown player'), team: 'Pregame market',
      market: String(row.market ?? 'MLB prop'), line: typeof row.line === 'number' ? row.line : Number(row.line) || undefined,
      projection: typeof row.projection === 'number' ? row.projection : Number(row.projection) || undefined,
      fairProbabilityOver: typeof row.fair_probability_over === 'number' ? row.fair_probability_over : Number(row.fair_probability_over) || undefined,
      overOdds: typeof row.over_odds === 'number' ? row.over_odds : Number(row.over_odds) || undefined,
      underOdds: typeof row.under_odds === 'number' ? row.under_odds : Number(row.under_odds) || undefined,
      bookCount: typeof row.book_count === 'number' ? row.book_count : Number(row.book_count) || undefined,
      game_id: typeof row.event_id === 'string' ? row.event_id : undefined, game: typeof row.game === 'string' ? row.game : undefined,
      date: typeof row.taken_at === 'string' ? row.taken_at : undefined, takenAt: typeof row.taken_at === 'string' ? row.taken_at : undefined,
    };
    }),
    message: payload.message,
  };
}

export async function getMLBTeams(force = false): Promise<MLBTeam[]> {
  const payload = await fetchData('/api/mlb/teams/stats?limit=50', force);
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function getMLBRosters(force = false): Promise<MLBTeamRoster[]> {
  const payload = await fetchData('/api/mlb/rosters', force);
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function getMLBMatchups(force = false): Promise<MLBMatchup[]> {
  const payload = await fetchData('/api/mlb/matchups', force);
  return Array.isArray(payload.data) ? payload.data : [];
}
