import { authenticatedFetch, PYTHON_API_BASE as API_BASE } from './apiConfig';

export type GeneratedInsight = {
  id: string;
  player: string;
  team: string;
  market: string;
  line: number;
  projection: number;
  edge: number;
  confidence: number;
  reason: string;
};

export async function generateInsights(surface: 'predictions' | 'fantasy' | 'daily-picks' | 'prizepicks', sport = 'nba'): Promise<GeneratedInsight[]> {
  const response = await authenticatedFetch(`${API_BASE}/api/generator/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ surface, sport, count: 8 }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.success) throw new Error(payload.error || `Generation is unavailable (${response.status}).`);
  return Array.isArray(payload.data) ? payload.data as GeneratedInsight[] : [];
}
