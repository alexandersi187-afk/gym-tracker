// GymTracker — Global Rest Timer Context
// Provides a single timer instance accessible from any screen

import { createContext, useContext, useState, ReactNode } from 'react';
import { useRestTimer, RestTimerAPI } from '@/hooks/useRestTimer';

interface RestTimerContextValue extends RestTimerAPI {
  isOpen: boolean;
  openTimer: (duration?: number) => void;
  closeTimer: () => void;
}

const RestTimerContext = createContext<RestTimerContextValue | null>(null);

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const timer = useRestTimer();
  const [isOpen, setIsOpen] = useState(false);

  const openTimer = (duration?: number) => {
    if (duration !== undefined && timer.state === 'idle') {
      timer.start(duration);
    }
    setIsOpen(true);
  };

  const closeTimer = () => setIsOpen(false);

  return (
    <RestTimerContext.Provider value={{ ...timer, isOpen, openTimer, closeTimer }}>
      {children}
    </RestTimerContext.Provider>
  );
}

export function useGlobalRestTimer() {
  const ctx = useContext(RestTimerContext);
  if (!ctx) throw new Error('useGlobalRestTimer must be used within RestTimerProvider');
  return ctx;
}
