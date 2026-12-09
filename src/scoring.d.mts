export type Difficulty = "easy" | "medium" | "hard";

export const ROUND_ORDER: readonly Difficulty[];
export const QUESTIONS_PER_ROUND: number;
export const TOTAL_RANKED_QUESTIONS: number;
export const TIME_LIMITS_MS: Record<Difficulty, number>;
export const NETWORK_GRACE_MS: number;
export const BASE_POINTS: Record<Difficulty, number>;
export const MAX_SPEED_BONUS: number;
export const STREAK_STEP_BONUS: number;
export const MAX_STREAK_BONUS: number;

export interface BadgeMeta {
  id: string;
  title: string;
  desc: string;
}

export const BADGE_CATALOG: BadgeMeta[];

export interface ScoreInput {
  difficulty: Difficulty;
  isCorrect: boolean;
  clientTimedOut?: boolean;
  elapsedMs: number;
  currentStreak: number;
}

export interface ScoreOutcome {
  acceptedAsCorrect: boolean;
  timedOut: boolean;
  pointsEarned: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  nextStreak: number;
  countedTimeMs: number;
}

export interface TopicAnswerRecord {
  topic: string;
  isCorrect: boolean;
}

export interface TopicStat {
  topic: string;
  correct: number;
  total: number;
  accuracyPct: number;
}

export function evaluateRankedAnswer(input: ScoreInput): ScoreOutcome;
export function computeTopicBreakdown(records: TopicAnswerRecord[]): TopicStat[];
export function computeRankedXp(input: {
  rawCorrect: number;
  maxStreak: number;
  isFirstCompletion: boolean;
}): number;
export function evaluateUnlockedBadges(input: {
  existingBadgeIds: string[];
  rankedCompleted: number;
  rawCorrect: number;
  maxStreak: number;
  totalTimeMs: number;
  timeouts: number;
}): { allBadgeIds: string[]; newlyUnlocked: BadgeMeta[] };

export function selectBalancedRoundQuestions(
  rows: Array<{ id: number; code_snippet?: string | null; codeSnippet?: string | null }>,
  perRound?: number,
  rng?: () => number
): number[];
