// GymTracker — Rest Timer Widget
// Design: Neon Forge — dark bg, blue accent, animated circular SVG progress
// Features: presets, custom input, pause/resume/reset, sound+vibration, finish flash

import { useState, useEffect } from 'react';
import { X, Play, Pause, RotateCcw, Timer, ChevronUp } from 'lucide-react';
import { useGlobalRestTimer } from '@/contexts/RestTimerContext';
import { useI18n } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

const PRESETS = [30, 60, 90, 120, 180, 300];

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m === 0) return `${sec}`;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function presetLabel(s: number) {
  if (s < 60) return `${s}s`;
  if (s === 60) return '1m';
  if (s === 90) return '1:30';
  if (s === 120) return '2m';
  if (s === 180) return '3m';
  if (s === 300) return '5m';
  return `${s}s`;
}

// Circular SVG progress ring
function CircularProgress({
  progress,
  seconds,
  state,
  size = 200,
}: {
  progress: number;
  seconds: number;
  state: string;
  size?: number;
}) {
  const r = (size - 20) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - progress);

  const isFinished = state === 'finished';
  const isPaused = state === 'paused';

  return (
    <div
      className={cn(
        'relative flex items-center justify-center transition-all duration-300',
        isFinished && 'animate-pulse'
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(59,130,246,0.1)"
          strokeWidth="8"
        />
        {/* Progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isFinished ? '#10B981' : isPaused ? '#F59E0B' : '#3B82F6'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000 ease-linear"
          style={{
            filter: isFinished
              ? 'drop-shadow(0 0 8px #10B981)'
              : isPaused
              ? 'drop-shadow(0 0 6px #F59E0B)'
              : 'drop-shadow(0 0 8px #3B82F6)',
          }}
        />
        {/* Glow dot at leading edge */}
        {state === 'running' && progress > 0 && (
          <circle
            cx={size / 2 + r * Math.sin(2 * Math.PI * (1 - progress))}
            cy={size / 2 - r * Math.cos(2 * Math.PI * (1 - progress))}
            r="5"
            fill="#3B82F6"
            style={{ filter: 'drop-shadow(0 0 6px #3B82F6)' }}
          />
        )}
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {isFinished ? (
          <>
            <span className="text-5xl font-black text-emerald-400">✓</span>
            <span className="text-emerald-400 text-sm font-semibold mt-1">Done!</span>
          </>
        ) : (
          <>
            <span
              className={cn(
                'font-black tabular-nums leading-none',
                seconds >= 100 ? 'text-5xl' : 'text-6xl',
                isPaused ? 'text-yellow-400' : 'text-white'
              )}
            >
              {formatTime(seconds)}
            </span>
            <span className="text-zinc-500 text-xs mt-1 uppercase tracking-widest">
              {state === 'idle' ? 'ready' : isPaused ? 'paused' : 'rest'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Full-screen modal timer ───────────────────────────────────────────────────
function FullTimerModal({ onClose }: { onClose: () => void }) {
  const { seconds, totalSeconds, progress, state, start, pause, resume, stop, reset } =
    useGlobalRestTimer();
  const { t } = useI18n();
  const [customInput, setCustomInput] = useState('');
  const [showCustom, setShowCustom] = useState(false);

  const handlePreset = (s: number) => {
    start(s);
    setShowCustom(false);
  };

  const handleCustomSubmit = () => {
    const val = parseInt(customInput);
    if (!isNaN(val) && val > 0) {
      start(Math.min(val, 3600));
      setCustomInput('');
      setShowCustom(false);
    }
  };

  const isActive = state === 'running' || state === 'paused';
  const isFinished = state === 'finished';

  return (
    <div className="fixed inset-0 z-[100] bg-[#0A0C10]/98 backdrop-blur-xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-14 pb-4">
        <div className="flex items-center gap-2">
          <Timer size={18} className="text-blue-400" />
          <span className="text-white font-bold text-base">{t('timer_title')}</span>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-400"
        >
          <X size={16} />
        </button>
      </div>

      {/* Circular Progress */}
      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-5">
        <CircularProgress
          progress={progress}
          seconds={seconds}
          state={state}
          size={220}
        />

        {/* Controls */}
        <div className="flex items-center gap-4">
          {/* Reset */}
          <button
            onClick={() => reset()}
            disabled={state === 'idle'}
            className={cn(
              'w-14 h-14 rounded-full flex items-center justify-center border transition-all',
              state === 'idle'
                ? 'border-white/5 text-zinc-700'
                : 'border-white/20 text-zinc-400 hover:border-white/40 active:scale-95'
            )}
          >
            <RotateCcw size={20} />
          </button>

          {/* Play / Pause */}
          <button
            onClick={() => {
              if (state === 'running') pause();
              else if (state === 'paused') resume();
              else if (state === 'finished') reset();
            }}
            disabled={state === 'idle'}
            className={cn(
              'w-20 h-20 rounded-full flex items-center justify-center transition-all active:scale-95',
              state === 'idle'
                ? 'bg-blue-500/20 text-blue-400/50 border border-blue-500/20'
                : isFinished
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30'
                : state === 'running'
                ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                : 'bg-yellow-500 text-black shadow-lg shadow-yellow-500/30'
            )}
          >
            {state === 'running' ? (
              <Pause size={28} strokeWidth={2.5} />
            ) : (
              <Play size={28} strokeWidth={2.5} className="ml-1" />
            )}
          </button>

          {/* Stop */}
          <button
            onClick={stop}
            disabled={state === 'idle'}
            className={cn(
              'w-14 h-14 rounded-full flex items-center justify-center border transition-all',
              state === 'idle'
                ? 'border-white/5 text-zinc-700'
                : 'border-red-500/30 text-red-400 hover:border-red-500/60 active:scale-95'
            )}
          >
            <X size={20} />
          </button>
        </div>

        {/* Presets */}
        <div className="w-full">
          <p className="text-zinc-500 text-xs uppercase tracking-widest text-center mb-3">
            {t('timer_presets')}
          </p>
          <div className="grid grid-cols-6 gap-2">
            {PRESETS.map((s) => (
              <button
                key={s}
                onClick={() => handlePreset(s)}
                className={cn(
                  'py-2.5 rounded-xl text-xs font-bold border transition-all active:scale-95',
                  totalSeconds === s && isActive
                    ? 'bg-blue-500/20 border-blue-500/50 text-blue-400'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:border-white/30'
                )}
              >
                {presetLabel(s)}
              </button>
            ))}
          </div>
        </div>

        {/* Custom time input */}
        <div className="w-full">
          {!showCustom ? (
            <button
              onClick={() => setShowCustom(true)}
              className="w-full py-3 rounded-xl border border-dashed border-white/10 text-zinc-500 text-sm hover:border-white/20 hover:text-zinc-400 transition-all"
            >
              + {t('timer_custom')}
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                type="number"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCustomSubmit()}
                placeholder={t('timer_custom_placeholder')}
                min="1"
                max="3600"
                autoFocus
                className="flex-1 h-12 bg-[#141820] border border-white/10 rounded-xl text-white text-center text-lg font-bold focus:outline-none focus:border-blue-500/50 placeholder:text-zinc-600"
              />
              <button
                onClick={handleCustomSubmit}
                className="px-5 h-12 bg-blue-500 text-white font-bold rounded-xl active:scale-95 transition-all"
              >
                {t('timer_start')}
              </button>
              <button
                onClick={() => setShowCustom(false)}
                className="w-12 h-12 border border-white/10 rounded-xl text-zinc-500 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Floating mini-timer pill (visible when timer is running but modal is closed) ─
function FloatingMiniTimer() {
  const { seconds, progress, state, openTimer } = useGlobalRestTimer();
  const { t } = useI18n();

  if (state === 'idle') return null;

  const isFinished = state === 'finished';
  const isPaused = state === 'paused';

  const r = 14;
  const circ = 2 * Math.PI * r;

  return (
    <button
      onClick={() => openTimer()}
      className={cn(
        'fixed bottom-24 right-4 z-50 flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full border shadow-xl transition-all active:scale-95',
        isFinished
          ? 'bg-emerald-500/20 border-emerald-500/40 shadow-emerald-500/20'
          : isPaused
          ? 'bg-yellow-500/10 border-yellow-500/30 shadow-yellow-500/10'
          : 'bg-blue-500/10 border-blue-500/30 shadow-blue-500/20'
      )}
    >
      {/* Mini ring */}
      <div className="relative w-8 h-8 flex-shrink-0">
        <svg width="32" height="32" viewBox="0 0 32 32" className="-rotate-90">
          <circle cx="16" cy="16" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
          <circle
            cx="16" cy="16" r={r} fill="none"
            stroke={isFinished ? '#10B981' : isPaused ? '#F59E0B' : '#3B82F6'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
            className="transition-all duration-1000"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center">
          {isFinished ? (
            <span className="text-emerald-400 text-xs font-bold">✓</span>
          ) : (
            <Timer size={10} className={isPaused ? 'text-yellow-400' : 'text-blue-400'} />
          )}
        </span>
      </div>

      <span
        className={cn(
          'font-bold text-sm tabular-nums',
          isFinished ? 'text-emerald-400' : isPaused ? 'text-yellow-400' : 'text-blue-300'
        )}
      >
        {isFinished ? t('timer_done') : formatTime(seconds)}
      </span>

      <ChevronUp size={12} className="text-zinc-500" />
    </button>
  );
}

// ─── Main export: combines modal + floating pill ───────────────────────────────
export default function RestTimerWidget() {
  const { isOpen, closeTimer, state } = useGlobalRestTimer();

  return (
    <>
      {isOpen && <FullTimerModal onClose={closeTimer} />}
      {!isOpen && <FloatingMiniTimer />}
    </>
  );
}
