import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX, Wind } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

export interface BreathingWidgetProps {
  variant?: 'compact' | 'full';
  onComplete?: (minutes: number, cycles: number) => void;
  onLogCheckIn?: () => void;
}

type PhaseKey = 'inhale' | 'hold' | 'exhale';

interface PhaseSpec {
  key: PhaseKey;
  label: string;
  durationSec: number;
  guidance: string;
  detail: string;
}

const PHASES: PhaseSpec[] = [
  {
    key: 'inhale',
    label: 'Inhale',
    durationSec: 4,
    guidance: 'Breathe in quietly through your nose',
    detail: 'Fill your belly slowly, keeping your chest soft',
  },
  {
    key: 'hold',
    label: 'Hold',
    durationSec: 7,
    guidance: 'Hold softly without straining',
    detail: 'Let the breath rest comfortably in your ribcage',
  },
  {
    key: 'exhale',
    label: 'Exhale',
    durationSec: 8,
    guidance: 'Exhale slowly through your mouth',
    detail: 'A gentle, steady release — longer than the inhale',
  },
];

const CYCLE_DURATION_SEC = 19; // 4 + 7 + 8
const CYCLE_OPTIONS = [2, 4, 6, 8] as const;

const BODY_SCAN_CUES = [
  'Drop your shoulders away from your ears.',
  'Unclench your jaw and rest your tongue softly.',
  'Soften the space between your eyebrows.',
  'Notice the weight of your hands and feet.',
  'Let each exhale feel a little heavier than the last.',
  'Stay with the steady count — nothing else needs solving right now.',
];

function formatDurationShort(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

// Smooth ease-in-out sine for natural lung expansion/contraction
function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function getPhaseState(elapsedInCycle: number): {
  phase: PhaseSpec;
  phaseIndex: number;
  phaseElapsed: number;
  phaseProgress: number;
  secondsLeft: number;
} {
  let cursor = 0;
  for (let i = 0; i < PHASES.length; i += 1) {
    const p = PHASES[i];
    if (elapsedInCycle < cursor + p.durationSec || i === PHASES.length - 1) {
      const phaseElapsed = Math.min(p.durationSec, Math.max(0, elapsedInCycle - cursor));
      const phaseProgress = phaseElapsed / p.durationSec;
      const secondsLeft = Math.max(1, Math.ceil(p.durationSec - phaseElapsed));
      return { phase: p, phaseIndex: i, phaseElapsed, phaseProgress, secondsLeft };
    }
    cursor += p.durationSec;
  }
  return {
    phase: PHASES[0],
    phaseIndex: 0,
    phaseElapsed: 0,
    phaseProgress: 0,
    secondsLeft: PHASES[0].durationSec,
  };
}

export const BreathingWidget: React.FC<BreathingWidgetProps> = ({
  variant = 'full',
  onComplete,
  onLogCheckIn,
}) => {
  const [targetCycles, setTargetCycles] = useState<number>(4);
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(true);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const lastPhaseKeyRef = useRef<string | null>(null);
  const chimeRef = useRef<boolean>(chimeEnabled);
  chimeRef.current = chimeEnabled;

  const totalTargetSec = targetCycles * CYCLE_DURATION_SEC;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  useEffect(() => {
    if (status !== 'running') {
      stopLoop();
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const deltaSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      setElapsedSec((prev) => {
        const next = prev + deltaSec;
        if (next >= totalTargetSec) {
          stopLoop();
          setStatus('done');
          if (chimeRef.current) soundEngine.playPhaseChime('done');
          onComplete?.(Math.max(1, Math.round(totalTargetSec / 60)), targetCycles);
          return totalTargetSec;
        }

        const cycleIdx = Math.floor(next / CYCLE_DURATION_SEC);
        const { phase } = getPhaseState(next % CYCLE_DURATION_SEC);
        const marker = `${cycleIdx}-${phase.key}`;
        if (lastPhaseKeyRef.current !== marker) {
          lastPhaseKeyRef.current = marker;
          if (chimeRef.current) soundEngine.playPhaseChime(phase.key);
        }
        return next;
      });

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return stopLoop;
  }, [status, stopLoop, totalTargetSec, targetCycles, onComplete]);

  const handleStartPause = () => {
    if (status === 'running') {
      setStatus('paused');
      return;
    }
    if (status === 'done' || status === 'idle') {
      setElapsedSec(0);
      lastPhaseKeyRef.current = '0-inhale';
      if (chimeEnabled) soundEngine.playPhaseChime('inhale');
      setStatus('running');
      return;
    }
    setStatus('running');
  };

  const handleReset = () => {
    stopLoop();
    setStatus('idle');
    setElapsedSec(0);
    lastPhaseKeyRef.current = null;
  };

  const handleSelectCycles = (cycles: number) => {
    stopLoop();
    setTargetCycles(cycles);
    setStatus('idle');
    setElapsedSec(0);
    lastPhaseKeyRef.current = null;
  };

  const currentCycleIndex = Math.min(
    targetCycles - 1,
    Math.floor(Math.min(elapsedSec, Math.max(0, totalTargetSec - 0.001)) / CYCLE_DURATION_SEC)
  );
  const elapsedInCycle =
    status === 'done' ? CYCLE_DURATION_SEC : elapsedSec % CYCLE_DURATION_SEC;

  const { phase, phaseIndex, phaseProgress, secondsLeft } = useMemo(
    () => getPhaseState(elapsedInCycle),
    [elapsedInCycle]
  );

  // Continuous scale value for the organic breathing orb (0.72 rested → 1.08 full)
  const orbScale = useMemo(() => {
    if (reducedMotion) return 0.92;
    if (status === 'idle') return 0.84;
    if (status === 'done') return 0.88;
    if (phase.key === 'inhale') {
      return 0.72 + easeInOutSine(phaseProgress) * 0.36;
    }
    if (phase.key === 'hold') {
      // Very subtle gentle fullness during hold
      return 1.08 + Math.sin(phaseProgress * Math.PI) * 0.025;
    }
    return 1.08 - easeInOutSine(phaseProgress) * 0.36;
  }, [reducedMotion, status, phase.key, phaseProgress]);

  const outerRingScale = useMemo(() => {
    if (reducedMotion || status === 'idle' || status === 'done') return 0.94;
    return 0.86 + (orbScale - 0.72) * 0.72;
  }, [reducedMotion, status, orbScale]);

  const bodyScanCue = BODY_SCAN_CUES[currentCycleIndex % BODY_SCAN_CUES.length];

  const isCompact = variant === 'compact';
  const svgSize = isCompact ? 156 : 212;
  const strokeWidth = isCompact ? 6 : 7;
  const radius = (svgSize - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;

  const ringProgress =
    status === 'idle'
      ? 0
      : status === 'done'
        ? 1
        : phase.key === 'inhale'
          ? phaseProgress
          : phase.key === 'hold'
            ? 1 - phaseProgress * 0.08
            : 1 - phaseProgress;

  const dashOffset = circumference * (1 - ringProgress);
  const overallProgressPct = Math.min(100, Math.round((elapsedSec / totalTargetSec) * 100));

  const orbColors =
    phase.key === 'inhale' && status === 'running'
      ? 'from-[#2A7260]/25 via-[#1E5245]/12 to-transparent border-[#1E5245]/45 dark:from-[#6EE7B7]/20 dark:border-[#6EE7B7]/40'
      : phase.key === 'hold' && status === 'running'
        ? 'from-[#3B5B7E]/25 via-[#3B5B7E]/12 to-transparent border-[#3B5B7E]/45 dark:from-[#93C5FD]/20 dark:border-[#93C5FD]/40'
        : phase.key === 'exhale' && status === 'running'
          ? 'from-[#5B8077]/22 via-[#5B8077]/10 to-transparent border-[#5B8077]/40 dark:from-[#99F6E4]/16 dark:border-[#99F6E4]/35'
          : 'from-[#1E5245]/14 via-[#1E5245]/6 to-transparent border-[#CBD5E1] dark:border-[#334155]';

  const strokeColor =
    status === 'running' && phase.key === 'hold'
      ? '#3B5B7E'
      : status === 'running' && phase.key === 'exhale'
        ? '#5B8077'
        : 'var(--accent)';

  return (
    <section
      aria-label="4-7-8 Breathing Meditation"
      className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
              4-7-8 Breathing Meditation
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8]">
            Slow your nervous system with a 4s inhale, 7s hold, and 8s exhale
          </p>
        </div>

        <button
          type="button"
          onClick={() => setChimeEnabled((prev) => !prev)}
          aria-pressed={chimeEnabled}
          aria-label={chimeEnabled ? 'Mute phase chime' : 'Enable phase chime'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#E4E7EC] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer shrink-0"
        >
          {chimeEnabled ? <Volume2 className="w-3.5 h-3.5 text-accent" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{chimeEnabled ? 'Chime on' : 'Muted'}</span>
        </button>
      </div>

      {/* Main layout: compact places orb + guidance side-by-side on desktop */}
      <div
        className={`mt-5 flex flex-col items-center gap-6 ${
          isCompact ? 'md:flex-row md:items-center md:justify-between' : ''
        }`}
      >
        {/* Animated Breathing Orb + Progress Ring */}
        <div
          className="relative flex items-center justify-center shrink-0"
          style={{ width: svgSize, height: svgSize }}
        >
          {/* Soft expanding mist ring */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent-soft transition-none"
            style={{
              transform: `scale(${outerRingScale})`,
              opacity: status === 'running' ? (phase.key === 'hold' ? 0.85 : 0.65) : 0.35,
            }}
          />

          {/* Radial expanding breathing orb */}
          <div
            aria-hidden="true"
            className={`absolute rounded-full bg-gradient-to-b border ${orbColors} transition-none`}
            style={{
              width: svgSize * 0.72,
              height: svgSize * 0.72,
              transform: `scale(${orbScale})`,
            }}
          />

          {/* Precision SVG countdown ring */}
          <svg
            width={svgSize}
            height={svgSize}
            className="absolute inset-0 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={svgSize / 2}
              cy={svgSize / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-[#EAECF0] dark:text-[#273142]"
            />
            <circle
              cx={svgSize / 2}
              cy={svgSize / 2}
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>

          {/* Center label & countdown */}
          <div className="relative z-10 flex flex-col items-center justify-center text-center px-4">
            {status === 'done' ? (
              <>
                <Check className="w-7 h-7 text-accent mb-1" aria-hidden="true" />
                <span className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Complete
                </span>
              </>
            ) : (
              <>
                <span className="text-xs font-medium tracking-wide uppercase text-[#475467] dark:text-[#CBD5E1]">
                  {status === 'idle' ? 'Ready' : status === 'paused' ? 'Paused' : phase.label}
                </span>
                <span
                  className={`mt-0.5 font-mono tabular-nums font-semibold text-[#111827] dark:text-[#F1F5F9] ${
                    isCompact ? 'text-3xl' : 'text-4xl'
                  }`}
                >
                  {status === 'idle' ? '4-7-8' : `${secondsLeft}`}
                </span>
                <span className="mt-0.5 text-[11px] text-[#667085] dark:text-[#94A3B8] tabular-nums">
                  {status === 'idle'
                    ? `${targetCycles} cycles · ${formatDurationShort(totalTargetSec)}`
                    : `Cycle ${currentCycleIndex + 1} of ${targetCycles}`}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Guidance, phase steps, and controls */}
        <div
          className={`w-full flex flex-col gap-4 ${
            isCompact ? 'flex-1 text-center md:text-left' : 'max-w-lg text-center items-center'
          }`}
        >
          {/* Relaxation guidance text */}
          <div className="min-h-[60px]" aria-live="polite">
            <p className="font-display text-lg font-medium text-[#111827] dark:text-[#F1F5F9] leading-snug">
              {status === 'idle'
                ? 'Sit comfortably and rest your hands on your lap.'
                : status === 'paused'
                  ? 'Take your time — resume whenever you feel ready.'
                  : status === 'done'
                    ? 'Notice how calm your breathing and shoulders feel right now.'
                    : phase.guidance}
            </p>
            <p className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] leading-relaxed">
              {status === 'idle'
                ? 'Follow the expanding ring: breathe in smoothly for 4 seconds, pause gently for 7, and release for 8.'
                : status === 'done'
                  ? `You completed ${targetCycles} cycles (${formatDurationShort(totalTargetSec)}) of 4-7-8 breathing.`
                  : `${phase.detail} · ${bodyScanCue}`}
            </p>
          </div>

          {/* 3-phase visual rhythm bar */}
          <div className="w-full grid grid-cols-3 gap-2">
            {PHASES.map((p, idx) => {
              const active = (status === 'running' || status === 'paused') && phaseIndex === idx;
              return (
                <div
                  key={p.key}
                  className={`px-2.5 py-2 rounded-xl border text-center transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft text-accent-soft'
                      : 'border-[#E4E7EC] dark:border-[#30363D] text-[#667085] dark:text-[#94A3B8]'
                  }`}
                >
                  <div className="text-[11px] font-medium">{p.label}</div>
                  <div className="font-mono tabular-nums text-sm font-semibold">
                    {p.durationSec}s
                  </div>
                </div>
              );
            })}
          </div>

          {/* Session length selector */}
          <div
            className={`w-full flex flex-wrap items-center gap-2 ${
              isCompact ? 'justify-center md:justify-start' : 'justify-center'
            }`}
          >
            <span className="text-xs text-[#667085] dark:text-[#94A3B8] mr-1">Cycles:</span>
            {CYCLE_OPTIONS.map((c) => {
              const selected = targetCycles === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleSelectCycles(c)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer tabular-nums ${
                    selected
                      ? 'border-accent bg-accent-soft text-accent-soft'
                      : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B]'
                  }`}
                >
                  {c} ({formatDurationShort(c * CYCLE_DURATION_SEC)})
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div
            className={`w-full flex flex-wrap items-center gap-2.5 ${
              isCompact ? 'justify-center md:justify-start' : 'justify-center'
            }`}
          >
            <button
              type="button"
              onClick={handleStartPause}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer whitespace-nowrap"
            >
              {status === 'running' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>
                {status === 'running'
                  ? 'Pause'
                  : status === 'paused'
                    ? 'Resume'
                    : status === 'done'
                      ? 'Repeat Session'
                      : 'Begin 4-7-8'}
              </span>
            </button>

            {(status !== 'idle' || elapsedSec > 0) && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset breathing session"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            )}

            {status === 'done' && onLogCheckIn && (
              <button
                type="button"
                onClick={onLogCheckIn}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-accent bg-accent-soft rounded-xl cursor-pointer whitespace-nowrap"
              >
                <span>Check In Now</span>
              </button>
            )}
          </div>

          {/* Subtle session progress bar while active */}
          {status !== 'idle' && (
            <div className="w-full pt-1">
              <div className="flex items-center justify-between text-[11px] text-[#667085] dark:text-[#94A3B8] mb-1 tabular-nums">
                <span>Session progress</span>
                <span>{overallProgressPct}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
