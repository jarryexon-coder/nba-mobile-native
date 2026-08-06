export type ScreenBlueprint = {
  sections: { title: string; items: string[] }[];
  primaryAction: string;
};

export const screenBlueprints: Record<string, ScreenBlueprint> = {
  'ai-generators': { primaryAction: 'Create insight', sections: [{ title: 'Generators', items: ['Daily pick generator', 'AI combo builder', 'Prop analyzer'] }, { title: 'How it works', items: ['Choose a sport and market', 'Set your confidence target', 'Review the generated insight'] }] },
  'ai-parlay': { primaryAction: 'Generate suggestions', sections: [{ title: 'Suggestion types', items: ['High confidence', 'Best value', 'Balanced risk'] }, { title: 'Controls', items: ['Sport and market filters', 'Leg count', 'Confidence threshold'] }] },
  'advanced-analytics': { primaryAction: 'Run analysis', sections: [{ title: 'Analysis tools', items: ['Player comparison', 'Matchup edge', 'Projection breakdown'] }, { title: 'Saved views', items: ['Top opportunities', 'Recent searches'] }] },
  'all-access-hub': { primaryAction: 'Explore all tools', sections: [{ title: 'Your workspace', items: ['Live data', 'AI tools', 'Premium insights'] }] },
  'analytics-dashboard': { primaryAction: 'Refresh dashboard', sections: [{ title: 'At a glance', items: ['Top projected players', 'Biggest line movement', 'Highest-confidence picks'] }, { title: 'Explore', items: ['Advanced analytics', 'Correlation explorer', 'Season trends'] }] },
  'correlation-explorer': { primaryAction: 'Find correlations', sections: [{ title: 'Compare outcomes', items: ['Select players or teams', 'View historical relationship', 'Review correlated legs'] }] },
  'daily-picks': { primaryAction: 'Generate daily picks', sections: [{ title: 'Today’s board', items: ['Top confidence', 'Best edge', 'Newly added'] }, { title: 'Filters', items: ['Sport', 'Stat type', 'Confidence'] }] },
  'fantasy-hub': { primaryAction: 'Optimize lineup', sections: [{ title: 'Fantasy tools', items: ['Lineup builder', 'Player projections', 'Value rankings'] }, { title: 'Game day', items: ['Injury news', 'Starting lineups'] }] },
  'live-games': { primaryAction: 'Refresh scores', sections: [{ title: 'Live now', items: ['Scoreboard', 'Play-by-play', 'Key moments'] }, { title: 'Game details', items: ['Team trends', 'Betting lines', 'Broadcast information'] }] },
  'kalshi-predictions': { primaryAction: 'View markets', sections: [{ title: 'Prediction markets', items: ['Featured markets', 'Market probabilities', 'Recent movement'] }] },
  'match-analytics': { primaryAction: 'Compare matchup', sections: [{ title: 'Matchup breakdown', items: ['Head-to-head', 'Offense versus defense', 'Key injuries'] }] },
  'nba-dashboard': { primaryAction: 'View NBA data', sections: [{ title: 'NBA overview', items: ['Today’s games', 'Top performers', 'Team standings'] }] },
  'ncaab': { primaryAction: 'Browse teams', sections: [{ title: 'College basketball', items: ['Team rankings', 'Conferences', 'Players and schedules'] }] },
  'newsdesk': { primaryAction: 'Refresh headlines', sections: [{ title: 'Latest news', items: ['Breaking stories', 'Injury reports', 'Beat writer updates'] }] },
  'parlay-analytics': { primaryAction: 'Analyze combo', sections: [{ title: 'Combo analysis', items: ['Correlation score', 'Leg confidence', 'Payout estimate'] }] },
  'parlay-architect': { primaryAction: 'Build combo', sections: [{ title: 'Combo builder', items: ['Select a game', 'Add legs', 'Review combined edge'] }] },
  'player-detail': { primaryAction: 'Follow player', sections: [{ title: 'Player profile', items: ['Season averages', 'Recent form', 'Available props'] }] },
  'player-props': { primaryAction: 'Find props', sections: [{ title: 'Prop board', items: ['Best value', 'Over/under lines', 'Confidence score'] }, { title: 'Filters', items: ['Sport', 'Player', 'Stat'] }] },
  'player-stats': { primaryAction: 'View leaderboards', sections: [{ title: 'Player performance', items: ['Season leaders', 'Recent form', 'Team splits'] }] },
  'predictions': { primaryAction: 'View outcomes', sections: [{ title: 'Prediction tracking', items: ['Open predictions', 'Resolved outcomes', 'Accuracy trend'] }] },
  'prediction-detail': { primaryAction: 'Review prediction', sections: [{ title: 'Prediction details', items: ['Reasoning', 'Confidence', 'Outcome tracking'] }] },
  'prizepicks': { primaryAction: 'Browse entries', sections: [{ title: 'PrizePicks research', items: ['Available lines', 'Stat projections', 'Value opportunities'] }] },
  'props-details': { primaryAction: 'Save prop', sections: [{ title: 'Prop breakdown', items: ['Line and projection', 'Recent performance', 'Analysis notes'] }] },
  'same-game-parlay': { primaryAction: 'Create combo', sections: [{ title: 'Same-game combo', items: ['Game markets', 'Player legs', 'Combined confidence'] }] },
  'season-stats': { primaryAction: 'Compare seasons', sections: [{ title: 'Season analysis', items: ['League leaders', 'Team rankings', 'Stat splits'] }] },
  'sports-wire': { primaryAction: 'Refresh feed', sections: [{ title: 'SportsWire', items: ['Breaking news', 'Injury dashboard', 'Bookmarks'] }] },
  'subscription': { primaryAction: 'Manage plan', sections: [{ title: 'Membership', items: ['Current plan', 'Included tools', 'Billing details'] }] },
  'team-rosters': { primaryAction: 'Select team', sections: [{ title: 'Rosters', items: ['Team players', 'Positions', 'Player availability'] }] },
};
