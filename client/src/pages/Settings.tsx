// GymTracker — Settings Page
// Design: Neon Forge — dark bg #0A0C10, emerald accent, Space Grotesk
// Features: Export (JSON/CSV), Import (JSON), period filter, data checkboxes, preview, confirmation

import { useState, useEffect, useRef } from 'react';
import {
  Download, Upload, FileJson, FileText, Calendar, CheckSquare,
  Square, AlertTriangle, CheckCircle2, Info, ChevronDown, ChevronUp,
  Trash2, Database, Settings as SettingsIcon, Bell, BellOff, BellRing,
  Timer, Trophy, Target, Volume2, VolumeX, Vibrate, TestTube, Clock,
  CheckCheck, History,
} from 'lucide-react';
import {
  getNotificationSettings, saveNotificationSettings, requestNotificationPermission,
  getPermissionStatus, sendTestNotification, getNotificationLog, clearNotificationLog,
  type NotificationSettings,
} from '@/lib/notifications';
import { useI18n } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  exportJSON, exportCSV, getExportPreview, validateAndImport,
  type ExportOptions, type ExportPeriod, type DateRange, type ExportPreview,
} from '@/lib/export';

// ─── Types ────────────────────────────────────────────────────────────────────

type ExportFormat = 'json' | 'csv';

const PERIODS: { key: ExportPeriod; labelRu: string; labelEn: string }[] = [
  { key: 'all', labelRu: 'Все данные', labelEn: 'All time' },
  { key: 'month', labelRu: 'Последний месяц', labelEn: 'Last month' },
  { key: '3months', labelRu: 'Последние 3 мес.', labelEn: 'Last 3 months' },
  { key: 'year', labelRu: 'Последний год', labelEn: 'Last year' },
  { key: 'custom', labelRu: 'Свой период', labelEn: 'Custom range' },
];

// ─── Main component ───────────────────────────────────────────────────────────

export default function Settings() {
  const { t, language } = useI18n();

  // Export state
  const [format, setFormat] = useState<ExportFormat>('json');
  const [period, setPeriod] = useState<ExportPeriod>('all');
  const [custom, setCustom] = useState<DateRange>({
    from: new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
  });
  const [includeWorkouts, setIncludeWorkouts] = useState(true);
  const [includePRs, setIncludePRs] = useState(true);
  const [includeGoals, setIncludeGoals] = useState(true);
  const [includeStats, setIncludeStats] = useState(true);
  const [preview, setPreview] = useState<ExportPreview | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportDone, setExportDone] = useState(false);

  // Import state
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [pendingImportText, setPendingImportText] = useState<string | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Danger zone
  const [showDanger, setShowDanger] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  // Notification state
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() => getNotificationSettings());
  const [permStatus, setPermStatus] = useState(() => getPermissionStatus());
  const [testSent, setTestSent] = useState(false);
  const [showNotifLog, setShowNotifLog] = useState(false);
  const [notifLog, setNotifLog] = useState(() => getNotificationLog());

  function updateNotifSettings(patch: Partial<NotificationSettings>) {
    setNotifSettings((prev) => {
      const next = { ...prev, ...patch };
      saveNotificationSettings(next);
      return next;
    });
  }

  async function handleRequestPermission() {
    const granted = await requestNotificationPermission();
    setPermStatus(getPermissionStatus());
    updateNotifSettings({ permissionGranted: granted });
  }

  function handleTestNotification() {
    sendTestNotification(language);
    setTestSent(true);
    setTimeout(() => setTestSent(false), 3000);
  }

  function toggleReminderDay(day: number) {
    const days = notifSettings.reminderDays.includes(day)
      ? notifSettings.reminderDays.filter((d) => d !== day)
      : [...notifSettings.reminderDays, day].sort();
    updateNotifSettings({ reminderDays: days });
  }

  // Rebuild preview whenever options change
  useEffect(() => {
    const opts = buildOpts();
    setPreview(getExportPreview(opts));
    setExportDone(false);
  }, [period, custom, includeWorkouts, includePRs, includeGoals, includeStats]);

  function buildOpts(): ExportOptions {
    return { period, custom, includeWorkouts, includePRs, includeGoals, includeStats };
  }

  function handleExport() {
    setExporting(true);
    setExportDone(false);
    setTimeout(() => {
      try {
        const opts = buildOpts();
        if (format === 'json') {
          const { filename, sizeKB } = exportJSON(opts);
          toast.success(language === 'ru' ? `Экспорт завершён! ${filename} (${sizeKB} KB)` : `Export done! ${filename} (${sizeKB} KB)`);
        } else {
          const { files, sizeKB } = exportCSV(opts);
          if (files.length === 0) {
            toast.error(language === 'ru' ? 'Нет данных для экспорта' : 'No data to export');
          } else {
            toast.success(language === 'ru' ? `Экспортировано ${files.length} файл(ов) (${sizeKB} KB)` : `Exported ${files.length} file(s) (${sizeKB} KB)`);
          }
        }
        setExportDone(true);
      } catch (e) {
        toast.error(language === 'ru' ? 'Ошибка экспорта: ' + String(e) : 'Export error: ' + String(e));
      } finally {
        setExporting(false);
      }
    }, 400);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setPendingImportText(text);
      setShowImportConfirm(true);
    };
    reader.readAsText(file);
    // Reset input so same file can be re-selected
    e.target.value = '';
  }

  function confirmImport() {
    if (!pendingImportText) return;
    setImporting(true);
    setImportError(null);
    setShowImportConfirm(false);
    setTimeout(() => {
      const result = validateAndImport(pendingImportText, overwrite);
      setImporting(false);
      if (result.ok) {
        setImportDone(true);
        const c = result.counts!;
        toast.success(
          language === 'ru'
            ? `Импорт завершён! Тренировок: ${c.workouts}, PR: ${c.prs}, Целей: ${c.goals}`
            : `Import done! Workouts: ${c.workouts}, PRs: ${c.prs}, Goals: ${c.goals}`,
          { duration: 6000 }
        );
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setImportError(result.error ?? 'Unknown error');
        toast.error(result.error ?? 'Import failed');
      }
    }, 600);
  }

  function handleClearAll() {
    localStorage.removeItem('gymtracker_sessions');
    localStorage.removeItem('gymtracker_exercises');
    localStorage.removeItem('gymtracker_templates');
    localStorage.removeItem('gymtracker_prs');
    localStorage.removeItem('gymtracker_goals');
    toast.success(language === 'ru' ? 'Все данные удалены' : 'All data cleared');
    setClearConfirm(false);
    setTimeout(() => window.location.reload(), 1000);
  }

  const nothingSelected = !includeWorkouts && !includePRs && !includeGoals && !includeStats;

  return (
    <div className="min-h-screen bg-[#0A0C10] text-white pb-28 pt-16">
      {/* Header */}
      <div className="px-4 mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <SettingsIcon size={18} className="text-emerald-400" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">
            {language === 'ru' ? 'Настройки' : 'Settings'}
          </h1>
        </div>
        <p className="text-zinc-500 text-sm ml-12">
          {language === 'ru' ? 'Экспорт, импорт и управление данными' : 'Export, import and data management'}
        </p>
      </div>

      <div className="px-4 space-y-4">

        {/* ── Export Card ─────────────────────────────────────────────────── */}
        <div className="bg-[#141820] border border-white/5 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/5">
            <div className="flex items-center gap-2 mb-1">
              <Download size={16} className="text-emerald-400" />
              <h2 className="text-base font-bold text-white">
                {language === 'ru' ? 'Экспорт данных' : 'Export Data'}
              </h2>
            </div>
            <p className="text-zinc-500 text-xs">
              {language === 'ru' ? 'Сохраните все данные в файл на устройстве' : 'Save all your data to a file on your device'}
            </p>
          </div>

          <div className="p-4 space-y-4">
            {/* Format selector */}
            <div>
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                {language === 'ru' ? 'Формат файла' : 'File format'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['json', 'csv'] as ExportFormat[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className={cn(
                      'flex items-center gap-2 p-3 rounded-xl border transition-all',
                      format === f
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                        : 'bg-[#0A0C10] border-white/5 text-zinc-400 hover:border-white/10'
                    )}
                  >
                    {f === 'json' ? <FileJson size={16} /> : <FileText size={16} />}
                    <div className="text-left">
                      <p className="text-sm font-bold uppercase">{f.toUpperCase()}</p>
                      <p className="text-xs opacity-70">
                        {f === 'json'
                          ? (language === 'ru' ? 'Полный бэкап' : 'Full backup')
                          : (language === 'ru' ? 'Для Excel' : 'For Excel')}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Period selector */}
            <div>
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                {language === 'ru' ? 'Период' : 'Period'}
              </p>
              <div className="flex flex-wrap gap-2">
                {PERIODS.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setPeriod(p.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all',
                      period === p.key
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                        : 'bg-[#0A0C10] border-white/5 text-zinc-400 hover:border-white/10'
                    )}
                  >
                    {language === 'ru' ? p.labelRu : p.labelEn}
                  </button>
                ))}
              </div>
              {period === 'custom' && (
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <div>
                    <p className="text-zinc-500 text-xs mb-1">{language === 'ru' ? 'С' : 'From'}</p>
                    <input
                      type="date"
                      value={custom.from}
                      onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
                      className="w-full bg-[#0A0C10] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                  <div>
                    <p className="text-zinc-500 text-xs mb-1">{language === 'ru' ? 'По' : 'To'}</p>
                    <input
                      type="date"
                      value={custom.to}
                      onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
                      className="w-full bg-[#0A0C10] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Data checkboxes */}
            <div>
              <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">
                {language === 'ru' ? 'Что включить' : 'What to include'}
              </p>
              <div className="space-y-2">
                {[
                  { key: 'workouts', label: language === 'ru' ? 'История тренировок' : 'Workout history', value: includeWorkouts, set: setIncludeWorkouts },
                  { key: 'prs', label: language === 'ru' ? 'Личные рекорды' : 'Personal records', value: includePRs, set: setIncludePRs },
                  { key: 'goals', label: language === 'ru' ? 'Цели' : 'Goals', value: includeGoals, set: setIncludeGoals },
                  { key: 'stats', label: language === 'ru' ? 'Статистика' : 'Statistics', value: includeStats, set: setIncludeStats },
                ].map((item) => (
                  <button
                    key={item.key}
                    onClick={() => item.set(!item.value)}
                    className="flex items-center gap-3 w-full text-left"
                  >
                    {item.value
                      ? <CheckSquare size={18} className="text-emerald-400 shrink-0" />
                      : <Square size={18} className="text-zinc-600 shrink-0" />}
                    <span className={cn('text-sm', item.value ? 'text-white' : 'text-zinc-500')}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Preview */}
            {preview && !nothingSelected && (
              <div className="bg-[#0A0C10] border border-white/5 rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Info size={13} className="text-zinc-500" />
                  <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">
                    {language === 'ru' ? 'Предпросмотр' : 'Preview'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {includeWorkouts && (
                    <>
                      <PreviewStat label={language === 'ru' ? 'Тренировок' : 'Workouts'} value={preview.workouts} />
                      <PreviewStat label={language === 'ru' ? 'Подходов' : 'Sets'} value={preview.sets} />
                    </>
                  )}
                  {includePRs && <PreviewStat label={language === 'ru' ? 'Рекордов' : 'Records'} value={preview.prs} />}
                  {includeGoals && <PreviewStat label={language === 'ru' ? 'Целей' : 'Goals'} value={preview.goals} />}
                </div>
                {format === 'csv' && (
                  <p className="text-zinc-600 text-xs mt-2">
                    {language === 'ru' ? '* CSV создаст отдельный файл для каждого раздела' : '* CSV will create a separate file for each section'}
                  </p>
                )}
              </div>
            )}

            {nothingSelected && (
              <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                <AlertTriangle size={14} className="text-yellow-400 shrink-0" />
                <p className="text-yellow-400 text-xs">
                  {language === 'ru' ? 'Выберите хотя бы один тип данных' : 'Select at least one data type'}
                </p>
              </div>
            )}

            {/* Export button */}
            <Button
              onClick={handleExport}
              disabled={exporting || nothingSelected}
              className={cn(
                'w-full h-12 font-bold rounded-xl transition-all',
                exportDone
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20'
              )}
            >
              {exporting ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  {language === 'ru' ? 'Экспортируем...' : 'Exporting...'}
                </span>
              ) : exportDone ? (
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={18} />
                  {language === 'ru' ? 'Готово!' : 'Done!'}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Download size={18} />
                  {language === 'ru' ? `Экспортировать ${format.toUpperCase()}` : `Export ${format.toUpperCase()}`}
                </span>
              )}
            </Button>
          </div>
        </div>

        {/* ── Import Card ─────────────────────────────────────────────────── */}
        <div className="bg-[#141820] border border-white/5 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/5">
            <div className="flex items-center gap-2 mb-1">
              <Upload size={16} className="text-blue-400" />
              <h2 className="text-base font-bold text-white">
                {language === 'ru' ? 'Импорт данных' : 'Import Data'}
              </h2>
            </div>
            <p className="text-zinc-500 text-xs">
              {language === 'ru' ? 'Восстановите данные из JSON бэкапа' : 'Restore data from a JSON backup file'}
            </p>
          </div>

          <div className="p-4 space-y-3">
            {/* Overwrite toggle */}
            <button
              onClick={() => setOverwrite(!overwrite)}
              className="flex items-center gap-3 w-full text-left"
            >
              {overwrite
                ? <CheckSquare size={18} className="text-orange-400 shrink-0" />
                : <Square size={18} className="text-zinc-600 shrink-0" />}
              <div>
                <p className={cn('text-sm font-medium', overwrite ? 'text-orange-400' : 'text-zinc-400')}>
                  {language === 'ru' ? 'Перезаписать существующие данные' : 'Overwrite existing data'}
                </p>
                <p className="text-zinc-600 text-xs">
                  {language === 'ru' ? 'Без этой опции данные только добавляются' : 'Without this, data is only merged/added'}
                </p>
              </div>
            </button>

            {overwrite && (
              <div className="flex items-start gap-2 p-3 bg-orange-500/10 border border-orange-500/20 rounded-xl">
                <AlertTriangle size={14} className="text-orange-400 shrink-0 mt-0.5" />
                <p className="text-orange-400 text-xs">
                  {language === 'ru'
                    ? 'Внимание: существующие данные будут заменены данными из файла!'
                    : 'Warning: existing data will be replaced by the file contents!'}
                </p>
              </div>
            )}

            {importError && (
              <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" />
                <p className="text-red-400 text-xs">{importError}</p>
              </div>
            )}

            {importDone && (
              <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                <p className="text-emerald-400 text-xs">
                  {language === 'ru' ? 'Импорт завершён! Перезагрузка...' : 'Import complete! Reloading...'}
                </p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelect}
              className="hidden"
            />

            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing || importDone}
              variant="outline"
              className="w-full h-12 font-bold rounded-xl border-blue-500/30 text-blue-400 hover:bg-blue-500/10 hover:border-blue-500/50 bg-transparent"
            >
              {importing ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin" />
                  {language === 'ru' ? 'Импортируем...' : 'Importing...'}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Upload size={18} />
                  {language === 'ru' ? 'Выбрать JSON файл' : 'Choose JSON file'}
                </span>
              )}
            </Button>
          </div>
        </div>

        {/* ── Notification Settings ─────────────────────────────────────── */}
        <NotificationSection
          language={language}
          settings={notifSettings}
          permStatus={permStatus}
          testSent={testSent}
          showLog={showNotifLog}
          log={notifLog}
          onRequestPermission={handleRequestPermission}
          onUpdate={updateNotifSettings}
          onToggleDay={toggleReminderDay}
          onTest={handleTestNotification}
          onToggleLog={() => {
            setShowNotifLog((v) => !v);
            setNotifLog(getNotificationLog());
          }}
          onClearLog={() => {
            clearNotificationLog();
            setNotifLog([]);
          }}
        />

        {/* ── Storage Info ─────────────────────────────────────────────────── */}
        <StorageInfo language={language} />

        {/* ── Danger Zone ─────────────────────────────────────────────────── */}
        <div className="bg-[#141820] border border-red-500/10 rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowDanger(!showDanger)}
            className="w-full flex items-center justify-between p-4"
          >
            <div className="flex items-center gap-2">
              <Trash2 size={16} className="text-red-400" />
              <span className="text-base font-bold text-red-400">
                {language === 'ru' ? 'Опасная зона' : 'Danger Zone'}
              </span>
            </div>
            {showDanger ? <ChevronUp size={16} className="text-zinc-500" /> : <ChevronDown size={16} className="text-zinc-500" />}
          </button>

          {showDanger && (
            <div className="px-4 pb-4 space-y-3">
              <p className="text-zinc-500 text-xs">
                {language === 'ru'
                  ? 'Удаление всех данных необратимо. Сначала сделайте экспорт!'
                  : 'Deleting all data is irreversible. Export first!'}
              </p>
              {!clearConfirm ? (
                <Button
                  onClick={() => setClearConfirm(true)}
                  variant="outline"
                  className="w-full h-11 font-bold rounded-xl border-red-500/30 text-red-400 hover:bg-red-500/10 bg-transparent"
                >
                  <Trash2 size={16} className="mr-2" />
                  {language === 'ru' ? 'Удалить все данные' : 'Clear all data'}
                </Button>
              ) : (
                <div className="space-y-2">
                  <p className="text-red-400 text-sm font-bold text-center">
                    {language === 'ru' ? 'Вы уверены? Это нельзя отменить!' : 'Are you sure? This cannot be undone!'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => setClearConfirm(false)}
                      variant="outline"
                      className="h-10 rounded-xl border-white/10 text-zinc-400 bg-transparent"
                    >
                      {language === 'ru' ? 'Отмена' : 'Cancel'}
                    </Button>
                    <Button
                      onClick={handleClearAll}
                      className="h-10 rounded-xl bg-red-500 hover:bg-red-400 text-white font-bold"
                    >
                      {language === 'ru' ? 'Удалить' : 'Delete'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* App version */}
        <p className="text-center text-zinc-700 text-xs pb-2">GymTracker v1.0 · {language === 'ru' ? 'Данные хранятся локально' : 'Data stored locally'}</p>
      </div>

      {/* ── Import Confirmation Dialog ─────────────────────────────────────── */}
      {showImportConfirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-[480px] bg-[#141820] border border-white/10 rounded-t-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <Upload size={18} className="text-blue-400" />
              </div>
              <div>
                <h3 className="text-white font-bold text-base">
                  {language === 'ru' ? 'Подтвердите импорт' : 'Confirm Import'}
                </h3>
                <p className="text-zinc-500 text-xs">
                  {overwrite
                    ? (language === 'ru' ? 'Данные будут перезаписаны' : 'Data will be overwritten')
                    : (language === 'ru' ? 'Данные будут добавлены' : 'Data will be merged')}
                </p>
              </div>
            </div>
            <p className="text-zinc-400 text-sm">
              {language === 'ru'
                ? 'Вы собираетесь импортировать данные из файла. Продолжить?'
                : 'You are about to import data from the file. Continue?'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={() => { setShowImportConfirm(false); setPendingImportText(null); }}
                variant="outline"
                className="h-12 rounded-xl border-white/10 text-zinc-400 bg-transparent font-bold"
              >
                {language === 'ru' ? 'Отмена' : 'Cancel'}
              </Button>
              <Button
                onClick={confirmImport}
                className="h-12 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold"
              >
                {language === 'ru' ? 'Импортировать' : 'Import'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PreviewStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-zinc-500 text-xs">{label}</span>
      <span className="text-white font-bold text-sm">{value}</span>
    </div>
  );
}

function StorageInfo({ language }: { language: string }) {
  const [info, setInfo] = useState<{ sessions: number; prs: number; goals: number; sizeKB: number } | null>(null);

  useEffect(() => {
    const sessions = JSON.parse(localStorage.getItem('gymtracker_sessions') ?? '[]').length;
    const prs = JSON.parse(localStorage.getItem('gymtracker_prs') ?? '[]').length;
    const goals = JSON.parse(localStorage.getItem('gymtracker_goals') ?? '[]').length;
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      if (key.startsWith('gymtracker_')) {
        totalBytes += (localStorage.getItem(key) ?? '').length * 2;
      }
    }
    setInfo({ sessions, prs, goals, sizeKB: Math.round(totalBytes / 1024) });
  }, []);

  if (!info) return null;

  return (
    <div className="bg-[#141820] border border-white/5 rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Database size={15} className="text-zinc-500" />
        <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">
          {language === 'ru' ? 'Хранилище' : 'Storage'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <StorageStat label={language === 'ru' ? 'Тренировок' : 'Workouts'} value={info.sessions} />
        <StorageStat label={language === 'ru' ? 'Рекордов' : 'Records'} value={info.prs} />
        <StorageStat label={language === 'ru' ? 'Целей' : 'Goals'} value={info.goals} />
        <StorageStat label={language === 'ru' ? 'Размер' : 'Size'} value={`${info.sizeKB} KB`} />
      </div>
    </div>
  );
}

function StorageStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-[#0A0C10] rounded-xl p-3">
      <p className="text-zinc-600 text-xs mb-1">{label}</p>
      <p className="text-white font-bold text-lg leading-none">{value}</p>
    </div>
  );
}

// ─── Notification Section ─────────────────────────────────────────────────────

const DAY_LABELS_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const DAY_LABELS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface NotificationSectionProps {
  language: string;
  settings: NotificationSettings;
  permStatus: string;
  testSent: boolean;
  showLog: boolean;
  log: ReturnType<typeof getNotificationLog>;
  onRequestPermission: () => void;
  onUpdate: (patch: Partial<NotificationSettings>) => void;
  onToggleDay: (day: number) => void;
  onTest: () => void;
  onToggleLog: () => void;
  onClearLog: () => void;
}

function NotificationSection({
  language, settings, permStatus, testSent, showLog, log,
  onRequestPermission, onUpdate, onToggleDay, onTest, onToggleLog, onClearLog,
}: NotificationSectionProps) {
  const ru = language === 'ru';
  const dayLabels = ru ? DAY_LABELS_RU : DAY_LABELS_EN;

  return (
    <div className="bg-[#141820] border border-white/5 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-center gap-2 mb-1">
          <Bell size={16} className="text-emerald-400" />
          <h2 className="text-base font-bold text-white">
            {ru ? 'Уведомления' : 'Notifications'}
          </h2>
        </div>
        <p className="text-zinc-500 text-xs">
          {ru ? 'Настройте напоминания и оповещения' : 'Configure reminders and alerts'}
        </p>
      </div>

      <div className="p-4 space-y-5">

        {/* ── Permission Banner ── */}
        {permStatus === 'unsupported' && (
          <div className="flex items-start gap-2 p-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl">
            <BellOff size={14} className="text-zinc-500 shrink-0 mt-0.5" />
            <p className="text-zinc-500 text-xs">
              {ru ? 'Ваш браузер не поддерживает уведомления' : 'Your browser does not support notifications'}
            </p>
          </div>
        )}

        {permStatus === 'denied' && (
          <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-400 text-xs">
              {ru
                ? 'Уведомления заблокированы. Разрешите их в настройках браузера.'
                : 'Notifications are blocked. Allow them in your browser settings.'}
            </p>
          </div>
        )}

        {permStatus === 'default' && (
          <Button
            onClick={onRequestPermission}
            className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold"
          >
            <BellRing size={16} className="mr-2" />
            {ru ? 'Разрешить уведомления' : 'Enable Notifications'}
          </Button>
        )}

        {permStatus === 'granted' && (
          <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
            <p className="text-emerald-400 text-xs font-medium">
              {ru ? 'Уведомления разрешены' : 'Notifications are enabled'}
            </p>
          </div>
        )}

        {/* ── Notification Type Toggles ── */}
        <div className="space-y-2">
          <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">
            {ru ? 'Типы уведомлений' : 'Notification types'}
          </p>

          <NotifToggle
            icon={<Timer size={15} className="text-blue-400" />}
            label={ru ? 'Таймер отдыха' : 'Rest timer'}
            description={ru ? 'Сигнал когда время отдыха вышло' : 'Alert when rest time is up'}
            checked={settings.restTimerEnabled}
            onChange={(v) => onUpdate({ restTimerEnabled: v })}
          />
          <NotifToggle
            icon={<Calendar size={15} className="text-orange-400" />}
            label={ru ? 'Напоминания о тренировках' : 'Workout reminders'}
            description={ru ? 'Если давно не тренировался' : 'If you haven\'t trained in a while'}
            checked={settings.workoutReminderEnabled}
            onChange={(v) => onUpdate({ workoutReminderEnabled: v })}
          />
          <NotifToggle
            icon={<Trophy size={15} className="text-yellow-400" />}
            label={ru ? 'Достижения и рекорды' : 'Achievements & records'}
            description={ru ? 'Новые личные рекорды' : 'New personal records'}
            checked={settings.prNotificationsEnabled}
            onChange={(v) => onUpdate({ prNotificationsEnabled: v })}
          />
          <NotifToggle
            icon={<Target size={15} className="text-purple-400" />}
            label={ru ? 'Дедлайны целей' : 'Goal deadlines'}
            description={ru ? 'Когда цель близка к дедлайну' : 'When a goal is near its deadline'}
            checked={settings.goalDeadlineEnabled}
            onChange={(v) => onUpdate({ goalDeadlineEnabled: v })}
          />
          <NotifToggle
            icon={<CheckCheck size={15} className="text-emerald-400" />}
            label={ru ? 'Еженедельный отчёт' : 'Weekly report'}
            description={ru ? 'Итоги тренировок за неделю' : 'Weekly workout summary'}
            checked={settings.weeklyReportEnabled}
            onChange={(v) => onUpdate({ weeklyReportEnabled: v })}
          />
        </div>

        {/* ── Workout Reminder Settings ── */}
        {settings.workoutReminderEnabled && (
          <div className="space-y-3 pl-1">
            <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">
              {ru ? 'Настройки напоминаний' : 'Reminder settings'}
            </p>

            {/* Days of week */}
            <div>
              <p className="text-zinc-500 text-xs mb-2">{ru ? 'Дни недели' : 'Days of week'}</p>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                  <button
                    key={day}
                    onClick={() => onToggleDay(day)}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-xs font-bold transition-all',
                      settings.reminderDays.includes(day)
                        ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                        : 'bg-[#0A0C10] border border-white/5 text-zinc-500'
                    )}
                  >
                    {dayLabels[day]}
                  </button>
                ))}
              </div>
            </div>

            {/* Time picker */}
            <div>
              <p className="text-zinc-500 text-xs mb-2">
                <Clock size={11} className="inline mr-1" />
                {ru ? 'Время напоминания' : 'Reminder time'}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0} max={23}
                  value={settings.reminderHour}
                  onChange={(e) => onUpdate({ reminderHour: Math.min(23, Math.max(0, parseInt(e.target.value) || 0)) })}
                  className="w-16 bg-[#0A0C10] border border-white/10 rounded-lg px-2 py-2 text-white text-sm text-center font-bold"
                />
                <span className="text-zinc-500 font-bold">:</span>
                <input
                  type="number"
                  min={0} max={59}
                  value={settings.reminderMinute}
                  onChange={(e) => onUpdate({ reminderMinute: Math.min(59, Math.max(0, parseInt(e.target.value) || 0)) })}
                  className="w-16 bg-[#0A0C10] border border-white/10 rounded-lg px-2 py-2 text-white text-sm text-center font-bold"
                />
              </div>
            </div>

            {/* Inactivity days */}
            <div>
              <p className="text-zinc-500 text-xs mb-2">
                {ru ? 'Напоминать через N дней без тренировки' : 'Remind after N days without workout'}
              </p>
              <div className="flex gap-2">
                {[3, 5, 7, 10].map((d) => (
                  <button
                    key={d}
                    onClick={() => onUpdate({ inactivityDays: d })}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-xs font-bold transition-all',
                      settings.inactivityDays === d
                        ? 'bg-orange-500/20 border border-orange-500/40 text-orange-400'
                        : 'bg-[#0A0C10] border border-white/5 text-zinc-500'
                    )}
                  >
                    {d}{ru ? ' дн.' : 'd'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Sound & Vibration ── */}
        <div className="space-y-2">
          <p className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">
            {ru ? 'Звук и вибрация' : 'Sound & vibration'}
          </p>
          <NotifToggle
            icon={settings.soundEnabled ? <Volume2 size={15} className="text-emerald-400" /> : <VolumeX size={15} className="text-zinc-500" />}
            label={ru ? 'Звук' : 'Sound'}
            description={ru ? 'Звуковой сигнал при уведомлении' : 'Audio alert on notification'}
            checked={settings.soundEnabled}
            onChange={(v) => onUpdate({ soundEnabled: v })}
          />
          <NotifToggle
            icon={<Vibrate size={15} className="text-emerald-400" />}
            label={ru ? 'Вибрация' : 'Vibration'}
            description={ru ? 'Вибрация при уведомлении' : 'Vibrate on notification'}
            checked={settings.vibrationEnabled}
            onChange={(v) => onUpdate({ vibrationEnabled: v })}
          />
          <NotifToggle
            icon={<BellOff size={15} className="text-zinc-400" />}
            label={ru ? 'Тихий режим' : 'Silent mode'}
            description={ru ? 'Только визуальные уведомления' : 'Visual notifications only'}
            checked={settings.silentMode}
            onChange={(v) => onUpdate({ silentMode: v })}
          />
        </div>

        {/* ── Test & Log ── */}
        <div className="space-y-2">
          <Button
            onClick={onTest}
            disabled={permStatus !== 'granted'}
            variant="outline"
            className={cn(
              'w-full h-11 rounded-xl font-bold border transition-all',
              testSent
                ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10'
                : 'border-white/10 text-zinc-300 bg-transparent hover:border-white/20'
            )}
          >
            {testSent ? (
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} />
                {ru ? 'Уведомление отправлено!' : 'Notification sent!'}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <TestTube size={16} />
                {ru ? 'Тестовое уведомление' : 'Send test notification'}
              </span>
            )}
          </Button>

          {/* Notification log */}
          <button
            onClick={onToggleLog}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A0C10] border border-white/5 text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <span className="flex items-center gap-2 text-xs">
              <History size={13} />
              {ru ? `История уведомлений (${log.length})` : `Notification log (${log.length})`}
            </span>
            {showLog ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {showLog && (
            <div className="bg-[#0A0C10] border border-white/5 rounded-xl overflow-hidden">
              {log.length === 0 ? (
                <p className="text-zinc-600 text-xs text-center py-4">
                  {ru ? 'История пуста' : 'Log is empty'}
                </p>
              ) : (
                <>
                  <div className="max-h-48 overflow-y-auto divide-y divide-white/5">
                    {log.map((entry) => (
                      <div key={entry.id} className="px-3 py-2">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-white text-xs font-medium truncate">{entry.title}</span>
                          <span className={cn('text-[10px] ml-2 shrink-0', entry.delivered ? 'text-emerald-500' : 'text-zinc-600')}>
                            {entry.delivered ? '✓' : '○'}
                          </span>
                        </div>
                        <p className="text-zinc-600 text-[10px] truncate">{entry.body}</p>
                        <p className="text-zinc-700 text-[10px]">
                          {new Date(entry.timestamp).toLocaleString(ru ? 'ru-RU' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={onClearLog}
                    className="w-full py-2 text-xs text-red-400 hover:text-red-300 border-t border-white/5 transition-colors"
                  >
                    {ru ? 'Очистить историю' : 'Clear log'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NotifToggle({
  icon, label, description, checked, onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#0A0C10] border border-white/5 hover:border-white/10 transition-all"
    >
      <div className="w-8 h-8 rounded-lg bg-[#141820] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="flex-1 text-left min-w-0">
        <p className="text-white text-sm font-medium leading-none mb-0.5">{label}</p>
        <p className="text-zinc-600 text-xs truncate">{description}</p>
      </div>
      <div className={cn(
        'w-10 h-5 rounded-full transition-all shrink-0 relative',
        checked ? 'bg-emerald-500' : 'bg-zinc-700'
      )}>
        <div className={cn(
          'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all',
          checked ? 'left-5' : 'left-0.5'
        )} />
      </div>
    </button>
  );
}
