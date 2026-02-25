// GymTracker — Core Data Types
// Design: Neon Forge — dark bg, emerald accent, Space Grotesk typography

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  notes?: string;
}

export interface SetEntry {
  id: string;
  reps: number;
  weight: number; // kg
  completed: boolean;
  restSeconds?: number; // rest after this set
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  sets: SetEntry[];
  notes?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description?: string;
  exercises: WorkoutTemplateExercise[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutTemplateExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  defaultSets: number;
  defaultReps: number;
  defaultWeight: number;
  notes?: string;
}

export interface WorkoutSession {
  id: string;
  templateId?: string;
  templateName?: string;
  name: string;
  startedAt: number;
  finishedAt?: number;
  durationSeconds?: number;
  exercises: WorkoutExercise[];
  notes?: string;
}

export interface ActiveWorkout {
  sessionId: string;
  templateId?: string;
  name: string;
  startedAt: number;
  exercises: WorkoutExercise[];
  currentExerciseIndex: number;
  currentSetIndex: number;
}

export type MuscleGroup =
  | 'Грудь'
  | 'Спина'
  | 'Плечи'
  | 'Бицепс'
  | 'Трицепс'
  | 'Ноги'
  | 'Пресс'
  | 'Ягодицы'
  | 'Предплечья'
  | 'Кардио'
  | 'Другое';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Грудь',
  'Спина',
  'Плечи',
  'Бицепс',
  'Трицепс',
  'Ноги',
  'Пресс',
  'Ягодицы',
  'Предплечья',
  'Кардио',
  'Другое',
];

export const DEFAULT_EXERCISES: Exercise[] = [
  { id: 'ex-1', name: 'Жим штанги лёжа', muscleGroup: 'Грудь' },
  { id: 'ex-2', name: 'Жим гантелей лёжа', muscleGroup: 'Грудь' },
  { id: 'ex-3', name: 'Разводка гантелей', muscleGroup: 'Грудь' },
  { id: 'ex-4', name: 'Отжимания', muscleGroup: 'Грудь' },
  { id: 'ex-5', name: 'Подтягивания', muscleGroup: 'Спина' },
  { id: 'ex-6', name: 'Тяга штанги в наклоне', muscleGroup: 'Спина' },
  { id: 'ex-7', name: 'Тяга верхнего блока', muscleGroup: 'Спина' },
  { id: 'ex-8', name: 'Тяга нижнего блока', muscleGroup: 'Спина' },
  { id: 'ex-9', name: 'Жим штанги стоя', muscleGroup: 'Плечи' },
  { id: 'ex-10', name: 'Разводка гантелей стоя', muscleGroup: 'Плечи' },
  { id: 'ex-11', name: 'Подъём штанги на бицепс', muscleGroup: 'Бицепс' },
  { id: 'ex-12', name: 'Подъём гантелей на бицепс', muscleGroup: 'Бицепс' },
  { id: 'ex-13', name: 'Жим узким хватом', muscleGroup: 'Трицепс' },
  { id: 'ex-14', name: 'Разгибание на блоке', muscleGroup: 'Трицепс' },
  { id: 'ex-15', name: 'Приседания со штангой', muscleGroup: 'Ноги' },
  { id: 'ex-16', name: 'Жим ногами', muscleGroup: 'Ноги' },
  { id: 'ex-17', name: 'Выпады с гантелями', muscleGroup: 'Ноги' },
  { id: 'ex-18', name: 'Становая тяга', muscleGroup: 'Спина' },
  { id: 'ex-19', name: 'Скручивания', muscleGroup: 'Пресс' },
  { id: 'ex-20', name: 'Планка', muscleGroup: 'Пресс' },
  { id: 'ex-21', name: 'Бег на беговой дорожке', muscleGroup: 'Кардио' },
  { id: 'ex-22', name: 'Велотренажёр', muscleGroup: 'Кардио' },
];
