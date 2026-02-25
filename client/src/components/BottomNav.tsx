// GymTracker — Bottom Navigation (i18n)
// Design: Neon Forge — dark bg, emerald accent, mobile-first

import { Home, Dumbbell, History, BarChart2, Trophy, Target, Settings, Calculator, Activity, Sigma } from 'lucide-react';
import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';
import { useWorkout } from '@/contexts/WorkoutContext';
import { useI18n } from '@/contexts/LanguageContext';
import type { TranslationKey } from '@/lib/i18n';

const NAV_ITEMS: { path: string; labelKey: TranslationKey; Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }> }[] = [
  { path: '/', labelKey: 'nav_home', Icon: Home },
  { path: '/programs', labelKey: 'nav_programs', Icon: Dumbbell },
  { path: '/history', labelKey: 'nav_history', Icon: History },
  { path: '/stats', labelKey: 'nav_stats', Icon: BarChart2 },
  { path: '/records', labelKey: 'pr_nav', Icon: Trophy },
  { path: '/goals', labelKey: 'goals_nav', Icon: Target },
  { path: '/calculator', labelKey: 'calc_nav', Icon: Calculator },
  { path: '/heatmap', labelKey: 'heatmap_nav', Icon: Activity },
  { path: '/onerm', labelKey: 'onerm_nav', Icon: Sigma },
  { path: '/settings', labelKey: 'settings_nav', Icon: Settings },
];

export default function BottomNav() {
  const [location, navigate] = useLocation();
  const { activeWorkout } = useWorkout();
  const { t } = useI18n();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-[#0D1117]/95 backdrop-blur-xl max-w-[480px] mx-auto">
      <div className="flex items-center justify-around px-2 pb-safe">
        {NAV_ITEMS.map(({ path, labelKey, Icon }) => {
          const isActive = location === path;
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                'flex flex-col items-center gap-1 px-4 py-3 transition-all duration-200',
                isActive
                  ? 'text-emerald-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              )}
            >
              <div className="relative">
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.5 : 2}
                  className={cn(
                    'transition-all duration-200',
                    isActive && 'drop-shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                  )}
                />
                {path === '/' && activeWorkout && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                )}
              </div>
              <span
                className={cn(
                  'text-[10px] font-medium tracking-wide transition-all duration-200',
                  isActive ? 'text-emerald-400' : 'text-zinc-500'
                )}
              >
                {t(labelKey)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
