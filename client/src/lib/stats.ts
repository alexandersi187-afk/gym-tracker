// GymTracker — Statistics Engine
// Calculates all stats from WorkoutSession history stored in localStorage
// Equivalent to ViewModel + Repository pattern in Android

import { getSessions } from './storage';
import type { WorkoutSession } from './types';

export type Period = 'week' | 'month' | '3months' | 'year' | 'all';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function dateKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function periodStart(period: Period): number {
  const now = Date.now();
  switch (period) {
    case 'week':    return now - 7 * 86400000;
    case 'month':   return now - 30 * 86400000;
    case '3months': return now - 90 * 86400000;
    case 'year':    return now - 365 * 86400000;
    case 'all':     return 0;
  }
}

export function filterByPeriod(sessions: WorkoutSession[], period: Period): WorkoutSession[] {
  const cutoff = periodStart(period);
  return sessions.filter((s) => s.finishedAt && s.finishedAt >= cutoff);
}

// ─── Session volume ───────────────────────────────────────────────────────────

export function sessionTonnage(session: WorkoutSession): number {
  return session.exercises.reduce((total, ex) => {
    return total + ex.sets
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + s.weight * s.reps, 0);
  }, 0);
}

// ─── Summary Stats ────────────────────────────────────────────────────────────

export interface SummaryStats {
  totalWorkouts: number;
  totalTonnage: number;         // kg
  avgWorkoutsPerWeek: number;
  avgDurationMin: number;
  currentStreak: number;
  bestStreak: number;
  totalSets: number;
  totalReps: number;
}

export function calcSummaryStats(period: Period): SummaryStats {
  const all = getSessions().filter((s) => s.finishedAt);
  const filtered = filterByPeriod(all, period);

  const totalWorkouts = filtered.length;
  const totalTonnage = filtered.reduce((sum, s) => sum + sessionTonnage(s), 0);
  const totalSets = filtered.reduce(
    (sum, s) => sum + s.exercises.reduce((e, ex) => e + ex.sets.filter((set) => set.completed).length, 0),
    0
  );
  const totalReps = filtered.reduce(
    (sum, s) => sum + s.exercises.reduce((e, ex) => ex.sets.filter((set) => set.completed).reduce((r, set) => r + set.reps, 0) + e, 0),
    0
  );

  // Average duration
  const withDuration = filtered.filter((s) => s.durationSeconds);
  const avgDurationMin = withDuration.length
    ? Math.round(withDuration.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0) / withDuration.length / 60)
    : 0;

  // Average workouts per week (based on period span)
  const now = Date.now();
  const cutoff = periodStart(period);
  const spanWeeks = period === 'all'
    ? (all.length > 0 ? Math.max(1, (now - Math.min(...all.map((s) => s.startedAt))) / (7 * 86400000)) : 1)
    : (now - cutoff) / (7 * 86400000);
  const avgWorkoutsPerWeek = spanWeeks > 0 ? Math.round((totalWorkouts / spanWeeks) * 10) / 10 : 0;

  // Streaks (always calculated over all history, not filtered)
  const { currentStreak, bestStreak } = calcStreaks(all);

  return { totalWorkouts, totalTonnage, avgWorkoutsPerWeek, avgDurationMin, currentStreak, bestStreak, totalSets, totalReps };
}

// ─── Streaks ──────────────────────────────────────────────────────────────────

function calcStreaks(sessions: WorkoutSession[]): { currentStreak: number; bestStreak: number } {
  if (sessions.length === 0) return { currentStreak: 0, bestStreak: 0 };

  // Get unique workout days sorted descending
  const days = Array.from(new Set(sessions.map((s) => dateKey(s.finishedAt!)))).sort().reverse();

  const todayKey = dateKey(Date.now());
  const yesterdayKey = dateKey(Date.now() - 86400000);

  let currentStreak = 0;
  let bestStreak = 0;
  let streak = 0;
  let prevDay: string | null = null;

  // Current streak — start from today or yesterday
  const sortedAsc = [...days].reverse();
  for (let i = sortedAsc.length - 1; i >= 0; i--) {
    const d = sortedAsc[i];
    if (i === sortedAsc.length - 1) {
      if (d === todayKey || d === yesterdayKey) {
        currentStreak = 1;
        prevDay = d;
      } else {
        break;
      }
    } else {
      const prev = new Date(prevDay!);
      const curr = new Date(d);
      const diffDays = Math.round((prev.getTime() - curr.getTime()) / 86400000);
      if (diffDays === 1) {
        currentStreak++;
        prevDay = d;
      } else {
        break;
      }
    }
  }

  // Best streak — scan all days
  for (let i = 0; i < sortedAsc.length; i++) {
    if (i === 0) {
      streak = 1;
    } else {
      const prev = new Date(sortedAsc[i - 1]);
      const curr = new Date(sortedAsc[i]);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
      if (diffDays === 1) {
        streak++;
      } else {
        streak = 1;
      }
    }
    bestStreak = Math.max(bestStreak, streak);
  }

  return { currentStreak, bestStreak };
}

// ─── Tonnage over time ────────────────────────────────────────────────────────

export interface TonnagePoint {
  date: string;   // YYYY-MM-DD
  tonnage: number;
  workouts: number;
}

export function calcTonnageOverTime(period: Period): TonnagePoint[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);

  const map = new Map<string, { tonnage: number; workouts: number }>();
  for (const s of sessions) {
    const key = dateKey(s.finishedAt!);
    const existing = map.get(key) ?? { tonnage: 0, workouts: 0 };
    map.set(key, {
      tonnage: existing.tonnage + sessionTonnage(s),
      workouts: existing.workouts + 1,
    });
  }

  return Array.from(map.entries())
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Workout frequency (calendar heatmap data) ────────────────────────────────

export interface FrequencyPoint {
  date: string;
  count: number;
}

export function calcWorkoutFrequency(period: Period): FrequencyPoint[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);
  const map = new Map<string, number>();
  for (const s of sessions) {
    const key = dateKey(s.finishedAt!);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Weekly bar chart ─────────────────────────────────────────────────────────

export interface WeeklyBar {
  label: string;  // e.g. "Mon", "Tue" or "Jan 1"
  count: number;
  tonnage: number;
}

export function calcWeeklyBars(period: Period): WeeklyBar[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);

  if (period === 'week') {
    // Last 7 days
    const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const bars: WeeklyBar[] = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86400000);
      return { label: days[d.getDay()], count: 0, tonnage: 0 };
    });
    for (const s of sessions) {
      const d = new Date(s.finishedAt!);
      const daysAgo = Math.floor((Date.now() - s.finishedAt!) / 86400000);
      if (daysAgo < 7) {
        const idx = 6 - daysAgo;
        if (idx >= 0 && idx < 7) {
          bars[idx].count++;
          bars[idx].tonnage += sessionTonnage(s);
        }
      }
    }
    return bars;
  }

  // Group by week for longer periods
  const map = new Map<string, WeeklyBar>();
  for (const s of sessions) {
    const d = new Date(s.finishedAt!);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d);
    monday.setDate(diff);
    monday.setHours(0, 0, 0, 0);
    const key = monday.toISOString().slice(0, 10);
    const label = monday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    const existing = map.get(key) ?? { label, count: 0, tonnage: 0 };
    map.set(key, {
      label: existing.label,
      count: existing.count + 1,
      tonnage: existing.tonnage + sessionTonnage(s),
    });
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v)
    .slice(-16);
}

// ─── Exercise Progress ────────────────────────────────────────────────────────

export interface ExerciseProgressPoint {
  date: string;
  maxWeight: number;
  totalVolume: number;
  totalReps: number;
  sets: number;
}

export function calcExerciseProgress(exerciseName: string, period: Period): ExerciseProgressPoint[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);
  const result: ExerciseProgressPoint[] = [];

  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.exerciseName === exerciseName);
    if (!ex) continue;
    const completedSets = ex.sets.filter((s) => s.completed);
    if (completedSets.length === 0) continue;

    result.push({
      date: dateKey(session.finishedAt!),
      maxWeight: Math.max(...completedSets.map((s) => s.weight)),
      totalVolume: completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0),
      totalReps: completedSets.reduce((sum, s) => sum + s.reps, 0),
      sets: completedSets.length,
    });
  }

  return result.sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Muscle Group Breakdown ───────────────────────────────────────────────────

export interface MuscleBreakdown {
  muscleGroup: string;
  volume: number;
  sets: number;
  percentage: number;
}

export function calcMuscleBreakdown(period: Period): MuscleBreakdown[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);
  const map = new Map<string, { volume: number; sets: number }>();

  for (const session of sessions) {
    for (const ex of session.exercises) {
      const completedSets = ex.sets.filter((s) => s.completed);
      if (completedSets.length === 0) continue;
      const volume = completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0);
      const existing = map.get(ex.muscleGroup) ?? { volume: 0, sets: 0 };
      map.set(ex.muscleGroup, {
        volume: existing.volume + volume,
        sets: existing.sets + completedSets.length,
      });
    }
  }

  const total = Array.from(map.values()).reduce((sum, v) => sum + v.volume, 0);
  return Array.from(map.entries())
    .map(([muscleGroup, v]) => ({
      muscleGroup,
      volume: v.volume,
      sets: v.sets,
      percentage: total > 0 ? Math.round((v.volume / total) * 100) : 0,
    }))
    .sort((a, b) => b.volume - a.volume);
}

// ─── Top Exercises ────────────────────────────────────────────────────────────

export interface TopExercise {
  name: string;
  muscleGroup: string;
  maxWeight: number;
  totalVolume: number;
  sessions: number;
}

export function calcTopExercises(period: Period, limit = 5): TopExercise[] {
  const sessions = filterByPeriod(getSessions().filter((s) => s.finishedAt), period);
  const map = new Map<string, { muscleGroup: string; maxWeight: number; totalVolume: number; sessions: Set<string> }>();

  for (const session of sessions) {
    for (const ex of session.exercises) {
      const completedSets = ex.sets.filter((s) => s.completed);
      if (completedSets.length === 0) continue;
      const maxW = Math.max(...completedSets.map((s) => s.weight));
      const vol = completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0);
      const existing = map.get(ex.exerciseName);
      if (existing) {
        existing.maxWeight = Math.max(existing.maxWeight, maxW);
        existing.totalVolume += vol;
        existing.sessions.add(session.id);
      } else {
        map.set(ex.exerciseName, {
          muscleGroup: ex.muscleGroup,
          maxWeight: maxW,
          totalVolume: vol,
          sessions: new Set([session.id]),
        });
      }
    }
  }

  return Array.from(map.entries())
    .map(([name, v]) => ({
      name,
      muscleGroup: v.muscleGroup,
      maxWeight: v.maxWeight,
      totalVolume: v.totalVolume,
      sessions: v.sessions.size,
    }))
    .sort((a, b) => b.maxWeight - a.maxWeight)
    .slice(0, limit);
}

// ─── Personal Records ─────────────────────────────────────────────────────────

export interface PersonalRecord {
  exerciseName: string;
  muscleGroup: string;
  maxWeight: number;
  date: string;
}

export function calcPersonalRecords(): PersonalRecord[] {
  const sessions = getSessions().filter((s) => s.finishedAt);
  const map = new Map<string, { muscleGroup: string; maxWeight: number; date: string }>();

  for (const session of sessions) {
    for (const ex of session.exercises) {
      const completedSets = ex.sets.filter((s) => s.completed);
      if (completedSets.length === 0) continue;
      const maxW = Math.max(...completedSets.map((s) => s.weight));
      const existing = map.get(ex.exerciseName);
      if (!existing || maxW > existing.maxWeight) {
        map.set(ex.exerciseName, {
          muscleGroup: ex.muscleGroup,
          maxWeight: maxW,
          date: dateKey(session.finishedAt!),
        });
      }
    }
  }

  return Array.from(map.entries())
    .map(([exerciseName, v]) => ({ exerciseName, ...v }))
    .sort((a, b) => b.maxWeight - a.maxWeight);
}
