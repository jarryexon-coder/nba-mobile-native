import { authenticatedFetch, PYTHON_API_BASE } from './apiConfig';

export type LedgerPrediction = {
  id: string;
  sport: 'mlb' | 'nfl' | 'nba';
  player: string;
  team?: string;
  market: string;
  game?: string;
  line: number;
  projection: number;
  confidence: number;
  edge: number;
  side: 'Over' | 'Under';
  odds?: number;
  source?: string;
};

export type CalibrationSummary = {
  settled_count: number;
  hit_rate: number | null;
  shrunk_hit_rate: number | null;
  calibrated: boolean;
};

export type Calibration = {
  overall: CalibrationSummary;
  markets: Record<string, CalibrationSummary>;
  minimum_sample: number;
};

export async function recordPredictionLedger(predictions: LedgerPrediction[]) {
  if (!predictions.length) return;
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/prediction-ledger/record`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ predictions }),
  });
  if (!response.ok) throw new Error(`Prediction tracking is unavailable (${response.status})`);
}

export async function getPredictionCalibration(sport: LedgerPrediction['sport']): Promise<Calibration> {
  const response = await authenticatedFetch(`${PYTHON_API_BASE}/api/prediction-ledger/calibration?sport=${sport}`);
  if (!response.ok) throw new Error(`Prediction calibration is unavailable (${response.status})`);
  return response.json() as Promise<Calibration>;
}
