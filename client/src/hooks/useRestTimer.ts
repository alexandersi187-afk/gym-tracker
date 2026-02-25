// GymTracker — Enhanced Rest Timer Hook
// Features: countdown, pause/resume, reset, sound (Web Audio API), vibration

import { useState, useEffect, useRef, useCallback } from 'react';
import { notifyRestTimerDone, getNotificationSettings } from '@/lib/notifications';

export type TimerState = 'idle' | 'running' | 'paused' | 'finished';

export interface RestTimerAPI {
  seconds: number;
  totalSeconds: number;
  progress: number; // remaining fraction 1 → 0
  state: TimerState;
  // Legacy compat
  isRunning: boolean;
  start: (duration: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: (duration?: number) => void;
}

// ─── Web Audio helpers ─────────────────────────────────────────────────────────
function playBeep(ctx: AudioContext, freq: number, duration: number, gain = 0.4) {
  try {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = freq;
    gainNode.gain.setValueAtTime(gain, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

function playFinishSound(ctx: AudioContext) {
  playBeep(ctx, 880, 0.15, 0.5);
  setTimeout(() => playBeep(ctx, 1100, 0.15, 0.5), 200);
  setTimeout(() => playBeep(ctx, 1320, 0.25, 0.6), 400);
}

function playTickSound(ctx: AudioContext) {
  playBeep(ctx, 660, 0.08, 0.2);
}

// ─── Vibration helpers ─────────────────────────────────────────────────────────
function vibrateFinish() {
  try { navigator.vibrate?.([200, 100, 200, 100, 400]); } catch (_) {}
}
function vibrateShort() {
  try { navigator.vibrate?.(30); } catch (_) {}
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useRestTimer(): RestTimerAPI {
  const [seconds, setSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(60);
  const [state, setState] = useState<TimerState>('idle');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);

  const getAudioCtx = useCallback((): AudioContext => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const clearTick = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startTick = useCallback(() => {
    clearTick();
    intervalRef.current = setInterval(() => {
      secondsRef.current -= 1;
      setSeconds(secondsRef.current);

      if (secondsRef.current > 0 && secondsRef.current <= 3) {
        try { playTickSound(getAudioCtx()); vibrateShort(); } catch (_) {}
      }

      if (secondsRef.current <= 0) {
        clearTick();
        setState('finished');
        try { playFinishSound(getAudioCtx()); vibrateFinish(); } catch (_) {}
        // Send browser notification if app is in background
        try {
          const ns = getNotificationSettings();
          if (ns.restTimerEnabled) {
            const lang = localStorage.getItem('gt_language') ?? 'ru';
            notifyRestTimerDone(lang);
          }
        } catch (_) {}
      }
    }, 1000);
  }, [clearTick, getAudioCtx]);

  const start = useCallback((duration: number) => {
    clearTick();
    secondsRef.current = duration;
    setSeconds(duration);
    setTotalSeconds(duration);
    setState('running');
    startTick();
  }, [clearTick, startTick]);

  const pause = useCallback(() => {
    clearTick();
    setState((prev) => (prev === 'running' ? 'paused' : prev));
  }, [clearTick]);

  const resume = useCallback(() => {
    setState((prev) => {
      if (prev === 'paused' && secondsRef.current > 0) {
        startTick();
        return 'running';
      }
      return prev;
    });
  }, [startTick]);

  const stop = useCallback(() => {
    clearTick();
    secondsRef.current = 0;
    setSeconds(0);
    setState('idle');
  }, [clearTick]);

  const reset = useCallback((duration?: number) => {
    clearTick();
    const d = duration ?? totalSeconds;
    secondsRef.current = d;
    setSeconds(d);
    if (duration !== undefined) setTotalSeconds(d);
    setState('paused');
  }, [clearTick, totalSeconds]);

  useEffect(() => () => { clearTick(); audioCtxRef.current?.close(); }, [clearTick]);

  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, seconds / totalSeconds)) : 0;

  return {
    seconds,
    totalSeconds,
    progress,
    state,
    isRunning: state === 'running',
    start,
    pause,
    resume,
    stop,
    reset,
  };
}
