import { SubscriptionPlanId } from './subscriptions';

type AccessProfile = {
  isAdmin?: boolean;
  plan?: string;
  activePackages?: string[];
};

const superStatsFeatureIds = new Set([
  'fantasy-hub',
  'daily-picks',
  'predictions',
  'prediction-detail',
  'prizepicks',
  'kalshi-predictions',
  'ai-parlay',
  'sports-wire',
  'same-game-parlay',
  'parlay-architect',
  'advanced-analytics',
]);

export function planForFeature(featureId: string): SubscriptionPlanId | null {
  if (featureId.startsWith('mlb-')) return 'mlb';
  if (featureId.startsWith('nfl-')) return 'nfl';
  if (featureId.startsWith('nba-')) return 'nba';
  if (featureId.startsWith('ncaaf-') || featureId.startsWith('ncaab-')) return 'ncaa';
  return superStatsFeatureIds.has(featureId) ? 'superstats' : null;
}

export function hasPlanAccess(profile: AccessProfile | null | undefined, plan: SubscriptionPlanId | null): boolean {
  if (!plan) return true;
  if (profile?.isAdmin) return true;
  const packages = profile?.activePackages ?? (profile?.plan ? [profile.plan] : []);
  return packages.some(item => item.trim().toLowerCase() === plan);
}

export function labelForPlan(plan: SubscriptionPlanId): string {
  return plan === 'superstats' ? 'SuperStats Projections' : `${plan.toUpperCase()} Analytics`;
}
