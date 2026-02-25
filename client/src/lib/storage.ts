// GymTracker — Local Storage Layer
// Persists all data to localStorage (offline, no server needed)

import { nanoid } from 'nanoid';
import type {
  Exercise,
  WorkoutTemplate,
  WorkoutSession,
  ActiveWorkout,
} from './types';
import { DEFAULT_EXERCISES } from './types';

const KEYS = {
  EXERCISES: 'gt_exercises',
  TEMPLATES: 'gt_templates',
  SESSIONS: 'gt_sessions',
  ACTIVE_WORKOUT: 'gt_active_workout',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function save<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

// ─── Exercises ───────────────────────────────────────────────────────────────

export function getExercises(): Exercise[] {
  const stored = load<Exercise[]>(KEYS.EXERCISES, []);
  if (stored.length === 0) {
    save(KEYS.EXERCISES, DEFAULT_EXERCISES);
    return DEFAULT_EXERCISES;
  }
  return stored;
}

export function saveExercise(exercise: Omit<Exercise, 'id'>): Exercise {
  const exercises = getExercises();
  const newEx: Exercise = { ...exercise, id: nanoid() };
  exercises.push(newEx);
  save(KEYS.EXERCISES, exercises);
  return newEx;
}

export function deleteExercise(id: string): void {
  const exercises = getExercises().filter((e) => e.id !== id);
  save(KEYS.EXERCISES, exercises);
}

// ─── Templates ───────────────────────────────────────────────────────────────

export function getTemplates(): WorkoutTemplate[] {
  return load<WorkoutTemplate[]>(KEYS.TEMPLATES, []);
}

export function saveTemplate(
  template: Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt'>
): WorkoutTemplate {
  const templates = getTemplates();
  const now = Date.now();
  const newTemplate: WorkoutTemplate = {
    ...template,
    id: nanoid(),
    createdAt: now,
    updatedAt: now,
  };
  templates.push(newTemplate);
  save(KEYS.TEMPLATES, templates);
  return newTemplate;
}

export function updateTemplate(template: WorkoutTemplate): void {
  const templates = getTemplates();
  const idx = templates.findIndex((t) => t.id === template.id);
  if (idx !== -1) {
    templates[idx] = { ...template, updatedAt: Date.now() };
    save(KEYS.TEMPLATES, templates);
  }
}

export function deleteTemplate(id: string): void {
  const templates = getTemplates().filter((t) => t.id !== id);
  save(KEYS.TEMPLATES, templates);
}

// ─── Sessions (History) ───────────────────────────────────────────────────────

export function getSessions(): WorkoutSession[] {
  return load<WorkoutSession[]>(KEYS.SESSIONS, []);
}

export function saveSession(session: WorkoutSession): void {
  const sessions = getSessions();
  const idx = sessions.findIndex((s) => s.id === session.id);
  if (idx !== -1) {
    sessions[idx] = session;
  } else {
    sessions.push(session);
  }
  save(KEYS.SESSIONS, sessions);
}

export function deleteSession(id: string): void {
  const sessions = getSessions().filter((s) => s.id !== id);
  save(KEYS.SESSIONS, sessions);
}

// ─── Active Workout ───────────────────────────────────────────────────────────

export function getActiveWorkout(): ActiveWorkout | null {
  return load<ActiveWorkout | null>(KEYS.ACTIVE_WORKOUT, null);
}

export function setActiveWorkout(workout: ActiveWorkout | null): void {
  if (workout === null) {
    localStorage.removeItem(KEYS.ACTIVE_WORKOUT);
  } else {
    save(KEYS.ACTIVE_WORKOUT, workout);
  }
}

// ─── Stats helpers ────────────────────────────────────────────────────────────

export interface ExerciseProgress {
  date: number;
  maxWeight: number;
  totalVolume: number; // weight * reps * sets
  totalReps: number;
}

export function getExerciseProgress(
  exerciseName: string
): ExerciseProgress[] {
  const sessions = getSessions().filter((s) => s.finishedAt);
  const result: ExerciseProgress[] = [];

  for (const session of sessions) {
    const ex = session.exercises.find(
      (e) => e.exerciseName === exerciseName
    );
    if (!ex) continue;

    const completedSets = ex.sets.filter((s) => s.completed);
    if (completedSets.length === 0) continue;

    const maxWeight = Math.max(...completedSets.map((s) => s.weight));
    const totalVolume = completedSets.reduce(
      (sum, s) => sum + s.weight * s.reps,
      0
    );
    const totalReps = completedSets.reduce((sum, s) => sum + s.reps, 0);

    result.push({
      date: session.finishedAt!,
      maxWeight,
      totalVolume,
      totalReps,
    });
  }

  return result.sort((a, b) => a.date - b.date);
}

export function getWeeklyWorkoutCount(): { week: string; count: number }[] {
  const sessions = getSessions().filter((s) => s.finishedAt);
  const map = new Map<string, number>();

  for (const session of sessions) {
    const d = new Date(session.finishedAt!);
    // Get Monday of the week
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    const key = monday.toISOString().slice(0, 10);
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  return Array.from(map.entries())
    .map(([week, count]) => ({ week, count }))
    .sort((a, b) => a.week.localeCompare(b.week))
    .slice(-12);
}
