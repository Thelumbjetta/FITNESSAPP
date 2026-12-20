import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Dumbbell, Flame, RotateCcw, Timer, X } from 'lucide-react';
import {
  ALL_BODY_PARTS,
  buildWorkoutInputFromDay,
  POWER_DENSITY_PROGRAM,
  type ProgramDay,
} from '../data/musclePowerProgram';
import {
  getStartOfWeekIso,
  getTodayIso,
  type WorkoutEntry,
  type WorkoutInput,
} from '../types';
import { soundEngine } from '../utils/soundEngine';

interface PowerProgramPanelProps {
  workouts: WorkoutEntry[];
  onQuickLogWorkout: (input: WorkoutInput) => Promise<void>;
}

const STORAGE_KEY = 'stride_still_power_sets_v1';

function loadCheckedSets(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const PowerProgramPanel: React.FC<PowerProgramPanelProps> = ({
  workouts,
  onQuickLogWorkout,
}) => {
  const [selectedDayId, setSelectedDayId] = useState<string>(POWER_DENSITY_PROGRAM[0].id);
  const [checkedSets, setCheckedSets] = useState<Record<string, boolean>>(loadCheckedSets);
  const [logging, setLogging] = useState(false);

  // Inline rest countdown timer
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [restLabel, setRestLabel] = useState<string>('');
  const restTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedSets));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedSets]);

  useEffect(() => {
    return () => {
      if (restTimerRef.current !== null) window.clearInterval(restTimerRef.current);
    };
  }, []);

  const stopRestTimer = () => {
    if (restTimerRef.current !== null) {
      window.clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
    setRestSecondsLeft(null);
    setRestLabel('');
  };

  const startRestTimer = (seconds: number, exerciseName: string) => {
    if (restTimerRef.current !== null) window.clearInterval(restTimerRef.current);
    setRestLabel(exerciseName);
    setRestSecondsLeft(seconds);
    restTimerRef.current = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          if (restTimerRef.current !== null) {
            window.clearInterval(restTimerRef.current);
            restTimerRef.current = null;
          }
          soundEngine.playPhaseChime('work');
          setRestLabel('');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const weekStartIso = getStartOfWeekIso();

  const { completedDayIds, coveredBodyParts } = useMemo(() => {
    const doneIds = new Set<string>();
    const covered = new Set<string>();
    const thisWeek = workouts.filter((w) => w.date >= weekStartIso);
    POWER_DENSITY_PROGRAM.forEach((day) => {
      const matched = thisWeek.some(
        (w) => w.title.toLowerCase() === day.title.toLowerCase()
      );
      if (matched) {
        doneIds.add(day.id);
        day.muscleGroups.forEach((m) => covered.add(m));
      }
    });
    return { completedDayIds: doneIds, coveredBodyParts: covered };
  }, [workouts, weekStartIso]);

  const selectedDay: ProgramDay = useMemo(
    () => POWER_DENSITY_PROGRAM.find((d) => d.id === selectedDayId) ?? POWER_DENSITY_PROGRAM[0],
    [selectedDayId]
  );

  const daySetStats = useMemo(() => {
    let total = 0;
    let done = 0;
    selectedDay.exercises.forEach((ex) => {
      total += ex.sets;
      for (let i = 1; i <= ex.sets; i += 1) {
        if (checkedSets[`${ex.id}_s${i}`]) done += 1;
      }
    });
    return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [selectedDay, checkedSets]);

  const toggleSet = (exerciseId: string, setNum: number) => {
    const key = `${exerciseId}_s${setNum}`;
    setCheckedSets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetDayChecks = () => {
    setCheckedSets((prev) => {
      const next = { ...prev };
      selectedDay.exercises.forEach((ex) => {
        for (let i = 1; i <= ex.sets; i += 1) {
          delete next[`${ex.id}_s${i}`];
        }
      });
      return next;
    });
  };

  const handleLogSession = async () => {
    setLogging(true);
    try {
      await onQuickLogWorkout(buildWorkoutInputFromDay(selectedDay, getTodayIso()));
      resetDayChecks();
      stopRestTimer();
    } finally {
      setLogging(false);
    }
  };

  return (
    <section
      aria-label="Full-Body Power and High-Density Muscle Program"
      className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Power &amp; High-Density Muscle Plan
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8]">
            6-day full-body split combining explosive compound power with dense controlled volume and timed rest intervals.
          </p>
        </div>
        <div className="text-xs text-[#475467] dark:text-[#CBD5E1] tabular-nums shrink-0">
          {completedDayIds.size} of {POWER_DENSITY_PROGRAM.length} days logged this week
        </div>
      </div>

      {/* Full-body weekly coverage summary */}
      <div className="pt-3 border-t border-[#EAECF0] dark:border-[#273142]">
        <div className="text-[11px] font-medium text-[#667085] dark:text-[#94A3B8] mb-2">
          All body parts covered this week ({coveredBodyParts.size} / {ALL_BODY_PARTS.length})
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          {ALL_BODY_PARTS.map((part) => {
            const hit = coveredBodyParts.has(part);
            return (
              <span
                key={part}
                className={`inline-flex items-center gap-1 ${
                  hit
                    ? 'text-accent font-medium'
                    : 'text-[#667085] dark:text-[#94A3B8]'
                }`}
              >
                {hit && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{part}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Day selector tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EAECF0] dark:bg-[#0D1117] rounded-xl overflow-x-auto">
        {POWER_DENSITY_PROGRAM.map((day) => {
          const active = day.id === selectedDay.id;
          const logged = completedDayIds.has(day.id);
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDayId(day.id)}
              className={`px-3 py-2 min-h-[44px] text-left rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                active
                  ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <div>
                <div className="text-[11px] opacity-80 leading-none">{day.dayLabel}</div>
                <div className="text-xs font-semibold mt-0.5 leading-none">{day.shortLabel}</div>
              </div>
              {logged && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Selected Day Header + Progress */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667085] dark:text-[#94A3B8]">
            <span className="font-medium text-accent">{selectedDay.dayLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{selectedDay.durationMin} min</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Flame className="w-3 h-3" aria-hidden="true" />
              ~{selectedDay.caloriesEst} kcal
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedDay.muscleGroups.join(', ')}</span>
          </div>
          <h3 className="mt-1 font-display text-xl font-semibold text-[#111827] dark:text-[#F1F5F9]">
            {selectedDay.title}
          </h3>
          <p className="mt-1 text-xs text-[#475467] dark:text-[#CBD5E1] leading-relaxed max-w-2xl">
            {selectedDay.focusSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {daySetStats.done > 0 && (
            <button
              type="button"
              onClick={resetDayChecks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] text-xs font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sets</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogSession}
            disabled={logging}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{logging ? 'Logging...' : 'Log Session'}</span>
          </button>
        </div>
      </div>

      {/* Live rest timer banner */}
      {restSecondsLeft !== null && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2.5 bg-accent-soft border border-accent rounded-xl flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Timer className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
              Rest timer · {restLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono tabular-nums text-base font-semibold text-accent">
              {restSecondsLeft}s
            </span>
            <button
              type="button"
              onClick={stopRestTimer}
              aria-label="Cancel rest timer"
              className="p-1.5 text-[#475467] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Set completion bar */}
      <div>
        <div className="flex items-center justify-between text-xs text-[#667085] dark:text-[#94A3B8] mb-1.5 tabular-nums">
          <span>Session sets checked</span>
          <span>
            {daySetStats.done} / {daySetStats.total} sets ({daySetStats.pct}%)
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-200"
            style={{ width: `${daySetStats.pct}%` }}
          />
        </div>
      </div>

      {/* Exercise list with set checkboxes and inline rest timers */}
      <div className="divide-y divide-[#EAECF0] dark:divide-[#273142] border border-[#E4E7EC] dark:border-[#30363D] rounded-xl overflow-hidden">
        {selectedDay.exercises.map((ex, idx) => (
          <div
            key={ex.id}
            className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F9FAFB] dark:hover:bg-[#1C2330] transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-mono tabular-nums text-xs text-[#667085] dark:text-[#94A3B8]">
                  0{idx + 1}
                </span>
                <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  {ex.name}
                </span>
                <span className="text-xs text-[#667085] dark:text-[#94A3B8]">
                  · {ex.muscle}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums text-[#344054] dark:text-[#CBD5E1]">
                <span>{ex.sets} sets × {ex.reps}</span>
                <span className="text-[#98A2B3]">·</span>
                <span>Tempo {ex.tempo}</span>
              </div>
              <p className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] leading-relaxed">
                {ex.cue}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {Array.from({ length: ex.sets }, (_, i) => i + 1).map((setNum) => {
                const key = `${ex.id}_s${setNum}`;
                const done = Boolean(checkedSets[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleSet(ex.id, setNum)}
                    aria-pressed={done}
                    aria-label={`${ex.name} set ${setNum} ${done ? 'completed' : 'incomplete'}`}
                    className={`w-10 h-10 text-xs font-mono font-medium rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                      done
                        ? 'bg-accent border-accent text-white'
                        : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#CBD5E1] hover:border-accent'
                    }`}
                  >
                    {done ? <Check className="w-4 h-4" /> : `S${setNum}`}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => startRestTimer(ex.restSec, ex.name)}
                aria-label={`Start ${ex.restSec} second rest timer for ${ex.name}`}
                className="ml-1 inline-flex items-center gap-1 px-2.5 h-10 text-xs font-mono font-medium text-accent bg-accent-soft rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{ex.restSec}s</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-[#667085] dark:text-[#94A3B8] leading-relaxed">
        Tempo key: <span className="font-mono">Lower-Pause-Lift</span> (seconds). <span className="font-mono">X</span> means lift with explosive intent under full form control. Tap any rest badge to run a live countdown with chime.
      </p>
    </section>
  );
};
