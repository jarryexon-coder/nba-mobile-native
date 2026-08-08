import { authenticatedFetch, PYTHON_API_BASE } from './apiConfig';
import { GeneratedInsight } from './generator';

export type DailyPick = {
  id: string; player: string; team: string; position?: string; sport: string; stat: string;
  line?: number; projection?: number; confidence: number; edge?: number; type?: 'Over' | 'Under'; analysis: string; source?: string;
};

const number = (value: unknown): number | undefined => {
  const parsed = Number(value); return Number.isFinite(parsed) ? parsed : undefined;
};

function calibrateDailyPick(row: Record<string, unknown>, sport: string, index: number): DailyPick {
  const line = number(row.line); const rawProjection = number(row.projection ?? row.projected_value);
  const market = String(row.stat ?? row.market ?? 'Projection');
  const scale = sport === 'nba'
    ? market.toLowerCase().includes('point') ? 3 : market.toLowerCase().includes('rebound') || market.toLowerCase().includes('assist') ? 1.5 : 2
    : market.toLowerCase().includes('fantasy') ? 3 : 8;
  const weight = sport === 'nba' ? .72 : .58;
  const projection = line !== undefined && rawProjection !== undefined ? line + (rawProjection - line) * weight : rawProjection;
  const delta = line !== undefined && projection !== undefined ? projection - line : 0;
  const edge = 20 * Math.tanh(delta / scale);
  const providerConfidence = number(row.confidence);
  // A ceiling keeps provider/model inputs from presenting false certainty while
  // still allowing exceptionally strong NBA and NFL signals to stand out.
  const confidence = Math.round(Math.max(55, Math.min(92, 56 + Math.abs(edge) * 1.3 + (providerConfidence ? Math.max(0, Math.min(100, providerConfidence) - 50) * .24 : 0))));
  return {
    id: String(row.id ?? `daily-pick-${index}`), player: String(row.player ?? row.name ?? 'Pick'), team: String(row.team ?? '—'),
    position: typeof row.position === 'string' ? row.position : undefined, sport: String(row.sport ?? sport.toUpperCase()), stat: market,
    line, projection, confidence, edge, type: edge >= 0 ? 'Over' : 'Under',
    analysis: `Calibrated ${edge >= 0 ? 'over' : 'under'} lean from the current ${sport.toUpperCase()} projection and posted model line.`,
    source: typeof row.data_source === 'string' ? row.data_source : 'Railway daily-picks model',
  };
}

export async function getDailyPicks(sport: string): Promise<{ picks: DailyPick[]; date?: string; source: string }> {
  if (sport === 'mlb') {
    const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/mlb/players?view=props&limit=30&_t=${Date.now()}`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) throw new Error(payload.error || `MLB props are unavailable (${response.status}).`);
    const rows = Array.isArray(payload.data) ? payload.data : [];
    return {
      picks: rows.map((row: Record<string, unknown>, index: number) => {
        const line = number(row.line); const rawProjection = number(row.projection);
        // Shrink a season-rate forecast toward the prop line, then score the
        // calibrated difference. This keeps low-number markets from dominating.
        const projection = line !== undefined && rawProjection !== undefined ? line + (rawProjection - line) * .45 : rawProjection;
        const calibratedDelta = line !== undefined && projection !== undefined ? projection - line : 0;
        const edge = 20 * Math.tanh(calibratedDelta / .35);
        const type: 'Over' | 'Under' = edge >= 0 ? 'Over' : 'Under';
        const confidence = Math.round(Math.max(55, Math.min(92, 55 + Math.abs(edge) * 1.8)));
        return {
          id: String(row.id ?? `mlb-pick-${index}`), player: String(row.name ?? 'MLB player'), team: String(row.team ?? '—'), sport: 'MLB',
          stat: String(row.market ?? 'Player prop'), line, projection, confidence, edge, type,
          analysis: `Calibrated ${type.toLowerCase()} lean from the live BallDontLie MLB prop and season-context projection for ${String(row.game ?? 'today')}.`, source: 'BallDontLie MLB player props',
        };
      }).filter((pick: DailyPick) => {
        const market = pick.stat.toLowerCase();
        const standardMarket = ['hits', 'rbis', 'runs scored', 'total bases', 'pitcher strikeouts'].includes(market) || (market === 'home runs' && pick.line === .5);
        return standardMarket && pick.line !== undefined && pick.projection !== undefined && !/^player\s+(?:\d+|unknown)$/i.test(pick.player);
      }),
      date: new Date().toISOString().slice(0, 10), source: String(payload.source ?? 'BallDontLie MLB player props'),
    };
  }
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/picks?sport=${sport}&_t=${Date.now()}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) throw new Error(payload.message || payload.error || `Daily picks are unavailable (${response.status}).`);
  const data = payload.data && typeof payload.data === 'object' ? payload.data : payload;
  const rows = Array.isArray(data.picks) ? data.picks : [];
  return {
    picks: rows.map((row: Record<string, unknown>, index: number) => calibrateDailyPick(row, sport, index)).filter((pick: DailyPick) => pick.line !== undefined && pick.projection !== undefined && !/^player\s+(?:\d+|unknown)$/i.test(pick.player)),
    date: typeof data.date === 'string' ? data.date : undefined, source: String(payload.message ?? 'Railway API'),
  };
}

export function generatedToDailyPick(item: GeneratedInsight, sport: string): DailyPick {
  return { id: item.id, player: item.player, team: item.team, sport: sport.toUpperCase(), stat: item.market, line: item.line, projection: item.projection, confidence: item.confidence, edge: item.edge, type: item.edge >= 0 ? 'Over' : 'Under', analysis: item.reason, source: 'Generated from current season data' };
}
