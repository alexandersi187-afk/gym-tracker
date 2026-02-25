// GymTracker — Goals Engine
// Types, localStorage storage, and progress calculation for workout goals.

import type { WorkoutSession } from './types';
import { getSessions } from './storage';

// ─── Types ────────────────────────────────────────────────────────────────────

export type GoalType = 'weight' | 'reps' | 'sessions';
export type GoalPriority = 'high' | 'medium' | 'low';
export type GoalStatus = 'active' | 'achieved' | 'overdue';

export interface Goal {
  id: string;
  title: string;
  type: GoalType;
  exerciseName?: string;   // for weight / reps goals
  currentValue: number;    // last known value (auto-updated)
  targetValue: number;
  targetDate: string;      // YYYY-MM-DD
  priority: GoalPriority;
  status: GoalStatus;
  createdAt: number;       // timestamp
  achievedAt?: number;     // timestamp when first achieved
  note?: string;
}

// ─── Storage ──────────────────────────────────────────────────────────────────

const GOALS_KEY = 'gymtracker_goals';

export function getAllGoals(): Goal[] {
  try {
    return JSON.parse(localStorage.getItem(GOALS_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function saveGoals(goals: Goal[]): void {
  localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
}

export function saveGoal(goal: Goal): void {
  const goals = getAllGoals();
  const idx = goals.findIndex((g) => g.id === goal.id);
  if (idx >= 0) goals[idx] = goal;
  else goals.push(goal);
  saveGoals(goals);
}

export function deleteGoal(id: string): void {
  saveGoals(getAllGoals().filter((g) => g.id !== id));
}

function goalId(): string {
  return `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createGoal(data: Omit<Goal, 'id' | 'createdAt' | 'status' | 'currentValue'>): Goal {
  const current = computeCurrentValue(data.type, data.exerciseName);
  const goal: Goal = {
    ...data,
    id: goalId(),
    createdAt: Date.now(),
    currentValue: current,
    status: 'active',
  };
  saveGoal(goal);
  return goal;
}

// ─── Progress calculation ─────────────────────────────────────────────────────

/** Returns 0–100 percentage of goal completion. */
export function goalProgress(goal: Goal): number {
  if (goal.targetValue <= 0) return 0;
  return Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
}

/** Returns the color class based on progress. */
export function progressColor(pct: number): string {
  if (pct >= 80) return '#10B981'; // green
  if (pct >= 50) return '#F59E0B'; // yellow
  return '#EF4444';                // red
}

/** Compute the current value for a goal type from stored sessions. */
export function computeCurrentValue(type: GoalType, exerciseName?: string): number {
  const sessions = getSessions().filter((s) => s.finishedAt);
  if (type === 'sessions') return sessions.length;

  if (!exerciseName) return 0;

  // Collect all completed sets for this exercise across all sessions
  let best = 0;
  for (const session of sessions) {
    for (const ex of session.exercises) {
      if (ex.exerciseName !== exerciseName) continue;
      for (const set of ex.sets) {
        if (!set.completed) continue;
        if (type === 'weight' && set.weight > best) best = set.weight;
        if (type === 'reps'   && set.reps   > best) best = set.reps;
      }
    }
  }
  return best;
}

/** Estimate days until goal is reached based on current progress rate. */
export function estimateDaysToGoal(goal: Goal, sessions: WorkoutSession[]): number | null {
  if (goal.type !== 'weight' && goal.type !== 'reps') return null;
  if (!goal.exerciseName) return null;

  // Collect (date, value) pairs for this exercise
  const points: { date: number; value: number }[] = [];
  for (const session of sessions) {
    if (!session.finishedAt) continue;
    for (const ex of session.exercises) {
      if (ex.exerciseName !== goal.exerciseName) continue;
      let best = 0;
      for (const set of ex.sets) {
        if (!set.completed) continue;
        const v = goal.type === 'weight' ? set.weight : set.reps;
        if (v > best) best = v;
      }
      if (best > 0) points.push({ date: session.finishedAt, value: best });
    }
  }

  if (points.length < 2) return null;
  points.sort((a, b) => a.date - b.date);

  // Linear regression slope (value per ms)
  const n = points.length;
  const sumX = points.reduce((s: number, p) => s + p.date, 0);
  const sumY = points.reduce((s: number, p) => s + p.value, 0);
  const sumXY = points.reduce((s: number, p) => s + p.date * p.value, 0);
  const sumX2 = points.reduce((s: number, p) => s + p.date * p.date, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

  if (slope <= 0) return null;
  const remaining = goal.targetValue - goal.currentValue;
  const msRemaining = remaining / slope;
  return Math.round(msRemaining / 86400000);
}

// ─── Auto-update goals after a workout ───────────────────────────────────────

/** Called after each workout finishes. Returns goals that were newly achieved. */
export function updateGoalsAfterWorkout(session: WorkoutSession): Goal[] {
  const goals = getAllGoals();
  const newlyAchieved: Goal[] = [];

  for (const goal of goals) {
    if (goal.status === 'achieved') continue;

    const newValue = computeCurrentValue(goal.type, goal.exerciseName);
    const wasAchieved = (goal.status as string) === 'achieved';
    goal.currentValue = newValue;

    const now = Date.now();
    const targetDate = new Date(goal.targetDate).getTime();
    const achieved = newValue >= goal.targetValue;

    if (achieved) {
      goal.status = 'achieved';
      goal.achievedAt = now;
      newlyAchieved.push(goal);
    } else if (!achieved && now > targetDate) {
      goal.status = 'overdue';
    } else if (!achieved) {
      goal.status = 'active';
    }
  }

  saveGoals(goals);
  return newlyAchieved;
}

/** Refresh all goal statuses (call on app load). */
export function refreshGoalStatuses(): void {
  const goals = getAllGoals();
  const now = Date.now();
  for (const goal of goals) {
    if (goal.status === 'achieved') continue;
    const newValue = computeCurrentValue(goal.type, goal.exerciseName);
    goal.currentValue = newValue;
    const targetDate = new Date(goal.targetDate).getTime();
    if (newValue >= goal.targetValue) {
      goal.status = 'achieved';
      if (!goal.achievedAt) goal.achievedAt = now;
    } else if (now > targetDate) {
      goal.status = 'overdue';
    } else {
      goal.status = 'active';
    }
  }
  saveGoals(goals);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getActiveGoals(): Goal[] {
  return getAllGoals().filter((g) => g.status === 'active');
}

export function getTopGoal(): Goal | null {
  const active = getActiveGoals().sort((a, b) => {
    const pOrder = { high: 0, medium: 1, low: 2 };
    return pOrder[a.priority] - pOrder[b.priority];
  });
  return active[0] ?? null;
}

export function daysUntil(dateStr: string): number {
  const target = new Date(dateStr).getTime();
  return Math.ceil((target - Date.now()) / 86400000);
}
