import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Moon, Sun, TrendingDown, TrendingUp } from 'lucide-react';
import {
  ACCENT_THEME_META,
  ALLOWED_ACCENT_THEMES,
  ALLOWED_CATEGORIES,
  ALLOWED_CORNER_STYLES,
  ALLOWED_FONT_STYLES,
  ALLOWED_OPTIONAL_MODULES,
  ALLOWED_WIDGETS,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  CORNER_STYLE_META,
  DEFAULT_ENABLED_MODULES,
  DEFAULT_VISIBLE_WIDGETS,
  FONT_STYLE_META,
  formatShortDate,
  getOffsetDateIso,
  MODULE_LABELS,
  MOOD_FACTOR_LABELS,
  SCHEMA_LIMITS,
  WIDGET_LABELS,
  type AccentTheme,
  type CornerStyle,
  type DashboardWidget,
  type FontStyle,
  type HabitLog,
  type LayoutDensity,
  type MoodEntry,
  type MoodFactor,
  type OptionalModule,
  type PreferredUnit,
  type ThemeMode,
  type TravelEntry,
  type UserProfile,
  type WorkoutEntry,
} from '../types';
import type { LevelSummary } from '../utils/leveling';

interface InsightsViewProps {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  moods: MoodEntry[];
  travels: TravelEntry[];
  habitLogs: HabitLog[];
  levelSummary: LevelSummary;
  loading: boolean;
  onPreviewAppearance: (
    themeMode: ThemeMode,
    accentTheme: AccentTheme,
    fontStyle: FontStyle,
    cornerStyle: CornerStyle
  ) => void;
  onSaveGoals: (updates: {
    displayName: string;
    weeklyWorkoutGoalMin: number;
    weeklySessionsGoal: number;
    dailySleepGoalHours: number;
    preferredUnit: PreferredUnit;
    dailyStepGoal: number;
    dailyTravelGoalKm: number;
    heightCm?: number;
    themeMode: ThemeMode;
    accentTheme: AccentTheme;
    fontStyle: FontStyle;
    cornerStyle: CornerStyle;
    enabledModules: OptionalModule[];
    density: LayoutDensity;
    visibleWidgets: DashboardWidget[];
  }) => Promise<void>;
}

type RangeDays = 7 | 14 | 30 | 90;

function formatDelta(current: number | null, prev: number | null, unit: string, decimals = 0): {
  text: string;
  direction: 'up' | 'down' | 'flat' | 'none';
} {
  if (current === null || prev === null) return { text: 'Need prior period', direction: 'none' };
  const diff = current - prev;
  if (Math.abs(diff) < 0.01) return { text: `No change (${prev.toFixed(decimals)}${unit})`, direction: 'flat' };
  const sign = diff > 0 ? '+' : '';
  return {
    text: `${sign}${diff.toFixed(decimals)}${unit} vs prev`,
    direction: diff > 0 ? 'up' : 'down',
  };
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  profile,
  workouts,
  moods,
  travels,
  habitLogs,
  levelSummary,
  loading,
  onPreviewAppearance,
  onSaveGoals,
}) => {
  const [rangeDays, setRangeDays] = useState<RangeDays>(14);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [weeklyMin, setWeeklyMin] = useState(String(profile.weeklyWorkoutGoalMin));
  const [weeklySessions, setWeeklySessions] = useState(String(profile.weeklySessionsGoal));
  const [sleepGoal, setSleepGoal] = useState(String(profile.dailySleepGoalHours));
  const [stepGoal, setStepGoal] = useState(String(profile.dailyStepGoal ?? 8000));
  const [travelGoal, setTravelGoal] = useState(String(profile.dailyTravelGoalKm ?? 5));
  const [heightCm, setHeightCm] = useState(profile.heightCm !== undefined ? String(profile.heightCm) : '');
  const [preferredUnit, setPreferredUnit] = useState<PreferredUnit>(profile.preferredUnit);
  const [themeMode, setThemeMode] = useState<ThemeMode>(profile.themeMode ?? 'light');
  const [accentTheme, setAccentTheme] = useState<AccentTheme>(profile.accentTheme ?? 'pine');
  const [fontStyle, setFontStyle] = useState<FontStyle>(profile.fontStyle ?? 'outfit');
  const [cornerStyle, setCornerStyle] = useState<CornerStyle>(profile.cornerStyle ?? 'rounded');
  const [enabledModules, setEnabledModules] = useState<OptionalModule[]>(
    profile.enabledModules ?? [...DEFAULT_ENABLED_MODULES]
  );
  const [density, setDensity] = useState<LayoutDensity>(profile.density ?? 'comfortable');
  const [visibleWidgets, setVisibleWidgets] = useState<DashboardWidget[]>(
    profile.visibleWidgets ?? [...DEFAULT_VISIBLE_WIDGETS]
  );

  const [savingGoals, setSavingGoals] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalSaved, setGoalSaved] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWeeklyMin(String(profile.weeklyWorkoutGoalMin));
    setWeeklySessions(String(profile.weeklySessionsGoal));
    setSleepGoal(String(profile.dailySleepGoalHours));
    setStepGoal(String(profile.dailyStepGoal ?? 8000));
    setTravelGoal(String(profile.dailyTravelGoalKm ?? 5));
    setHeightCm(profile.heightCm !== undefined ? String(profile.heightCm) : '');
    setPreferredUnit(profile.preferredUnit);
    setThemeMode(profile.themeMode ?? 'light');
    setAccentTheme(profile.accentTheme ?? 'pine');
    setFontStyle(profile.fontStyle ?? 'outfit');
    setCornerStyle(profile.cornerStyle ?? 'rounded');
    setEnabledModules(profile.enabledModules ?? [...DEFAULT_ENABLED_MODULES]);
    setDensity(profile.density ?? 'comfortable');
    setVisibleWidgets(profile.visibleWidgets ?? [...DEFAULT_VISIBLE_WIDGETS]);
  }, [profile]);

  const toggleWidget = (w: DashboardWidget) => {
    setVisibleWidgets((prev) =>
      prev.includes(w) ? prev.filter((item) => item !== w) : [...prev, w]
    );
  };

  const toggleModule = (m: OptionalModule) => {
    setEnabledModules((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const analytics = useMemo(() => {
    const startIso = getOffsetDateIso(rangeDays - 1);
    const prevStartIso = getOffsetDateIso(rangeDays * 2 - 1);
    const prevEndIso = getOffsetDateIso(rangeDays);

    const rangeWorkouts = workouts.filter((w) => w.date >= startIso);
    const prevWorkouts = workouts.filter((w) => w.date >= prevStartIso && w.date <= prevEndIso);

    const rangeMoods = moods.filter((m) => m.date >= startIso);
    const prevMoods = moods.filter((m) => m.date >= prevStartIso && m.date <= prevEndIso);

    const rangeTravels = travels.filter((t) => t.date >= startIso);
    const prevTravels = travels.filter((t) => t.date >= prevStartIso && t.date <= prevEndIso);

    const rangeHabits = habitLogs.filter((h) => h.completed && h.date >= startIso);
    const prevHabits = habitLogs.filter((h) => h.completed && h.date >= prevStartIso && h.date <= prevEndIso);

    const workoutDates = new Set(workouts.map((w) => w.date));

    const dayRows = [];
    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const iso = getOffsetDateIso(i);
      const dayMoods = rangeMoods.filter((m) => m.date === iso);
      const dayWorkouts = rangeWorkouts.filter((w) => w.date === iso);
      const dayTravels = rangeTravels.filter((t) => t.date === iso);
      const dayHabitsDone = rangeHabits.filter((h) => h.date === iso).length;
      const catTotals = { strength: 0, cardio: 0, mobility: 0, sport: 0, walk: 0 };
      dayWorkouts.forEach((w) => {
        catTotals[w.category] += w.durationMin;
      });
      const distKm = Number(dayTravels.reduce((s, t) => s + t.distanceKm, 0).toFixed(2));
      dayRows.push({
        date: iso,
        label: formatShortDate(iso),
        mood: dayMoods.length > 0 ? Number((dayMoods.reduce((s, m) => s + m.moodScore, 0) / dayMoods.length).toFixed(1)) : null,
        energy: dayMoods.length > 0 ? Number((dayMoods.reduce((s, m) => s + m.energyScore, 0) / dayMoods.length).toFixed(1)) : null,
        stress: dayMoods.length > 0 ? Number((dayMoods.reduce((s, m) => s + m.stressScore, 0) / dayMoods.length).toFixed(1)) : null,
        sleep: dayMoods.length > 0 ? Number((dayMoods.reduce((s, m) => s + m.sleepHours, 0) / dayMoods.length).toFixed(1)) : null,
        distance: profile.preferredUnit === 'mi' ? Number((distKm * 0.621371).toFixed(2)) : distKm,
        habitsDone: dayHabitsDone,
        xp: levelSummary.dailyXpByDate.get(iso) ?? 0,
        ...catTotals,
      });
    }

    const totalMinutes = rangeWorkouts.reduce((s, w) => s + w.durationMin, 0);
    const prevTotalMinutes = prevWorkouts.reduce((s, w) => s + w.durationMin, 0);

    const avgMood = rangeMoods.length > 0 ? rangeMoods.reduce((s, m) => s + m.moodScore, 0) / rangeMoods.length : null;
    const prevAvgMood = prevMoods.length > 0 ? prevMoods.reduce((s, m) => s + m.moodScore, 0) / prevMoods.length : null;

    const avgSleep = rangeMoods.length > 0 ? rangeMoods.reduce((s, m) => s + m.sleepHours, 0) / rangeMoods.length : null;
    const prevAvgSleep = prevMoods.length > 0 ? prevMoods.reduce((s, m) => s + m.sleepHours, 0) / prevMoods.length : null;

    const travelKm = rangeTravels.reduce((s, t) => s + t.distanceKm, 0);
    const prevTravelKm = prevTravels.reduce((s, t) => s + t.distanceKm, 0);

    const activeDayMoods = rangeMoods.filter((m) => workoutDates.has(m.date));
    const restDayMoods = rangeMoods.filter((m) => !workoutDates.has(m.date));
    const activeMoodAvg = activeDayMoods.length > 0 ? activeDayMoods.reduce((s, m) => s + m.moodScore, 0) / activeDayMoods.length : null;
    const restMoodAvg = restDayMoods.length > 0 ? restDayMoods.reduce((s, m) => s + m.moodScore, 0) / restDayMoods.length : null;

    const factorCounts = new Map<MoodFactor, number>();
    rangeMoods.forEach((m) => m.factors.forEach((f) => factorCounts.set(f, (factorCounts.get(f) ?? 0) + 1)));
    const topFactors = Array.from(factorCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const totalRangeXp = dayRows.reduce((s, r) => s + r.xp, 0);

    return {
      dayRows,
      workoutCount: rangeWorkouts.length,
      moodCount: rangeMoods.length,
      totalMinutes,
      prevTotalMinutes: prevWorkouts.length > 0 ? prevTotalMinutes : null,
      avgMood,
      prevAvgMood,
      avgSleep,
      prevAvgSleep,
      travelKm,
      prevTravelKm: prevTravels.length > 0 ? prevTravelKm : null,
      habitsDone: rangeHabits.length,
      prevHabitsDone: prevHabits.length > 0 ? prevHabits.length : null,
      totalRangeXp,
      totalMindfulness: rangeMoods.reduce((s, m) => s + m.mindfulnessMin, 0),
      activeMoodAvg,
      restMoodAvg,
      activeMoodCount: activeDayMoods.length,
      restMoodCount: restDayMoods.length,
      topFactors,
    };
  }, [workouts, moods, travels, habitLogs, rangeDays, profile.preferredUnit, levelSummary.dailyXpByDate]);

  const handleGoalsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setGoalError('Display name is required.');
      return;
    }
    setSavingGoals(true);
    setGoalError(null);
    setGoalSaved(false);
    try {
      const parsedHeight = heightCm.trim() ? Number(heightCm) : undefined;
      await onSaveGoals({
        displayName: displayName.trim(),
        weeklyWorkoutGoalMin: Number(weeklyMin),
        weeklySessionsGoal: Number(weeklySessions),
        dailySleepGoalHours: Number(sleepGoal),
        dailyStepGoal: Number(stepGoal),
        dailyTravelGoalKm: Number(travelGoal),
        heightCm: parsedHeight !== undefined && Number.isFinite(parsedHeight) ? parsedHeight : undefined,
        preferredUnit,
        themeMode,
        accentTheme,
        fontStyle,
        cornerStyle,
        enabledModules,
        density,
        visibleWidgets: visibleWidgets.length > 0 ? visibleWidgets : ['today'],
      });
      setGoalSaved(true);
      setTimeout(() => setGoalSaved(false), 2500);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Could not save customization.');
    } finally {
      setSavingGoals(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl animate-pulse" />;
  }

  const isDark = themeMode === 'dark';
  const unitLabel = profile.preferredUnit;
  const distFactor = unitLabel === 'mi' ? 0.621371 : 1;

  const minDelta = formatDelta(analytics.totalMinutes, analytics.prevTotalMinutes, 'm');
  const moodDelta = formatDelta(analytics.avgMood, analytics.prevAvgMood, '', 2);
  const sleepDelta = formatDelta(analytics.avgSleep, analytics.prevAvgSleep, 'h', 1);
  const habitDelta = formatDelta(analytics.habitsDone, analytics.prevHabitsDone, '');
  const moodDiff =
    analytics.activeMoodAvg !== null && analytics.restMoodAvg !== null
      ? analytics.activeMoodAvg - analytics.restMoodAvg
      : null;

  return (
    <div className="space-y-6">
      {/* Level & Milestones Section */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                {levelSummary.title} Tier · {levelSummary.streakDays}-day streak
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                Level {levelSummary.level}{' '}
                <span className="text-sm font-normal font-mono text-[#667085] dark:text-[#94A3B8]">
                  ({levelSummary.totalXp.toLocaleString()} XP)
                </span>
              </h2>
            </div>
          </div>
          <div className="w-full sm:w-64">
            <div className="flex items-center justify-between text-xs text-[#667085] dark:text-[#94A3B8] mb-1.5 tabular-nums">
              <span>Next level</span>
              <span>{levelSummary.xpInLevel} / {levelSummary.xpForNextLevel} XP</span>
            </div>
            <div className="h-2 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
              <div className="h-full bg-accent rounded-full" style={{ width: `${levelSummary.progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* XP by pillar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-[#EAECF0] dark:border-[#273142]">
          {levelSummary.pillars.map((p) => (
            <div key={p.key}>
              <div className="text-xs text-[#667085] dark:text-[#94A3B8]">{p.label}</div>
              <div className="mt-0.5 font-mono tabular-nums text-base font-medium text-[#111827] dark:text-[#F1F5F9]">
                {p.xp} XP
              </div>
              <div className="text-[11px] text-[#667085] dark:text-[#94A3B8] tabular-nums">
                {p.count} logs
              </div>
            </div>
          ))}
        </div>

        {/* Milestone badges */}
        <div className="pt-4 border-t border-[#EAECF0] dark:border-[#273142]">
          <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9] mb-3">
            Milestones ({levelSummary.milestones.filter((m) => m.unlocked).length} / {levelSummary.milestones.length} unlocked)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {levelSummary.milestones.map((m) => {
              const pct = Math.min(100, Math.round((m.current / m.target) * 100));
              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border ${
                    m.unlocked
                      ? 'border-accent bg-accent-soft'
                      : 'border-[#E4E7EC] dark:border-[#30363D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      {m.title}
                    </span>
                    {m.unlocked && <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#667085] dark:text-[#94A3B8]">
                    {m.description}
                  </p>
                  <div className="mt-2 h-1 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-[11px] font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                    {m.current} / {m.target}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Progress & Improvement Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Progress &amp; Improvement
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5 tabular-nums">
            {analytics.totalRangeXp} XP earned · {analytics.workoutCount} workouts · {analytics.moodCount} check-ins in {rangeDays}d
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EAECF0] dark:bg-[#161B22] rounded-xl self-start sm:self-auto">
          {([7, 14, 30, 90] as RangeDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRangeDays(d)}
              className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg cursor-pointer tabular-nums ${
                rangeDays === d
                  ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475467] dark:text-[#94A3B8]'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Period-over-period improvement strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Active minutes', value: `${analytics.totalMinutes}m`, delta: minDelta },
          {
            label: 'Average mood',
            value: analytics.avgMood !== null ? `${analytics.avgMood.toFixed(2)}/5` : '—',
            delta: moodDelta,
          },
          {
            label: 'Average sleep',
            value: analytics.avgSleep !== null ? `${analytics.avgSleep.toFixed(1)}h` : '—',
            delta: sleepDelta,
          },
          {
            label: 'Habits completed',
            value: String(analytics.habitsDone),
            delta: habitDelta,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5"
          >
            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">{item.label}</div>
            <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
              {item.value}
            </div>
            <div
              className={`mt-1 inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
                item.delta.direction === 'up'
                  ? 'text-[#166534] dark:text-[#86EFAC]'
                  : item.delta.direction === 'down'
                    ? 'text-[#B45309] dark:text-[#FCD34D]'
                    : 'text-[#667085] dark:text-[#94A3B8]'
              }`}
            >
              {item.delta.direction === 'up' && <TrendingUp className="w-3.5 h-3.5" />}
              {item.delta.direction === 'down' && <TrendingDown className="w-3.5 h-3.5" />}
              <span>{item.delta.text}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Progress Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Daily XP Progress
          </h3>
          {analytics.totalRangeXp === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Log workouts, habits, or check-ins to track daily XP growth.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.dayRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Area type="monotone" dataKey="xp" name="XP earned" stroke="#1E5245" fill="#1E5245" fillOpacity={0.18} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Mood, Energy &amp; Stress
          </h3>
          {analytics.moodCount === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Log mood check-ins to display trends.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.dayRows} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} minTickGap={16} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="mood" name="Mood" stroke="#3B5B7E" strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="energy" name="Energy" stroke="#1E5245" strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="stress" name="Stress" stroke="#B45309" strokeWidth={1.75} strokeDasharray="4 4" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Workout Minutes by Category
          </h3>
          {analytics.workoutCount === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Log workouts to display volume.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dayRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {ALLOWED_CATEGORIES.map((cat) => (
                    <Bar key={cat} dataKey={cat} stackId="a" name={CATEGORY_LABELS[cat]} fill={CATEGORY_COLORS[cat]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Daily Habits &amp; Travel Distance ({unitLabel})
          </h3>
          {analytics.habitsDone === 0 && analytics.travelKm === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Complete habits or log trips to track consistency.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dayRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} minTickGap={16} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar yAxisId="left" dataKey="habitsDone" name="Habits done" fill="#1E5245" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="right" dataKey="distance" name={`Travel (${unitLabel})`} fill="#3B5B7E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Active vs Rest Day Correlation */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Workout days mood</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-accent">
            {analytics.activeMoodAvg !== null ? `${analytics.activeMoodAvg.toFixed(2)}/5` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">{analytics.activeMoodCount} logs</div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Rest days mood</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#3B5B7E] dark:text-[#93C5FD]">
            {analytics.restMoodAvg !== null ? `${analytics.restMoodAvg.toFixed(2)}/5` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">{analytics.restMoodCount} logs</div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Movement effect</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {moodDiff !== null ? `${moodDiff >= 0 ? '+' : ''}${moodDiff.toFixed(2)}` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">
            {moodDiff !== null ? (moodDiff >= 0 ? 'Higher active' : 'Higher rest') : 'Need both'}
          </div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Total travel ({rangeDays}d)</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {(analytics.travelKm * distFactor).toFixed(1)} {unitLabel}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">{analytics.totalMindfulness}m calm</div>
        </div>
      </section>

      {/* Top factors */}
      {analytics.topFactors.length > 0 && (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Most Logged Influences ({rangeDays}d)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {analytics.topFactors.map(([factor, count]) => {
              const pct = analytics.moodCount > 0 ? Math.round((count / analytics.moodCount) * 100) : 0;
              return (
                <div key={factor}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">{MOOD_FACTOR_LABELS[factor]}</span>
                    <span className="font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Customization Panel */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
        <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
          Customize Your App
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5 mb-6">
          Choose your theme, accent color, typography, corner style, optional modules, home widgets, and personal targets.
        </p>

        <form onSubmit={handleGoalsSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
                Appearance
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setThemeMode('light');
                    onPreviewAppearance('light', accentTheme, fontStyle, cornerStyle);
                  }}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                    themeMode === 'light'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#667085] dark:text-[#94A3B8]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setThemeMode('dark');
                    onPreviewAppearance('dark', accentTheme, fontStyle, cornerStyle);
                  }}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                    themeMode === 'dark'
                      ? 'bg-[#1E293B] text-[#F1F5F9] shadow-xs'
                      : 'text-[#667085] dark:text-[#94A3B8]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
                Accent color
              </span>
              <div className="flex items-center gap-2.5 flex-wrap">
                {ALLOWED_ACCENT_THEMES.map((key) => {
                  const meta = ACCENT_THEME_META[key];
                  const active = accentTheme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      title={meta.label}
                      aria-label={meta.label}
                      aria-pressed={active}
                      onClick={() => {
                        setAccentTheme(key);
                        onPreviewAppearance(themeMode, key, fontStyle, cornerStyle);
                      }}
                      className={`w-9 h-9 rounded-full transition-transform cursor-pointer border-2 ${
                        active ? 'scale-110 border-[#111827] dark:border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: meta.swatch }}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
                Layout density
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
                {(['comfortable', 'compact'] as LayoutDensity[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDensity(d)}
                    className={`min-h-[40px] text-xs font-medium rounded-lg capitalize cursor-pointer ${
                      density === d
                        ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#667085] dark:text-[#94A3B8]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
                Typography style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {ALLOWED_FONT_STYLES.map((key) => {
                  const meta = FONT_STYLE_META[key];
                  const active = fontStyle === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setFontStyle(key);
                        onPreviewAppearance(themeMode, accentTheme, key, cornerStyle);
                      }}
                      className={`p-2.5 min-h-[54px] text-left rounded-xl border cursor-pointer transition-colors ${
                        active
                          ? 'border-accent bg-accent-soft text-accent-soft'
                          : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{meta.label}</div>
                      <div className="text-[11px] opacity-80">{meta.sample}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
                Corner style
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
                {ALLOWED_CORNER_STYLES.map((key) => {
                  const active = cornerStyle === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setCornerStyle(key);
                        onPreviewAppearance(themeMode, accentTheme, fontStyle, key);
                      }}
                      className={`min-h-[44px] text-xs font-medium rounded-lg cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                          : 'text-[#667085] dark:text-[#94A3B8]'
                      }`}
                    >
                      {CORNER_STYLE_META[key].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
              Optional feature modules
            </span>
            <p className="text-[11px] text-[#667085] dark:text-[#94A3B8] mb-2">
              Toggle optional tabs on or off. Today, Workouts, Mood, and Progress always stay available.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {ALLOWED_OPTIONAL_MODULES.map((m) => {
                const checked = enabledModules.includes(m);
                const meta = MODULE_LABELS[m];
                return (
                  <label
                    key={m}
                    className={`min-h-[52px] px-3 py-2 flex items-start gap-2.5 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-accent bg-accent-soft text-accent-soft'
                        : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModule(m)}
                      className="w-4 h-4 mt-0.5 accent-[#1E5245] shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold truncate">{meta.label}</span>
                      <span className="block text-[11px] opacity-80 truncate">{meta.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
              Today screen widgets
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALLOWED_WIDGETS.map((w) => {
                const checked = visibleWidgets.includes(w);
                return (
                  <label
                    key={w}
                    className={`min-h-[42px] px-3 py-2 flex items-center gap-2.5 text-xs font-medium rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-accent bg-accent-soft text-accent-soft'
                        : 'border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#94A3B8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleWidget(w)}
                      className="w-4 h-4 accent-[#1E5245]"
                    />
                    <span className="truncate">{WIDGET_LABELS[w]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-[#EAECF0] dark:border-[#273142]">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Display name
              </label>
              <input
                id="pref-name"
                type="text"
                maxLength={SCHEMA_LIMITS.displayNameMaxLength}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <span className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Distance unit
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-lg">
                {(['km', 'mi'] as PreferredUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setPreferredUnit(u)}
                    className={`min-h-[34px] text-xs font-medium rounded-md cursor-pointer ${
                      preferredUnit === u
                        ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#667085] dark:text-[#94A3B8]'
                    }`}
                  >
                    {u === 'km' ? 'Kilometers' : 'Miles'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="pref-height" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Height in cm (for BMI)
              </label>
              <input
                id="pref-height"
                type="number"
                min={SCHEMA_LIMITS.heightCmMin}
                max={SCHEMA_LIMITS.heightCmMax}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g. 175"
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="pref-travel" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Daily travel goal (km)
              </label>
              <input
                id="pref-travel"
                type="number"
                step="0.5"
                min={SCHEMA_LIMITS.dailyTravelGoalMinKm}
                max={SCHEMA_LIMITS.dailyTravelGoalMaxKm}
                value={travelGoal}
                onChange={(e) => setTravelGoal(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="pref-steps" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Daily step goal
              </label>
              <input
                id="pref-steps"
                type="number"
                min={SCHEMA_LIMITS.dailyStepGoalMin}
                max={SCHEMA_LIMITS.dailyStepGoalMax}
                value={stepGoal}
                onChange={(e) => setStepGoal(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="pref-min" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Weekly mins / Sessions / Sleep
              </label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  id="pref-min"
                  type="number"
                  min={SCHEMA_LIMITS.weeklyGoalMinLower}
                  max={SCHEMA_LIMITS.weeklyGoalMinUpper}
                  value={weeklyMin}
                  onChange={(e) => setWeeklyMin(e.target.value)}
                  aria-label="Weekly workout minutes"
                  className="w-full px-2.5 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
                <input
                  aria-label="Weekly workout sessions"
                  type="number"
                  min={SCHEMA_LIMITS.weeklySessionsMin}
                  max={SCHEMA_LIMITS.weeklySessionsMax}
                  value={weeklySessions}
                  onChange={(e) => setWeeklySessions(e.target.value)}
                  className="w-full px-2.5 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
                <input
                  aria-label="Daily sleep goal hours"
                  type="number"
                  step="0.5"
                  min={SCHEMA_LIMITS.dailySleepGoalMin}
                  max={SCHEMA_LIMITS.dailySleepGoalMax}
                  value={sleepGoal}
                  onChange={(e) => setSleepGoal(e.target.value)}
                  className="w-full px-2.5 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
            </div>
          </div>

          {goalError && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{goalError}</p>}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-medium text-[#166534] dark:text-[#86EFAC]">
              {goalSaved ? 'Customization saved' : ''}
            </span>
            <button
              type="submit"
              disabled={savingGoals}
              className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
            >
              {savingGoals ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
