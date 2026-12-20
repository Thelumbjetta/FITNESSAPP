import React, { useMemo } from 'react';
import { Bell, Check, Compass, Pencil, Plus, Trash2, Watch } from 'lucide-react';
import {
  ALARM_KIND_LABELS,
  BUILT_IN_MOTIVATION,
  CATEGORY_LABELS,
  computeStreakDays,
  DEFAULT_VISIBLE_WIDGETS,
  ENERGY_LABELS,
  formatDistance,
  formatShortDate,
  formatTime12h,
  getMoodToneClasses,
  getOffsetDateIso,
  getStartOfWeekIso,
  getStressToneClasses,
  getTodayIso,
  INTENSITY_LABELS,
  MOOD_FACTOR_LABELS,
  MOOD_LABELS,
  STRESS_LABELS,
  TIME_OF_DAY_LABELS,
  type AffirmationEntry,
  type AlarmEntry,
  type DashboardWidget,
  type HabitEntry,
  type HabitLog,
  type MoodEntry,
  type NavTab,
  type TravelEntry,
  type UserProfile,
  type WatchReading,
  type WorkoutEntry,
} from '../types';
import type { LevelSummary } from '../utils/leveling';
import { getCharacterById, getCharacterStage, getCompanionMessage, getPersonalityById } from '../utils/characters';
import { BreathingWidget } from './BreathingWidget';

interface TodayViewProps {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  moods: MoodEntry[];
  travels: TravelEntry[];
  alarms: AlarmEntry[];
  affirmations: AffirmationEntry[];
  watchReadings: WatchReading[];
  habits: HabitEntry[];
  habitLogs: HabitLog[];
  levelSummary: LevelSummary;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
  onOpenNewWorkout: () => void;
  onOpenNewMood: () => void;
  onEditWorkout: (entry: WorkoutEntry) => void;
  onEditMood: (entry: MoodEntry) => void;
  onToggleHabitToday: (habitId: string, completed: boolean) => Promise<void>;
  onDeleteRequest: (type: 'workout' | 'mood', id: string, label: string) => void;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  workouts,
  moods,
  travels,
  alarms,
  affirmations,
  watchReadings,
  habits,
  habitLogs,
  levelSummary,
  loading,
  onNavigate,
  onOpenNewWorkout,
  onOpenNewMood,
  onEditWorkout,
  onEditMood,
  onToggleHabitToday,
  onDeleteRequest,
  onLoadSample,
  loadingSample,
}) => {
  const todayIso = getTodayIso();
  const weekStartIso = getStartOfWeekIso();
  const sevenDaysAgoIso = getOffsetDateIso(6);
  const visible = new Set<DashboardWidget>(profile.visibleWidgets ?? DEFAULT_VISIBLE_WIDGETS);
  const compact = profile.density === 'compact';
  const cardPad = compact ? 'p-4' : 'p-5 sm:p-6';

  const summary = useMemo(() => {
    const weekWorkouts = workouts.filter((w) => w.date >= weekStartIso);
    const weeklyMin = weekWorkouts.reduce((acc, w) => acc + w.durationMin, 0);
    const recentMoods = moods.filter((m) => m.date >= sevenDaysAgoIso);
    const avgMood =
      recentMoods.length > 0
        ? recentMoods.reduce((acc, m) => acc + m.moodScore, 0) / recentMoods.length
        : null;
    const avgSleep =
      recentMoods.length > 0
        ? recentMoods.reduce((acc, m) => acc + m.sleepHours, 0) / recentMoods.length
        : null;
    const streak = computeStreakDays(workouts, moods, habitLogs);
    const todayTravelKm = travels.filter((t) => t.date === todayIso).reduce((s, t) => s + t.distanceKm, 0);
    const todaySteps = travels.filter((t) => t.date === todayIso).reduce((s, t) => s + t.stepsEst, 0);
    return {
      weeklySessions: weekWorkouts.length,
      weeklyMin,
      avgMood,
      avgSleep,
      streak,
      recentMoodCount: recentMoods.length,
      todayTravelKm,
      todaySteps,
    };
  }, [workouts, moods, travels, habitLogs, weekStartIso, sevenDaysAgoIso, todayIso]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const todayHabitDoneIds = useMemo(() => {
    const s = new Set<string>();
    habitLogs.forEach((l) => {
      if (l.completed && l.date === todayIso) s.add(l.habitId);
    });
    return s;
  }, [habitLogs, todayIso]);

  const todayWorkouts = useMemo(() => workouts.filter((w) => w.date === todayIso), [workouts, todayIso]);
  const todayMoods = useMemo(() => moods.filter((m) => m.date === todayIso), [moods, todayIso]);
  const nextAlarm = useMemo(() => alarms.find((a) => a.enabled) ?? null, [alarms]);
  const latestWatch = watchReadings[0] ?? null;

  const dailyQuote = useMemo(() => {
    const pinned = affirmations.find((a) => a.favorite);
    if (pinned) return { text: pinned.text, author: pinned.author || 'Personal Note' };
    return BUILT_IN_MOTIVATION[new Date().getDate() % BUILT_IN_MOTIVATION.length];
  }, [affirmations]);

  const recentFeed = useMemo(() => {
    const merged: Array<
      | { kind: 'workout'; date: string; sortTs: number; item: WorkoutEntry }
      | { kind: 'mood'; date: string; sortTs: number; item: MoodEntry }
    > = [
      ...workouts.slice(0, 8).map((item) => ({
        kind: 'workout' as const,
        date: item.date,
        sortTs: item.createdAt?.toMillis?.() ?? 0,
        item,
      })),
      ...moods.slice(0, 8).map((item) => ({
        kind: 'mood' as const,
        date: item.date,
        sortTs: item.createdAt?.toMillis?.() ?? 0,
        item,
      })),
    ];
    merged.sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.sortTs - a.sortTs));
    return merged.slice(0, 8);
  }, [workouts, moods]);

  const minutesPct = Math.min(100, Math.round((summary.weeklyMin / profile.weeklyWorkoutGoalMin) * 100));
  const sessionsPct = Math.min(100, Math.round((summary.weeklySessions / profile.weeklySessionsGoal) * 100));
  const travelGoalKm = profile.dailyTravelGoalKm ?? 5;
  const travelPct = Math.min(100, Math.round((summary.todayTravelKm / travelGoalKm) * 100));

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
          ))}
        </div>
        <div className="h-44 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
      </div>
    );
  }

  const isEmpty = workouts.length === 0 && moods.length === 0;

  return (
    <div className={compact ? 'space-y-5' : 'space-y-7'}>
      {/* Companion Level & XP widget */}
      {visible.has('level') && (() => {
        const companion = getCharacterById(profile.characterId);
        const personality = getPersonalityById(profile.personalityId, companion);
        const stage = getCharacterStage(levelSummary.level);
        const habitsDoneCount = activeHabits.filter((h) => todayHabitDoneIds.has(h.id)).length;
        const msg = getCompanionMessage(companion, {
          todayWorkouts: todayWorkouts.length,
          latestMoodScore: moods[0]?.moodScore ?? null,
          streakDays: levelSummary.streakDays,
          personalityId: personality.id,
          habitsDoneToday: habitsDoneCount,
          totalHabits: activeHabits.length,
        });
        return (
          <section
            onClick={() => onNavigate('characters')}
            className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} cursor-pointer hover:border-[#CBD5E1] dark:hover:border-[#475569] transition-colors`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={companion.imageUrl}
                  alt={companion.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover object-top bg-[#F4F6F5] shrink-0 border border-[#E4E7EC] dark:border-[#30363D]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8] tabular-nums">
                    {companion.name} · {personality.name} · Level {levelSummary.level} · {stage.title}
                  </div>
                  <p className="mt-0.5 text-sm text-[#111827] dark:text-[#F1F5F9] line-clamp-2">
                    &ldquo;{msg}&rdquo;
                  </p>
                </div>
              </div>
              <div className="w-full sm:w-52 shrink-0">
                <div className="flex items-center justify-between text-xs text-[#667085] dark:text-[#94A3B8] mb-1 tabular-nums">
                  <span>To Level {levelSummary.level + 1}</span>
                  <span>{levelSummary.xpInLevel}/{levelSummary.xpForNextLevel}</span>
                </div>
                <div className="h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: `${levelSummary.progressPct}%` }} />
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* Daily motivation widget */}
      {visible.has('motivation') && (
        <section
          onClick={() => onNavigate('routines')}
          className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} cursor-pointer hover:border-[#CBD5E1] dark:hover:border-[#475569] transition-colors`}
        >
          <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
            Daily Motivation · {dailyQuote.author}
          </div>
          <p className="mt-1.5 font-display text-lg sm:text-xl font-medium text-[#111827] dark:text-[#F1F5F9] leading-snug">
            &ldquo;{dailyQuote.text}&rdquo;
          </p>
        </section>
      )}

      {/* Daily Habits quick checklist widget */}
      {visible.has('habits') && (
        <section className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad}`}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Daily Habits
              </h2>
              <p className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                {activeHabits.filter((h) => todayHabitDoneIds.has(h.id)).length} of {activeHabits.length} completed today
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-accent bg-accent-soft rounded-lg cursor-pointer whitespace-nowrap"
            >
              {activeHabits.length === 0 ? 'Add Habits' : 'Manage'}
            </button>
          </div>
          {activeHabits.length === 0 ? (
            <p className="text-xs text-[#667085] dark:text-[#94A3B8]">
              Set up small recurring habits with triggers to build daily consistency and earn XP.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeHabits.slice(0, 6).map((h) => {
                const done = todayHabitDoneIds.has(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onToggleHabitToday(h.id, !done)}
                    aria-pressed={done}
                    className={`min-h-[44px] px-3 py-2 flex items-center gap-2.5 text-left rounded-xl border transition-colors cursor-pointer ${
                      done
                        ? 'border-accent bg-accent-soft text-[#111827] dark:text-[#F1F5F9]'
                        : 'border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] text-[#111827] dark:text-[#F1F5F9]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        done
                          ? 'bg-accent text-white'
                          : 'border border-[#CBD5E1] dark:border-[#475569] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <span className={`text-xs font-medium truncate ${done ? 'line-through opacity-75' : ''}`}>
                      {h.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Interactive 4-7-8 Breathing Meditation widget */}
      <BreathingWidget variant="compact" onLogCheckIn={onOpenNewMood} />

      {/* Weekly Goals strip */}
      {visible.has('goals') && (
        <section aria-label="Weekly summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} flex flex-col justify-between`}>
            <span className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">Active minutes</span>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {summary.weeklyMin}
              </span>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                / {profile.weeklyWorkoutGoalMin}m
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
              <div className="h-full bg-accent rounded-full" style={{ width: `${minutesPct}%` }} />
            </div>
          </div>

          <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} flex flex-col justify-between`}>
            <span className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">Workouts</span>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {summary.weeklySessions}
              </span>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                / {profile.weeklySessionsGoal}
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
              <div className="h-full bg-accent rounded-full" style={{ width: `${sessionsPct}%` }} />
            </div>
          </div>

          <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} flex flex-col justify-between`}>
            <span className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">7-day mood</span>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {summary.avgMood !== null ? summary.avgMood.toFixed(1) : '—'}
              </span>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8]">
                {summary.avgMood !== null ? '/ 5' : 'No logs'}
              </span>
            </div>
            <div className="mt-2.5 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums truncate">
              {summary.avgSleep !== null ? `Sleep ${summary.avgSleep.toFixed(1)}h` : `Goal ${profile.dailySleepGoalHours}h`}
            </div>
          </div>

          <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad} flex flex-col justify-between`}>
            <span className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">Streak</span>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {summary.streak}
              </span>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8]">
                {summary.streak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="mt-2.5 text-xs text-[#667085] dark:text-[#94A3B8] truncate">
              {todayWorkouts.length + todayMoods.length > 0
                ? `${todayWorkouts.length + todayMoods.length} logged today`
                : 'Ready to log'}
            </div>
          </div>
        </section>
      )}

      {/* Companion quick row: Travel / Watch / Alarms */}
      {(visible.has('travel') || visible.has('watch') || visible.has('alarms')) && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {visible.has('travel') && (
            <button
              type="button"
              onClick={() => onNavigate('travel')}
              className={`text-left bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] dark:hover:border-[#475569] rounded-2xl ${cardPad} transition-colors cursor-pointer`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                <span>Travel today</span>
                <Compass className="w-4 h-4" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {formatDistance(summary.todayTravelKm, profile.preferredUnit)}
              </div>
              <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                {travelPct}% of daily goal · ~{summary.todaySteps.toLocaleString()} steps
              </div>
            </button>
          )}

          {visible.has('watch') && (
            <button
              type="button"
              onClick={() => onNavigate('watch')}
              className={`text-left bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] dark:hover:border-[#475569] rounded-2xl ${cardPad} transition-colors cursor-pointer`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                <span>Smartwatch</span>
                <Watch className="w-4 h-4" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {latestWatch?.heartRateBpm ? `${latestWatch.heartRateBpm} bpm` : 'Pair device'}
              </div>
              <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] truncate tabular-nums">
                {latestWatch
                  ? `${latestWatch.deviceName}${latestWatch.steps !== undefined ? ` · ${latestWatch.steps.toLocaleString()} steps` : ''}`
                  : 'Connect via Bluetooth or log'}
              </div>
            </button>
          )}

          {visible.has('alarms') && (
            <button
              type="button"
              onClick={() => onNavigate('routines')}
              className={`text-left bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] dark:hover:border-[#475569] rounded-2xl ${cardPad} transition-colors cursor-pointer`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                <span>Next alarm</span>
                <Bell className="w-4 h-4" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                {nextAlarm ? formatTime12h(nextAlarm.time) : 'None set'}
              </div>
              <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] truncate">
                {nextAlarm ? `${nextAlarm.label} · ${ALARM_KIND_LABELS[nextAlarm.kind]}` : 'Add alarms & reminders'}
              </div>
            </button>
          )}
        </section>
      )}

      {isEmpty ? (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-8 sm:p-10 text-center">
          <h2 className="font-display text-xl font-semibold text-[#111827] dark:text-[#F1F5F9] mb-2">
            Start your daily log
          </h2>
          <p className="text-sm text-[#475467] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed mb-6">
            Record your first workout or mood check-in to begin tracking consistency, sleep, and how
            movement connects with your energy and stress.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenNewWorkout}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Log First Workout</span>
            </button>
            <button
              type="button"
              onClick={onOpenNewMood}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#3B5B7E] hover:bg-[#2E4865] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Mood Check-In</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={loadingSample}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {loadingSample ? 'Loading sample...' : 'Load Sample Week'}
            </button>
          </div>
        </section>
      ) : (
        visible.has('today') && (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
              <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad}`}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Today&apos;s Movement
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenNewWorkout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium text-accent bg-accent-soft rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log Workout</span>
                  </button>
                </div>

                {todayWorkouts.length === 0 ? (
                  <p className="text-sm text-[#667085] dark:text-[#94A3B8] py-4 leading-relaxed">
                    No workout logged yet today. Even a short walk counts toward your weekly rhythm.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
                    {todayWorkouts.map((w) => (
                      <li key={w.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                            {w.title}
                          </div>
                          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                            {CATEGORY_LABELS[w.category]} · {w.durationMin} min · {INTENSITY_LABELS[w.intensity]}
                            {w.distanceKm !== undefined ? ` · ${formatDistance(w.distanceKm, profile.preferredUnit)}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditWorkout(w)}
                            aria-label={`Edit ${w.title}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-[#F1F5F9] rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRequest('workout', w.id, w.title)}
                            aria-label={`Delete ${w.title}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className={`bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl ${cardPad}`}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Today&apos;s Check-In
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenNewMood}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium text-[#3B5B7E] dark:text-[#93C5FD] bg-[#EFF4F8] dark:bg-[#1E293B] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Check In</span>
                  </button>
                </div>

                {todayMoods.length === 0 ? (
                  <p className="text-sm text-[#667085] dark:text-[#94A3B8] py-4 leading-relaxed">
                    Take 30 seconds to note your mood, energy, stress, and sleep hours.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
                    {todayMoods.map((m) => (
                      <li key={m.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 text-sm">
                            <span className={`font-medium ${getMoodToneClasses(m.moodScore)}`}>
                              Mood {m.moodScore}/5 ({MOOD_LABELS[m.moodScore]})
                            </span>
                            <span className="text-[#98A2B3]">·</span>
                            <span className="text-[#475467] dark:text-[#CBD5E1]">{TIME_OF_DAY_LABELS[m.timeOfDay]}</span>
                          </div>
                          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                            Energy {m.energyScore}/5 ({ENERGY_LABELS[m.energyScore]}) ·{' '}
                            <span className={getStressToneClasses(m.stressScore)}>
                              Stress {m.stressScore}/5 ({STRESS_LABELS[m.stressScore]})
                            </span>{' '}
                            · {m.sleepHours}h
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditMood(m)}
                            aria-label="Edit check-in"
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-[#F1F5F9] rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRequest('mood', m.id, `${TIME_OF_DAY_LABELS[m.timeOfDay]} check-in`)}
                            aria-label="Delete check-in"
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Recent activity */}
            <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#273142] flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Recent Activity
                </h2>
                <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                  {recentFeed.length} entries
                </span>
              </div>
              <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
                {recentFeed.map((entry) =>
                  entry.kind === 'workout' ? (
                    <li
                      key={`w-${entry.item.id}`}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F9FAFB] dark:hover:bg-[#1C2330] transition-colors"
                    >
                      <div className="min-w-0 flex items-baseline gap-3">
                        <span className="w-14 shrink-0 text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                          {formatShortDate(entry.item.date)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                            {entry.item.title}
                          </div>
                          <div className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                            {CATEGORY_LABELS[entry.item.category]} · {entry.item.durationMin}m · Felt {entry.item.feelingAfter}/5
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditWorkout(entry.item)}
                        className="text-xs font-medium text-[#475467] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-white cursor-pointer shrink-0 min-h-[36px] px-2"
                      >
                        Edit
                      </button>
                    </li>
                  ) : (
                    <li
                      key={`m-${entry.item.id}`}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F9FAFB] dark:hover:bg-[#1C2330] transition-colors"
                    >
                      <div className="min-w-0 flex items-baseline gap-3">
                        <span className="w-14 shrink-0 text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                          {formatShortDate(entry.item.date)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                            {TIME_OF_DAY_LABELS[entry.item.timeOfDay]} Check-In
                          </div>
                          <div className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums truncate">
                            Mood {entry.item.moodScore}/5 · Energy {entry.item.energyScore}/5 · Sleep {entry.item.sleepHours}h
                            {entry.item.factors.length > 0
                              ? ` · ${entry.item.factors.slice(0, 2).map((f) => MOOD_FACTOR_LABELS[f]).join(', ')}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditMood(entry.item)}
                        className="text-xs font-medium text-[#475467] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-white cursor-pointer shrink-0 min-h-[36px] px-2"
                      >
                        Edit
                      </button>
                    </li>
                  )
                )}
              </ul>
            </section>
          </>
        )
      )}
    </div>
  );
};
