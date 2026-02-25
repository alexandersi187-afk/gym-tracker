// GymTracker — Heat Map Data Engine
// Calculates workout intensity per day for GitHub-style heat map visualization

import { getSessions } from './storage';
import { getAllPRs } from './pr';
import type { WorkoutSession } from './types';

export type HeatMapMode = 'frequency' | 'tonnage' | 'duration';
export type HeatMapPeriod = 'week' | 'month' | 'year' | 'all';
export type ColorScheme = 'green' | 'blue' | 'orange';
export type WeekStart = 'mon' | 'sun';

export interface DayData {
  date: string;           // ISO date string YYYY-MM-DD
  timestamp: number;      // Unix ms
  workoutCount: number;   // number of workouts that day
  exerciseCount: number;  // total exercises across all workouts
  totalTonnage: number;   // total kg lifted
  totalDuration: number;  // total minutes
  sessionIds: string[];   // IDs of sessions on this day
  hasPR: boolean;         // personal record achieved this day
  intensity: 0 | 1 | 2 | 3 | 4; // 0=none, 1=light, 2=medium, 3=hard, 4=pr
}

export interface HeatMapSettings {
  mode: HeatMapMode;
  colorScheme: ColorScheme;
  showStreaks: boolean;
  weekStart: WeekStart;
}

export interface StreakInfo {
  current: number;
  best: number;
  streakDates: Set<string>; // dates that are part of current streak
}

const HEATMAP_SETTINGS_KEY = 'gt_heatmap_settings';

export function loadHeatMapSettings(): HeatMapSettings {
  try {
    const raw = localStorage.getItem(HEATMAP_SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { mode: 'frequency', colorScheme: 'green', showStreaks: true, weekStart: 'mon' };
}

export function saveHeatMapSettings(s: HeatMapSettings) {
  localStorage.setItem(HEATMAP_SETTINGS_KEY, JSON.stringify(s));
}

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function toDateStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateStrToTimestamp(s: string): number {
  return new Date(s + 'T00:00:00').getTime();
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toDateStr(d.getTime());
}

export function daysBetween(a: string, b: string): number {
  return Math.round((dateStrToTimestamp(b) - dateStrToTimestamp(a)) / 86400000);
}

export function getMonthRange(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const endDate = new Date(year, month + 1, 0);
  const end = toDateStr(endDate.getTime());
  return { start, end };
}

export function getWeekRange(weekStart: WeekStart): { start: string; end: string } {
  const today = new Date();
  const dow = today.getDay(); // 0=Sun
  const startOffset = weekStart === 'mon' ? (dow === 0 ? -6 : 1 - dow) : -dow;
  const start = new Date(today);
  start.setDate(today.getDate() + startOffset);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: toDateStr(start.getTime()), end: toDateStr(end.getTime()) };
}

// ─── Core data builder ────────────────────────────────────────────────────────

export function buildDayMap(sessions: WorkoutSession[]): Map<string, DayData> {
  const map = new Map<string, DayData>();

  for (const s of sessions) {
    if (!s.finishedAt) continue; // skip incomplete
    const dateStr = toDateStr(s.startedAt);

    if (!map.has(dateStr)) {
      map.set(dateStr, {
        date: dateStr,
        timestamp: dateStrToTimestamp(dateStr),
        workoutCount: 0,
        exerciseCount: 0,
        totalTonnage: 0,
        totalDuration: 0,
        sessionIds: [],
        hasPR: false,
        intensity: 0,
      });
    }

    const day = map.get(dateStr)!;
    day.workoutCount += 1;
    day.sessionIds.push(s.id);

    for (const ex of s.exercises) {
      day.exerciseCount += 1;
      for (const set of ex.sets) {
        if (set.completed) {
          day.totalTonnage += (set.weight || 0) * (set.reps || 0);
        }
      }
    }

    if (s.finishedAt) {
      day.totalDuration += Math.round((s.finishedAt - s.startedAt) / 60000);
    }
  }

  return map;
}

export function applyPRDates(map: Map<string, DayData>): void {
  const prs = getAllPRs();
  for (const pr of prs) {
    const dateStr = pr.date; // already YYYY-MM-DD
    if (map.has(dateStr)) {
      map.get(dateStr)!.hasPR = true;
    }
  }
}

export function computeIntensity(day: DayData, mode: HeatMapMode): 0 | 1 | 2 | 3 | 4 {
  if (day.workoutCount === 0) return 0;
  if (day.hasPR) return 4;

  if (mode === 'frequency') {
    if (day.exerciseCount >= 7) return 3;
    if (day.exerciseCount >= 4) return 2;
    return 1;
  }

  if (mode === 'tonnage') {
    if (day.totalTonnage >= 5000) return 3;
    if (day.totalTonnage >= 2000) return 2;
    return 1;
  }

  // duration
  if (day.totalDuration >= 90) return 3;
  if (day.totalDuration >= 45) return 2;
  return 1;
}

export function applyIntensities(map: Map<string, DayData>, mode: HeatMapMode): void {
  for (const day of Array.from(map.values())) {
    day.intensity = computeIntensity(day, mode);
  }
}

// ─── Streak calculation ───────────────────────────────────────────────────────

export function computeStreaks(map: Map<string, DayData>): StreakInfo {
  const today = toDateStr(Date.now());
  const sortedDates = Array.from(map.keys())
    .filter((d) => map.get(d)!.workoutCount > 0)
    .sort();

  if (sortedDates.length === 0) return { current: 0, best: 0, streakDates: new Set() };

  let best = 1;
  let runLen = 1;
  for (let i = 1; i < sortedDates.length; i++) {
    if (daysBetween(sortedDates[i - 1], sortedDates[i]) === 1) {
      runLen++;
      if (runLen > best) best = runLen;
    } else {
      runLen = 1;
    }
  }

  // Current streak (going backwards from today)
  let current = 0;
  const streakDates = new Set<string>();
  let cursor = today;

  while (true) {
    const dayData = map.get(cursor);
    if (dayData && dayData.workoutCount > 0) {
      current++;
      streakDates.add(cursor);
      cursor = addDays(cursor, -1);
    } else {
      // Allow one-day gap for today (not yet trained today)
      if (cursor === today && current === 0) {
        cursor = addDays(cursor, -1);
        const prev = map.get(cursor);
        if (prev && prev.workoutCount > 0) {
          continue;
        }
      }
      break;
    }
  }

  return { current, best, streakDates };
}

// ─── Period range builders ────────────────────────────────────────────────────

export function getDateRangeForPeriod(
  period: HeatMapPeriod,
  weekStart: WeekStart,
  referenceMonth?: { year: number; month: number }
): { start: string; end: string } {
  const today = toDateStr(Date.now());

  if (period === 'week') {
    return getWeekRange(weekStart);
  }

  if (period === 'month') {
    const now = new Date();
    const y = referenceMonth?.year ?? now.getFullYear();
    const m = referenceMonth?.month ?? now.getMonth();
    return getMonthRange(y, m);
  }

  if (period === 'year') {
    const y = referenceMonth?.year ?? new Date().getFullYear();
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }

  // 'all' — from first workout to today
  return { start: '2020-01-01', end: today };
}

// ─── Grid builders ────────────────────────────────────────────────────────────

/** Returns an array of date strings filling a full calendar grid (padded to week boundaries) */
export function buildMonthGrid(
  year: number,
  month: number,
  weekStart: WeekStart
): string[] {
  const { start, end } = getMonthRange(year, month);
  const startDate = new Date(start + 'T00:00:00');
  const endDate = new Date(end + 'T00:00:00');

  // Pad start to week boundary
  let dow = startDate.getDay(); // 0=Sun
  const startOffset = weekStart === 'mon' ? (dow === 0 ? 6 : dow - 1) : dow;
  const gridStart = new Date(startDate);
  gridStart.setDate(startDate.getDate() - startOffset);

  // Pad end to week boundary
  dow = endDate.getDay();
  const endOffset = weekStart === 'mon' ? (dow === 0 ? 0 : 7 - dow) : (dow === 0 ? 0 : 7 - dow);
  const gridEnd = new Date(endDate);
  gridEnd.setDate(endDate.getDate() + endOffset);

  const dates: string[] = [];
  const cursor = new Date(gridStart);
  while (cursor <= gridEnd) {
    dates.push(toDateStr(cursor.getTime()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/** Returns 52 weeks × 7 days grid for a year view */
export function buildYearGrid(year: number, weekStart: WeekStart): string[][] {
  const weeks: string[][] = [];
  // Start from the first day of the year, padded to week start
  const jan1 = new Date(`${year}-01-01T00:00:00`);
  let dow = jan1.getDay();
  const startOffset = weekStart === 'mon' ? (dow === 0 ? 6 : dow - 1) : dow;
  const gridStart = new Date(jan1);
  gridStart.setDate(jan1.getDate() - startOffset);

  const cursor = new Date(gridStart);
  for (let w = 0; w < 53; w++) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(toDateStr(cursor.getTime()));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
    if (cursor.getFullYear() > year && cursor.getMonth() > 0) break;
  }
  return weeks;
}

// ─── Color helpers ────────────────────────────────────────────────────────────

export function getIntensityColor(
  intensity: 0 | 1 | 2 | 3 | 4,
  scheme: ColorScheme
): string {
  if (intensity === 4) return '#F59E0B'; // PR — gold

  const palettes: Record<ColorScheme, string[]> = {
    green: ['#1a1f2e', '#166534', '#16a34a', '#22c55e'],
    blue: ['#1a1f2e', '#1e3a5f', '#1d4ed8', '#3b82f6'],
    orange: ['#1a1f2e', '#7c2d12', '#c2410c', '#f97316'],
  };

  const palette = palettes[scheme];
  return palette[intensity] ?? palette[0];
}

// ─── Main data loader ─────────────────────────────────────────────────────────

export interface HeatMapData {
  dayMap: Map<string, DayData>;
  streaks: StreakInfo;
  totalWorkouts: number;
  totalTonnage: number;
  thisMonthCount: number;
  lastMonthCount: number;
  monthComparison: number; // percentage change
}

export function loadHeatMapData(settings: HeatMapSettings): HeatMapData {
  const sessions = getSessions();
  const dayMap = buildDayMap(sessions);
  applyPRDates(dayMap);
  applyIntensities(dayMap, settings.mode);
  const streaks = computeStreaks(dayMap);

  const now = new Date();
  const thisMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

  let thisMonthCount = 0;
  let lastMonthCount = 0;
  let totalTonnage = 0;

  for (const [date, day] of Array.from(dayMap.entries())) {
    if (day.workoutCount > 0) {
      if (date.startsWith(thisMonthStr)) thisMonthCount += day.workoutCount;
      if (date.startsWith(lastMonthStr)) lastMonthCount += day.workoutCount;
      totalTonnage += day.totalTonnage;
    }
  }

  const monthComparison = lastMonthCount === 0
    ? (thisMonthCount > 0 ? 100 : 0)
    : Math.round(((thisMonthCount - lastMonthCount) / lastMonthCount) * 100);

  return {
    dayMap,
    streaks,
    totalWorkouts: sessions.filter((s: WorkoutSession) => !!s.finishedAt).length,
    totalTonnage,
    thisMonthCount,
    lastMonthCount,
    monthComparison,
  };
}
