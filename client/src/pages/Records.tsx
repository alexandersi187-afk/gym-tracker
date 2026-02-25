// GymTracker — Personal Records Screen
// Design: Neon Forge — dark bg, gold/emerald accents, motivating PR cards
// Features: PR list with type/muscle/period filters, sorting, share, empty state

import { useState, useMemo, useCallback } from 'react';
import {
  Trophy, Medal, Dumbbell, TrendingUp, Share2,
  ChevronDown, ChevronUp, Flame, Star, Filter
} from 'lucide-react';
import { useI18n } from '@/contexts/LanguageContext';
import { getAllPRs, getPRHistory, type PersonalRecord, type PRType } from '@/lib/pr';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// ─── Muscle group i18n map ────────────────────────────────────────────────────
const MUSCLE_I18N: Record<string, string> = {
  'Грудь': 'muscle_chest', 'Спина': 'muscle_back', 'Плечи': 'muscle_shoulders',
  'Бицепс': 'muscle_biceps', 'Трицепс': 'muscle_triceps', 'Ноги': 'muscle_legs',
  'Пресс': 'muscle_abs', 'Ягодицы': 'muscle_glutes', 'Предплечья': 'muscle_forearms',
  'Кардио': 'muscle_cardio', 'Другое': 'muscle_other',
};

const MUSCLE_COLORS: Record<string, string> = {
  'Грудь': '#3B82F6', 'Спина': '#10B981', 'Плечи': '#F59E0B', 'Бицепс': '#8B5CF6',
  'Трицепс': '#EC4899', 'Ноги': '#EF4444', 'Пресс': '#06B6D4', 'Ягодицы': '#84CC16',
  'Предплечья': '#F97316', 'Кардио': '#14B8A6', 'Другое': '#6B7280',
};

type SortKey = 'date' | 'value' | 'name';
type PeriodFilter = 'all' | 'week' | 'month' | 'year';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatValue(pr: PersonalRecord, t: (k: any) => string): string {
  switch (pr.type) {
    case 'maxWeight': return `${pr.value} ${t('unit_kg')}`;
    case 'maxVolume': return `${pr.value >= 1000 ? (pr.value / 1000).toFixed(1) + t('unit_ton') : pr.value + t('unit_kg')}`;
    case 'maxReps':   return `${pr.value} ${t('pr_reps_label')}`;
  }
}

function formatSubtitle(pr: PersonalRecord, t: (k: any) => string): string {
  switch (pr.type) {
    case 'maxWeight': return pr.reps ? `${pr.reps} ${t('pr_reps_label')}` : '';
    case 'maxVolume': return pr.sets ? `${pr.sets} ${t('pr_sets_label')}` : '';
    case 'maxReps':   return pr.weight ? `${t('pr_at_weight')} ${pr.weight}${t('unit_kg')}` : '';
  }
}

function periodCutoff(period: PeriodFilter): number {
  switch (period) {
    case 'week':  return Date.now() - 7 * 86400000;
    case 'month': return Date.now() - 30 * 86400000;
    case 'year':  return Date.now() - 365 * 86400000;
    case 'all':   return 0;
  }
}

function isRecent(dateStr: string, days = 7): boolean {
  return new Date(dateStr).getTime() > Date.now() - days * 86400000;
}

// ─── Confetti burst (pure CSS/DOM) ───────────────────────────────────────────

function launchConfetti() {
  const colors = ['#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#8B5CF6', '#EF4444'];
  const container = document.getElementById('confetti-root');
  if (!container) return;

  for (let i = 0; i < 60; i++) {
    const el = document.createElement('div');
    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = 6 + Math.random() * 8;
    const x = Math.random() * 100;
    const duration = 1.5 + Math.random() * 1.5;
    const delay = Math.random() * 0.5;

    el.style.cssText = `
      position: fixed;
      left: ${x}vw;
      top: -10px;
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      border-radius: ${Math.random() > 0.5 ? '50%' : '2px'};
      pointer-events: none;
      z-index: 9999;
      animation: confettiFall ${duration}s ${delay}s ease-in forwards;
      transform: rotate(${Math.random() * 360}deg);
    `;
    container.appendChild(el);
    setTimeout(() => el.remove(), (duration + delay) * 1000 + 100);
  }
}

// ─── PR Type Icon ─────────────────────────────────────────────────────────────
function PRTypeIcon({ type, size = 16 }: { type: PRType; size?: number }) {
  if (type === 'maxWeight') return <Trophy size={size} className="text-amber-400" />;
  if (type === 'maxVolume') return <TrendingUp size={size} className="text-blue-400" />;
  return <Flame size={size} className="text-orange-400" />;
}

// ─── PR Card ──────────────────────────────────────────────────────────────────
function PRCard({ pr, rank }: { pr: PersonalRecord; rank?: number }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const history = useMemo(() =>
    getPRHistory().filter((h) => h.exerciseName === pr.exerciseName && h.type === pr.type)
      .sort((a, b) => b.date.localeCompare(a.date)),
    [pr.exerciseName, pr.type]
  );

  const color = MUSCLE_COLORS[pr.muscleGroup] ?? '#6B7280';
  const muscleLabel = MUSCLE_I18N[pr.muscleGroup] ? t(MUSCLE_I18N[pr.muscleGroup] as any) : pr.muscleGroup;
  const isNew7 = isRecent(pr.date, 7);
  const isNew30 = isRecent(pr.date, 30);

  const rankColors = ['#F59E0B', '#9CA3AF', '#CD7C2F'];
  const rankColor = rank !== undefined && rank < 3 ? rankColors[rank] : color;

  const handleShare = useCallback(() => {
    const typeLabel = t(`pr_${pr.type === 'maxWeight' ? 'max_weight' : pr.type === 'maxVolume' ? 'max_volume' : 'max_reps'}` as any);
    const text = `🏆 ${pr.exerciseName}: ${formatValue(pr, t)} (${typeLabel}) — GymTracker`;
    if (navigator.share) {
      navigator.share({ title: t('pr_toast_title'), text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        toast.success(t('pr_share'), { description: text });
      });
    }
  }, [pr, t]);

  return (
    <div className={cn(
      'bg-[#141820] rounded-2xl border overflow-hidden transition-all',
      isNew7 ? 'border-amber-500/30' : 'border-white/5'
    )}>
      {/* Main row */}
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Rank / type icon */}
          <div className="flex-shrink-0 flex flex-col items-center gap-1">
            {rank !== undefined ? (
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black"
                style={{ backgroundColor: `${rankColor}20`, color: rankColor }}>
                {rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : rank + 1}
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${color}15` }}>
                <PRTypeIcon type={pr.type} />
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-white font-bold text-sm leading-tight truncate">{pr.exerciseName}</p>
                  {isNew7 && (
                    <span className="flex-shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-500 text-black">
                      {t('pr_new_badge')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                  <span className="text-zinc-500 text-xs">{muscleLabel}</span>
                  <span className="text-zinc-700 text-xs">·</span>
                  <PRTypeIcon type={pr.type} size={10} />
                  <span className="text-zinc-500 text-xs">
                    {t(`pr_${pr.type === 'maxWeight' ? 'max_weight' : pr.type === 'maxVolume' ? 'max_volume' : 'max_reps'}` as any)}
                  </span>
                </div>
              </div>

              {/* Value */}
              <div className="text-right flex-shrink-0">
                <p className="text-white font-black text-xl leading-none" style={{ color: rankColor }}>
                  {formatValue(pr, t)}
                </p>
                {formatSubtitle(pr, t) && (
                  <p className="text-zinc-600 text-xs mt-0.5">{formatSubtitle(pr, t)}</p>
                )}
              </div>
            </div>

            {/* Date + actions */}
            <div className="flex items-center justify-between mt-2">
              <span className="text-zinc-600 text-xs">
                {new Date(pr.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-2">
                <button onClick={handleShare}
                  className="flex items-center gap-1 text-zinc-600 hover:text-zinc-300 text-xs transition-colors">
                  <Share2 size={11} />
                  {t('pr_share')}
                </button>
                {history.length > 0 && (
                  <button onClick={() => setExpanded(!expanded)}
                    className="flex items-center gap-1 text-zinc-600 hover:text-zinc-300 text-xs transition-colors">
                    {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                    {t('pr_history_label')} ({history.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* History expansion */}
      {expanded && history.length > 0 && (
        <div className="border-t border-white/5 px-4 py-3 space-y-2 bg-[#0F1318]">
          <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">{t('pr_history_label')}</p>
          {history.map((h, i) => (
            <div key={h.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
                <span className="text-zinc-500 text-xs">
                  {new Date(h.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <span className="text-zinc-400 text-xs font-semibold">{formatValue(h, t)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Summary Banner ───────────────────────────────────────────────────────────
function SummaryBanner({ prs }: { prs: PersonalRecord[] }) {
  const { t } = useI18n();
  const weekCount = prs.filter((p) => isRecent(p.date, 7)).length;
  const monthCount = prs.filter((p) => isRecent(p.date, 30)).length;

  return (
    <div className="bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-transparent border border-amber-500/20 rounded-2xl p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Trophy size={18} className="text-amber-400" />
        <span className="text-amber-400 font-bold text-sm">{t('pr_title')}</span>
      </div>
      <div className="flex gap-4">
        <div className="flex-1 text-center">
          <p className="text-white font-black text-2xl">{prs.length}</p>
          <p className="text-zinc-500 text-xs">{t('pr_total_label')}</p>
        </div>
        <div className="w-px bg-white/10" />
        <div className="flex-1 text-center">
          <p className="text-amber-400 font-black text-2xl">{weekCount}</p>
          <p className="text-zinc-500 text-xs">{t('pr_this_week')}</p>
        </div>
        <div className="w-px bg-white/10" />
        <div className="flex-1 text-center">
          <p className="text-blue-400 font-black text-2xl">{monthCount}</p>
          <p className="text-zinc-500 text-xs">{t('pr_this_month')}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Records Page ────────────────────────────────────────────────────────
export default function Records() {
  const { t } = useI18n();
  const [typeFilter, setTypeFilter] = useState<PRType | 'all'>('all');
  const [muscleFilter, setMuscleFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [showFilters, setShowFilters] = useState(false);

  const allPRs = useMemo(() => getAllPRs(), []);

  // Unique muscle groups present in PRs
  const muscleGroups = useMemo(() => {
    const groups = Array.from(new Set(allPRs.map((p) => p.muscleGroup)));
    return groups.sort();
  }, [allPRs]);

  const filtered = useMemo(() => {
    const cutoff = periodCutoff(periodFilter);
    return allPRs
      .filter((p) => typeFilter === 'all' || p.type === typeFilter)
      .filter((p) => muscleFilter === 'all' || p.muscleGroup === muscleFilter)
      .filter((p) => new Date(p.date).getTime() >= cutoff)
      .sort((a, b) => {
        if (sortKey === 'date') return b.date.localeCompare(a.date);
        if (sortKey === 'value') return b.value - a.value;
        return a.exerciseName.localeCompare(b.exerciseName);
      });
  }, [allPRs, typeFilter, muscleFilter, periodFilter, sortKey]);

  const typeFilters: { key: PRType | 'all'; labelKey: string }[] = [
    { key: 'all', labelKey: 'pr_filter_all' },
    { key: 'maxWeight', labelKey: 'pr_filter_weight' },
    { key: 'maxVolume', labelKey: 'pr_filter_volume' },
    { key: 'maxReps', labelKey: 'pr_filter_reps' },
  ];

  const periodFilters: { key: PeriodFilter; label: string }[] = [
    { key: 'all', label: t('stats_period_all') },
    { key: 'week', label: t('stats_period_week') },
    { key: 'month', label: t('stats_period_month') },
    { key: 'year', label: t('stats_period_year') },
  ];

  return (
    <div className="min-h-screen bg-[#0A0C10] pb-28 pt-16">
      {/* Confetti root */}
      <div id="confetti-root" className="fixed inset-0 pointer-events-none z-50" />

      {/* Confetti CSS */}
      <style>{`
        @keyframes confettiFall {
          0%   { transform: translateY(-10px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
      `}</style>

      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <h1 className="text-white font-black text-2xl">{t('pr_title')}</h1>
        <p className="text-zinc-500 text-sm">{t('pr_subtitle')}</p>
      </div>

      <div className="px-4">
        {/* Summary banner */}
        {allPRs.length > 0 && <SummaryBanner prs={allPRs} />}

        {/* Type filter pills */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1 mb-3">
          {typeFilters.map(({ key, labelKey }) => (
            <button
              key={key}
              onClick={() => setTypeFilter(key)}
              className={cn(
                'flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all',
                typeFilter === key
                  ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                  : 'bg-white/5 text-zinc-400 border border-white/8'
              )}
            >
              {t(labelKey as any)}
            </button>
          ))}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all',
              showFilters
                ? 'bg-blue-500/20 border border-blue-500/40 text-blue-400'
                : 'bg-white/5 text-zinc-400 border border-white/8'
            )}
          >
            <Filter size={11} />
            Фильтры
          </button>
        </div>

        {/* Extended filters */}
        {showFilters && (
          <div className="bg-[#141820] border border-white/5 rounded-2xl p-4 mb-3 space-y-3">
            {/* Muscle group */}
            <div>
              <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">Группа мышц</p>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1">
                <button
                  onClick={() => setMuscleFilter('all')}
                  className={cn(
                    'flex-shrink-0 px-3 py-1 rounded-full text-xs transition-all',
                    muscleFilter === 'all'
                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                      : 'bg-white/5 text-zinc-500 border border-white/8'
                  )}
                >
                  {t('pr_filter_all')}
                </button>
                {muscleGroups.map((mg) => {
                  const label = MUSCLE_I18N[mg] ? t(MUSCLE_I18N[mg] as any) : mg;
                  const color = MUSCLE_COLORS[mg] ?? '#6B7280';
                  return (
                    <button
                      key={mg}
                      onClick={() => setMuscleFilter(mg)}
                      className={cn(
                        'flex-shrink-0 px-3 py-1 rounded-full text-xs transition-all border',
                        muscleFilter === mg
                          ? 'text-white'
                          : 'bg-white/5 text-zinc-500 border-white/8'
                      )}
                      style={muscleFilter === mg ? { backgroundColor: `${color}20`, borderColor: `${color}50`, color } : {}}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Period */}
            <div>
              <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">Период</p>
              <div className="flex gap-1.5">
                {periodFilters.map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setPeriodFilter(key)}
                    className={cn(
                      'flex-1 py-1.5 rounded-lg text-xs font-medium transition-all',
                      periodFilter === key
                        ? 'bg-blue-500/20 border border-blue-500/40 text-blue-400'
                        : 'bg-white/5 border border-white/8 text-zinc-500'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort */}
            <div>
              <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">Сортировка</p>
              <div className="flex gap-1.5">
                {(['date', 'value', 'name'] as SortKey[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => setSortKey(key)}
                    className={cn(
                      'flex-1 py-1.5 rounded-lg text-xs font-medium transition-all',
                      sortKey === key
                        ? 'bg-purple-500/20 border border-purple-500/40 text-purple-400'
                        : 'bg-white/5 border border-white/8 text-zinc-500'
                    )}
                  >
                    {t(`pr_sort_${key}` as any)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Results count */}
        {allPRs.length > 0 && (
          <p className="text-zinc-600 text-xs mb-3">
            {filtered.length} {filtered.length === 1 ? 'рекорд' : filtered.length < 5 ? 'рекорда' : 'рекордов'}
          </p>
        )}

        {/* PR list */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-4">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6">
              <Trophy size={36} className="text-amber-400" />
            </div>
            <h2 className="text-white font-black text-xl mb-2">{t('pr_empty_title')}</h2>
            <p className="text-zinc-500 text-sm leading-relaxed max-w-xs">{t('pr_empty_subtitle')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((pr, i) => (
              <PRCard key={pr.id} pr={pr} rank={sortKey === 'value' ? i : undefined} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
