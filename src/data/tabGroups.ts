export type TabGroup = {
  id: 'mlb' | 'nfl' | 'nba' | 'ncaa' | 'supercharged' | 'settings';
  title: string;
  subtitle: string;
  icon: string;
  featureIds: string[];
};

export const tabGroups: Record<TabGroup['id'], TabGroup> = {
  mlb: {
    id: 'mlb', title: 'Major League Baseball', subtitle: 'Live player research, team rosters, daily matchups, projections, and props.', icon: 'sports-baseball',
    featureIds: ['mlb-rosters', 'mlb-projections', 'mlb-team-stats', 'mlb-matchups', 'mlb-player-props'],
  },
  nfl: {
    id: 'nfl', title: 'National Football League', subtitle: 'NFL roster research, projections, team context, matchups, and player props.', icon: 'sports-football',
    featureIds: ['nfl-dashboard', 'nfl-analytics', 'nfl-rosters-player-stats', 'nfl-projections', 'nfl-team-stats', 'nfl-daily-matchups', 'nfl-player-props'],
  },
  nba: {
    id: 'nba', title: 'National Basketball Association', subtitle: 'NBA roster research, projections, team context, matchups, and player props.', icon: 'sports-basketball',
    featureIds: ['nba-dashboard', 'nba-rosters-player-stats', 'nba-projections', 'nba-team-stats', 'nba-daily-matchups', 'nba-player-props'],
  },
  ncaa: {
    id: 'ncaa', title: 'NCAA Division I', subtitle: 'College football and basketball player stats, projections, and props.', icon: 'school',
    featureIds: ['ncaaf-player-stats', 'ncaaf-player-projections', 'ncaaf-player-props', 'ncaab-player-stats', 'ncaab-player-projections', 'ncaab-player-props'],
  },
  supercharged: {
    id: 'supercharged', title: 'Supercharged', subtitle: 'Your highest-impact picks, projections, and football analysis.', icon: 'bolt',
    featureIds: ['fantasy-hub', 'daily-picks', 'predictions', 'prizepicks', 'kalshi-predictions', 'ai-parlay', 'sports-wire', 'same-game-parlay', 'parlay-architect', 'advanced-analytics'],
  },
  settings: {
    id: 'settings', title: 'Settings', subtitle: 'Search, account controls, and helpful product information.', icon: 'settings',
    featureIds: ['login', 'search', 'settings', 'subscription', 'about', 'privacy-policy', 'tutorials'],
  },
};
