import { authenticatedFetch, PYTHON_API_BASE as API_BASE } from './apiConfig';

export type MLBStatMap = Record<string, number | undefined>;
export type MLBPlayer = { id: string; name: string; team: string; position: string; games_played: number; stats: MLBStatMap; projections: MLBStatMap; model?: { version: string; batting_modifier: number; strikeout_modifier: number; statcast_metrics_available: boolean; formula: string } };
export type MLBProp = { id: string; name: string; team: string; market: string; line?: number; projection?: number; edge?: number; odds?: string | number; game_id?: string; game?: string; date?: string; modelVersion?: string; modelStatus?: string; selectedSide?: string; modelProbability?: number; expectedValue?: number; candidate?: boolean; eligibleForLiveRecommendation?: boolean };
export type MLBTeam = { id: string; name: string; team: string; record: string; stats: MLBStatMap };
export type MLBRosterPlayer = { id: string; name: string; position: string; jersey: string; bats_throws: string; games_played: number; stats: MLBStatMap; projections: MLBStatMap };
export type MLBTeamRoster = { id: string; name: string; abbreviation: string; league: string; division: string; players: MLBRosterPlayer[] };
export type MLBMatchupSide = { id: string; name: string; abbreviation: string; projected_runs?: number; players: MLBPlayer[] };
export type MLBMatchup = { id: string; date?: string; status?: string; venue?: string; away: MLBMatchupSide; home: MLBMatchupSide; projection_method: string };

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
  const payload = await fetchData('/api/live-props?sport=mlb&model=mlb-v2', force);
  const rows = Array.isArray(payload.data) ? payload.data as Record<string, unknown>[] : [];
  return {
    data: rows.map((row, index) => {
      const model = row.model_v2 && typeof row.model_v2 === 'object' && !Array.isArray(row.model_v2) ? row.model_v2 as Record<string, unknown> : {};
      return {
      id: String(row.id ?? `mlb-prop-${index}`), name: String(row.player ?? row.name ?? 'Unknown player'), team: String(row.team ?? ''),
      market: String(row.market ?? 'MLB prop'), line: typeof row.line === 'number' ? row.line : Number(row.line) || undefined,
      projection: typeof row.projection === 'number' ? row.projection : Number(row.projection) || undefined,
      edge: typeof row.edge === 'number' ? row.edge : Number(row.edge) || undefined, odds: typeof row.odds === 'number' || typeof row.odds === 'string' ? row.odds : undefined,
      game_id: typeof row.game_id === 'string' ? row.game_id : undefined, game: typeof row.game === 'string' ? row.game : undefined,
      date: typeof row.commence_time === 'string' ? row.commence_time : undefined,
      modelVersion: typeof model.model_version === 'string' ? model.model_version : undefined,
      modelStatus: typeof model.model_status === 'string' ? model.model_status : undefined,
      selectedSide: typeof model.selected_side === 'string' ? model.selected_side : undefined,
      modelProbability: typeof model.selected_probability === 'number' ? model.selected_probability : undefined,
      expectedValue: typeof model.expected_value === 'number' ? model.expected_value : undefined,
      candidate: model.candidate === true,
      eligibleForLiveRecommendation: model.eligible_for_live_recommendation === true,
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
