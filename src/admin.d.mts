export interface AdminScoreRow {
  rank?: number;
  sessionId?: string;
  playerName: string;
  score: number;
  rawCorrect: number;
  totalQuestions: number;
  easyCorrect: number;
  mediumCorrect: number;
  hardCorrect: number;
  maxStreak: number;
  totalTimeMs: number;
  createdAt?: string;
}

export function timingSafeEqualStr(a: string, b: string): boolean;
export function extractAdminPassword(
  headers: Headers | Record<string, string | string[] | undefined>
): string;
export function formatCsvCell(value: unknown): string;
export function buildScoresCsv(entries: AdminScoreRow[]): string;
export function isLikelyTestPlayerName(name: string): boolean;
