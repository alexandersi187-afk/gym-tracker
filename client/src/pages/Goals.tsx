// GymTracker — Goals Screen
// Design: Neon Forge — dark bg, gradient progress bars, motivating goal cards

import { useState, useMemo, useEffect } from 'react';
import {
  Target, Plus, Pencil, Trash2, Trophy, Flame, Dumbbell,
  Calendar, ChevronDown, ChevronUp, X, Check, TrendingUp
} from 'lucide-react';
import { useI18n } from '@/contexts/LanguageContext';
import {
  getAllGoals, saveGoal, deleteGoal, createGoal, goalProgress,
  progressColor, daysUntil, estimateDaysToGoal, refreshGoalStatuses,
  type Goal, type GoalType, type GoalPriority, type GoalStatus,
} from '@/lib/goals';
import { getExercises } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatValue(goal: Goal, t: (k: any) => string): string {
  if (goal.type === 'sessions') return `${goal.currentValue} ${t('goals_of')} ${goal.targetValue} ${t('goals_sessions_unit')}`;
  if (goal.type === 'weight') return `${goal.currentValue} ${t('goals_of')} ${goal.targetValue} ${t('unit_kg')}`;
  return `${goal.currentValue} ${t('goals_of')} ${goal.targetValue} ${t('pr_reps_label')}`;
}

const STATUS_COLORS: Record<GoalStatus, string> = {
  active: '#F59E0B',
  achieved: '#10B981',
  overdue: '#EF4444',
};

const PRIORITY_COLORS: Record<GoalPriority, string> = {
  high: '#EF4444',
  medium: '#F59E0B',
  low: '#6B7280',
};

function GoalTypeIcon({ type, size = 16 }: { type: GoalType; size?: number }) {
  if (type === 'weight') return <Dumbbell size={size} className="text-blue-400" />;
  if (type === 'reps') return <Flame size={size} className="text-orange-400" />;
  return <TrendingUp size={size} className="text-purple-400" />;
}

// ─── Goal Card ────────────────────────────────────────────────────────────────

function GoalCard({ goal, onEdit, onDelete }: { goal: Goal; onEdit: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  const pct = goalProgress(goal);
  const color = progressColor(pct);
  const statusColor = STATUS_COLORS[goal.status];
  const days = daysUntil(goal.targetDate);
  const priorityColor = PRIORITY_COLORS[goal.priority];

  return (
    <div className={cn(
      'bg-[#141820] rounded-2xl border overflow-hidden',
      goal.status === 'achieved' ? 'border-emerald-500/30' : goal.status === 'overdue' ? 'border-red-500/20' : 'border-white/5'
    )}>
      {/* Top accent bar */}
      <div className="h-0.5 w-full" style={{ background: `linear-gradient(90deg, ${color}60, transparent)` }} />

      <div className="p-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: `${color}15` }}>
              {goal.status === 'achieved'
                ? <Trophy size={16} className="text-emerald-400" />
                : <GoalTypeIcon type={goal.type} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-white font-bold text-sm leading-tight">{goal.title}</p>
                <span className="flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                  style={{ backgroundColor: `${priorityColor}20`, color: priorityColor }}>
                  {t(`goals_priority_${goal.priority}` as any)}
                </span>
              </div>
              {goal.exerciseName && (
                <p className="text-zinc-500 text-xs mt-0.5">{goal.exerciseName}</p>
              )}
            </div>
          </div>

          {/* Actions */}
          {goal.status !== 'achieved' && (
            <div className="flex items-center gap-1 flex-shrink-0">
              <button onClick={onEdit} className="p-1.5 text-zinc-600 hover:text-zinc-300 transition-colors">
                <Pencil size={14} />
              </button>
              <button onClick={onDelete} className="p-1.5 text-zinc-600 hover:text-red-400 transition-colors">
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="mb-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-zinc-400 text-xs">{formatValue(goal, t)}</span>
            <span className="text-sm font-black" style={{ color }}>{pct}%</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pct}%`,
                background: `linear-gradient(90deg, ${color}80, ${color})`,
                boxShadow: `0 0 8px ${color}40`,
              }}
            />
          </div>
        </div>

        {/* Status + date row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor }} />
            <span className="text-xs font-medium" style={{ color: statusColor }}>
              {t(`goals_status_${goal.status}` as any)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-zinc-600 text-xs">
            <Calendar size={10} />
            {goal.status === 'achieved' && goal.achievedAt
              ? `${t('goals_achieved_on')} ${new Date(goal.achievedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`
              : days >= 0
                ? `${days} ${t('goals_days_left')}`
                : `${Math.abs(days)} ${t('goals_days_overdue')}`}
          </div>
        </div>

        {/* Note */}
        {goal.note && (
          <p className="text-zinc-600 text-xs mt-2 italic">"{goal.note}"</p>
        )}
      </div>
    </div>
  );
}

// ─── Create/Edit Modal ────────────────────────────────────────────────────────

interface GoalFormData {
  title: string;
  type: GoalType;
  exerciseName: string;
  targetValue: string;
  targetDate: string;
  priority: GoalPriority;
  note: string;
}

const defaultForm: GoalFormData = {
  title: '',
  type: 'weight',
  exerciseName: '',
  targetValue: '',
  targetDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  priority: 'medium',
  note: '',
};

function GoalModal({
  goal,
  onClose,
  onSave,
}: {
  goal: Goal | null;
  onClose: () => void;
  onSave: (data: GoalFormData) => void;
}) {
  const { t } = useI18n();
  const exercises = useMemo(() => getExercises(), []);
  const [form, setForm] = useState<GoalFormData>(
    goal
      ? {
          title: goal.title,
          type: goal.type,
          exerciseName: goal.exerciseName ?? '',
          targetValue: String(goal.targetValue),
          targetDate: goal.targetDate,
          priority: goal.priority,
          note: goal.note ?? '',
        }
      : defaultForm
  );
  const [showExPicker, setShowExPicker] = useState(false);
  const [exSearch, setExSearch] = useState('');

  const filteredEx = useMemo(
    () => exercises.filter((e) => e.name.toLowerCase().includes(exSearch.toLowerCase())),
    [exercises, exSearch]
  );

  const needsExercise = form.type === 'weight' || form.type === 'reps';

  const handleSubmit = () => {
    if (!form.title.trim()) { toast.error('Введите название цели'); return; }
    if (!form.targetValue || isNaN(Number(form.targetValue))) { toast.error('Введите целевое значение'); return; }
    if (needsExercise && !form.exerciseName) { toast.error('Выберите упражнение'); return; }
    onSave(form);
  };

  const typeOptions: { key: GoalType; labelKey: string }[] = [
    { key: 'weight', labelKey: 'goals_type_weight' },
    { key: 'reps', labelKey: 'goals_type_reps' },
    { key: 'sessions', labelKey: 'goals_type_sessions' },
  ];

  const priorityOptions: { key: GoalPriority; labelKey: string }[] = [
    { key: 'high', labelKey: 'goals_priority_high' },
    { key: 'medium', labelKey: 'goals_priority_medium' },
    { key: 'low', labelKey: 'goals_priority_low' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-[#0D1117] rounded-t-3xl max-h-[92vh] flex flex-col border-t border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-white/20 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 pb-3 border-b border-white/10">
          <h3 className="text-white font-bold text-lg">
            {goal ? t('goals_edit') : t('goals_create')}
          </h3>
          <button onClick={onClose} className="text-zinc-500 p-1"><X size={20} /></button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Goal name */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              {t('goals_field_title')}
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Например: Жим 100 кг"
              className="w-full bg-[#141820] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50 placeholder-zinc-600"
            />
          </div>

          {/* Type */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              Тип цели
            </label>
            <div className="flex gap-2">
              {typeOptions.map(({ key, labelKey }) => (
                <button
                  key={key}
                  onClick={() => setForm({ ...form, type: key })}
                  className={cn(
                    'flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all border',
                    form.type === key
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                      : 'bg-white/5 border-white/8 text-zinc-500'
                  )}
                >
                  {t(labelKey as any)}
                </button>
              ))}
            </div>
          </div>

          {/* Exercise picker (for weight/reps) */}
          {needsExercise && (
            <div>
              <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
                {t('goals_field_exercise')}
              </label>
              <button
                onClick={() => setShowExPicker(!showExPicker)}
                className="w-full bg-[#141820] border border-white/10 rounded-xl px-4 py-3 text-left flex items-center justify-between"
              >
                <span className={form.exerciseName ? 'text-white text-sm' : 'text-zinc-600 text-sm'}>
                  {form.exerciseName || t('goals_select_exercise')}
                </span>
                <ChevronDown size={16} className="text-zinc-500" />
              </button>
              {showExPicker && (
                <div className="mt-2 bg-[#141820] border border-white/10 rounded-xl overflow-hidden max-h-48">
                  <div className="p-2 border-b border-white/5">
                    <input
                      type="text"
                      value={exSearch}
                      onChange={(e) => setExSearch(e.target.value)}
                      placeholder="Поиск..."
                      className="w-full bg-[#0D1117] rounded-lg px-3 py-2 text-white text-sm focus:outline-none placeholder-zinc-600"
                    />
                  </div>
                  <div className="overflow-y-auto max-h-36">
                    {filteredEx.map((ex) => (
                      <button
                        key={ex.id}
                        onClick={() => { setForm({ ...form, exerciseName: ex.name }); setShowExPicker(false); setExSearch(''); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-white hover:bg-white/5 transition-colors"
                      >
                        {ex.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Target value */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              {t('goals_field_target')} {form.type === 'weight' ? `(${t('unit_kg')})` : form.type === 'reps' ? `(${t('pr_reps_label')})` : `(${t('goals_sessions_unit')})`}
            </label>
            <input
              type="number"
              value={form.targetValue}
              onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
              placeholder="100"
              className="w-full bg-[#141820] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50 placeholder-zinc-600"
            />
          </div>

          {/* Target date */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              {t('goals_field_date')}
            </label>
            <input
              type="date"
              value={form.targetDate}
              onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              className="w-full bg-[#141820] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50"
              style={{ colorScheme: 'dark' }}
            />
          </div>

          {/* Priority */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              {t('goals_field_priority')}
            </label>
            <div className="flex gap-2">
              {priorityOptions.map(({ key, labelKey }) => (
                <button
                  key={key}
                  onClick={() => setForm({ ...form, priority: key })}
                  className={cn(
                    'flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all border',
                    form.priority === key
                      ? 'text-white'
                      : 'bg-white/5 border-white/8 text-zinc-500'
                  )}
                  style={form.priority === key ? {
                    backgroundColor: `${PRIORITY_COLORS[key]}20`,
                    borderColor: `${PRIORITY_COLORS[key]}50`,
                    color: PRIORITY_COLORS[key],
                  } : {}}
                >
                  {t(labelKey as any)}
                </button>
              ))}
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-1.5 block">
              {t('goals_field_note')} (необязательно)
            </label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Мотивирующая заметка..."
              className="w-full bg-[#141820] border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50 placeholder-zinc-600"
            />
          </div>
        </div>

        {/* Save button */}
        <div className="px-4 pb-8 pt-3 border-t border-white/5">
          <button
            onClick={handleSubmit}
            className="w-full h-12 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl transition-all active:scale-[0.98]"
          >
            {t('goals_save')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Summary Banner ───────────────────────────────────────────────────────────

function GoalsSummary({ goals }: { goals: Goal[] }) {
  const { t } = useI18n();
  const active = goals.filter((g) => g.status === 'active').length;
  const achieved = goals.filter((g) => g.status === 'achieved').length;
  const overdue = goals.filter((g) => g.status === 'overdue').length;

  if (goals.length === 0) return null;

  return (
    <div className="bg-gradient-to-r from-emerald-500/10 via-blue-500/5 to-transparent border border-emerald-500/20 rounded-2xl p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Target size={18} className="text-emerald-400" />
        <span className="text-emerald-400 font-bold text-sm">{t('goals_title')}</span>
      </div>
      <div className="flex gap-4">
        <div className="flex-1 text-center">
          <p className="text-amber-400 font-black text-2xl">{active}</p>
          <p className="text-zinc-500 text-xs">{t('goals_filter_active')}</p>
        </div>
        <div className="w-px bg-white/10" />
        <div className="flex-1 text-center">
          <p className="text-emerald-400 font-black text-2xl">{achieved}</p>
          <p className="text-zinc-500 text-xs">{t('goals_filter_achieved')}</p>
        </div>
        <div className="w-px bg-white/10" />
        <div className="flex-1 text-center">
          <p className="text-red-400 font-black text-2xl">{overdue}</p>
          <p className="text-zinc-500 text-xs">{t('goals_filter_overdue')}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Goals Page ──────────────────────────────────────────────────────────

type FilterKey = 'all' | GoalStatus;
type SortKey = 'date' | 'priority' | 'progress';

export default function Goals() {
  const { t } = useI18n();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortKey, setSortKey] = useState<SortKey>('priority');
  const [showModal, setShowModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Load and refresh on mount
  useEffect(() => {
    refreshGoalStatuses();
    setGoals(getAllGoals());
  }, []);

  const filtered = useMemo(() => {
    return goals
      .filter((g) => filter === 'all' || g.status === filter)
      .sort((a, b) => {
        if (sortKey === 'date') return new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime();
        if (sortKey === 'priority') {
          const pOrder = { high: 0, medium: 1, low: 2 };
          return pOrder[a.priority] - pOrder[b.priority];
        }
        return goalProgress(b) - goalProgress(a);
      });
  }, [goals, filter, sortKey]);

  const handleSave = (data: GoalFormData) => {
    if (editingGoal) {
      const updated: Goal = {
        ...editingGoal,
        title: data.title,
        type: data.type,
        exerciseName: data.exerciseName || undefined,
        targetValue: Number(data.targetValue),
        targetDate: data.targetDate,
        priority: data.priority,
        note: data.note || undefined,
      };
      saveGoal(updated);
    } else {
      createGoal({
        title: data.title,
        type: data.type,
        exerciseName: data.exerciseName || undefined,
        targetValue: Number(data.targetValue),
        targetDate: data.targetDate,
        priority: data.priority,
        note: data.note || undefined,
      });
    }
    refreshGoalStatuses();
    setGoals(getAllGoals());
    setShowModal(false);
    setEditingGoal(null);
    toast.success(editingGoal ? t('goals_edit') : t('goals_create'));
  };

  const handleDelete = (id: string) => {
    if (!confirm(t('goals_delete_confirm'))) return;
    deleteGoal(id);
    setGoals(getAllGoals());
    toast.success(t('goals_delete'));
  };

  const handleEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setShowModal(true);
  };

  const filterOptions: { key: FilterKey; labelKey: string }[] = [
    { key: 'all', labelKey: 'goals_filter_all' },
    { key: 'active', labelKey: 'goals_filter_active' },
    { key: 'achieved', labelKey: 'goals_filter_achieved' },
    { key: 'overdue', labelKey: 'goals_filter_overdue' },
  ];

  return (
    <div className="min-h-screen bg-[#0A0C10] pb-28 pt-16">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-white font-black text-2xl">{t('goals_title')}</h1>
          <p className="text-zinc-500 text-sm">{t('goals_subtitle')}</p>
        </div>
        <button
          onClick={() => { setEditingGoal(null); setShowModal(true); }}
          className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 hover:bg-emerald-500/30 transition-all"
        >
          <Plus size={20} />
        </button>
      </div>

      <div className="px-4">
        {/* Summary */}
        <GoalsSummary goals={goals} />

        {/* Filter pills */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1 mb-3">
          {filterOptions.map(({ key, labelKey }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={cn(
                'flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all',
                filter === key
                  ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                  : 'bg-white/5 text-zinc-400 border border-white/8'
              )}
            >
              {t(labelKey as any)}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div className="flex gap-1.5 mb-4">
          {(['priority', 'date', 'progress'] as SortKey[]).map((key) => (
            <button
              key={key}
              onClick={() => setSortKey(key)}
              className={cn(
                'flex-1 py-1.5 rounded-lg text-xs font-medium transition-all',
                sortKey === key
                  ? 'bg-blue-500/20 border border-blue-500/40 text-blue-400'
                  : 'bg-white/5 border border-white/8 text-zinc-500'
              )}
            >
              {t(`goals_sort_${key}` as any)}
            </button>
          ))}
        </div>

        {/* Goals list */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-4">
            <div className="w-20 h-20 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-6">
              <Target size={36} className="text-emerald-400" />
            </div>
            <h2 className="text-white font-black text-xl mb-2">{t('goals_empty_title')}</h2>
            <p className="text-zinc-500 text-sm leading-relaxed max-w-xs mb-6">{t('goals_empty_subtitle')}</p>
            <button
              onClick={() => { setEditingGoal(null); setShowModal(true); }}
              className="px-6 py-3 bg-emerald-500 text-black font-bold rounded-xl"
            >
              {t('goals_create')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onEdit={() => handleEdit(goal)}
                onDelete={() => handleDelete(goal.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <GoalModal
          goal={editingGoal}
          onClose={() => { setShowModal(false); setEditingGoal(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
