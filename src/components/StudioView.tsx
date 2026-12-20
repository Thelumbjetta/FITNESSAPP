import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  SOUND_CHANNELS,
  SOUND_PRESETS,
  soundEngine,
  type SoundChannelId,
  type SoundPresetId,
  type SoundVolumes,
} from '../utils/soundEngine';

export interface StudioAudioState {
  isPlaying: boolean;
  masterVolume: number;
  volumes: SoundVolumes;
  activePreset: SoundPresetId | 'custom';
  sleepMinutesLeft: number | null;
}

interface StudioViewProps {
  audio: StudioAudioState;
  onTogglePlay: () => void;
  onSetMasterVolume: (val: number) => void;
  onSetChannelVolume: (id: SoundChannelId, val: number) => void;
  onApplyPreset: (presetId: SoundPresetId) => void;
  onSetSleepTimer: (minutes: number | null) => void;
}

type BreathingPatternId = 'box' | 'calm' | 'energize';

interface BreathingPattern {
  id: BreathingPatternId;
  label: string;
  subtitle: string;
  phases: Array<{ label: string; kind: 'inhale' | 'hold' | 'exhale'; seconds: number }>;
}

const BREATHING_PATTERNS: BreathingPattern[] = [
  {
    id: 'box',
    label: 'Box 4-4-4-4',
    subtitle: 'Steady focus and composure',
    phases: [
      { label: 'Inhale', kind: 'inhale', seconds: 4 },
      { label: 'Hold', kind: 'hold', seconds: 4 },
      { label: 'Exhale', kind: 'exhale', seconds: 4 },
      { label: 'Hold', kind: 'hold', seconds: 4 },
    ],
  },
  {
    id: 'calm',
    label: 'Calm 4-7-8',
    subtitle: 'Slow down heart rate before rest',
    phases: [
      { label: 'Inhale', kind: 'inhale', seconds: 4 },
      { label: 'Hold', kind: 'hold', seconds: 7 },
      { label: 'Exhale', kind: 'exhale', seconds: 8 },
    ],
  },
  {
    id: 'energize',
    label: 'Reset 4-2-4',
    subtitle: 'Quick alert breath between tasks',
    phases: [
      { label: 'Inhale', kind: 'inhale', seconds: 4 },
      { label: 'Hold', kind: 'hold', seconds: 2 },
      { label: 'Exhale', kind: 'exhale', seconds: 4 },
    ],
  },
];

const INTERVAL_PRESETS = [
  { id: 'hiit', label: 'HIIT 40/20', workSec: 40, restSec: 20, rounds: 6 },
  { id: 'tabata', label: 'Tabata 20/10', workSec: 20, restSec: 10, rounds: 8 },
  { id: 'focus', label: 'Focus 25/5', workSec: 25 * 60, restSec: 5 * 60, rounds: 2 },
] as const;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudioView: React.FC<StudioViewProps> = ({
  audio,
  onTogglePlay,
  onSetMasterVolume,
  onSetChannelVolume,
  onApplyPreset,
  onSetSleepTimer,
}) => {
  // Guided Breathing state
  const [patternId, setPatternId] = useState<BreathingPatternId>('box');
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathChime, setBreathChime] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseRemaining, setPhaseRemaining] = useState(4);
  const [cyclesDone, setCyclesDone] = useState(0);

  const pattern = useMemo(
    () => BREATHING_PATTERNS.find((p) => p.id === patternId) ?? BREATHING_PATTERNS[0],
    [patternId]
  );

  // Interval Timer state
  const [workSec, setWorkSec] = useState(40);
  const [restSec, setRestSec] = useState(20);
  const [totalRounds, setTotalRounds] = useState(6);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerChime, setTimerChime] = useState(true);
  const [timerPhase, setTimerPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [roundNum, setRoundNum] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(40);

  const breathChimeRef = useRef(breathChime);
  breathChimeRef.current = breathChime;
  const timerChimeRef = useRef(timerChime);
  timerChimeRef.current = timerChime;

  // Breathing ticker
  useEffect(() => {
    if (!breathRunning) return;
    const id = window.setInterval(() => {
      setPhaseRemaining((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((curIdx) => {
          const nextIdx = (curIdx + 1) % pattern.phases.length;
          if (nextIdx === 0) setCyclesDone((c) => c + 1);
          const nextPhase = pattern.phases[nextIdx];
          setPhaseRemaining(nextPhase.seconds);
          if (breathChimeRef.current) soundEngine.playPhaseChime(nextPhase.kind);
          return nextIdx;
        });
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathRunning, pattern]);

  const handleSelectPattern = (id: BreathingPatternId) => {
    const chosen = BREATHING_PATTERNS.find((p) => p.id === id) ?? BREATHING_PATTERNS[0];
    setBreathRunning(false);
    setPatternId(id);
    setPhaseIdx(0);
    setPhaseRemaining(chosen.phases[0].seconds);
    setCyclesDone(0);
  };

  const handleToggleBreath = () => {
    if (!breathRunning) {
      if (breathChime) soundEngine.playPhaseChime(pattern.phases[phaseIdx].kind);
      setBreathRunning(true);
    } else {
      setBreathRunning(false);
    }
  };

  const handleResetBreath = () => {
    setBreathRunning(false);
    setPhaseIdx(0);
    setPhaseRemaining(pattern.phases[0].seconds);
    setCyclesDone(0);
  };

  // Interval timer ticker
  useEffect(() => {
    if (!timerRunning || timerPhase === 'done') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (timerPhase === 'work') {
          if (restSec > 0 && roundNum <= totalRounds) {
            setTimerPhase('rest');
            if (timerChimeRef.current) soundEngine.playPhaseChime('rest');
            return restSec;
          }
        }
        if (roundNum < totalRounds) {
          setRoundNum((r) => r + 1);
          setTimerPhase('work');
          if (timerChimeRef.current) soundEngine.playPhaseChime('work');
          return workSec;
        }
        setTimerPhase('done');
        setTimerRunning(false);
        if (timerChimeRef.current) soundEngine.playPhaseChime('done');
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerPhase, workSec, restSec, roundNum, totalRounds]);

  const applyIntervalPreset = (w: number, r: number, rounds: number) => {
    setTimerRunning(false);
    setWorkSec(w);
    setRestSec(r);
    setTotalRounds(rounds);
    setRoundNum(1);
    setTimerPhase('work');
    setSecondsLeft(w);
  };

  const handleToggleTimer = () => {
    if (timerPhase === 'done') {
      applyIntervalPreset(workSec, restSec, totalRounds);
      if (timerChime) soundEngine.playPhaseChime('work');
      setTimerRunning(true);
      return;
    }
    if (!timerRunning && timerChime) {
      soundEngine.playPhaseChime(timerPhase === 'work' ? 'work' : 'rest');
    }
    setTimerRunning((r) => !r);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setRoundNum(1);
    setTimerPhase('work');
    setSecondsLeft(workSec);
  };

  const currentPhase = pattern.phases[phaseIdx];
  const circleScale =
    !breathRunning
      ? 'scale-100'
      : currentPhase.kind === 'inhale'
        ? 'scale-115'
        : currentPhase.kind === 'exhale'
          ? 'scale-85'
          : 'scale-105';

  const activeTimerTotal = timerPhase === 'work' ? Math.max(1, workSec) : Math.max(1, restSec);
  const timerProgressPct =
    timerPhase === 'done'
      ? 100
      : Math.min(100, Math.round(((activeTimerTotal - secondsLeft) / activeTimerTotal) * 100));

  return (
    <div className="space-y-6">
      {/* Intro note */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Sound &amp; Focus Studio
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
            Optional offline ambient music mixer, breathing pacer, and interval timer. Audio keeps playing as you switch tabs.
          </p>
        </div>
        <button
          type="button"
          onClick={onTogglePlay}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {audio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{audio.isPlaying ? 'Pause Music' : 'Play Soundscape'}</span>
        </button>
      </div>

      {/* Ambient Music & Soundscape Mixer */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Ambient Music &amp; Soundscapes
              </h3>
              <p className="text-xs text-[#667085] dark:text-[#94A3B8]">
                Generated live in your browser with zero streaming or data usage
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-[190px]">
            <button
              type="button"
              onClick={() => onSetMasterVolume(audio.masterVolume > 0 ? 0 : 0.7)}
              aria-label={audio.masterVolume > 0 ? 'Mute master volume' : 'Unmute master volume'}
              className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#475467] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer"
            >
              {audio.masterVolume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={audio.masterVolume}
              aria-label="Master volume"
              onChange={(e) => onSetMasterVolume(Number(e.target.value))}
              className="flex-1 accent-[#1E5245] cursor-pointer"
            />
            <span className="text-xs font-mono tabular-nums text-[#475467] dark:text-[#CBD5E1] w-9 text-right">
              {Math.round(audio.masterVolume * 100)}%
            </span>
          </div>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SOUND_PRESETS.map((preset) => {
            const active = audio.activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className={`p-3.5 min-h-[68px] text-left rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'border-accent bg-accent-soft'
                    : 'border-[#E4E7EC] dark:border-[#30363D] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B]'
                }`}
              >
                <div className={`text-sm font-medium ${active ? 'text-accent-soft' : 'text-[#111827] dark:text-[#F1F5F9]'}`}>
                  {preset.label}
                </div>
                <div className="text-[11px] text-[#667085] dark:text-[#94A3B8] mt-0.5 leading-snug">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>

        {/* Individual channel sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 pt-2 border-t border-[#EAECF0] dark:border-[#273142]">
          {SOUND_CHANNELS.map((ch) => {
            const value = audio.volumes[ch.id];
            return (
              <div key={ch.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {ch.label}
                    </span>
                    <span className="ml-2 text-xs text-[#667085] dark:text-[#94A3B8]">
                      {ch.description}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#475467] dark:text-[#CBD5E1]">
                    {Math.round(value * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={value}
                  aria-label={`${ch.label} volume`}
                  onChange={(e) => onSetChannelVolume(ch.id, Number(e.target.value))}
                  className="w-full h-2 accent-[#1E5245] cursor-pointer"
                />
              </div>
            );
          })}
        </div>

        {/* Auto-fade sleep timer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAECF0] dark:border-[#273142]">
          <span className="text-xs font-medium text-[#475467] dark:text-[#CBD5E1]">
            Auto-fade timer {audio.sleepMinutesLeft !== null ? `· ${audio.sleepMinutesLeft} min remaining` : ''}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {([null, 5, 15, 30, 60] as Array<number | null>).map((mins) => {
              const selected =
                mins === null
                  ? audio.sleepMinutesLeft === null
                  : audio.sleepMinutesLeft === mins;
              return (
                <button
                  key={mins === null ? 'off' : mins}
                  type="button"
                  onClick={() => onSetSleepTimer(mins)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer tabular-nums ${
                    selected
                      ? 'border-accent bg-accent-soft text-accent-soft'
                      : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                  }`}
                >
                  {mins === null ? 'Off' : `${mins}m`}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Breathing Pacer & Interval Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Guided Breathing Pacer */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Guided Breathing Pacer
                </h3>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#475467] dark:text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={breathChime}
                  onChange={(e) => setBreathChime(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#1E5245]"
                />
                <span>Chime</span>
              </label>
            </div>
            <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-1">{pattern.subtitle}</p>

            <div className="mt-4 grid grid-cols-3 gap-1.5">
              {BREATHING_PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPattern(p.id)}
                  className={`px-2.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border cursor-pointer ${
                    patternId === p.id
                      ? 'border-accent bg-accent-soft text-accent-soft'
                      : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="py-6 flex flex-col items-center justify-center">
            <div
              className={`w-36 h-36 rounded-full bg-accent-soft border-2 border-accent flex flex-col items-center justify-center transition-transform duration-1000 ease-in-out ${circleScale}`}
            >
              <span className="text-xs font-medium text-accent-soft">
                {breathRunning ? currentPhase.label : 'Ready'}
              </span>
              <span className="font-mono tabular-nums text-3xl font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {breathRunning ? phaseRemaining : pattern.phases[0].seconds}s
              </span>
            </div>
            <div className="mt-4 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
              Completed cycles: {cyclesDone}
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleBreath}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer"
            >
              {breathRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{breathRunning ? 'Pause' : 'Start Breathing'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetBreath}
              aria-label="Reset breathing pacer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>
        </section>

        {/* Focus / HIIT Interval Timer */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Interval &amp; Focus Timer
                </h3>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#475467] dark:text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={timerChime}
                  onChange={(e) => setTimerChime(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#1E5245]"
                />
                <span>Chime</span>
              </label>
            </div>
            <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-1">
              Quick workout intervals or focused work sprints
            </p>

            <div className="mt-4 grid grid-cols-3 gap-1.5">
              {INTERVAL_PRESETS.map((preset) => {
                const active =
                  workSec === preset.workSec &&
                  restSec === preset.restSec &&
                  totalRounds === preset.rounds;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyIntervalPreset(preset.workSec, preset.restSec, preset.rounds)}
                    className={`px-2.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft text-accent-soft'
                        : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="py-4 space-y-4">
            <div className="text-center">
              <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8] tabular-nums">
                {timerPhase === 'done'
                  ? 'Session complete'
                  : `${timerPhase === 'work' ? 'Work interval' : 'Rest interval'} · Round ${roundNum} of ${totalRounds}`}
              </div>
              <div className="mt-1 font-mono tabular-nums text-5xl font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {formatClock(secondsLeft)}
              </div>
              <div className="mt-4 h-2 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <label className="text-xs text-[#667085] dark:text-[#94A3B8]">
                Work (sec)
                <input
                  type="number"
                  min={5}
                  max={3600}
                  value={workSec}
                  onChange={(e) => {
                    const val = Math.max(5, Math.min(3600, Number(e.target.value) || 30));
                    applyIntervalPreset(val, restSec, totalRounds);
                  }}
                  className="mt-1 w-full px-2.5 py-2 min-h-[38px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </label>
              <label className="text-xs text-[#667085] dark:text-[#94A3B8]">
                Rest (sec)
                <input
                  type="number"
                  min={0}
                  max={1800}
                  value={restSec}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(1800, Number(e.target.value) || 0));
                    applyIntervalPreset(workSec, val, totalRounds);
                  }}
                  className="mt-1 w-full px-2.5 py-2 min-h-[38px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </label>
              <label className="text-xs text-[#667085] dark:text-[#94A3B8]">
                Rounds
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={totalRounds}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                    applyIntervalPreset(workSec, restSec, val);
                  }}
                  className="mt-1 w-full px-2.5 py-2 min-h-[38px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleTimer}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer"
            >
              {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{timerRunning ? 'Pause' : timerPhase === 'done' ? 'Restart' : 'Start Timer'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Reset interval timer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
