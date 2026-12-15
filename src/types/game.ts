export type TrendCategory =
  | 'Memes & Internet'
  | 'Pop Culture & Movies'
  | 'Sports & Gaming'
  | 'News & Tech';

export type DecadeLabel = '2000s' | '2010s' | '2020s';

export type EraFilter = 'all' | DecadeLabel;

export interface TrendEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: TrendCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  coTrending: [string, string];
  blurb: string;
}

export type Stage = 'year' | 'month' | 'day' | 'round_summary';

export type TumblerTone = 'mint' | 'amber' | 'coral' | 'locked' | 'active';

export type GameMode = 'daily' | 'unlimited' | 'packs' | 'archive';

export type DifficultyMode = 'easy' | 'medium' | 'hard';

export type PackId =
  | 'memes-internet'
  | 'pop-culture-movies'
  | 'sports-gaming'
  | 'news-tech'
  | 'classics-2000s'
  | 'throwback-2010s'
  | 'era-2020s';

export interface PackDefinition {
  id: PackId;
  title: string;
  subtitle: string;
  accent: 'mint' | 'amber';
  filterType: 'category' | 'decade';
  filterValue: TrendCategory | DecadeLabel;
}

export interface RoundProgress {
  trendId: string;
  roundIndex: number; // 0..4 (4 = Boss Round)
  isBoss: boolean;
  stage: Stage;
  yearGuesses: number[];
  yearLocked: number | null;
  yearScore: number;
  yearTone: TumblerTone | null;
  yearDirectionHint: 'earlier' | 'later' | null;
  minValidYear: number;
  maxValidYear: number;
  eliminatedDecades?: DecadeLabel[];
  monthGuesses: number[]; // 1..12
  monthLocked: number | null;
  monthScore: number;
  monthTone: TumblerTone | null;
  monthDirectionHint: 'earlier' | 'later' | null;
  minValidMonth: number;
  maxValidMonth: number;
  coTrendingRevealed: boolean;
  dayGuess: number | null; // 1..31
  dayScore: number;
  dayTone: TumblerTone | null;
  daysOff: number | null;
  totalRoundScore: number;
  completed: boolean;
}

export interface GauntletSession {
  mode: 'daily' | 'archive' | 'pack';
  key: string; // e.g., YYYY-MM-DD for daily/archive, or packId
  difficulty?: DifficultyMode;
  dateLabel?: string; // YYYY-MM-DD
  dayNumber?: number;
  packId?: PackId;
  trends: TrendEntry[];
  currentRoundIndex: number;
  rounds: RoundProgress[];
  completed: boolean;
  totalScore: number;
  dailyPar: number;
  xpAwarded: boolean;
  startedAt: string;
  completedAt?: string;
}

export interface DailyCompletionRecord {
  date: string; // YYYY-MM-DD
  dayNumber: number;
  difficulty?: DifficultyMode;
  totalScore: number;
  dailyPar: number;
  roundSummaries: {
    trendId: string;
    title?: string;
    date?: string;
    yearTone: TumblerTone;
    monthTone: TumblerTone;
    dayTone: TumblerTone;
    yearGuessesCount: number;
    monthGuessesCount: number;
    daysOff: number;
    score: number;
    decade: DecadeLabel;
    category: TrendCategory;
  }[];
  completedAt: string;
}

export interface PackProgressRecord {
  completions: number;
  bestScore: number;
  lastScore: number;
  seenIds: string[];
}

export interface UnlimitedStats {
  sessionStreak: number;
  bestSessionStreak: number;
  totalPlayed: number;
  totalScore: number;
  seenIds: string[];
  eraFilter: EraFilter;
}

export interface EraAccuracyStat {
  played: number;
  totalScore: number;
  maxPossibleScore: number;
  totalDaysOff: number;
}

export interface CareerStats {
  xp: number;
  currentStreak: number;
  maxStreak: number;
  streakFreezes: number; // 0..2
  lastDailyCompletedDate: string | null;
  totalRoundsPlayed: number;
  exactDayLocks: number;
  firstTryYears: number;
  totalDaysOffSum: number;
  eraStats: Record<DecadeLabel, EraAccuracyStat>;
}

export interface UserProfile {
  version: 1;
  difficulty?: DifficultyMode;
  hasCompletedTutorial: boolean;
  soundEnabled: boolean;
  career: CareerStats;
  dailyRecords: Record<string, DailyCompletionRecord>;
  archiveRecords: Record<string, DailyCompletionRecord>;
  activeSessions: Record<string, GauntletSession>;
  packProgress: Record<PackId, PackProgressRecord>;
  unlimited: UnlimitedStats;
}

export interface ChallengeParams {
  score: number;
  day: string;
  from: 'daily' | 'archive';
}
