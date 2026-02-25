// GymTracker — Global Workout State Context
// Manages active workout, templates, sessions, and exercises

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from 'react';
import { nanoid } from 'nanoid';
import type {
  Exercise,
  WorkoutTemplate,
  WorkoutSession,
  ActiveWorkout,
  WorkoutExercise,
  SetEntry,
  WorkoutTemplateExercise,
} from '@/lib/types';
import * as storage from '@/lib/storage';

interface WorkoutContextValue {
  // Data
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;

  // Exercise actions
  addExercise: (ex: Omit<Exercise, 'id'>) => Exercise;
  removeExercise: (id: string) => void;

  // Template actions
  createTemplate: (
    data: Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt'>
  ) => WorkoutTemplate;
  updateTemplate: (template: WorkoutTemplate) => void;
  removeTemplate: (id: string) => void;

  // Active workout actions
  startWorkout: (template?: WorkoutTemplate, customName?: string) => void;
  finishWorkout: () => WorkoutSession | null;
  cancelWorkout: () => void;
  addExerciseToWorkout: (ex: Exercise, sets?: number, reps?: number, weight?: number) => void;
  removeExerciseFromWorkout: (exerciseId: string) => void;
  updateSet: (exerciseId: string, setId: string, data: Partial<SetEntry>) => void;
  addSet: (exerciseId: string) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  toggleSetComplete: (exerciseId: string, setId: string) => void;

  // Session actions
  deleteSession: (id: string) => void;

  // Refresh
  refresh: () => void;
}

const WorkoutContext = createContext<WorkoutContextValue | null>(null);

export function WorkoutProvider({ children }: { children: React.ReactNode }) {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [activeWorkout, setActiveWorkoutState] = useState<ActiveWorkout | null>(null);

  const refresh = useCallback(() => {
    setExercises(storage.getExercises());
    setTemplates(storage.getTemplates());
    setSessions(storage.getSessions());
    setActiveWorkoutState(storage.getActiveWorkout());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ─── Exercise actions ───────────────────────────────────────────────────────

  const addExercise = useCallback((ex: Omit<Exercise, 'id'>) => {
    const newEx = storage.saveExercise(ex);
    setExercises(storage.getExercises());
    return newEx;
  }, []);

  const removeExercise = useCallback((id: string) => {
    storage.deleteExercise(id);
    setExercises(storage.getExercises());
  }, []);

  // ─── Template actions ───────────────────────────────────────────────────────

  const createTemplate = useCallback(
    (data: Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt'>) => {
      const t = storage.saveTemplate(data);
      setTemplates(storage.getTemplates());
      return t;
    },
    []
  );

  const updateTemplate = useCallback((template: WorkoutTemplate) => {
    storage.updateTemplate(template);
    setTemplates(storage.getTemplates());
  }, []);

  const removeTemplate = useCallback((id: string) => {
    storage.deleteTemplate(id);
    setTemplates(storage.getTemplates());
  }, []);

  // ─── Active workout actions ─────────────────────────────────────────────────

  const startWorkout = useCallback(
    (template?: WorkoutTemplate, customName?: string) => {
      const name =
        customName ?? template?.name ?? `Тренировка ${new Date().toLocaleDateString('ru-RU')}`;

      const workoutExercises: WorkoutExercise[] = (
        template?.exercises ?? []
      ).map((te: WorkoutTemplateExercise) => ({
        id: nanoid(),
        exerciseId: te.exerciseId,
        exerciseName: te.exerciseName,
        muscleGroup: te.muscleGroup,
        notes: te.notes,
        sets: Array.from({ length: te.defaultSets }, () => ({
          id: nanoid(),
          reps: te.defaultReps,
          weight: te.defaultWeight,
          completed: false,
        })),
      }));

      const workout: ActiveWorkout = {
        sessionId: nanoid(),
        templateId: template?.id,
        name,
        startedAt: Date.now(),
        exercises: workoutExercises,
        currentExerciseIndex: 0,
        currentSetIndex: 0,
      };

      storage.setActiveWorkout(workout);
      setActiveWorkoutState(workout);
    },
    []
  );

  const updateActive = useCallback((updated: ActiveWorkout) => {
    storage.setActiveWorkout(updated);
    setActiveWorkoutState({ ...updated });
  }, []);

  const finishWorkout = useCallback((): WorkoutSession | null => {
    const aw = storage.getActiveWorkout();
    if (!aw) return null;

    const now = Date.now();
    const session: WorkoutSession = {
      id: aw.sessionId,
      templateId: aw.templateId,
      name: aw.name,
      startedAt: aw.startedAt,
      finishedAt: now,
      durationSeconds: Math.round((now - aw.startedAt) / 1000),
      exercises: aw.exercises,
    };

    storage.saveSession(session);
    storage.setActiveWorkout(null);
    setActiveWorkoutState(null);
    setSessions(storage.getSessions());
    return session;
  }, []);

  const cancelWorkout = useCallback(() => {
    storage.setActiveWorkout(null);
    setActiveWorkoutState(null);
  }, []);

  const addExerciseToWorkout = useCallback(
    (ex: Exercise, sets = 3, reps = 10, weight = 0) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;

      const workoutEx: WorkoutExercise = {
        id: nanoid(),
        exerciseId: ex.id,
        exerciseName: ex.name,
        muscleGroup: ex.muscleGroup,
        sets: Array.from({ length: sets }, () => ({
          id: nanoid(),
          reps,
          weight,
          completed: false,
        })),
      };

      const updated: ActiveWorkout = {
        ...aw,
        exercises: [...aw.exercises, workoutEx],
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const removeExerciseFromWorkout = useCallback(
    (exerciseId: string) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;
      const updated: ActiveWorkout = {
        ...aw,
        exercises: aw.exercises.filter((e) => e.id !== exerciseId),
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const updateSet = useCallback(
    (exerciseId: string, setId: string, data: Partial<SetEntry>) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;
      const updated: ActiveWorkout = {
        ...aw,
        exercises: aw.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId ? { ...s, ...data } : s
            ),
          };
        }),
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const addSet = useCallback(
    (exerciseId: string) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;
      const updated: ActiveWorkout = {
        ...aw,
        exercises: aw.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          const lastSet = ex.sets[ex.sets.length - 1];
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: nanoid(),
                reps: lastSet?.reps ?? 10,
                weight: lastSet?.weight ?? 0,
                completed: false,
              },
            ],
          };
        }),
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const removeSet = useCallback(
    (exerciseId: string, setId: string) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;
      const updated: ActiveWorkout = {
        ...aw,
        exercises: aw.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
        }),
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const toggleSetComplete = useCallback(
    (exerciseId: string, setId: string) => {
      const aw = storage.getActiveWorkout();
      if (!aw) return;
      const updated: ActiveWorkout = {
        ...aw,
        exercises: aw.exercises.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId ? { ...s, completed: !s.completed } : s
            ),
          };
        }),
      };
      updateActive(updated);
    },
    [updateActive]
  );

  const deleteSession = useCallback((id: string) => {
    storage.deleteSession(id);
    setSessions(storage.getSessions());
  }, []);

  return (
    <WorkoutContext.Provider
      value={{
        exercises,
        templates,
        sessions,
        activeWorkout,
        addExercise,
        removeExercise,
        createTemplate,
        updateTemplate,
        removeTemplate,
        startWorkout,
        finishWorkout,
        cancelWorkout,
        addExerciseToWorkout,
        removeExerciseFromWorkout,
        updateSet,
        addSet,
        removeSet,
        toggleSetComplete,
        deleteSession,
        refresh,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
}

export function useWorkout() {
  const ctx = useContext(WorkoutContext);
  if (!ctx) throw new Error('useWorkout must be used within WorkoutProvider');
  return ctx;
}
