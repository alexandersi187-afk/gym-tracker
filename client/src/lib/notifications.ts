// GymTracker — Notification Engine
// Web Push Notifications API + localStorage scheduling for workout reminders,
// rest timer alerts, PR achievements, and goal deadline warnings.

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NotificationSettings {
  // Master permission state (mirrors Notification.permission)
  permissionGranted: boolean;

  // Rest timer
  restTimerEnabled: boolean;

  // Workout reminders
  workoutReminderEnabled: boolean;
  reminderDays: number[]; // 0=Sun..6=Sat
  reminderHour: number;   // 0-23
  reminderMinute: number; // 0-59
  inactivityDays: number; // remind after N days without workout

  // Achievements
  prNotificationsEnabled: boolean;
  weeklyReportEnabled: boolean;

  // Goals
  goalDeadlineEnabled: boolean;
  goalDeadlineDaysThreshold: number; // warn when <= N days left

  // Sound & vibration
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  silentMode: boolean; // visual only
}

export interface NotificationLogEntry {
  id: string;
  type: 'rest_timer' | 'workout_reminder' | 'pr' | 'goal_deadline' | 'weekly_report' | 'test';
  title: string;
  body: string;
  timestamp: number;
  delivered: boolean;
}

const SETTINGS_KEY = 'gymtracker_notification_settings';
const LOG_KEY = 'gymtracker_notification_log';
const LAST_REMINDER_KEY = 'gymtracker_last_reminder_check';

// ─── Default settings ─────────────────────────────────────────────────────────

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  permissionGranted: false,
  restTimerEnabled: true,
  workoutReminderEnabled: true,
  reminderDays: [1, 3, 5], // Mon, Wed, Fri
  reminderHour: 18,
  reminderMinute: 0,
  inactivityDays: 3,
  prNotificationsEnabled: true,
  weeklyReportEnabled: true,
  goalDeadlineEnabled: true,
  goalDeadlineDaysThreshold: 7,
  soundEnabled: true,
  vibrationEnabled: true,
  silentMode: false,
};

// ─── Storage ──────────────────────────────────────────────────────────────────

export function getNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export function saveNotificationSettings(settings: NotificationSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function getNotificationLog(): NotificationLogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function appendLog(entry: Omit<NotificationLogEntry, 'id' | 'timestamp'>): void {
  const log = getNotificationLog();
  log.unshift({
    ...entry,
    id: Math.random().toString(36).slice(2),
    timestamp: Date.now(),
  });
  // Keep last 50 entries
  localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(0, 50)));
}

export function clearNotificationLog(): void {
  localStorage.removeItem(LOG_KEY);
}

// ─── Permission ───────────────────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') {
    const s = getNotificationSettings();
    if (!s.permissionGranted) {
      saveNotificationSettings({ ...s, permissionGranted: true });
    }
    return true;
  }
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  const granted = result === 'granted';
  const s = getNotificationSettings();
  saveNotificationSettings({ ...s, permissionGranted: granted });
  return granted;
}

export function getPermissionStatus(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

// ─── Core notification sender ─────────────────────────────────────────────────

interface SendOptions {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  type: NotificationLogEntry['type'];
  actions?: { action: string; title: string }[];
  requireInteraction?: boolean;
  silent?: boolean;
  vibrate?: number[];
}

export function sendNotification(opts: SendOptions): boolean {
  const settings = getNotificationSettings();

  // Log regardless of delivery
  appendLog({ type: opts.type, title: opts.title, body: opts.body, delivered: false });

  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  if (settings.silentMode && opts.type !== 'rest_timer') return false;

  try {
    const vibrate = settings.vibrationEnabled && !settings.silentMode
      ? (opts.vibrate ?? [200, 100, 200])
      : undefined;

    // Use Service Worker notification if available (works in background)
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SHOW_NOTIFICATION',
        payload: {
          title: opts.title,
          body: opts.body,
          icon: opts.icon ?? '/icons/icon-192.png',
          tag: opts.tag,
          requireInteraction: opts.requireInteraction ?? false,
          silent: opts.silent ?? settings.silentMode,
          vibrate,
          data: { url: '/', type: opts.type },
          actions: opts.actions,
        },
      });
    } else {
      // Fallback: direct Notification API
      new Notification(opts.title, {
        body: opts.body,
        icon: opts.icon ?? '/icons/icon-192.png',
        tag: opts.tag,
        requireInteraction: opts.requireInteraction ?? false,
        silent: opts.silent ?? settings.silentMode,
        vibrate,
      } as NotificationOptions);
    }

    // Update log entry as delivered
    const log = getNotificationLog();
    if (log[0]) log[0].delivered = true;
    localStorage.setItem(LOG_KEY, JSON.stringify(log));

    return true;
  } catch {
    return false;
  }
}

// ─── Rest Timer notification ──────────────────────────────────────────────────

export function notifyRestTimerDone(language: string): void {
  const settings = getNotificationSettings();
  if (!settings.restTimerEnabled) return;

  sendNotification({
    type: 'rest_timer',
    title: language === 'ru' ? '⏱️ Время вышло!' : '⏱️ Rest is over!',
    body: language === 'ru' ? 'Пора на следующий подход 💪' : 'Time for the next set 💪',
    tag: 'rest-timer',
    requireInteraction: false,
    vibrate: [300, 100, 300, 100, 500],
  });
}

// ─── PR notification ──────────────────────────────────────────────────────────

export function notifyNewPR(exerciseName: string, value: number, unit: string, language: string): void {
  const settings = getNotificationSettings();
  if (!settings.prNotificationsEnabled) return;

  sendNotification({
    type: 'pr',
    title: language === 'ru' ? '🏆 Новый личный рекорд!' : '🏆 New Personal Record!',
    body: language === 'ru'
      ? `${exerciseName}: ${value} ${unit} 🎉`
      : `${exerciseName}: ${value} ${unit} 🎉`,
    tag: 'pr-' + Date.now(),
    vibrate: [100, 50, 100, 50, 200, 50, 400],
  });
}

// ─── Goal deadline notification ───────────────────────────────────────────────

export function notifyGoalDeadline(goalTitle: string, daysLeft: number, progressPct: number, language: string): void {
  const settings = getNotificationSettings();
  if (!settings.goalDeadlineEnabled) return;

  sendNotification({
    type: 'goal_deadline',
    title: language === 'ru' ? '🎯 Дедлайн цели приближается!' : '🎯 Goal deadline approaching!',
    body: language === 'ru'
      ? `"${goalTitle}" — осталось ${daysLeft} дн., прогресс ${progressPct}%`
      : `"${goalTitle}" — ${daysLeft} days left, ${progressPct}% done`,
    tag: 'goal-deadline',
    requireInteraction: true,
  });
}

// ─── Workout reminder notification ───────────────────────────────────────────

export function notifyWorkoutReminder(daysSince: number, language: string): void {
  const settings = getNotificationSettings();
  if (!settings.workoutReminderEnabled) return;

  const messages = language === 'ru'
    ? [
        `${daysSince} дн. без тренировки. Не теряй прогресс! 💪`,
        `Давно не был в зале! Пора на тренировку 🏋️`,
        `Твои мышцы скучают! Зайди на тренировку 🔥`,
      ]
    : [
        `${daysSince} days without a workout. Don't lose progress! 💪`,
        `Long time no gym! Time to train 🏋️`,
        `Your muscles miss you! Time to work out 🔥`,
      ];

  const body = messages[Math.floor(Math.random() * messages.length)];

  sendNotification({
    type: 'workout_reminder',
    title: language === 'ru' ? '📅 Напоминание о тренировке' : '📅 Workout Reminder',
    body,
    tag: 'workout-reminder',
    requireInteraction: true,
    vibrate: [200, 100, 200],
  });
}

// ─── Weekly report notification ───────────────────────────────────────────────

export function notifyWeeklyReport(workouts: number, tonnage: number, language: string): void {
  const settings = getNotificationSettings();
  if (!settings.weeklyReportEnabled) return;

  sendNotification({
    type: 'weekly_report',
    title: language === 'ru' ? '📊 Итоги недели' : '📊 Weekly Summary',
    body: language === 'ru'
      ? `Тренировок: ${workouts}, тоннаж: ${tonnage} кг. Отличная работа!`
      : `Workouts: ${workouts}, tonnage: ${tonnage} kg. Great job!`,
    tag: 'weekly-report',
  });
}

// ─── Test notification ────────────────────────────────────────────────────────

export function sendTestNotification(language: string): boolean {
  return sendNotification({
    type: 'test',
    title: language === 'ru' ? '✅ Уведомления работают!' : '✅ Notifications work!',
    body: language === 'ru'
      ? 'GymTracker будет уведомлять вас о тренировках и рекордах'
      : 'GymTracker will notify you about workouts and records',
    tag: 'test-notification',
    vibrate: [100, 50, 100],
  });
}

// ─── Inactivity checker (called on app load) ──────────────────────────────────

export function checkInactivityReminder(language: string): void {
  const settings = getNotificationSettings();
  if (!settings.workoutReminderEnabled) return;
  if (Notification.permission !== 'granted') return;

  const now = Date.now();
  const lastCheck = parseInt(localStorage.getItem(LAST_REMINDER_KEY) ?? '0', 10);

  // Only check once per hour to avoid spam
  if (now - lastCheck < 60 * 60 * 1000) return;
  localStorage.setItem(LAST_REMINDER_KEY, String(now));

  // Check last workout date
  try {
    const sessions: Array<{ finishedAt?: number }> = JSON.parse(
      localStorage.getItem('gymtracker_sessions') ?? '[]'
    );
    const finished = sessions.filter((s) => s.finishedAt).sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
    if (finished.length === 0) return;

    const lastWorkout = finished[0].finishedAt ?? 0;
    const daysSince = Math.floor((now - lastWorkout) / 86400000);

    if (daysSince >= settings.inactivityDays) {
      // Check if today is a reminder day
      const todayDay = new Date().getDay();
      if (settings.reminderDays.includes(todayDay)) {
        notifyWorkoutReminder(daysSince, language);
      }
    }
  } catch {}
}

// ─── Goal deadline checker ────────────────────────────────────────────────────

export function checkGoalDeadlines(language: string): void {
  const settings = getNotificationSettings();
  if (!settings.goalDeadlineEnabled) return;
  if (Notification.permission !== 'granted') return;

  try {
    const goals: Array<{
      title: string; targetDate: string; currentValue: number;
      targetValue: number; status: string;
    }> = JSON.parse(localStorage.getItem('gymtracker_goals') ?? '[]');

    const now = Date.now();
    for (const goal of goals) {
      if (goal.status !== 'active') continue;
      const deadline = new Date(goal.targetDate).getTime();
      const daysLeft = Math.ceil((deadline - now) / 86400000);
      const pct = goal.targetValue > 0
        ? Math.round((goal.currentValue / goal.targetValue) * 100)
        : 0;

      if (daysLeft >= 0 && daysLeft <= settings.goalDeadlineDaysThreshold && pct < 80) {
        notifyGoalDeadline(goal.title, daysLeft, pct, language);
        break; // Only one goal deadline notification per check
      }
    }
  } catch {}
}
