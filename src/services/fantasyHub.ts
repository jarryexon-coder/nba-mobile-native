import { authenticatedFetch, PYTHON_API_BASE } from './apiConfig';
import { getMLBPlayers } from './mlbData';
import { getPlayers, Player } from './playerData';

export type FantasySport = 'nba' | 'mlb' | 'nfl';
export type DraftPick = { id: string; name: string; team: string; position: string; projection?: number; salary?: number; value?: number; rank?: number; adp?: number; positionAdp?: string; depthPosition?: string; salarySource?: string; projectionSource?: string };
export type SleeperLeague = {
  id: string;
  name: string;
  sport?: string;
  season?: string;
  status?: string;
  totalRosters: number;
  memberCount: number;
  draftCount: number;
  rosters: { id: string; owner: string; playerCount: number; starterCount: number; wins: number; losses: number }[];
};

const playerKey = (name: string, team: string) => `${name.trim().toLowerCase()}|${team.trim().toLowerCase()}`;

// Set these to the canonical IDs from sleeper.com/leagues/<league-id>, not /i/<invite-code>.
const sleeperLeagueIds: Partial<Record<FantasySport, string>> = {
  nfl: '1389886438803243008',
  nba: '1332292663679934464',
};

export async function getFantasyHubPlayers(sport: FantasySport): Promise<Player[]> {
  if (sport === 'mlb') {
    const players = await getMLBPlayers('projections');
    return players.map(player => ({ id: player.id, name: player.name, team: player.team, position: player.position, projection: player.projections.hits, fantasyPoints: player.projections.hits, stats: Object.fromEntries(Object.entries(player.stats).filter(([, value]) => typeof value === 'number')) as Record<string, number> }));
  }
  return getPlayers(sport);
}

export async function getDraftRankings(sport: FantasySport): Promise<DraftPick[]> {
  const endpoint = sport === 'nfl' || sport === 'nba' ? `/api/draft/board?sport=${sport}` : `/api/draft/rankings?sport=${sport}&limit=30`;
  let response = await authenticatedFetch(`${PYTHON_API_BASE}${endpoint}&_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    // Existing ranks remain available if a Tank01 sport feed is temporarily unavailable.
    response = await authenticatedFetch(`${PYTHON_API_BASE}/api/draft/rankings?sport=${sport}&limit=30&_t=${Date.now()}`);
    const fallback = await response.json().catch(() => ({}));
    if (!response.ok || fallback.success === false) throw new Error(fallback.error || payload.error || `Draft rankings are unavailable (${response.status}).`);
    return mapDraftRows(Array.isArray(fallback.data) ? fallback.data : []);
  }
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return mapDraftRows(rows);
}

function mapDraftRows(rows: Record<string, unknown>[]): DraftPick[] {
  const unique = new Map<string, DraftPick>();
  rows.forEach((item, index) => {
    const name = String(item.name ?? 'Unknown player');
    const team = String(item.team ?? '—');
    const pick: DraftPick = { id: String(item.playerId ?? item.id ?? playerKey(name, team)), name, team, position: String(item.position ?? '—'), projection: Number(item.projectedPoints ?? item.projection) || undefined, salary: Number(item.salary) || undefined, value: Number(item.valueScore ?? item.value) || undefined, rank: Number(item.expertRank ?? item.rank) || index + 1, adp: Number(item.adp ?? item.overallADP) || undefined, positionAdp: typeof item.positionAdp === 'string' ? item.positionAdp : typeof item.posADP === 'string' ? item.posADP : undefined, depthPosition: typeof item.depthPosition === 'string' ? item.depthPosition : undefined, salarySource: typeof item.salarySource === 'string' ? item.salarySource : undefined, projectionSource: typeof item.projectionSource === 'string' ? item.projectionSource : undefined };
    const key = playerKey(name, team);
    const existing = unique.get(key);
    if (!existing || (pick.projection ?? 0) > (existing.projection ?? 0) || ((pick.projection ?? 0) === (existing.projection ?? 0) && (pick.rank ?? Infinity) < (existing.rank ?? Infinity))) unique.set(key, pick);
  });
  return [...unique.values()];
}

export async function getSleeperLeague(sport: FantasySport): Promise<SleeperLeague | undefined> {
  const leagueId = sleeperLeagueIds[sport];
  if (!leagueId) return undefined;
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/sleeper/leagues/${leagueId}/overview?_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) throw new Error(payload.error || `Sleeper league is unavailable (${response.status}).`);
  const league = payload.league as Record<string, unknown>;
  const rosters = Array.isArray(payload.rosters) ? payload.rosters : [];
  const members = Array.isArray(payload.members) ? payload.members : [];
  const drafts = Array.isArray(payload.drafts) ? payload.drafts : [];
  return {
    id: String(league.id ?? leagueId), name: String(league.name ?? 'Sleeper league'), sport: typeof league.sport === 'string' ? league.sport : undefined,
    season: typeof league.season === 'string' ? league.season : undefined, status: typeof league.status === 'string' ? league.status : undefined,
    totalRosters: Number(league.total_rosters) || rosters.length, memberCount: members.length, draftCount: drafts.length,
    rosters: rosters.map((roster: Record<string, unknown>) => ({ id: String(roster.id ?? 'roster'), owner: String(roster.owner ?? 'Unassigned roster'), playerCount: Number(roster.player_count) || 0, starterCount: Number(roster.starter_count) || 0, wins: Number(roster.wins) || 0, losses: Number(roster.losses) || 0 })),
  };
}
