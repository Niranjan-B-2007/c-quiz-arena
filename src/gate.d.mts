export const GATE_TTL_MS: number;

export interface PublicGateQuestion {
  prompt: string;
  options: string[];
}

export interface GateCheckResult {
  valid: boolean;
  hint: string | null;
}

export function pickRandomGateIndex(): number;
export function getPublicGateQuestion(index: number): PublicGateQuestion | null;
export function checkGateAnswer(questionIndex: number, selectedIndex: number): GateCheckResult;
