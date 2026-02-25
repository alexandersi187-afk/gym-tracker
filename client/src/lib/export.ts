// GymTracker — Export / Import Engine
// JSON backup, CSV generation, file download via browser API, import validation.

import { getSessions, getExercises, getTemplates } from './storage';
import { getAllGoals } from './goals';
import { getAllPRs } from './pr';
import type { WorkoutSession } from './types';

// ─── Period filter ────────────────────────────────────────────────────────────

export type ExportPeriod = 'all' | 'month' | '3months' | 'year' | 'custom';

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
}

function periodToRange(period: ExportPeriod, custom?: DateRange): { from: number; to: number } {
  const now = Date.now();
  const to = now;
  if (period === 'all') return { from: 0, to };
  if (period === 'month') return { from: now - 30 * 86400000, to };
  if (period === '3months') return { from: now - 90 * 86400000, to };
  if (period === 'year') return { from: now - 365 * 86400000, to };
  if (period === 'custom' && custom) {
    return {
      from: new Date(custom.from).getTime(),
      to: new Date(custom.to).getTime() + 86399999,
    };
  }
  return { from: 0, to };
}

function filterSessions(sessions: WorkoutSession[], from: number, to: number): WorkoutSession[] {
  return sessions.filter((s) => {
    const ts = s.finishedAt ?? s.startedAt;
    return ts >= from && ts <= to;
  });
}

// ─── Data selection ───────────────────────────────────────────────────────────

export interface ExportOptions {
  period: ExportPeriod;
  custom?: DateRange;
  includeWorkouts: boolean;
  includePRs: boolean;
  includeGoals: boolean;
  includeStats: boolean;
}

// ─── JSON Export ──────────────────────────────────────────────────────────────

export interface GymTrackerBackup {
  version: string;
  exportedAt: string;
  period: string;
  data: {
    workouts?: WorkoutSession[];
    exercises?: ReturnType<typeof getExercises>;
    templates?: ReturnType<typeof getTemplates>;
    personalRecords?: ReturnType<typeof getAllPRs>;
    goals?: ReturnType<typeof getAllGoals>;
    stats?: Record<string, number>;
  };
}

function computeStats(sessions: WorkoutSession[]) {
  const finished = sessions.filter((s) => s.finishedAt);
  const totalWorkouts = finished.length;
  const totalTonnage = finished.reduce((sum, s) =>
    sum + s.exercises.reduce((eSum, ex) =>
      eSum + ex.sets.filter((set) => set.completed).reduce((sSum, set) => sSum + set.weight * set.reps, 0), 0), 0);
  const totalSets = finished.reduce((sum, s) =>
    sum + s.exercises.reduce((eSum, ex) => eSum + ex.sets.filter((set) => set.completed).length, 0), 0);
  const avgDuration = finished.length > 0
    ? Math.round(finished.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0) / finished.length)
    : 0;
  return { totalWorkouts, totalTonnage: Math.round(totalTonnage), totalSets, avgDuration };
}

export function buildJSONBackup(opts: ExportOptions): GymTrackerBackup {
  const { from, to } = periodToRange(opts.period, opts.custom);
  const allSessions = getSessions();
  const filteredSessions = filterSessions(allSessions, from, to);

  const data: GymTrackerBackup['data'] = {};
  if (opts.includeWorkouts) {
    data.workouts = filteredSessions;
    data.exercises = getExercises();
    data.templates = getTemplates();
  }
  if (opts.includePRs) data.personalRecords = getAllPRs();
  if (opts.includeGoals) data.goals = getAllGoals();
  if (opts.includeStats) data.stats = computeStats(filteredSessions);

  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    period: opts.period,
    data,
  };
}

// ─── CSV Export ───────────────────────────────────────────────────────────────

function escapeCsv(val: string | number | undefined | null): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function row(...cells: (string | number | undefined | null)[]): string {
  return cells.map(escapeCsv).join(',');
}

export function buildWorkoutsCSV(opts: ExportOptions): string {
  const { from, to } = periodToRange(opts.period, opts.custom);
  const sessions = filterSessions(getSessions(), from, to).filter((s) => s.finishedAt);

  const lines: string[] = [
    row('Date', 'Workout Name', 'Exercise', 'Muscle Group', 'Set #', 'Weight (kg)', 'Reps', 'Volume (kg)', 'Duration (min)'),
  ];

  for (const session of sessions) {
    const date = new Date(session.finishedAt!).toLocaleDateString('ru-RU');
    const durationMin = session.durationSeconds ? Math.round(session.durationSeconds / 60) : '';
    for (const ex of session.exercises) {
      const completedSets = ex.sets.filter((s) => s.completed);
      if (completedSets.length === 0) {
        lines.push(row(date, session.name, ex.exerciseName, ex.muscleGroup, '', '', '', '', durationMin));
      } else {
        completedSets.forEach((set, idx) => {
          lines.push(row(
            date, session.name, ex.exerciseName, ex.muscleGroup,
            idx + 1, set.weight, set.reps, set.weight * set.reps,
            idx === 0 ? durationMin : '',
          ));
        });
      }
    }
  }
  return lines.join('\n');
}

export function buildRecordsCSV(): string {
  const prs = getAllPRs();
  const lines: string[] = [row('Exercise', 'Record Type', 'Value', 'Unit', 'Date', 'Workout')];
  for (const pr of prs) {
    const type = pr.type === 'maxWeight' ? 'Max Weight' : pr.type === 'maxVolume' ? 'Max Volume' : 'Max Reps';
    const unit = pr.type === 'maxReps' ? 'reps' : 'kg';
    lines.push(row(pr.exerciseName, type, pr.value, unit, new Date(pr.date).toLocaleDateString('ru-RU'), pr.sessionId ?? ''));
  }
  return lines.join('\n');
}

export function buildGoalsCSV(): string {
  const goals = getAllGoals();
  const lines: string[] = [row('Title', 'Type', 'Exercise', 'Current', 'Target', 'Progress %', 'Status', 'Priority', 'Target Date', 'Achieved Date')];
  for (const g of goals) {
    const pct = g.targetValue > 0 ? Math.round((g.currentValue / g.targetValue) * 100) : 0;
    const type = g.type === 'weight' ? 'Weight (kg)' : g.type === 'reps' ? 'Reps' : 'Sessions';
    lines.push(row(
      g.title, type, g.exerciseName ?? '', g.currentValue, g.targetValue, pct,
      g.status, g.priority, g.targetDate,
      g.achievedAt ? new Date(g.achievedAt).toLocaleDateString('ru-RU') : '',
    ));
  }
  return lines.join('\n');
}

// ─── File download ────────────────────────────────────────────────────────────

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob(['\uFEFF' + content], { type: mimeType + ';charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportJSON(opts: ExportOptions): { filename: string; sizeKB: number } {
  const backup = buildJSONBackup(opts);
  const content = JSON.stringify(backup, null, 2);
  const filename = `GymTracker_Backup_${todayStr()}.json`;
  downloadFile(content, filename, 'application/json');
  return { filename, sizeKB: Math.round(content.length / 1024) };
}

export function exportCSV(opts: ExportOptions): { files: string[]; sizeKB: number } {
  const files: string[] = [];
  let totalSize = 0;

  if (opts.includeWorkouts) {
    const content = buildWorkoutsCSV(opts);
    const filename = `GymTracker_Workouts_${todayStr()}.csv`;
    downloadFile(content, filename, 'text/csv');
    files.push(filename);
    totalSize += content.length;
  }
  if (opts.includePRs) {
    const content = buildRecordsCSV();
    const filename = `GymTracker_Records_${todayStr()}.csv`;
    downloadFile(content, filename, 'text/csv');
    files.push(filename);
    totalSize += content.length;
  }
  if (opts.includeGoals) {
    const content = buildGoalsCSV();
    const filename = `GymTracker_Goals_${todayStr()}.csv`;
    downloadFile(content, filename, 'text/csv');
    files.push(filename);
    totalSize += content.length;
  }
  return { files, sizeKB: Math.round(totalSize / 1024) };
}

// ─── Preview counts ───────────────────────────────────────────────────────────

export interface ExportPreview {
  workouts: number;
  exercises: number;
  sets: number;
  prs: number;
  goals: number;
}

export function getExportPreview(opts: ExportOptions): ExportPreview {
  const { from, to } = periodToRange(opts.period, opts.custom);
  const sessions = filterSessions(getSessions(), from, to).filter((s) => s.finishedAt);
  const exercises = new Set<string>();
  let sets = 0;
  for (const s of sessions) {
    for (const ex of s.exercises) {
      exercises.add(ex.exerciseName);
      sets += ex.sets.filter((set) => set.completed).length;
    }
  }
  return {
    workouts: sessions.length,
    exercises: exercises.size,
    sets,
    prs: getAllPRs().length,
    goals: getAllGoals().length,
  };
}

// ─── Import / Restore ─────────────────────────────────────────────────────────

export interface ImportResult {
  ok: boolean;
  error?: string;
  counts?: {
    workouts: number;
    exercises: number;
    templates: number;
    prs: number;
    goals: number;
  };
}

export function validateAndImport(jsonText: string, overwrite: boolean): ImportResult {
  let backup: GymTrackerBackup;
  try {
    backup = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Невалидный JSON файл' };
  }

  if (!backup.version || !backup.data) {
    return { ok: false, error: 'Неверная структура файла. Ожидается GymTracker backup.' };
  }

  const counts = { workouts: 0, exercises: 0, templates: 0, prs: 0, goals: 0 };

  try {
    if (backup.data.workouts) {
      const existing = overwrite ? [] : getSessions();
      const existingIds = new Set(existing.map((s) => s.id));
      const toAdd = backup.data.workouts.filter((s) => !existingIds.has(s.id));
      const merged = [...existing, ...toAdd];
      localStorage.setItem('gymtracker_sessions', JSON.stringify(merged));
      counts.workouts = toAdd.length;
    }
    if (backup.data.exercises) {
      if (overwrite) {
        localStorage.setItem('gymtracker_exercises', JSON.stringify(backup.data.exercises));
      }
      counts.exercises = backup.data.exercises.length;
    }
    if (backup.data.templates) {
      if (overwrite) {
        localStorage.setItem('gymtracker_templates', JSON.stringify(backup.data.templates));
      }
      counts.templates = backup.data.templates.length;
    }
    if (backup.data.personalRecords) {
      if (overwrite) {
        localStorage.setItem('gymtracker_prs', JSON.stringify(backup.data.personalRecords));
      }
      counts.prs = backup.data.personalRecords.length;
    }
    if (backup.data.goals) {
      if (overwrite) {
        localStorage.setItem('gymtracker_goals', JSON.stringify(backup.data.goals));
      }
      counts.goals = backup.data.goals.length;
    }
  } catch (e) {
    return { ok: false, error: 'Ошибка при импорте данных: ' + String(e) };
  }

  return { ok: true, counts };
}
