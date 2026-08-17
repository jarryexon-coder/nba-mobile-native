import { authenticatedFetch, PYTHON_API_BASE as API_BASE } from './apiConfig';

export type MLBStatMap = Record<string, number | undefined>;
export type MLBPlayer = { id: string; name: string; team: string; position: string; games_played: number; stats: MLBStatMap; projections: MLBStatMap; model?: { version: string; batting_modifier: number; strikeout_modifier: number; statcast_metrics_available: boolean; formula: string } };
export type MLBProp = { id: string; name: string; team: string; market: string; line?: number; projection?: number; edge?: number; odds?: string | number; game_id?: string; game?: string; date?: string };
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
  const payload = await fetchData('/api/mlb/players?view=props&limit=50', force);
  return { data: Array.isArray(payload.data) ? payload.data : [], message: payload.message };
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
