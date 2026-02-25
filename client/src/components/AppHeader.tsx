// GymTracker — App Header with Language Switcher
// Design: Neon Forge — sticky top bar with animated RU/EN flag toggle

import { useI18n } from '@/contexts/LanguageContext';
import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';

// Page title map — keyed by route
const PAGE_TITLE_KEYS: Record<string, 'nav_home' | 'nav_programs' | 'nav_history' | 'nav_stats'> = {
  '/': 'nav_home',
  '/programs': 'nav_programs',
  '/history': 'nav_history',
  '/stats': 'nav_stats',
};

export default function AppHeader() {
  const { t, language, toggleLanguage } = useI18n();
  const [location] = useLocation();

  const titleKey = PAGE_TITLE_KEYS[location];

  return (
    <header className="fixed top-0 left-0 right-0 z-40 max-w-[480px] mx-auto pointer-events-none">
      <div className="flex items-center justify-between px-4 pt-12 pb-2 pointer-events-auto">
        {/* App name / page label */}
        <div className="flex items-center gap-2">
          <span className="text-zinc-500 text-sm font-medium">
            {titleKey ? t(titleKey) : t('app_name')}
          </span>
        </div>

        {/* Language Switcher — pill with flag + code */}
        <button
          onClick={toggleLanguage}
          className={cn(
            'group flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all duration-200 active:scale-95',
            'bg-[#141820]/90 backdrop-blur-sm border-white/10',
            'hover:border-emerald-500/40 hover:bg-[#1A2030]/90'
          )}
          aria-label={language === 'ru' ? 'Switch to English' : 'Переключить на русский'}
        >
          {/* Current language flag */}
          <span className="text-base leading-none select-none">
            {language === 'ru' ? '🇷🇺' : '🇬🇧'}
          </span>
          {/* Current language code */}
          <span className="text-xs font-bold text-zinc-200 tracking-wider">
            {language === 'ru' ? 'RU' : 'EN'}
          </span>
          {/* Divider */}
          <span className="text-zinc-600 text-xs">|</span>
          {/* Target language */}
          <span className="text-xs text-zinc-500 group-hover:text-zinc-300 transition-colors">
            {language === 'ru' ? 'EN' : 'RU'}
          </span>
          <span className="text-base leading-none select-none opacity-50 group-hover:opacity-80 transition-opacity">
            {language === 'ru' ? '🇬🇧' : '🇷🇺'}
          </span>
        </button>
      </div>
    </header>
  );
}
