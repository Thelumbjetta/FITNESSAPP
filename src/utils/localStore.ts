import {
  DEFAULT_ENABLED_MODULES,
  DEFAULT_VISIBLE_WIDGETS,
  getOffsetDateIso,
  type AffirmationEntry,
  type AlarmEntry,
  type AlarmInput,
  type HabitEntry,
  type HabitInput,
  type HabitLog,
  type HealthLog,
  type HealthLogInput,
  type MoodEntry,
  type MoodInput,
  type TravelEntry,
  type TravelInput,
  type UserProfile,
  type WatchReading,
  type WatchReadingInput,
  type WorkoutEntry,
  type WorkoutInput,
} from '../types';

export interface LocalWorkspaceData {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  moods: MoodEntry[];
  travels: TravelEntry[];
  alarms: AlarmEntry[];
  affirmations: AffirmationEntry[];
  watchReadings: WatchReading[];
  habits: HabitEntry[];
  habitLogs: HabitLog[];
  healthLogs: HealthLog[];
}

export const LOCAL_USER_ID = 'offline_local_user';
const WORKSPACE_KEY = 'stride_still_offline_workspace_v1';
const OFFLINE_MODE_KEY = 'stride_still_offline_mode_v1';
const CLOUD_PROFILE_CACHE_PREFIX = 'stride_still_profile_cache_';

function makeLocalId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function createDefaultLocalProfile(): UserProfile {
  return {
    userId: LOCAL_USER_ID,
    displayName: 'Local Member',
    weeklyWorkoutGoalMin: 180,
    weeklySessionsGoal: 4,
    dailySleepGoalHours: 7.5,
    preferredUnit: 'km',
    dailyStepGoal: 8000,
    dailyTravelGoalKm: 5,
    characterId: 'kai',
    personalityId: 'encouraging',
    themeMode: 'light',
    accentTheme: 'pine',
    fontStyle: 'outfit',
    cornerStyle: 'rounded',
    enabledModules: [...DEFAULT_ENABLED_MODULES],
    density: 'comfortable',
    visibleWidgets: [...DEFAULT_VISIBLE_WIDGETS],
  };
}

export function createEmptyWorkspace(): LocalWorkspaceData {
  return {
    profile: createDefaultLocalProfile(),
    workouts: [],
    moods: [],
    travels: [],
    alarms: [],
    affirmations: [],
    watchReadings: [],
    habits: [],
    habitLogs: [],
    healthLogs: [],
  };
}

const CLOUD_SYNC_KEY = 'stride_still_cloud_sync_v1';

export function readCloudSyncFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(CLOUD_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCloudSyncFlag(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) window.localStorage.setItem(CLOUD_SYNC_KEY, '1');
    else window.localStorage.removeItem(CLOUD_SYNC_KEY);
  } catch {
    // ignore storage errors
  }
}

export function readOfflineModeFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(OFFLINE_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOfflineModeFlag(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) window.localStorage.setItem(OFFLINE_MODE_KEY, '1');
    else window.localStorage.removeItem(OFFLINE_MODE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadLocalWorkspace(): LocalWorkspaceData {
  if (typeof window === 'undefined') return createEmptyWorkspace();
  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return createEmptyWorkspace();
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceData>;
    const defaults = createDefaultLocalProfile();
    return {
      profile: {
        ...defaults,
        ...(parsed.profile ?? {}),
        userId: LOCAL_USER_ID,
        enabledModules: parsed.profile?.enabledModules ?? [...DEFAULT_ENABLED_MODULES],
        visibleWidgets: parsed.profile?.visibleWidgets ?? [...DEFAULT_VISIBLE_WIDGETS],
      },
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      moods: Array.isArray(parsed.moods) ? parsed.moods : [],
      travels: Array.isArray(parsed.travels) ? parsed.travels : [],
      alarms: Array.isArray(parsed.alarms) ? parsed.alarms : [],
      affirmations: Array.isArray(parsed.affirmations) ? parsed.affirmations : [],
      watchReadings: Array.isArray(parsed.watchReadings) ? parsed.watchReadings : [],
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      habitLogs: Array.isArray(parsed.habitLogs) ? parsed.habitLogs : [],
      healthLogs: Array.isArray(parsed.healthLogs) ? parsed.healthLogs : [],
    };
  } catch {
    return createEmptyWorkspace();
  }
}

export function saveLocalWorkspace(data: LocalWorkspaceData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function cacheCloudProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const { createdAt: _c, updatedAt: _u, ...serializable } = profile;
    window.localStorage.setItem(
      `${CLOUD_PROFILE_CACHE_PREFIX}${profile.userId}`,
      JSON.stringify(serializable)
    );
  } catch {
    // ignore
  }
}

export function readCachedCloudProfile(userId: string): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CLOUD_PROFILE_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function updateLocal<K extends keyof LocalWorkspaceData>(
  current: LocalWorkspaceData,
  key: K,
  value: LocalWorkspaceData[K]
): LocalWorkspaceData {
  const next = { ...current, [key]: value };
  saveLocalWorkspace(next);
  return next;
}

export function upsertLocalWorkout(
  list: WorkoutEntry[],
  input: WorkoutInput,
  existingId?: string
): WorkoutEntry[] {
  const entry: WorkoutEntry = {
    id: existingId ?? makeLocalId('lw'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  const next = existingId
    ? list.map((w) => (w.id === existingId ? entry : w))
    : [entry, ...list];
  return next.sort((a, b) => b.date.localeCompare(a.date));
}

export function upsertLocalMood(
  list: MoodEntry[],
  input: MoodInput,
  existingId?: string
): MoodEntry[] {
  const entry: MoodEntry = {
    id: existingId ?? makeLocalId('lm'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  const next = existingId
    ? list.map((m) => (m.id === existingId ? entry : m))
    : [entry, ...list];
  return next.sort((a, b) => b.date.localeCompare(a.date));
}

export function addLocalTravel(list: TravelEntry[], input: TravelInput): TravelEntry[] {
  const entry: TravelEntry = {
    id: makeLocalId('lt'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  return [entry, ...list].sort((a, b) => b.date.localeCompare(a.date));
}

export function addLocalAlarm(list: AlarmEntry[], input: AlarmInput): AlarmEntry[] {
  const entry: AlarmEntry = {
    id: makeLocalId('la'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  return [...list, entry].sort((a, b) => a.time.localeCompare(b.time));
}

export function addLocalAffirmation(
  list: AffirmationEntry[],
  text: string,
  author: string
): AffirmationEntry[] {
  const entry: AffirmationEntry = {
    id: makeLocalId('lq'),
    userId: LOCAL_USER_ID,
    text: text.trim(),
    author: author.trim() || 'Personal Note',
    favorite: true,
  };
  return [entry, ...list];
}

export function addLocalWatchReading(
  list: WatchReading[],
  input: WatchReadingInput
): WatchReading[] {
  const entry: WatchReading = {
    id: makeLocalId('lwr'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  return [entry, ...list].sort((a, b) => b.date.localeCompare(a.date));
}

export function upsertLocalHabit(
  list: HabitEntry[],
  input: HabitInput,
  existingId?: string
): HabitEntry[] {
  const entry: HabitEntry = {
    id: existingId ?? makeLocalId('lh'),
    userId: LOCAL_USER_ID,
    title: input.title,
    category: input.category,
    frequencyPerWeek: input.frequencyPerWeek,
    targetLabel: input.targetLabel,
    cue: input.cue,
    archived: Boolean(input.archived),
  };
  return existingId
    ? list.map((h) => (h.id === existingId ? entry : h))
    : [...list, entry];
}

export function setLocalHabitCompleted(
  list: HabitLog[],
  habitId: string,
  date: string,
  completed: boolean
): HabitLog[] {
  const id = `${habitId}_${date}`;
  const exists = list.some((l) => l.id === id || (l.habitId === habitId && l.date === date));
  if (exists) {
    return list.map((l) =>
      l.id === id || (l.habitId === habitId && l.date === date) ? { ...l, completed } : l
    );
  }
  return [
    { id, userId: LOCAL_USER_ID, habitId, date, completed },
    ...list,
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export function upsertLocalHealthLog(
  list: HealthLog[],
  input: HealthLogInput,
  existingId?: string
): HealthLog[] {
  const entry: HealthLog = {
    id: existingId ?? makeLocalId('lhl'),
    userId: LOCAL_USER_ID,
    ...input,
  };
  const next = existingId
    ? list.map((h) => (h.id === existingId ? entry : h))
    : [entry, ...list];
  return next.sort((a, b) => b.date.localeCompare(a.date));
}

export function buildLocalSampleData(current: LocalWorkspaceData): LocalWorkspaceData {
  const sampleWorkouts: WorkoutEntry[] = [
    {
      id: 'local_sample_w1',
      userId: LOCAL_USER_ID,
      date: getOffsetDateIso(0),
      title: 'Chest & Triceps Power Density',
      category: 'strength',
      durationMin: 55,
      intensity: 'vigorous',
      caloriesEst: 430,
      feelingAfter: 5,
      notes: 'Barbell bench, incline DB press, weighted dips, flyes, triceps, hanging raises.',
    },
    {
      id: 'local_sample_w2',
      userId: LOCAL_USER_ID,
      date: getOffsetDateIso(2),
      title: 'Easy Zone 2 Run',
      category: 'cardio',
      durationMin: 35,
      intensity: 'moderate',
      distanceKm: 5.4,
      caloriesEst: 360,
      feelingAfter: 4,
      notes: 'Steady conversational pace outdoors.',
    },
    {
      id: 'local_sample_w3',
      userId: LOCAL_USER_ID,
      date: getOffsetDateIso(4),
      title: 'Back & Biceps Thickness',
      category: 'strength',
      durationMin: 60,
      intensity: 'vigorous',
      caloriesEst: 460,
      feelingAfter: 4,
      notes: 'Pendlay rows, weighted pull-ups, chest-supported rows, curls.',
    },
  ];
  const sampleMoods: MoodEntry[] = [
    {
      id: 'local_sample_m1',
      userId: LOCAL_USER_ID,
      date: getOffsetDateIso(0),
      timeOfDay: 'morning',
      moodScore: 4,
      energyScore: 4,
      stressScore: 2,
      sleepHours: 7.8,
      mindfulnessMin: 10,
      factors: ['sleep', 'exercise'],
      note: 'Rested well and hit a strong morning session.',
    },
    {
      id: 'local_sample_m2',
      userId: LOCAL_USER_ID,
      date: getOffsetDateIso(1),
      timeOfDay: 'evening',
      moodScore: 3,
      energyScore: 3,
      stressScore: 3,
      sleepHours: 6.8,
      mindfulnessMin: 5,
      factors: ['work', 'recovery'],
      note: 'Unwound with 4-7-8 breathing before bed.',
    },
  ];
  const next: LocalWorkspaceData = {
    ...current,
    workouts: [...sampleWorkouts, ...current.workouts.filter((w) => !w.id.startsWith('local_sample_'))],
    moods: [...sampleMoods, ...current.moods.filter((m) => !m.id.startsWith('local_sample_'))],
  };
  saveLocalWorkspace(next);
  return next;
}
