// GymTracker — 1RM Calculator Engine
// Equivalent to Android ViewModel + calculation functions
// Formulas: Epley, Brzycki, Lombardi, O'Conner + Average

export interface OneRMFormula {
  name: string;
  key: 'epley' | 'brzycki' | 'lombardi' | 'oconner' | 'average';
  description: string;
  calculate: (weight: number, reps: number) => number;
}

export interface OneRMResult {
  formula: string;
  formulaKey: string;
  value: number;
  description: string;
}

export interface OneRMCalculation {
  id: string;
  exercise: string;
  weight: number;
  reps: number;
  unit: 'kg' | 'lbs';
  results: OneRMResult[];
  average: number;
  date: string; // ISO string
}

export interface RepMaxRow {
  reps: number;
  percentage: number;
  weight: number;
}

// ─── Formulas ────────────────────────────────────────────────────────────────

export const FORMULAS: OneRMFormula[] = [
  {
    name: 'Epley',
    key: 'epley',
    description: 'weight × (1 + reps/30)',
    calculate: (w, r) => (r === 1 ? w : w * (1 + r / 30)),
  },
  {
    name: 'Brzycki',
    key: 'brzycki',
    description: 'weight × (36 / (37 - reps))',
    calculate: (w, r) => (r === 1 ? w : w * (36 / (37 - r))),
  },
  {
    name: 'Lombardi',
    key: 'lombardi',
    description: 'weight × reps^0.10',
    calculate: (w, r) => (r === 1 ? w : w * Math.pow(r, 0.1)),
  },
  {
    name: "O'Conner",
    key: 'oconner',
    description: 'weight × (1 + 0.025 × reps)',
    calculate: (w, r) => (r === 1 ? w : w * (1 + 0.025 * r)),
  },
];

// ─── Calculation ─────────────────────────────────────────────────────────────

export function calculate1RM(weight: number, reps: number): OneRMResult[] {
  if (weight <= 0 || reps <= 0) return [];

  const results: OneRMResult[] = FORMULAS.map((f) => ({
    formula: f.name,
    formulaKey: f.key,
    value: Math.round(f.calculate(weight, reps) * 10) / 10,
    description: f.description,
  }));

  const avg = results.reduce((sum, r) => sum + r.value, 0) / results.length;
  results.push({
    formula: 'Average',
    formulaKey: 'average',
    value: Math.round(avg * 10) / 10,
    description: 'Mean of all formulas',
  });

  return results;
}

export function getAverageOneRM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  const results = calculate1RM(weight, reps);
  const avg = results.find((r) => r.formulaKey === 'average');
  return avg ? avg.value : 0;
}

// ─── Rep Max Table ────────────────────────────────────────────────────────────

// Standard percentages of 1RM for each rep count (Prilepin / Zatsiorsky table)
const REP_MAX_PERCENTAGES: Record<number, number> = {
  1: 100,
  2: 95,
  3: 93,
  4: 90,
  5: 87,
  6: 85,
  7: 83,
  8: 80,
  9: 77,
  10: 75,
  11: 73,
  12: 70,
  13: 68,
  14: 65,
  15: 63,
};

export function getRepMaxTable(oneRM: number): RepMaxRow[] {
  return Object.entries(REP_MAX_PERCENTAGES).map(([reps, pct]) => ({
    reps: parseInt(reps),
    percentage: pct,
    weight: Math.round((oneRM * pct) / 100 / 2.5) * 2.5, // round to nearest 2.5
  }));
}

// ─── Weight-vs-Reps Curve ─────────────────────────────────────────────────────

export interface CurvePoint {
  reps: number;
  weight: number;
}

export function getWeightRepsCurve(oneRM: number): CurvePoint[] {
  return Array.from({ length: 15 }, (_, i) => {
    const reps = i + 1;
    const pct = REP_MAX_PERCENTAGES[reps] ?? 60;
    return {
      reps,
      weight: Math.round((oneRM * pct) / 100 / 2.5) * 2.5,
    };
  });
}

// ─── Accuracy indicator ───────────────────────────────────────────────────────

export type AccuracyLevel = 'high' | 'medium' | 'low';

export function getAccuracy(reps: number): AccuracyLevel {
  if (reps <= 3) return 'high';
  if (reps <= 8) return 'medium';
  return 'low';
}

export function getAccuracyPercent(reps: number): number {
  if (reps === 1) return 100;
  if (reps <= 3) return 95;
  if (reps <= 6) return 85;
  if (reps <= 10) return 75;
  return 60;
}

// ─── Unit conversion ─────────────────────────────────────────────────────────

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 10) / 10;
}

// ─── History Storage ──────────────────────────────────────────────────────────

const HISTORY_KEY = 'gt_1rm_history';
const MAX_HISTORY = 20;

export function getOneRMHistory(): OneRMCalculation[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOneRMCalculation(calc: Omit<OneRMCalculation, 'id'>): OneRMCalculation {
  const history = getOneRMHistory();
  const newCalc: OneRMCalculation = {
    ...calc,
    id: `1rm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  };
  const updated = [newCalc, ...history].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return newCalc;
}

export function deleteOneRMCalculation(id: string): void {
  const history = getOneRMHistory().filter((c) => c.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export function clearOneRMHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}

// ─── 1RM Settings ─────────────────────────────────────────────────────────────

export interface OneRMSettings {
  defaultFormula: 'epley' | 'brzycki' | 'lombardi' | 'oconner' | 'average';
  unit: 'kg' | 'lbs';
  showAllFormulas: boolean;
  autoSave: boolean;
}

const SETTINGS_KEY = 'gt_1rm_settings';

export const DEFAULT_1RM_SETTINGS: OneRMSettings = {
  defaultFormula: 'average',
  unit: 'kg',
  showAllFormulas: true,
  autoSave: true,
};

export function getOneRMSettings(): OneRMSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_1RM_SETTINGS, ...JSON.parse(raw) } : DEFAULT_1RM_SETTINGS;
  } catch {
    return DEFAULT_1RM_SETTINGS;
  }
}

export function saveOneRMSettings(settings: Partial<OneRMSettings>): void {
  const current = getOneRMSettings();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, ...settings }));
}
