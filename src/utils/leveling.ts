import {
  computeStreakDays,
  type HabitLog,
  type HealthLog,
  type MoodEntry,
  type TravelEntry,
  type WatchReading,
  type WorkoutEntry,
} from '../types';

export interface XpPillarBreakdown {
  key: 'workouts' | 'moods' | 'habits' | 'travels' | 'health' | 'watch';
  label: string;
  xp: number;
  count: number;
}

export interface MilestoneBadge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface LevelSummary {
  level: number;
  title: string;
  totalXp: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  streakDays: number;
  pillars: XpPillarBreakdown[];
  dailyXpByDate: Map<string, number>;
  milestones: MilestoneBadge[];
}

export function workoutXp(w: WorkoutEntry): number {
  return Math.min(120, 25 + Math.max(0, Math.round(w.durationMin)));
}

export function moodXp(m: MoodEntry): number {
  return 20 + (m.mindfulnessMin > 0 ? 10 : 0);
}

export function travelXp(t: TravelEntry): number {
  return Math.min(60, 15 + Math.round(Math.max(0, t.distanceKm) * 5));
}

export const HABIT_CHECKIN_XP = 15;
export const HEALTH_LOG_XP = 20;
export const WATCH_READING_XP = 10;

export function getLevelTitle(level: number): string {
  if (level >= 15) return 'Mastery';
  if (level >= 11) return 'Resilient';
  if (level >= 8) return 'Balanced';
  if (level >= 5) return 'Steady';
  if (level >= 3) return 'Consistent';
  return 'Starter';
}

export function computeLevelFromXp(totalXp: number): {
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.round(totalXp));
  while (remaining >= level * 100) {
    remaining -= level * 100;
    level += 1;
  }
  const xpForNextLevel = level * 100;
  const progressPct = Math.min(100, Math.round((remaining / xpForNextLevel) * 100));
  return { level, xpInLevel: remaining, xpForNextLevel, progressPct };
}

export function computeLevelSummary(params: {
  workouts: WorkoutEntry[];
  moods: MoodEntry[];
  habitLogs: HabitLog[];
  travels: TravelEntry[];
  healthLogs: HealthLog[];
  watchReadings: WatchReading[];
}): LevelSummary {
  const { workouts, moods, habitLogs, travels, healthLogs, watchReadings } = params;
  const completedHabits = habitLogs.filter((h) => h.completed);
  const dailyXpByDate = new Map<string, number>();

  const addDaily = (date: string, amount: number) => {
    dailyXpByDate.set(date, (dailyXpByDate.get(date) ?? 0) + amount);
  };

  let workoutTotal = 0;
  workouts.forEach((w) => {
    const xp = workoutXp(w);
    workoutTotal += xp;
    addDaily(w.date, xp);
  });

  let moodTotal = 0;
  moods.forEach((m) => {
    const xp = moodXp(m);
    moodTotal += xp;
    addDaily(m.date, xp);
  });

  let habitTotal = 0;
  completedHabits.forEach((h) => {
    habitTotal += HABIT_CHECKIN_XP;
    addDaily(h.date, HABIT_CHECKIN_XP);
  });

  let travelTotal = 0;
  travels.forEach((t) => {
    const xp = travelXp(t);
    travelTotal += xp;
    addDaily(t.date, xp);
  });

  let healthTotal = 0;
  healthLogs.forEach((h) => {
    healthTotal += HEALTH_LOG_XP;
    addDaily(h.date, HEALTH_LOG_XP);
  });

  let watchTotal = 0;
  watchReadings.forEach((r) => {
    watchTotal += WATCH_READING_XP;
    addDaily(r.date, WATCH_READING_XP);
  });

  const totalXp = workoutTotal + moodTotal + habitTotal + travelTotal + healthTotal + watchTotal;
  const { level, xpInLevel, xpForNextLevel, progressPct } = computeLevelFromXp(totalXp);
  const streakDays = computeStreakDays(workouts, moods, completedHabits);

  const totalTravelKm = travels.reduce((s, t) => s + t.distanceKm, 0);
  const totalCalmMin = moods.reduce((s, m) => s + m.mindfulnessMin, 0);

  const milestones: MilestoneBadge[] = [
    {
      id: 'first_workout',
      title: 'First Session',
      description: 'Log your first physical workout',
      current: Math.min(1, workouts.length),
      target: 1,
      unlocked: workouts.length >= 1,
    },
    {
      id: 'first_mood',
      title: 'Mind Check',
      description: 'Complete your first mood check-in',
      current: Math.min(1, moods.length),
      target: 1,
      unlocked: moods.length >= 1,
    },
    {
      id: 'streak_7',
      title: '7-Day Rhythm',
      description: 'Keep an active streak for 7 straight days',
      current: Math.min(7, streakDays),
      target: 7,
      unlocked: streakDays >= 7,
    },
    {
      id: 'habit_10',
      title: 'Habit Builder',
      description: 'Complete 10 daily habit check-ins',
      current: Math.min(10, completedHabits.length),
      target: 10,
      unlocked: completedHabits.length >= 10,
    },
    {
      id: 'health_5',
      title: 'Vitals Baseline',
      description: 'Record 5 health condition measurements',
      current: Math.min(5, healthLogs.length),
      target: 5,
      unlocked: healthLogs.length >= 5,
    },
    {
      id: 'travel_25',
      title: 'Distance Mover',
      description: 'Track 25 km of total travel distance',
      current: Math.min(25, Math.round(totalTravelKm * 10) / 10),
      target: 25,
      unlocked: totalTravelKm >= 25,
    },
    {
      id: 'calm_60',
      title: 'Calm Hour',
      description: 'Accumulate 60 minutes of mindfulness',
      current: Math.min(60, totalCalmMin),
      target: 60,
      unlocked: totalCalmMin >= 60,
    },
    {
      id: 'level_5',
      title: 'Steady Tier',
      description: 'Reach Level 5 through consistent logging',
      current: Math.min(5, level),
      target: 5,
      unlocked: level >= 5,
    },
  ];

  return {
    level,
    title: getLevelTitle(level),
    totalXp,
    xpInLevel,
    xpForNextLevel,
    progressPct,
    streakDays,
    pillars: [
      { key: 'workouts', label: 'Workouts', xp: workoutTotal, count: workouts.length },
      { key: 'habits', label: 'Habits', xp: habitTotal, count: completedHabits.length },
      { key: 'moods', label: 'Mood & Mind', xp: moodTotal, count: moods.length },
      { key: 'travels', label: 'Travel', xp: travelTotal, count: travels.length },
      { key: 'health', label: 'Health Logs', xp: healthTotal, count: healthLogs.length },
      { key: 'watch', label: 'Watch Sync', xp: watchTotal, count: watchReadings.length },
    ],
    dailyXpByDate,
    milestones,
  };
}
