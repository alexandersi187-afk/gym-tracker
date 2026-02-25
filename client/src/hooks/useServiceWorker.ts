// GymTracker — Service Worker Registration Hook
// Registers sw.js on app mount to enable background notifications.

import { useEffect } from 'react';

export function useServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          console.log('[GymTracker] Service Worker registered, scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('[GymTracker] Service Worker registration failed:', err);
        });
    }
  }, []);
}
