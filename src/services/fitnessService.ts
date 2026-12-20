import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDb, handleFirestoreError, OperationType } from '../firebase';
import { cacheCloudProfile, readCachedCloudProfile } from '../utils/localStore';
import {
  ALLOWED_ACCENT_THEMES,
  ALLOWED_ALARM_KINDS,
  ALLOWED_CATEGORIES,
  ALLOWED_CORNER_STYLES,
  ALLOWED_DAY_KEYS,
  ALLOWED_FONT_STYLES,
  ALLOWED_HABIT_CATEGORIES,
  ALLOWED_INTENSITIES,
  ALLOWED_MOOD_FACTORS,
  ALLOWED_OPTIONAL_MODULES,
  ALLOWED_TIMES_OF_DAY,
  ALLOWED_TRAVEL_MODES,
  ALLOWED_WIDGETS,
  DEFAULT_ENABLED_MODULES,
  DEFAULT_VISIBLE_WIDGETS,
  getOffsetDateIso,
  getTodayIso,
  SCHEMA_LIMITS,
  type AccentTheme,
  type AffirmationEntry,
  type AlarmEntry,
  type AlarmInput,
  type CornerStyle,
  type DashboardWidget,
  type DayKey,
  type FontStyle,
  type HabitCategory,
  type HabitEntry,
  type HabitInput,
  type HabitLog,
  type HealthLog,
  type HealthLogInput,
  type LayoutDensity,
  type MoodEntry,
  type MoodFactor,
  type MoodInput,
  type OptionalModule,
  type PreferredUnit,
  type ThemeMode,
  type TravelEntry,
  type TravelInput,
  type UserProfile,
  type WatchReading,
  type WatchReadingInput,
  type WorkoutEntry,
  type WorkoutInput,
} from '../types';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`.slice(0, SCHEMA_LIMITS.idMaxLength);
}

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeDate(dateStr: string): string {
  const trimmed = dateStr.trim();
  return SCHEMA_LIMITS.datePattern.test(trimmed) ? trimmed : getTodayIso();
}

function sanitizeWorkoutPayload(input: WorkoutInput) {
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.workoutTitleMaxLength);
  if (!title) throw new Error('Please enter a workout title.');
  const payload: {
    date: string;
    title: string;
    category: WorkoutEntry['category'];
    durationMin: number;
    intensity: WorkoutEntry['intensity'];
    feelingAfter: number;
    notes: string;
    distanceKm?: number;
    caloriesEst?: number;
  } = {
    date: sanitizeDate(input.date),
    title,
    category: ALLOWED_CATEGORIES.includes(input.category) ? input.category : 'strength',
    durationMin: Math.round(
      clampNumber(input.durationMin, SCHEMA_LIMITS.workoutDurationMin, SCHEMA_LIMITS.workoutDurationMax, 30)
    ),
    intensity: ALLOWED_INTENSITIES.includes(input.intensity) ? input.intensity : 'moderate',
    feelingAfter: Math.round(clampNumber(input.feelingAfter, 1, 5, 3)),
    notes: input.notes.trim().slice(0, SCHEMA_LIMITS.workoutNotesMaxLength),
  };
  if (typeof input.distanceKm === 'number' && Number.isFinite(input.distanceKm) && input.distanceKm >= 0) {
    payload.distanceKm = Math.round(clampNumber(input.distanceKm, 0, SCHEMA_LIMITS.workoutDistanceMaxKm, 0) * 10) / 10;
  }
  if (typeof input.caloriesEst === 'number' && Number.isFinite(input.caloriesEst) && input.caloriesEst >= 0) {
    payload.caloriesEst = Math.round(clampNumber(input.caloriesEst, 0, SCHEMA_LIMITS.workoutCaloriesMax, 0));
  }
  return payload;
}

function sanitizeMoodPayload(input: MoodInput) {
  return {
    date: sanitizeDate(input.date),
    timeOfDay: ALLOWED_TIMES_OF_DAY.includes(input.timeOfDay) ? input.timeOfDay : 'morning',
    moodScore: Math.round(clampNumber(input.moodScore, 1, 5, 3)),
    energyScore: Math.round(clampNumber(input.energyScore, 1, 5, 3)),
    stressScore: Math.round(clampNumber(input.stressScore, 1, 5, 3)),
    sleepHours: Math.round(clampNumber(input.sleepHours, 0, SCHEMA_LIMITS.sleepHoursMax, 7) * 10) / 10,
    mindfulnessMin: Math.round(clampNumber(input.mindfulnessMin, 0, SCHEMA_LIMITS.mindfulnessMaxMin, 0)),
    factors: Array.from(
      new Set(input.factors.filter((f): f is MoodFactor => ALLOWED_MOOD_FACTORS.includes(f)))
    ).slice(0, SCHEMA_LIMITS.maxFactors),
    note: input.note.trim().slice(0, SCHEMA_LIMITS.moodNoteMaxLength),
  };
}

function sanitizeTravelPayload(input: TravelInput) {
  return {
    date: sanitizeDate(input.date),
    mode: ALLOWED_TRAVEL_MODES.includes(input.mode) ? input.mode : 'walk',
    distanceKm: Math.round(clampNumber(input.distanceKm, 0, SCHEMA_LIMITS.travelDistanceMaxKm, 0) * 100) / 100,
    durationMin: Math.round(clampNumber(input.durationMin, 0, SCHEMA_LIMITS.travelDurationMaxMin, 0) * 10) / 10,
    avgSpeedKmh: Math.round(clampNumber(input.avgSpeedKmh, 0, 300, 0) * 10) / 10,
    stepsEst: Math.round(clampNumber(input.stepsEst, 0, 200000, 0)),
    source: input.source === 'gps' ? 'gps' : 'manual',
    note: input.note.trim().slice(0, SCHEMA_LIMITS.travelNoteMaxLength),
  };
}

function sanitizeAlarmPayload(input: AlarmInput) {
  const label = input.label.trim().slice(0, SCHEMA_LIMITS.alarmLabelMaxLength);
  if (!label) throw new Error('Enter a label for the alarm or reminder.');
  const time = SCHEMA_LIMITS.timePattern.test(input.time) ? input.time : '07:00';
  const days = Array.from(
    new Set(input.days.filter((d): d is DayKey => ALLOWED_DAY_KEYS.includes(d)))
  ).slice(0, 7);
  return {
    label,
    time,
    kind: ALLOWED_ALARM_KINDS.includes(input.kind) ? input.kind : 'reminder',
    days,
    enabled: Boolean(input.enabled),
    soundEnabled: Boolean(input.soundEnabled),
  };
}

export async function ensureUserProfile(
  userId: string,
  fallbackDisplayName: string
): Promise<UserProfile> {
  const path = `users/${userId}`;
  const ref = doc(getDb(), 'users', userId);
  const cleanName = (fallbackDisplayName.trim() || 'Member').slice(0, SCHEMA_LIMITS.displayNameMaxLength);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      const hydrated: UserProfile = {
        ...data,
        dailyStepGoal: data.dailyStepGoal ?? 8000,
        dailyTravelGoalKm: data.dailyTravelGoalKm ?? 5,
        themeMode: data.themeMode ?? 'light',
        accentTheme: data.accentTheme ?? 'pine',
        fontStyle: data.fontStyle && ALLOWED_FONT_STYLES.includes(data.fontStyle) ? data.fontStyle : 'outfit',
        cornerStyle: data.cornerStyle && ALLOWED_CORNER_STYLES.includes(data.cornerStyle) ? data.cornerStyle : 'rounded',
        enabledModules: Array.isArray(data.enabledModules)
          ? Array.from(new Set(data.enabledModules.filter((m): m is OptionalModule => ALLOWED_OPTIONAL_MODULES.includes(m))))
          : [...DEFAULT_ENABLED_MODULES],
        density: data.density ?? 'comfortable',
        visibleWidgets: data.visibleWidgets ?? [...DEFAULT_VISIBLE_WIDGETS],
      };
      cacheCloudProfile(hydrated);
      return hydrated;
    }
    const newProfile = {
      userId,
      displayName: cleanName,
      weeklyWorkoutGoalMin: 180,
      weeklySessionsGoal: 4,
      dailySleepGoalHours: 7.5,
      preferredUnit: 'km' as PreferredUnit,
      dailyStepGoal: 8000,
      dailyTravelGoalKm: 5,
      themeMode: 'light' as ThemeMode,
      accentTheme: 'pine' as AccentTheme,
      fontStyle: 'outfit' as FontStyle,
      cornerStyle: 'rounded' as CornerStyle,
      enabledModules: [...DEFAULT_ENABLED_MODULES],
      density: 'comfortable' as LayoutDensity,
      visibleWidgets: [...DEFAULT_VISIBLE_WIDGETS],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    const localCopy: UserProfile = {
      userId,
      displayName: cleanName,
      weeklyWorkoutGoalMin: 180,
      weeklySessionsGoal: 4,
      dailySleepGoalHours: 7.5,
      preferredUnit: 'km',
      dailyStepGoal: 8000,
      dailyTravelGoalKm: 5,
      themeMode: 'light',
      accentTheme: 'pine',
      fontStyle: 'outfit',
      cornerStyle: 'rounded',
      enabledModules: [...DEFAULT_ENABLED_MODULES],
      density: 'comfortable',
      visibleWidgets: [...DEFAULT_VISIBLE_WIDGETS],
    };
    cacheCloudProfile(localCopy);
    return localCopy;
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    const isOffline =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      msg.includes('offline') ||
      msg.includes('unavailable');
    if (isOffline) {
      const cached = readCachedCloudProfile(userId);
      if (cached) return cached;
      return {
        userId,
        displayName: cleanName,
        weeklyWorkoutGoalMin: 180,
        weeklySessionsGoal: 4,
        dailySleepGoalHours: 7.5,
        preferredUnit: 'km',
        dailyStepGoal: 8000,
        dailyTravelGoalKm: 5,
        themeMode: 'light',
        accentTheme: 'pine',
        fontStyle: 'outfit',
        cornerStyle: 'rounded',
        enabledModules: [...DEFAULT_ENABLED_MODULES],
        density: 'comfortable',
        visibleWidgets: [...DEFAULT_VISIBLE_WIDGETS],
      };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserGoals(
  userId: string,
  updates: {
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
  }
): Promise<UserProfile> {
  const path = `users/${userId}`;
  const cleanName = (updates.displayName.trim() || 'Member').slice(0, SCHEMA_LIMITS.displayNameMaxLength);
  const validHeight =
    typeof updates.heightCm === 'number' && Number.isFinite(updates.heightCm) && updates.heightCm >= SCHEMA_LIMITS.heightCmMin
      ? Math.round(clampNumber(updates.heightCm, SCHEMA_LIMITS.heightCmMin, SCHEMA_LIMITS.heightCmMax, 170))
      : undefined;

  const cleanProfile = {
    displayName: cleanName,
    weeklyWorkoutGoalMin: Math.round(
      clampNumber(updates.weeklyWorkoutGoalMin, SCHEMA_LIMITS.weeklyGoalMinLower, SCHEMA_LIMITS.weeklyGoalMinUpper, 180)
    ),
    weeklySessionsGoal: Math.round(
      clampNumber(updates.weeklySessionsGoal, SCHEMA_LIMITS.weeklySessionsMin, SCHEMA_LIMITS.weeklySessionsMax, 4)
    ),
    dailySleepGoalHours:
      Math.round(clampNumber(updates.dailySleepGoalHours, SCHEMA_LIMITS.dailySleepGoalMin, SCHEMA_LIMITS.dailySleepGoalMax, 7.5) * 10) / 10,
    preferredUnit: (updates.preferredUnit === 'mi' ? 'mi' : 'km') as PreferredUnit,
    dailyStepGoal: Math.round(
      clampNumber(updates.dailyStepGoal, SCHEMA_LIMITS.dailyStepGoalMin, SCHEMA_LIMITS.dailyStepGoalMax, 8000)
    ),
    dailyTravelGoalKm:
      Math.round(clampNumber(updates.dailyTravelGoalKm, SCHEMA_LIMITS.dailyTravelGoalMinKm, SCHEMA_LIMITS.dailyTravelGoalMaxKm, 5) * 10) / 10,
    themeMode: (updates.themeMode === 'dark' ? 'dark' : 'light') as ThemeMode,
    accentTheme: (ALLOWED_ACCENT_THEMES.includes(updates.accentTheme) ? updates.accentTheme : 'pine') as AccentTheme,
    fontStyle: (ALLOWED_FONT_STYLES.includes(updates.fontStyle) ? updates.fontStyle : 'outfit') as FontStyle,
    cornerStyle: (ALLOWED_CORNER_STYLES.includes(updates.cornerStyle) ? updates.cornerStyle : 'rounded') as CornerStyle,
    enabledModules: Array.from(
      new Set(updates.enabledModules.filter((m): m is OptionalModule => ALLOWED_OPTIONAL_MODULES.includes(m)))
    ).slice(0, 7),
    density: (updates.density === 'compact' ? 'compact' : 'comfortable') as LayoutDensity,
    visibleWidgets: Array.from(
      new Set(updates.visibleWidgets.filter((w): w is DashboardWidget => ALLOWED_WIDGETS.includes(w)))
    ).slice(0, 8),
  };

  try {
    await updateDoc(doc(getDb(), 'users', userId), {
      ...cleanProfile,
      heightCm: validHeight !== undefined ? validHeight : deleteField(),
      updatedAt: serverTimestamp(),
    });
    const savedProfile: UserProfile = {
      userId,
      ...cleanProfile,
      ...(validHeight !== undefined ? { heightCm: validHeight } : {}),
    };
    cacheCloudProfile(savedProfile);
    return savedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserCharacter(
  userId: string,
  characterId: 'kai' | 'mira' | 'devon' | 'rowan'
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(getDb(), 'users', userId), {
      characterId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPersonality(
  userId: string,
  personalityId: 'encouraging' | 'direct' | 'calm' | 'playful' | 'analytical'
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(getDb(), 'users', userId), {
      personalityId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function subscribeUserCollection<T extends { id: string }>(
  userId: string,
  subcollection: string,
  maxItems: number,
  sortFn: (items: T[]) => void,
  onData: (items: T[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/${subcollection}`;
  const q = query(collection(getDb(), 'users', userId, subcollection), where('userId', '==', userId), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const items: T[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<T, 'id'>),
      })) as T[];
      sortFn(items);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export const subscribeWorkouts = (
  userId: string,
  onData: (entries: WorkoutEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<WorkoutEntry>(
    userId,
    'workouts',
    150,
    (items) =>
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

export const subscribeMoods = (
  userId: string,
  onData: (entries: MoodEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe => {
  const order: Record<string, number> = { evening: 3, afternoon: 2, morning: 1 };
  return subscribeUserCollection<MoodEntry>(
    userId,
    'moods',
    150,
    (items) =>
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        if (a.timeOfDay !== b.timeOfDay) return (order[b.timeOfDay] ?? 0) - (order[a.timeOfDay] ?? 0);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );
};

export const subscribeTravels = (
  userId: string,
  onData: (entries: TravelEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<TravelEntry>(
    userId,
    'travels',
    120,
    (items) =>
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

export const subscribeAlarms = (
  userId: string,
  onData: (entries: AlarmEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<AlarmEntry>(
    userId,
    'alarms',
    60,
    (items) => items.sort((a, b) => a.time.localeCompare(b.time)),
    onData,
    onError
  );

export const subscribeAffirmations = (
  userId: string,
  onData: (entries: AffirmationEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<AffirmationEntry>(
    userId,
    'affirmations',
    60,
    (items) =>
      items.sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

export const subscribeWatchReadings = (
  userId: string,
  onData: (entries: WatchReading[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<WatchReading>(
    userId,
    'watchReadings',
    100,
    (items) =>
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

export const subscribeHabits = (
  userId: string,
  onData: (entries: HabitEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<HabitEntry>(
    userId,
    'habits',
    60,
    (items) =>
      items.sort((a, b) => {
        if (a.archived !== b.archived) return a.archived ? 1 : -1;
        return (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

export const subscribeHabitLogs = (
  userId: string,
  onData: (entries: HabitLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<HabitLog>(
    userId,
    'habitLogs',
    300,
    (items) => items.sort((a, b) => b.date.localeCompare(a.date)),
    onData,
    onError
  );

export const subscribeHealthLogs = (
  userId: string,
  onData: (entries: HealthLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe =>
  subscribeUserCollection<HealthLog>(
    userId,
    'healthLogs',
    150,
    (items) =>
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      }),
    onData,
    onError
  );

// --- Workouts ---
export async function createWorkout(userId: string, input: WorkoutInput): Promise<void> {
  const id = makeSafeId('w');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'workouts', id), {
      userId,
      ...sanitizeWorkoutPayload(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/workouts/${id}`);
  }
}

export async function updateWorkout(userId: string, workoutId: string, input: WorkoutInput): Promise<void> {
  const clean = sanitizeWorkoutPayload(input);
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'workouts', workoutId), {
      date: clean.date,
      title: clean.title,
      category: clean.category,
      durationMin: clean.durationMin,
      intensity: clean.intensity,
      feelingAfter: clean.feelingAfter,
      notes: clean.notes,
      distanceKm: clean.distanceKm !== undefined ? clean.distanceKm : deleteField(),
      caloriesEst: clean.caloriesEst !== undefined ? clean.caloriesEst : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/workouts/${workoutId}`);
  }
}

export async function deleteWorkout(userId: string, workoutId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/workouts/${workoutId}`);
  }
}

// --- Moods ---
export async function createMood(userId: string, input: MoodInput): Promise<void> {
  const id = makeSafeId('m');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'moods', id), {
      userId,
      ...sanitizeMoodPayload(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/moods/${id}`);
  }
}

export async function updateMood(userId: string, moodId: string, input: MoodInput): Promise<void> {
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'moods', moodId), {
      ...sanitizeMoodPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/moods/${moodId}`);
  }
}

export async function deleteMood(userId: string, moodId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'moods', moodId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/moods/${moodId}`);
  }
}

// --- Travels ---
export async function createTravel(userId: string, input: TravelInput): Promise<void> {
  const id = makeSafeId('t');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'travels', id), {
      userId,
      ...sanitizeTravelPayload(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/travels/${id}`);
  }
}

export async function deleteTravel(userId: string, travelId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'travels', travelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/travels/${travelId}`);
  }
}

// --- Alarms & Reminders ---
export async function createAlarm(userId: string, input: AlarmInput): Promise<void> {
  const id = makeSafeId('a');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'alarms', id), {
      userId,
      ...sanitizeAlarmPayload(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/alarms/${id}`);
  }
}

export async function toggleAlarm(userId: string, alarm: AlarmEntry, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'alarms', alarm.id), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/alarms/${alarm.id}`);
  }
}

export async function deleteAlarm(userId: string, alarmId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'alarms', alarmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/alarms/${alarmId}`);
  }
}

// --- Affirmations / Motivation ---
export async function createAffirmation(
  userId: string,
  text: string,
  author: string
): Promise<void> {
  const cleanText = text.trim().slice(0, SCHEMA_LIMITS.affirmationTextMaxLength);
  if (!cleanText) throw new Error('Enter a motivational note.');
  const id = makeSafeId('q');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'affirmations', id), {
      userId,
      text: cleanText,
      author: (author.trim() || 'Personal Note').slice(0, SCHEMA_LIMITS.affirmationAuthorMaxLength),
      favorite: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/affirmations/${id}`);
  }
}

export async function toggleAffirmationFavorite(
  userId: string,
  id: string,
  favorite: boolean
): Promise<void> {
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'affirmations', id), {
      favorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/affirmations/${id}`);
  }
}

export async function deleteAffirmation(userId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'affirmations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/affirmations/${id}`);
  }
}

// --- Smartwatch Readings ---
export async function createWatchReading(
  userId: string,
  input: WatchReadingInput
): Promise<void> {
  const id = makeSafeId('wr');
  const payload: Record<string, unknown> = {
    userId,
    date: sanitizeDate(input.date),
    deviceName: (input.deviceName.trim() || 'Smartwatch').slice(0, SCHEMA_LIMITS.watchDeviceNameMaxLength),
    source: input.source === 'bluetooth' ? 'bluetooth' : 'manual',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof input.heartRateBpm === 'number' && Number.isFinite(input.heartRateBpm)) {
    payload.heartRateBpm = Math.round(clampNumber(input.heartRateBpm, 25, 260, 70));
  }
  if (typeof input.steps === 'number' && Number.isFinite(input.steps)) {
    payload.steps = Math.round(clampNumber(input.steps, 0, 200000, 0));
  }
  if (typeof input.activeCalories === 'number' && Number.isFinite(input.activeCalories)) {
    payload.activeCalories = Math.round(clampNumber(input.activeCalories, 0, 10000, 0));
  }
  if (typeof input.batteryPct === 'number' && Number.isFinite(input.batteryPct)) {
    payload.batteryPct = Math.round(clampNumber(input.batteryPct, 0, 100, 0));
  }

  try {
    await setDoc(doc(getDb(), 'users', userId, 'watchReadings', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/watchReadings/${id}`);
  }
}

export async function deleteWatchReading(userId: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'watchReadings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/watchReadings/${id}`);
  }
}

// --- Habits ---
function sanitizeHabitPayload(input: HabitInput) {
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.habitTitleMaxLength);
  if (!title) throw new Error('Enter a habit name.');
  return {
    title,
    category: (ALLOWED_HABIT_CATEGORIES.includes(input.category) ? input.category : 'fitness') as HabitCategory,
    frequencyPerWeek: Math.round(clampNumber(input.frequencyPerWeek, 1, 7, 5)),
    targetLabel: input.targetLabel.trim().slice(0, SCHEMA_LIMITS.habitTargetLabelMaxLength),
    cue: input.cue.trim().slice(0, SCHEMA_LIMITS.habitCueMaxLength),
    archived: Boolean(input.archived),
  };
}

export async function createHabit(userId: string, input: HabitInput): Promise<void> {
  const id = makeSafeId('h');
  try {
    await setDoc(doc(getDb(), 'users', userId, 'habits', id), {
      userId,
      ...sanitizeHabitPayload(input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/habits/${id}`);
  }
}

export async function updateHabit(userId: string, habitId: string, input: HabitInput): Promise<void> {
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'habits', habitId), {
      ...sanitizeHabitPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/habits/${habitId}`);
  }
}

export async function deleteHabit(userId: string, habitId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/habits/${habitId}`);
  }
}

export async function setHabitLogCompleted(
  userId: string,
  habitId: string,
  date: string,
  completed: boolean
): Promise<void> {
  const safeDate = sanitizeDate(date);
  const logId = `${habitId}_${safeDate}`.slice(0, SCHEMA_LIMITS.idMaxLength);
  const ref = doc(getDb(), 'users', userId, 'habitLogs', logId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        completed,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        habitId,
        date: safeDate,
        completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/habitLogs/${logId}`);
  }
}

// --- Health Condition Logs ---
function sanitizeHealthFields(input: HealthLogInput) {
  const optNum = (v: number | undefined, min: number, max: number, decimals = 1): number | undefined => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
    const clamped = clampNumber(v, min, max, min);
    const factor = Math.pow(10, decimals);
    return Math.round(clamped * factor) / factor;
  };
  return {
    date: sanitizeDate(input.date),
    weightKg: optNum(input.weightKg, SCHEMA_LIMITS.weightKgMin, SCHEMA_LIMITS.weightKgMax, 1),
    restingHrBpm: optNum(input.restingHrBpm, SCHEMA_LIMITS.restingHrMin, SCHEMA_LIMITS.restingHrMax, 0),
    systolicBp: optNum(input.systolicBp, SCHEMA_LIMITS.systolicMin, SCHEMA_LIMITS.systolicMax, 0),
    diastolicBp: optNum(input.diastolicBp, SCHEMA_LIMITS.diastolicMin, SCHEMA_LIMITS.diastolicMax, 0),
    hydrationLiters: optNum(input.hydrationLiters, 0, SCHEMA_LIMITS.hydrationMaxL, 1),
    spo2Pct: optNum(input.spo2Pct, SCHEMA_LIMITS.spo2Min, SCHEMA_LIMITS.spo2Max, 0),
    bodyTempC: optNum(input.bodyTempC, SCHEMA_LIMITS.bodyTempMinC, SCHEMA_LIMITS.bodyTempMaxC, 1),
    painLevel: optNum(input.painLevel, 1, 5, 0),
    recoveryScore: optNum(input.recoveryScore, 1, 5, 0),
    note: input.note.trim().slice(0, SCHEMA_LIMITS.healthNoteMaxLength),
  };
}

export async function createHealthLog(userId: string, input: HealthLogInput): Promise<void> {
  const id = makeSafeId('hl');
  const f = sanitizeHealthFields(input);
  const payload: Record<string, unknown> = {
    userId,
    date: f.date,
    note: f.note,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  (['weightKg', 'restingHrBpm', 'systolicBp', 'diastolicBp', 'hydrationLiters', 'spo2Pct', 'bodyTempC', 'painLevel', 'recoveryScore'] as const).forEach((k) => {
    if (f[k] !== undefined) payload[k] = f[k];
  });
  try {
    await setDoc(doc(getDb(), 'users', userId, 'healthLogs', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${userId}/healthLogs/${id}`);
  }
}

export async function updateHealthLog(userId: string, logId: string, input: HealthLogInput): Promise<void> {
  const f = sanitizeHealthFields(input);
  try {
    await updateDoc(doc(getDb(), 'users', userId, 'healthLogs', logId), {
      date: f.date,
      note: f.note,
      weightKg: f.weightKg !== undefined ? f.weightKg : deleteField(),
      restingHrBpm: f.restingHrBpm !== undefined ? f.restingHrBpm : deleteField(),
      systolicBp: f.systolicBp !== undefined ? f.systolicBp : deleteField(),
      diastolicBp: f.diastolicBp !== undefined ? f.diastolicBp : deleteField(),
      hydrationLiters: f.hydrationLiters !== undefined ? f.hydrationLiters : deleteField(),
      spo2Pct: f.spo2Pct !== undefined ? f.spo2Pct : deleteField(),
      bodyTempC: f.bodyTempC !== undefined ? f.bodyTempC : deleteField(),
      painLevel: f.painLevel !== undefined ? f.painLevel : deleteField(),
      recoveryScore: f.recoveryScore !== undefined ? f.recoveryScore : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/healthLogs/${logId}`);
  }
}

export async function deleteHealthLog(userId: string, logId: string): Promise<void> {
  try {
    await deleteDoc(doc(getDb(), 'users', userId, 'healthLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userId}/healthLogs/${logId}`);
  }
}

/**
 * Explicitly user-triggered sample loader (10 docs total via one atomic batch).
 */
export async function loadSampleWeek(userId: string): Promise<void> {
  try {
    const batch = writeBatch(getDb());
    const sampleWorkouts: Array<{ id: string; data: WorkoutInput }> = [
      {
        id: 'sample_w1',
        data: {
          date: getOffsetDateIso(0),
          title: 'Morning Kettlebell Strength',
          category: 'strength',
          durationMin: 40,
          intensity: 'moderate',
          caloriesEst: 310,
          feelingAfter: 5,
          notes: 'Goblet squats, kettlebell swings, rows, and dead bugs.',
        },
      },
      {
        id: 'sample_w2',
        data: {
          date: getOffsetDateIso(2),
          title: 'Easy Zone 2 Run',
          category: 'cardio',
          durationMin: 35,
          intensity: 'moderate',
          distanceKm: 5.4,
          caloriesEst: 360,
          feelingAfter: 4,
          notes: 'Steady conversational pace along the park loop.',
        },
      },
      {
        id: 'sample_w3',
        data: {
          date: getOffsetDateIso(3),
          title: 'Evening Mobility Flow',
          category: 'mobility',
          durationMin: 25,
          intensity: 'light',
          feelingAfter: 4,
          notes: 'Hip openers, thoracic twists, and slow hamstrings.',
        },
      },
      {
        id: 'sample_w4',
        data: {
          date: getOffsetDateIso(5),
          title: 'Brisk Outdoor Walk',
          category: 'walk',
          durationMin: 45,
          intensity: 'light',
          distanceKm: 4.1,
          caloriesEst: 210,
          feelingAfter: 4,
          notes: 'Midday daylight break without headphones.',
        },
      },
      {
        id: 'sample_w5',
        data: {
          date: getOffsetDateIso(6),
          title: 'Upper Body Compound Lift',
          category: 'strength',
          durationMin: 50,
          intensity: 'vigorous',
          caloriesEst: 390,
          feelingAfter: 4,
          notes: 'Overhead press, pull-ups, incline dumbbell press.',
        },
      },
    ];

    const sampleMoods: Array<{ id: string; data: MoodInput }> = [
      {
        id: 'sample_m1',
        data: {
          date: getOffsetDateIso(0),
          timeOfDay: 'morning',
          moodScore: 4,
          energyScore: 4,
          stressScore: 2,
          sleepHours: 7.8,
          mindfulnessMin: 10,
          factors: ['sleep', 'exercise'],
          note: 'Slept steadily and knocked out strength work early.',
        },
      },
      {
        id: 'sample_m2',
        data: {
          date: getOffsetDateIso(1),
          timeOfDay: 'evening',
          moodScore: 3,
          energyScore: 2,
          stressScore: 4,
          sleepHours: 6.2,
          mindfulnessMin: 0,
          factors: ['work', 'screen_time'],
          note: 'Rest day with back-to-back meetings.',
        },
      },
      {
        id: 'sample_m3',
        data: {
          date: getOffsetDateIso(2),
          timeOfDay: 'afternoon',
          moodScore: 5,
          energyScore: 4,
          stressScore: 2,
          sleepHours: 7.5,
          mindfulnessMin: 12,
          factors: ['exercise', 'outdoors', 'sleep'],
          note: 'Fresh air run lifted my headspace immediately.',
        },
      },
      {
        id: 'sample_m4',
        data: {
          date: getOffsetDateIso(4),
          timeOfDay: 'evening',
          moodScore: 3,
          energyScore: 3,
          stressScore: 3,
          sleepHours: 6.9,
          mindfulnessMin: 5,
          factors: ['work', 'social'],
          note: 'Caught up with a friend over dinner.',
        },
      },
      {
        id: 'sample_m5',
        data: {
          date: getOffsetDateIso(6),
          timeOfDay: 'morning',
          moodScore: 4,
          energyScore: 5,
          stressScore: 1,
          sleepHours: 8.2,
          mindfulnessMin: 15,
          factors: ['sleep', 'recovery', 'exercise'],
          note: 'Unrushed morning with full rest.',
        },
      },
    ];

    for (const item of sampleWorkouts) {
      batch.set(doc(getDb(), 'users', userId, 'workouts', item.id), {
        userId,
        ...sanitizeWorkoutPayload(item.data),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const item of sampleMoods) {
      batch.set(doc(getDb(), 'users', userId, 'moods', item.id), {
        userId,
        ...sanitizeMoodPayload(item.data),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/batch_sample`);
  }
}
