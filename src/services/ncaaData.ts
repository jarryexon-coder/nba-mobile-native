import { authenticatedFetch, PYTHON_API_BASE as API_BASE } from './apiConfig';
export type NCAASport = 'football' | 'basketball';
export type NCAAView = 'stats' | 'projections' | 'props';
export type NCAAPlayer = { id: string; name: string; team: string; position: string; market: string; line?: number; projection?: number; edge?: number; odds?: string; stats: Record<string, number | undefined> };
export type OpponentStrength = { team_id: string; team: string; record: string; win_percentage: number; opponent_strength: number; opponent_strength_label: string; games_sampled: number };

export async function getNCAAPlayers(sport: NCAASport, view: NCAAView): Promise<NCAAPlayer[]> {
  const response = await authenticatedFetch(`${API_BASE}/api/ncaa/${sport}/players?view=${view}&limit=50&_t=${Date.now()}`);
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(payload.error || `NCAA data is unavailable (${response.status})`);
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function getNCAAOpponentStrength(sport: NCAASport): Promise<OpponentStrength[]> {
  const providerSport = sport === 'football' ? 'ncaaf' : 'ncaab';
  const response = await authenticatedFetch(`${API_BASE}/api/insights/${providerSport}/opponent-strength?_t=${Date.now()}`);
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(payload.error || `Opponent strength is unavailable (${response.status})`);
  return Array.isArray(payload.data) ? payload.data : [];
}
