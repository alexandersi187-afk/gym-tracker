// GymTracker — Personal Records Engine
// Detects new PRs after each workout, stores them in localStorage,
// and provides query functions for the Records screen.

import type { WorkoutSession } from './types';

// ─── Types ────────────────────────────────────────────────────────────────────

export type PRType = 'maxWeight' | 'maxVolume' | 'maxReps';

export interface PersonalRecord {
  id: string;
  exerciseName: string;
  muscleGroup: string;
  type: PRType;
  value: number;         // kg for maxWeight, kg*reps for maxVolume, reps for maxReps
  weight?: number;       // for maxReps: the weight used
  reps?: number;         // for maxWeight: the reps at that weight
  sets?: number;         // for maxVolume: number of sets
  date: string;          // YYYY-MM-DD
  sessionId: string;
  isNew?: boolean;       // transient flag set during detection
}

export interface PRDetectionResult {
  newPRs: PersonalRecord[];
  updatedPRs: PersonalRecord[];   // PRs that were beaten (previous value stored)
}

// ─── Storage keys ─────────────────────────────────────────────────────────────

const PR_KEY = 'gymtracker_prs';
const PR_HISTORY_KEY = 'gymtracker_pr_history';

// ─── Storage helpers ──────────────────────────────────────────────────────────

export function getAllPRs(): PersonalRecord[] {
  try {
    return JSON.parse(localStorage.getItem(PR_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function getPRHistory(): PersonalRecord[] {
  try {
    return JSON.parse(localStorage.getItem(PR_HISTORY_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function savePRs(prs: PersonalRecord[]): void {
  localStorage.setItem(PR_KEY, JSON.stringify(prs));
}

function savePRHistory(history: PersonalRecord[]): void {
  localStorage.setItem(PR_HISTORY_KEY, JSON.stringify(history));
}

// ─── ID generator ─────────────────────────────────────────────────────────────

function prId(): string {
  return `pr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function dateKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

// ─── Core detection algorithm ─────────────────────────────────────────────────

/**
 * Analyzes a completed WorkoutSession and detects any new personal records.
 * Returns the list of new PRs (to trigger celebrations).
 */
export function detectPRs(session: WorkoutSession): PRDetectionResult {
  if (!session.finishedAt) return { newPRs: [], updatedPRs: [] };

  const currentPRs = getAllPRs();
  const history = getPRHistory();
  const newPRs: PersonalRecord[] = [];
  const updatedPRs: PersonalRecord[] = [];
  const sessionDate = dateKey(session.finishedAt);

  for (const ex of session.exercises) {
    const completedSets = ex.sets.filter((s) => s.completed && s.weight > 0 && s.reps > 0);
    if (completedSets.length === 0) continue;

    // ── 1. Max Weight (best single set weight) ────────────────────────────────
    const maxW = Math.max(...completedSets.map((s) => s.weight));
    const maxWSet = completedSets.find((s) => s.weight === maxW)!;
    const existingMaxW = currentPRs.find(
      (p) => p.exerciseName === ex.exerciseName && p.type === 'maxWeight'
    );
    if (!existingMaxW || maxW > existingMaxW.value) {
      if (existingMaxW) {
        history.push({ ...existingMaxW });
        updatedPRs.push(existingMaxW);
        const idx = currentPRs.indexOf(existingMaxW);
        currentPRs.splice(idx, 1);
      }
      const pr: PersonalRecord = {
        id: prId(),
        exerciseName: ex.exerciseName,
        muscleGroup: ex.muscleGroup,
        type: 'maxWeight',
        value: maxW,
        reps: maxWSet.reps,
        date: sessionDate,
        sessionId: session.id,
        isNew: true,
      };
      currentPRs.push(pr);
      newPRs.push(pr);
    }

    // ── 2. Max Volume (total volume = sum of weight*reps across all sets) ──────
    const totalVol = completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0);
    const existingVol = currentPRs.find(
      (p) => p.exerciseName === ex.exerciseName && p.type === 'maxVolume'
    );
    if (!existingVol || totalVol > existingVol.value) {
      if (existingVol) {
        history.push({ ...existingVol });
        if (!updatedPRs.find((p) => p.id === existingVol.id)) updatedPRs.push(existingVol);
        const idx = currentPRs.indexOf(existingVol);
        currentPRs.splice(idx, 1);
      }
      const pr: PersonalRecord = {
        id: prId(),
        exerciseName: ex.exerciseName,
        muscleGroup: ex.muscleGroup,
        type: 'maxVolume',
        value: Math.round(totalVol),
        sets: completedSets.length,
        date: sessionDate,
        sessionId: session.id,
        isNew: true,
      };
      currentPRs.push(pr);
      newPRs.push(pr);
    }

    // ── 3. Max Reps (most reps in a single set, regardless of weight) ─────────
    const maxRepsSet = completedSets.reduce((best, s) =>
      s.reps > best.reps ? s : best, completedSets[0]);
    const existingReps = currentPRs.find(
      (p) => p.exerciseName === ex.exerciseName && p.type === 'maxReps'
    );
    if (!existingReps || maxRepsSet.reps > existingReps.value) {
      if (existingReps) {
        history.push({ ...existingReps });
        if (!updatedPRs.find((p) => p.id === existingReps.id)) updatedPRs.push(existingReps);
        const idx = currentPRs.indexOf(existingReps);
        currentPRs.splice(idx, 1);
      }
      const pr: PersonalRecord = {
        id: prId(),
        exerciseName: ex.exerciseName,
        muscleGroup: ex.muscleGroup,
        type: 'maxReps',
        value: maxRepsSet.reps,
        weight: maxRepsSet.weight,
        date: sessionDate,
        sessionId: session.id,
        isNew: true,
      };
      currentPRs.push(pr);
      newPRs.push(pr);
    }
  }

  savePRs(currentPRs);
  savePRHistory(history);

  return { newPRs, updatedPRs };
}

// ─── Query helpers ────────────────────────────────────────────────────────────

export function getPRsForExercise(exerciseName: string): PersonalRecord[] {
  return getAllPRs().filter((p) => p.exerciseName === exerciseName);
}

export function getCurrentPR(exerciseName: string, type: PRType): PersonalRecord | undefined {
  return getAllPRs().find((p) => p.exerciseName === exerciseName && p.type === type);
}

/** Returns how close the given value is to the current PR (0–100%). */
export function progressToPR(exerciseName: string, type: PRType, currentValue: number): number {
  const pr = getCurrentPR(exerciseName, type);
  if (!pr || pr.value === 0) return 0;
  return Math.min(100, Math.round((currentValue / pr.value) * 100));
}

/** Rebuild all PRs from scratch from the full session history. */
export function rebuildPRsFromHistory(sessions: WorkoutSession[]): void {
  localStorage.removeItem(PR_KEY);
  localStorage.removeItem(PR_HISTORY_KEY);
  const sorted = [...sessions]
    .filter((s) => s.finishedAt)
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0));
  for (const s of sorted) {
    detectPRs(s);
  }
  // Clear isNew flags after rebuild
  const prs = getAllPRs().map((p) => ({ ...p, isNew: false }));
  savePRs(prs);
}

// ─── PR count by period ───────────────────────────────────────────────────────

export function getPRCountByPeriod(days: number): number {
  const cutoff = Date.now() - days * 86400000;
  return getAllPRs().filter((p) => new Date(p.date).getTime() >= cutoff).length;
}
